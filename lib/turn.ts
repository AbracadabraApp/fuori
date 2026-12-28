/**
 * One conversation turn: build the prompt, call Claude, validate { it, en }.
 * Used by /api/turn and by tests/conversations, so tests exercise the real path.
 */

import { fixMojibake } from '@/lib/mojibake';
import { z } from 'zod';
import { anthropic, TURN_MODEL, logUsage, replyText, finalWithDeadline } from '@/lib/claude';
import { turnOutputJsonSchema, turnOutputWithAnswersJsonSchema, turnOutputWithDoneJsonSchema, turnOutputWithGlossesJsonSchema, withChips } from '@/lib/prompts/turn-output-schema';
import { buildTurnPrompt, type RememberedLearner } from '@/lib/prompts/build-turn-prompt';
import type { CharacterSheet, Gender, Turn } from '@/lib/types';
import type { Laps } from '@/lib/timing';
import { lineWhenWritten } from '@/lib/voice/early-voice';

export const TurnOutputSchema = z.object({
  line: z.string().describe('What the character says, in the language the person is learning'),
  en: z.string().describe('English translation of the reply'),
  done: z.boolean().optional(),
  /** They asked for help or said it's hard (D12): saved with the turn; later turns carry the Help asked note */
  hard: z.boolean().optional(),
  /** The answers to say back (Beginner 2, cluster 1): only when asked for with `answers` */
  answers: z.array(z.object({ text: z.string(), en: z.string() })).optional(),
  /** Words in the line they couldn't get from English or earlier in the visit, with a short English (Intermediate 13): only when asked for with `glosses` */
  glosses: z.array(z.object({ text: z.string(), en: z.string() })).optional(),
  /** Beginner word chips (hidden switch): only when asked for with `chips` */
  chips: z.array(z.object({ text: z.string(), word: z.string(), en: z.string() })).optional(),
});

export type TurnReply = z.infer<typeof TurnOutputSchema>;

export async function runTurn(params: {
  character: CharacterSheet;
  transcript: Turn[];
  learnerSaid?: string;
  /** What this character remembers about the learner, if they've met */
  memory?: RememberedLearner;
  /** Whether the learner is a woman or a man, when known (learners.addressed_as) */
  addressedAs?: Gender;
  /** Magda's system prompt and first turn instead of the character prompt */
  system?: string;
  firstTurn?: string;
  /** Experimental level block (tests and the level trial; see buildTurnPrompt) */
  level?: string;
  levelAt?: 'system' | 'last';
  /** A lesson's brief (lib/lesson.ts, the speaking mode), added after the character prompt */
  brief?: string;
  /** The `{level}` and `{scaffolding}` lines of an open prompt file (see buildTurnPrompt) */
  levelText?: string;
  scaffoldingText?: string;
  /** A prompt file with character.md's blocks to play instead of it (Intermediate 13; see buildTurnPrompt) */
  promptFile?: string;
  /** Records Claude's first token and token counts (the speed work) */
  laps?: Laps;
  /** Called with the reply written so far, on every streamed chunk (/v1/turn's LineWatcher) */
  onText?: (snapshot: string) => void;
  /** False once part of this reply was sent on: then a stall fails instead of retrying (lib/claude.ts) */
  canRetry?: () => boolean;
  /** An ordinary conversation: the reply also says whether it ends here (they said goodbye) */
  withDone?: boolean;
  /** Beginner 2, cluster 1: the reply also lists the answers to say back (with done; the brief says what to give) */
  answers?: boolean;
  /** Intermediate 13: the reply also lists the glosses for its line (with done and hard) */
  glosses?: boolean;
  /** Beginner word chips (hidden switch): the reply also lists up to two words of the line, with their dictionary form and English */
  chips?: boolean;
  /** The learner's level, for character.md's {learning} line (build-turn-prompt) */
  learnerLevel?: string;
  /** A note about this turn, in brackets at the end of the newest message (Beginner 2's setup line; see buildTurnPrompt) */
  note?: string;
  /** dialogue.md's Help asked note, after the learner asked for help earlier in the visit (D12); said before the note */
  help?: string;
  /** The day it is (tests replay visits on different days); defaults to now */
  now?: Date;
}): Promise<TurnReply> {
  const prompt = buildTurnPrompt({ ...params, note: [params.help, params.note].filter(Boolean).join(' ') || undefined });

  // Streamed only to time the first token; the reply is still read whole
  const started = performance.now();
  const { laps, onText } = params;
  // A deadline and one retry (lib/claude.ts): a stalled reply hung the scene
  const response = await finalWithDeadline(() => {
  const stream = anthropic.messages.stream({
    model: TURN_MODEL,
    // Caps the cost of a turn someone tries to stretch (docs/12-native-app.md). Was 2048, then 800; 800 failed
    // 2 of 810 replies, since thinking counts toward it (round 16, 2026-10-18: largest seen 847, none over 1200)
    max_tokens: 1200,
    temperature: 1.0,
    // No thinking before the reply: it was most of the wait (prompt 2026-10-18b changelog).
    // This model turns thinking off with between_tools, not disabled. TURN_THINKING=on brings it back.
    ...(process.env.TURN_THINKING === 'on' ? {} : { thinking: { type: 'between_tools' as const } }),
    system: prompt.system,
    messages: prompt.messages,
    output_config: {
      format: { type: 'json_schema', schema: params.chips ? withChips(params.answers ? turnOutputWithAnswersJsonSchema : turnOutputWithDoneJsonSchema) : params.answers ? turnOutputWithAnswersJsonSchema : params.glosses ? turnOutputWithGlossesJsonSchema : params.withDone ? turnOutputWithDoneJsonSchema : turnOutputJsonSchema },
    },
  });
  if (laps) stream.once('text', () => laps.mark('claudeFirstToken', performance.now() - started));
  if (onText) {
    let lineAt = 0;
    stream.on('text', (_delta, snapshot) => {
      if (!lineAt && lineWhenWritten(snapshot) !== undefined) {
        lineAt = performance.now() - started;
        laps?.mark('claudeLine', lineAt);
      }
      onText(fixMojibake(snapshot));
    });
  }
  return stream;
  }, undefined, undefined, { canRetry: params.canRetry });
  if (laps) {
    laps.facts.model = response.model;
    laps.facts.inputTokens = response.usage.input_tokens;
    laps.facts.outputTokens = response.usage.output_tokens;
    laps.facts.thought = response.content.some((b) => b.type === 'thinking' || b.type === 'redacted_thinking') ? 'yes' : 'no';
  }

  logUsage('turn', response);
  // Cut off mid-JSON: say so, rather than "invalid JSON"
  if (response.stop_reason === 'max_tokens') {
    throw new Error(`Reply hit max_tokens (${response.usage.output_tokens} tokens)`);
  }

  const text = replyText(response);

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    console.error('Failed to parse Claude response as JSON:', text);
    throw new Error('Claude returned invalid JSON');
  }

  return TurnOutputSchema.parse(parsed);
}
