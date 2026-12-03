/**
 * Recording conversations: every turn is saved to Postgres as it happens, so
 * conversations can be reviewed afterwards (by us for quality, later by the
 * review log and Magda). Started 2026-10-12: Josh wanted real transcripts to
 * analyse after the fact, e.g. whether prompt changes shorten long turns.
 *
 * Recording must never break a conversation: every function here catches its
 * own errors, logs them, and carries on. With no DATABASE_URL (local dev, the
 * conversation tests) it does nothing.
 *
 * Server-side only.
 */

import { query } from './db';
import { startConversation, addConversationTurn, type CharacterMemory, type ReviewLog } from './memory';
import type { CharacterSheet, Turn } from './types';
import { turnStats, wordCount, REPEATS_LOOKBACK } from './dialogue-stats';
import type { ConversationScore } from './quality';
import { gradeConversation, gradeLine } from './grade';
import { instrumentsOf, instrumentLine } from './instruments';
import type { TurnSteps } from './beginner-2';

export function recordingEnabled(): boolean {
  return !!process.env.DATABASE_URL;
}

/**
 * Saves still running per conversation. takeTurn saves a reply's exchange
 * after the reply has gone out (it took up to 0.8 s, 2026-10-22), so anything
 * that reads a conversation waits here first: the next turn, the reply
 * buttons, ending it. Saves for one conversation run in order. One server
 * process per country (Railway), so an in-memory queue covers every reader.
 */
const pendingSaves = new Map<string, Promise<void>>();

/** Run `save` after any earlier save for this conversation; readers wait for it */
export function saveLater(conversationId: string, save: () => Promise<unknown>): Promise<void> {
  const run = (pendingSaves.get(conversationId) ?? Promise.resolve()).then(save).then(
    () => undefined,
    () => undefined // the save reports its own errors
  );
  pendingSaves.set(conversationId, run);
  void run.then(() => {
    if (pendingSaves.get(conversationId) === run) pendingSaves.delete(conversationId);
  });
  return run;
}

/** Resolves once every save started for this conversation has finished */
export async function savesDone(conversationId: string): Promise<void> {
  await pendingSaves.get(conversationId);
}

interface RecordTurnParams {
  learnerId: string;
  /** From the browser; null on the opening line */
  conversationId: string | null;
  character: CharacterSheet;
  cityId: string;
  promptVersion: string;
  /** What Whisper heard; absent on the opening line */
  learnerSaid?: string;
  reply: { line: string; en: string; parts?: { kind: string; text: string; en?: string; gloss?: string }[]; done?: boolean; hard?: boolean; idiom?: string; glosses?: { text: string; en: string }[] };
  /** The server's time to the whole reply, in ms; saved with a reply (not an opening) for the scorecard */
  replyMs?: number;
  /** What the character remembered at the start, kept with a new conversation */
  memory?: CharacterMemory;
  /** Beginner 2: the setup, cluster and code fixes of the reply (lib/beginner-2.ts → TurnSteps), kept with it */
  steps?: TurnSteps;
}

/** The turns saved for one exchange: the learner's line if any, then the character's reply with its time */
export function exchangeTurns(p: Pick<RecordTurnParams, 'learnerSaid' | 'reply' | 'replyMs' | 'steps'>, at: string) {
  return [
    ...(p.learnerSaid ? [{ who: 'learner' as const, text: p.learnerSaid, at }] : []),
    {
      who: 'npc' as const,
      text: p.reply.line,
      en: p.reply.en,
      at,
      // Each part with its English and its gloss, so a transcript shows what was heard (2026-11-09: glosses were spoken but not kept)
      ...(p.reply.parts ? { parts: p.reply.parts.map((x) => ({ kind: x.kind, text: x.text, ...(x.en ? { en: x.en } : {}), ...(x.gloss ? { gloss: x.gloss } : {}) })) } : {}),
      ...(p.learnerSaid && typeof p.replyMs === 'number' ? { ms: p.replyMs } : {}),
      ...(p.steps ? { steps: p.steps } : {}),
      // Whether this reply ended the visit (2026-11-13: it wasn't saved, so a review could only infer it)
      ...(p.reply.done ? { done: true } : {}),
      // They asked for help or said it's hard (D12): later turns of this visit keep it easier
      ...(p.reply.hard ? { hard: true } : {}),
      // The idiom it used (D13): the next turn says what it means, and the learner's later visits leave it out a while
      ...(p.reply.idiom ? { idiom: p.reply.idiom } : {}),
      // The words it glossed (Intermediate 13): a later turn doesn't gloss them again, and a transcript shows what was on screen
      ...(p.reply.glosses?.length ? { glosses: p.reply.glosses } : {}),
    },
  ];
}

/**
 * Save one exchange (the learner's line, if any, then the character's reply).
 * Starts a new conversation when there's no id, or the id isn't this learner's.
 * Returns the conversation id to send back to the browser, or null on failure.
 */
export async function recordTurn(p: RecordTurnParams): Promise<string | null> {
  if (!recordingEnabled()) return null;
  try {
    const at = new Date().toISOString();
    let id = p.conversationId;
    const turns = exchangeTurns(p, at);

    if (id) {
      const ok = await addConversationTurn(id, p.learnerId, turns[0]);
      if (!ok) id = null; // not found, or someone else's: start fresh
      else {
        for (const t of turns.slice(1)) await addConversationTurn(id, p.learnerId, t);
        return id;
      }
    }

    id = await startConversation(p.learnerId, p.character.id, p.character.placeId ?? '', p.cityId, p.promptVersion, p.memory);
    for (const t of turns) await addConversationTurn(id, p.learnerId, t);
    return id;
  } catch (err) {
    console.error(JSON.stringify({ level: 'error', where: 'recording', message: err instanceof Error ? err.message : String(err) }));
    return null;
  }
}

/**
 * A conversation's turns as the prompt takes them, if it's this learner's;
 * otherwise null. /v1/turn uses the recorded transcript instead of one sent
 * by the app, so history can't be made up or padded.
 */
export async function loadConversationTurns(conversationId: string, learnerId: string): Promise<Turn[] | null> {
  await savesDone(conversationId);
  const result = await query<{ turns: { who: 'npc' | 'learner'; text: string; en?: string; parts?: { kind: string; text: string }[]; hard?: boolean; idiom?: string; glosses?: { text: string; en: string }[] }[] }>(
    'SELECT turns FROM conversations WHERE id = $1 AND learner_id = $2',
    [conversationId, learnerId]
  );
  const row = result.rows[0];
  if (!row) return null;
  return row.turns.map((t) => {
    // The answers she offered, so the next turn can tell whether they were said back (lib/dialogue/heard.ts)
    const offered = (t.parts ?? []).filter((x) => x.kind === 'answer').map((x) => x.text);
    return { who: t.who, transcript: t.text, ...(t.en ? { translation: t.en } : {}), ...(offered.length ? { offered } : {}), ...(t.hard ? { hard: true } : {}), ...(t.idiom ? { idiom: t.idiom } : {}), ...(t.glosses?.length ? { glosses: t.glosses } : {}) };
  });
}

/**
 * The character's lines from this learner's last few conversations with him
 * before this one (oldest first), for the scorecard's repeats count
 * (lib/dialogue-stats.ts repeatsFromEarlier). Empty when there were none.
 */
export async function earlierCharacterLines(conversationId: string, learnerId: string, characterId: string, lookback = REPEATS_LOOKBACK): Promise<string[]> {
  const result = await query<{ turns: { who: 'npc' | 'learner'; text: string }[] }>(
    `SELECT turns FROM conversations
      WHERE learner_id = $1 AND character_id = $2 AND id <> $3
        AND started_at < (SELECT started_at FROM conversations WHERE id = $3)
      ORDER BY started_at DESC LIMIT $4`,
    [learnerId, characterId, conversationId, lookback]
  );
  return result.rows.reverse().flatMap((r) => r.turns.filter((t) => t.who === 'npc').map((t) => t.text));
}

/** Mark a conversation as ended (the learner left the screen). Never throws. */
export async function markConversationEnded(conversationId: string, learnerId: string): Promise<void> {
  if (!recordingEnabled()) return;
  try {
    await savesDone(conversationId);
    await query('UPDATE conversations SET ended_at = now() WHERE id = $1 AND learner_id = $2', [conversationId, learnerId]);
  } catch (err) {
    console.error(JSON.stringify({ level: 'error', where: 'recording end', message: err instanceof Error ? err.message : String(err) }));
  }
}

export interface RecordedConversation {
  id: string;
  /** Whose conversation (the level check's comparison reads it from the admin export) */
  learner_id: string;
  character_id: string;
  place_id: string;
  city_id: string;
  prompt_version: string;
  started_at: Date;
  ended_at: Date | null;
  turns: { who: 'npc' | 'learner'; text: string; en?: string; at: string }[];
  /** Written when the conversation ended (lib/remember.ts); null until then */
  review: ReviewLog | null;
  /** The character's notes about this learner now (after their latest conversation) */
  notes: string[] | null;
  /** Dialogue scorecard numbers (lib/quality.ts), written when it ended; null until then */
  quality: ConversationScore | null;
  /** Every earlier score of this conversation, oldest first (a re-score keeps the one it replaces) */
  quality_history?: ConversationScore[] | null;
}

/**
 * Most recent conversations, newest first (for review). `since` limits it to
 * conversations started after that time, so a daily job only reads new ones.
 */
export async function recentConversations(limit = 20, since?: Date, until?: Date): Promise<RecordedConversation[]> {
  const result = await query<RecordedConversation>(
    `SELECT c.id, c.learner_id, c.character_id, c.place_id, c.city_id, c.prompt_version, c.started_at, c.ended_at, c.turns,
            c.review, m.notes, to_jsonb(c)->'quality' AS quality, to_jsonb(c)->'quality_history' AS quality_history
     FROM conversations c
     LEFT JOIN character_memories m ON m.learner_id = c.learner_id AND m.character_id = c.character_id
     WHERE ($2::timestamptz IS NULL OR c.started_at > $2) AND ($3::timestamptz IS NULL OR c.started_at <= $3)
     ORDER BY c.started_at DESC LIMIT $1`,
    [Math.min(Math.max(limit, 1), 200), since ?? null, until ?? null]
  );
  return result.rows;
}

/** Simple numbers per conversation, so length can be tracked without reading every line. */
export function conversationStats(c: RecordedConversation) {
  const learner = c.turns.filter((t) => t.who === 'learner').map((t) => wordCount(t.text));
  return {
    exchanges: learner.length,
    learnerWordsAvg: learner.length ? Math.round((learner.reduce((a, b) => a + b, 0) / learner.length) * 10) / 10 : 0,
    // Same measurements as the conversation test (lib/dialogue-stats.ts)
    character: turnStats(c.turns.filter((t) => t.who === 'npc').map((t) => t.text)),
  };
}

/** Plain-text transcript, easy to read on a phone or paste into a chat. */
export function conversationAsText(c: RecordedConversation): string {
  const head = `${c.character_id} · ${c.place_id || '?'}, ${c.city_id} · ${new Date(c.started_at).toISOString().slice(0, 16).replace('T', ' ')} UTC · prompt ${c.prompt_version}${c.ended_at ? '' : ' · not ended'}`;
  const lines = c.turns.map((t) => `${t.who === 'npc' ? 'THEM' : 'YOU '}: ${t.text}`);
  const review = c.review
    ? [
        '',
        'REVIEW:',
        ...c.review.items.map((i) => `  ${i.phrase ?? (i as { it?: string }).it} = ${i.en} (${i.why})`),
        ...c.review.mistakes.map((m) => `  you said "${m.said}" → "${m.better}" (${m.why})`),
      ]
    : [];
  const notes = c.notes?.length ? ['', 'THEY REMEMBER NOW:', ...c.notes.map((n) => `  ${n}`)] : [];
  const q = c.quality;
  const quality = q
    ? [
        '',
        `SCORE: median reply ${q.stats.wordsMedian} words · opener ${q.stats.openerWords} · corrections ${q.judge.correctionsUnprompted} unprompted, ${q.judge.correctionsAsked} asked · pronunciation ${q.judge.pronunciationCorrections} · lost ${q.lost.length} (pulled back ${q.lost.filter((l) => l.pulledBack && l.shorter).length})`,
        gradeLine(gradeConversation(q)),
        instrumentLine(instrumentsOf(q)),
        ...(q.judge.note && q.judge.note !== 'None' ? [`  ${q.judge.note}`] : []),
      ]
    : [];
  return [head, ...lines, ...review, ...notes, ...quality].join('\n');
}
