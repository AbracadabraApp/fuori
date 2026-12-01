/**
 * The review card after an Intermediate or Advanced visit (docs/learn.md → Magda's review leaves the lesson; Josh,
 * 2026-12-01: "we are working on an intermediate+ after visit card to replace what will now be the beginner after
 * visit card"). Beginners keep lib/learn-card-writer.ts's card.
 *
 * Two calls (content/<country>/prompts/learn-review.md):
 * - The Summary, What worked and To work on, written the way the Learn 1.0 page is written ahead
 *   (lib/learn-ahead.ts): started from the turn route on the turns at the end of a visit (the turn before the
 *   wind-down, the wind-down, the goodbye, or any reply that ends the visit), each start replacing the last, so the
 *   newest has every learner line. Today's card starts once, before the wind-down, and misses the last lines.
 * - The Corrections, only when the learner taps Show corrections (Josh: "the corrections could wait for the click.
 *   most people will never click"), for exactly the lines the Summary named, so they match its headings.
 *
 * Code, not the model: the learner's words come from the transcript by line number (never misquoted), the redline
 * is a word diff of what was said against the corrected line, the question above each fix is the character's
 * question just before it, and a "fix" that changes most of a line is dropped (a rewrite, not a correction).
 *
 * Server-side only.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { anthropic, CLAUDE_MODEL, logUsage, noThinkingFor, replyText } from '@/lib/claude';
import { allCities as cities, language, pack } from '@/content';
import { query } from '@/lib/db';
import { readPromptFile, fill } from '@/lib/prompts/template';
import { ENDING_AT } from '@/lib/dialogue/ending';
import { ensureShownTable, getsReview, levelUpComing } from '@/lib/learn-card-writer';
import type { Level } from '@/lib/onboarding';
import type { CharacterSheet, Turn } from '@/lib/types';

export { getsReview };

export interface ReviewWorked { text: string; quote?: string }
export interface ReviewWork { problem: string; example: string }
/** What the app is sent at the goodbye */
export interface ReviewCard { id: string; kind: 'review'; headline: string; worked: ReviewWorked[]; work: ReviewWork[] }
/** A piece of a corrected line: as said, struck, or put in */
export interface Seg { text: string; kind: 'same' | 'del' | 'ins' }
export interface Fix { question: string; segs: Seg[]; note: string }
export interface Corrections { groups: { problem: string; fixes: Fix[] }[] }

// --- What the model writes ---------------------------------------------------------------------------------------

const str = { type: 'string' };
const int = { type: 'integer' };
const summarySchema = {
  type: 'object', additionalProperties: false, required: ['worked', 'work'],
  properties: {
    worked: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['text', 'quote', 'line'], properties: { text: str, quote: str, line: int } } },
    work: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['problem', 'example', 'lines'], properties: { problem: str, example: str, lines: { type: 'array', items: int } } } },
  },
};
const correctionsSchema = {
  type: 'object', additionalProperties: false, required: ['fixes'],
  properties: { fixes: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['line', 'better', 'note'], properties: { line: int, better: str, note: str } } } },
};
export type WrittenSummary = { worked: { text: string; quote: string; line: number }[]; work: { problem: string; example: string; lines: number[] }[] };
export type WrittenFix = { line: number; better: string; note: string };

/** The learner's lines, numbered from 1 in the order said */
export function learnerLines(transcript: Turn[]): string[] {
  return transcript.filter((t) => t.who === 'learner').map((t) => t.transcript.trim());
}

/** The conversation as the prompts see it: the learner's lines numbered (L1, L2, …), the character's by name */
export function numbered(transcript: Turn[], name: string): string {
  let n = 0;
  return transcript.map((t) => (t.who === 'learner' ? `L${++n}: ${t.transcript.trim()}` : `${name}: ${t.transcript.trim()}`)).join('\n');
}

export function learnReviewVersion(): string {
  return readPromptFile('learn-review.md').version;
}

type Scene = { character: CharacterSheet; cityName: string; level: Level | null; transcript: Turn[] };
const valuesOf = (s: Scene) => ({ language: language.name, name: s.character.name, role: s.character.role, city: s.cityName, level: s.level ?? 'intermediate' });

async function call<T>(system: string, user: string, schema: object, usage: string): Promise<T> {
  const response = await anthropic.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 2000,
    ...noThinkingFor(CLAUDE_MODEL),
    system,
    messages: [{ role: 'user', content: user }],
    output_config: { format: { type: 'json_schema', schema } },
  } as Parameters<typeof anthropic.messages.create>[0]);
  logUsage(usage, response as Parameters<typeof logUsage>[1]);
  return JSON.parse(replyText(response as Parameters<typeof replyText>[0])) as T;
}

/** The Summary call */
export async function writeSummary(s: Scene): Promise<WrittenSummary> {
  const f = readPromptFile('learn-review.md');
  const v = valuesOf(s);
  return call<WrittenSummary>(fill(f.block('Summary'), v), fill(f.block('Summary user'), { ...v, transcript: numbered(s.transcript, s.character.name) }), summarySchema, 'learn-review');
}

/** The Corrections call, for the lines the summary named, each with its problems */
export async function writeCorrections(s: Scene, lines: { line: number; problems: string[] }[]): Promise<WrittenFix[]> {
  const f = readPromptFile('learn-review.md');
  const v = valuesOf(s);
  const said = learnerLines(s.transcript);
  const list = lines.map((l) => `L${l.line}: ${said[l.line - 1]}\n  problems: ${l.problems.join('; ')}`).join('\n');
  const out = await call<{ fixes: WrittenFix[] }>(fill(f.block('Corrections'), v), fill(f.block('Corrections user'), { ...v, transcript: numbered(s.transcript, s.character.name), lines: list }), correctionsSchema, 'learn-review-corrections');
  return out.fixes;
}

// --- What code does -----------------------------------------------------------------------------------------------

/** A word as compared: lower case, without the punctuation around it (speech-to-text punctuation isn't the learner's) */
const key = (w: string) => w.toLowerCase().replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '');

/**
 * The redline: what was said against the corrected line, word by word (a longest common run). Words that match are
 * shown as corrected (its punctuation and capitals); the rest are struck (said) or put in (better), strikes first.
 * Neighbouring words of the same kind are joined; the app puts a space between pieces.
 */
export function redline(said: string, better: string): Seg[] {
  const a = said.split(/\s+/).filter(Boolean);
  const b = better.split(/\s+/).filter(Boolean);
  const m = a.length, n = b.length;
  const lcs: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) lcs[i][j] = key(a[i]) === key(b[j]) ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const words: Seg[] = [];
  let i = 0, j = 0;
  const dels: string[] = [], inss: string[] = [];
  const flush = () => {
    for (const w of dels) words.push({ text: w, kind: 'del' });
    for (const w of inss) words.push({ text: w, kind: 'ins' });
    dels.length = 0; inss.length = 0;
  };
  while (i < m || j < n) {
    if (i < m && j < n && key(a[i]) === key(b[j])) { flush(); words.push({ text: b[j], kind: 'same' }); i++; j++; }
    else if (j < n && (i === m || lcs[i][j + 1] >= lcs[i + 1][j])) inss.push(b[j++]);
    else dels.push(a[i++]);
  }
  flush();
  const segs: Seg[] = [];
  for (const w of words) {
    const last = segs[segs.length - 1];
    if (last && last.kind === w.kind) last.text += ` ${w.text}`;
    else segs.push({ ...w });
  }
  return segs;
}

/** A correction that keeps less than this share of the words said is a rewrite, not a correction, and isn't shown
 *  (the mock-up's *anche a lei piacciono molto gli italiani* for a line that needed one word kept half) */
export const MIN_KEPT = 0.6;
/** Whether a corrected line is a correction worth showing: something changed, and most of what was said stays */
export function keepFix(said: string, segs: Seg[]): boolean {
  const total = said.split(/\s+/).filter(Boolean).length;
  const kept = segs.filter((s) => s.kind === 'same').reduce((n, s) => n + s.text.split(/\s+/).length, 0);
  const changed = segs.some((s) => s.kind !== 'same');
  return changed && total > 0 && (total <= 3 || kept / total >= MIN_KEPT);
}

/** The character's question just before the learner's line `line` (1-based): the last sentence with a question mark, else the last sentence */
export function questionBefore(transcript: Turn[], line: number): string {
  let n = 0, prev = '';
  for (const t of transcript) {
    if (t.who === 'learner') { if (++n === line) break; } else prev = t.transcript.trim();
  }
  const sentences = prev.split(/(?<=[.!?…])\s+/).filter(Boolean);
  return [...sentences].reverse().find((x) => x.includes('?')) ?? sentences[sentences.length - 1] ?? '';
}

/** The To work on lines shown: the prompt asks for four at most, the first replay gave five */
export const MAX_WORK = 4;

/** The To work on lines shown, the same everywhere: with a problem named and a real line, the first MAX_WORK */
function shownWork(w: WrittenSummary, count: number): WrittenSummary['work'] {
  return w.work.filter((x) => x.problem.trim() && x.lines.some((l) => l >= 1 && l <= count)).slice(0, MAX_WORK);
}

/** The summary as the card: quotes kept only when they really are in the learner's line; empty problems dropped */
export function summaryCard(w: WrittenSummary, transcript: Turn[], conversationId: string, name: string): ReviewCard {
  const said = learnerLines(transcript);
  const worked = w.worked
    .filter((x) => x.text.trim())
    .map((x) => {
      const q = x.quote.trim();
      const line = said[x.line - 1] ?? '';
      return q && line.toLowerCase().includes(q.toLowerCase()) ? { text: x.text.trim(), quote: q } : { text: x.text.trim() };
    });
  const work = shownWork(w, said.length).map((x) => ({ problem: x.problem.trim(), example: x.example.trim() }));
  return { id: `review:${conversationId}`, kind: 'review', headline: `Your talk with ${name}`, worked, work };
}

/** The corrections grouped under the summary's problems, in its order; a line goes under the first problem that names it */
export function groupFixes(w: WrittenSummary, fixes: WrittenFix[], transcript: Turn[]): Corrections {
  const said = learnerLines(transcript);
  const byLine = new Map(fixes.map((f) => [f.line, f]));
  const used = new Set<number>();
  const groups = shownWork(w, said.length).map((x) => {
    const out: Fix[] = [];
    for (const l of x.lines) {
      const f = byLine.get(l);
      if (!f || used.has(l) || !said[l - 1]) continue;
      const segs = redline(said[l - 1], f.better.trim());
      if (!keepFix(said[l - 1], segs)) continue;
      used.add(l);
      out.push({ question: questionBefore(transcript, l), segs, note: f.note.trim() });
    }
    return { problem: x.problem.trim(), fixes: out };
  });
  return { groups: groups.filter((g) => g.fixes.length) };
}

/** The lines to correct, each with every problem that names it */
export function linesToCorrect(w: WrittenSummary, count: number): { line: number; problems: string[] }[] {
  const m = new Map<number, string[]>();
  for (const x of shownWork(w, count)) for (const l of x.lines) if (l >= 1 && l <= count) m.set(l, [...(m.get(l) ?? []), x.problem.trim()]);
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([line, problems]) => ({ line, problems }));
}

// --- When it's written, and keeping it ----------------------------------------------------------------------------

/**
 * Whether to start (again) on this turn: the turn before the wind-down, the wind-down, the goodbye, or any reply that
 * ends the visit. `before` is the character's lines before this reply (lib/dialogue/ending.ts counts the same way)
 */
export function reviewMoment(before: number, done: boolean): boolean {
  return done || before >= ENDING_AT.intermediate.windDown - 1;
}

type Written = { summary: WrittenSummary; card: ReviewCard; scene: Scene };
/** `earlier`: the start this one replaced, used when this one isn't ready in time */
type Entry = { learnerId: string; lines: number; at: number; written: Promise<Written | null>; earlier?: Promise<Written | null>; corrections?: Promise<Corrections> };
const pending = new Map<string, Entry>();
const KEEP_MS = 30 * 60 * 1000;

function logOutcome(conversationId: string, outcome: string, extra: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ level: 'info', event: 'learn-review', conversationId, outcome, ...extra }));
}

/**
 * Starts the summary for this visit as it now stands, when it's one of the moments (reviewMoment), for a learner at
 * Intermediate or Advanced (Beginners are let go once their level is read). A later start with more learner lines replaces it. `transcript` ends on this reply.
 * Returns whether it started.
 */
export function startReview(p: {
  conversationId: string;
  learnerId: string;
  character: CharacterSheet;
  cityId: string;
  transcript: Turn[];
  done: boolean;
  onError: (err: unknown) => void;
}): boolean {
  if (!existsSync(join(process.cwd(), 'content', pack.id, 'prompts', 'learn-review.md'))) return false;
  const before = p.transcript.filter((t) => t.who === 'npc').length - 1;
  if (!reviewMoment(before, p.done)) return false;
  const lines = learnerLines(p.transcript).length;
  const had = pending.get(p.conversationId);
  if (had && had.lines >= lines) return false;
  const now = Date.now();
  for (const [k, v] of pending) if (now - v.at > KEEP_MS) pending.delete(k);
  const scene: Scene = { character: p.character, cityName: cities.find((c) => c.id === p.cityId)?.name ?? p.cityId, level: null, transcript: p.transcript };
  const written = (async () => {
    const r = await query<{ level: Level | null }>('SELECT level FROM learners WHERE id = $1', [p.learnerId]);
    scene.level = r.rows[0]?.level ?? null;
    // Beginners get the learn card (lib/learn-card-writer.ts): no review for them
    if (!getsReview(scene.level)) {
      if (pending.get(p.conversationId)?.at === now) pending.delete(p.conversationId);
      return null;
    }
    if (await levelUpComing(p.learnerId, scene.level)) {
      logOutcome(p.conversationId, 'level-up');
      return null;
    }
    const summary = await writeSummary(scene);
    const card = summaryCard(summary, p.transcript, p.conversationId, p.character.name);
    logOutcome(p.conversationId, 'summary', { lines, worked: card.worked.length, work: card.work.map((w) => w.problem) });
    return { summary, card, scene };
  })().catch((err) => {
    p.onError(err);
    return null;
  });
  pending.set(p.conversationId, { learnerId: p.learnerId, lines, at: now, written, ...(had && had.learnerId === p.learnerId ? { earlier: had.written } : {}) });
  return true;
}

/** Whether a review is being written for this visit, for this learner (the learn card isn't, then) */
export function reviewStarted(conversationId: string, learnerId: string): boolean {
  return pending.get(conversationId)?.learnerId === learnerId;
}

/** How long the app's ask at the goodbye waits for a summary still being written (it's started during the goodbye) */
export const WAIT_MS = 6000;

/** The summary for this visit, waiting up to WAIT_MS for one being written; logged as shown. Null when there's none, or it isn't this learner's */
export async function readyReview(conversationId: string, learnerId: string, waitMs = WAIT_MS): Promise<ReviewCard | null> {
  const found = pending.get(conversationId);
  if (!found || found.learnerId !== learnerId) return null;
  const timeout = new Promise<undefined>((r) => setTimeout(() => r(undefined), waitMs));
  let out = await Promise.race([found.written, timeout]);
  // Not ready in time: the summary started a turn earlier, if it's done (it lacks only the last lines)
  if (out === undefined && found.earlier) {
    out = await Promise.race([found.earlier, Promise.resolve(undefined)]);
    if (out) {
      found.written = found.earlier;
      logOutcome(conversationId, 'earlier');
    }
  }
  if (!out) {
    if (out === undefined) logOutcome(conversationId, 'not-ready');
    return null;
  }
  await ensureShownTable();
  await query(
    `INSERT INTO learn_cards_shown (conversation_id, learner_id, card_id, kind, card, how) VALUES ($1, $2, $3, 'review', $4, 'review')
     ON CONFLICT (conversation_id) DO NOTHING`,
    [conversationId, learnerId, out.card.id, JSON.stringify({ ...out.card, summary: out.summary, by: `learn-review@${learnReviewVersion()}` })]
  );
  return out.card;
}

/** The corrections for this visit's review, written on the first ask and kept; null when there's no review */
export async function reviewCorrections(conversationId: string, learnerId: string): Promise<Corrections | null> {
  const found = pending.get(conversationId);
  if (!found || found.learnerId !== learnerId) return null;
  const out = await found.written;
  if (!out) return null;
  found.corrections ??= (async () => {
    const said = learnerLines(out.scene.transcript);
    const lines = linesToCorrect(out.summary, said.length);
    const fixes = lines.length ? await writeCorrections(out.scene, lines) : [];
    const c = groupFixes(out.summary, fixes, out.scene.transcript);
    logOutcome(conversationId, 'corrections', { asked: lines.length, shown: c.groups.reduce((n, g) => n + g.fixes.length, 0) });
    await query(`UPDATE learn_cards_shown SET card = card || jsonb_build_object('corrections', $3::jsonb) WHERE conversation_id = $1 AND learner_id = $2`, [conversationId, learnerId, JSON.stringify(c)]);
    return c;
  })();
  try {
    return await found.corrections;
  } catch (err) {
    found.corrections = undefined;
    throw err;
  }
}
