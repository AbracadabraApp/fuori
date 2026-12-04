/**
 * The daily budget: what each learner, and the whole game, may spend in a day
 * on Claude, the voice and speech to text (Josh, 2026-12-03, for the App
 * Store: "free to play - with limits on our server side"; docs/12-native-app.md
 * → Cost protection). The in-memory ceilings in lib/rate-limit.ts stop a
 * runaway device and reset on every deploy; this is kept in Postgres
 * (usage_daily, one row per day, country and learner) and survives them.
 *
 * Spending is counted where the money goes, not in each route: logUsage
 * (lib/claude.ts), the ElevenLabs provider and /v1/transcribe call spend(),
 * and the learner comes from the request (withLearner runs its handler inside
 * asLearner). Work with no learner around it (a script) isn't counted.
 *
 * A day's spending puts a learner at one of four levels:
 *   ok      under every limit
 *   voice   /v1/speak answers quota, so the app uses the phone's own voice
 *   visits  no new visit, Learn page or lesson starts; a visit under way goes on
 *   stop    nothing that spends
 * The whole game reaching its ceiling puts everyone at "visits". Learners in
 * BUDGET_EXEMPT (comma-separated ids, the family) are always "ok", but their
 * spending still counts toward the game's day.
 *
 * Josh's limits are in time (2026-12-03: "30 min per person / 5 hrs day total"), so the row also counts minutes
 * played: a minute counts when something was spent in it. BUDGET_MINUTES is a learner's day (reaching it is
 * "visits": the visit under way goes on, no new one starts) and BUDGET_GAME_MINUTES the whole game's.
 *
 * Dollars are estimates from the prices below, enough to hold a ceiling; the
 * invoices are the truth. The row keeps the raw counts beside them.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { country } from '@/content';
import { query } from '@/lib/db';

export type BudgetLevel = 'ok' | 'voice' | 'visits' | 'stop';
const RANK: Record<BudgetLevel, number> = { ok: 0, voice: 1, visits: 2, stop: 3 };
export const atLeast = (level: BudgetLevel, floor: BudgetLevel): boolean => RANK[level] >= RANK[floor];

export interface Limits {
  /** A learner's day, in dollars: past this the phone's voice takes over */
  voice: number;
  /** …past this no new visit starts */
  visits: number;
  /** …past this nothing spends */
  stop: number;
  /** The whole game's day, both countries */
  game: number;
  /** A learner's day in minutes played: past this no new visit starts */
  minutes: number;
  /** The whole game's day in minutes played */
  gameMinutes: number;
}

const dollars = (name: string, env: Record<string, string | undefined>): number => {
  const n = Number(env[name]);
  return env[name] && Number.isFinite(n) && n >= 0 ? n : Infinity;
};

/** The limits are Josh's to choose and none is chosen yet: one that isn't set doesn't limit, and the counting runs regardless */
export function limits(env: Record<string, string | undefined> = process.env): Limits {
  return {
    voice: dollars('BUDGET_VOICE_USD', env),
    visits: dollars('BUDGET_VISITS_USD', env),
    stop: dollars('BUDGET_STOP_USD', env),
    game: dollars('BUDGET_GAME_USD', env),
    minutes: dollars('BUDGET_MINUTES', env),
    gameMinutes: dollars('BUDGET_GAME_MINUTES', env),
  };
}

export function exempt(env: string | undefined = process.env.BUDGET_EXEMPT): Set<string> {
  return new Set((env ?? '').split(',').map((s) => s.trim()).filter(Boolean));
}

/** Where a day's spending puts a learner (pure: tests/check-budget.ts) */
export function levelFor(p: { learnerUsd: number; gameUsd: number; learnerMinutes?: number; gameMinutes?: number; limits: Limits; exempt: boolean }): BudgetLevel {
  if (p.exempt) return 'ok';
  if (p.learnerUsd >= p.limits.stop) return 'stop';
  if (p.learnerUsd >= p.limits.visits || p.gameUsd >= p.limits.game) return 'visits';
  if ((p.learnerMinutes ?? 0) >= p.limits.minutes || (p.gameMinutes ?? 0) >= p.limits.gameMinutes) return 'visits';
  if (p.learnerUsd >= p.limits.voice) return 'voice';
  return 'ok';
}

// Estimated prices. Claude: dollars per million tokens by model family; a cache read is a tenth of input, a cache
// write a quarter more. The voice: dollars per thousand characters. Speech to text: per recording (a turn is seconds).
const CLAUDE_PER_MTOK: Array<[RegExp, { input: number; output: number }]> = [
  [/haiku/, { input: 1, output: 5 }],
  [/opus/, { input: 5, output: 25 }],
  [/./, { input: 3, output: 15 }],
];
const VOICE_PER_1K_CHARS = 0.1;
const PER_RECORDING = 0.0002;

export interface Spend {
  claude?: { model: string; inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number };
  voiceChars?: number;
  recordings?: number;
}

export function costUsd(s: Spend): number {
  let usd = 0;
  if (s.claude) {
    const price = CLAUDE_PER_MTOK.find(([family]) => family.test(s.claude!.model))![1];
    usd += ((s.claude.inputTokens + s.claude.cacheReadTokens * 0.1 + s.claude.cacheWriteTokens * 1.25) * price.input + s.claude.outputTokens * price.output) / 1e6;
  }
  usd += ((s.voiceChars ?? 0) / 1000) * VOICE_PER_1K_CHARS;
  usd += (s.recordings ?? 0) * PER_RECORDING;
  return usd;
}

const who = new AsyncLocalStorage<string>();

/** Run a request's work as this learner, so what it spends is counted against them */
export function asLearner<T>(learnerId: string, work: () => Promise<T>): Promise<T> {
  return who.run(learnerId, work);
}

const today = (now = new Date()): string => now.toISOString().slice(0, 10);

let tableReady: Promise<void> | undefined;
function ensureTable(): Promise<void> {
  tableReady ??= query(`CREATE TABLE IF NOT EXISTS usage_daily (
    day                 date NOT NULL,
    country             text NOT NULL,
    learner_id          uuid NOT NULL,
    claude_calls        int NOT NULL DEFAULT 0,
    input_tokens        bigint NOT NULL DEFAULT 0,
    output_tokens       bigint NOT NULL DEFAULT 0,
    cache_read_tokens   bigint NOT NULL DEFAULT 0,
    cache_write_tokens  bigint NOT NULL DEFAULT 0,
    voice_chars         bigint NOT NULL DEFAULT 0,
    recordings          int NOT NULL DEFAULT 0,
    usd                 double precision NOT NULL DEFAULT 0,
    PRIMARY KEY (day, country, learner_id)
  )`)
    .then(() => query('ALTER TABLE usage_daily ADD COLUMN IF NOT EXISTS minutes int NOT NULL DEFAULT 0'))
    .then(
    () => undefined,
    (err) => {
      tableReady = undefined;
      throw err;
    }
  );
  return tableReady;
}

// This server's copy of each learner's day (one instance per country, so it is the whole of it), read from the table
// the first time a learner is seen that day and kept in step by spend()
/** `minute` is the last minute something was spent in (not kept across a restart, so one minute may count twice) */
type Held = { usd: number; minutes: number; minute?: number };
const mine = new Map<string, Promise<Held>>();
let mineDay = '';

function dayOf(learnerId: string): Promise<Held> {
  const day = today();
  if (day !== mineDay) {
    mine.clear();
    mineDay = day;
    game = undefined;
  }
  let held = mine.get(learnerId);
  if (!held) {
    held = ensureTable()
      .then(() => query<{ usd: number; minutes: number }>('SELECT usd, minutes FROM usage_daily WHERE day = $1 AND country = $2 AND learner_id = $3', [day, country, learnerId]))
      .then((r) => ({ usd: Number(r.rows[0]?.usd ?? 0), minutes: Number(r.rows[0]?.minutes ?? 0) }));
    held.catch(() => mine.delete(learnerId));
    mine.set(learnerId, held);
  }
  return held;
}

// The game's day is both countries' rows, so it is read from the table, at most every half minute
const GAME_FRESH_MS = 30_000;
let game: { at: number; usd: Promise<{ usd: number; minutes: number }> } | undefined;

function gameDay(): Promise<{ usd: number; minutes: number }> {
  if (!game || Date.now() - game.at > GAME_FRESH_MS) {
    const usd = ensureTable()
      .then(() => query<{ usd: number | null; minutes: number | null }>('SELECT sum(usd) AS usd, sum(minutes) AS minutes FROM usage_daily WHERE day = $1', [today()]))
      .then((r) => ({ usd: Number(r.rows[0]?.usd ?? 0), minutes: Number(r.rows[0]?.minutes ?? 0) }));
    usd.catch(() => { game = undefined; });
    game = { at: Date.now(), usd };
  }
  return game.usd;
}

/** Where this learner stands today */
export async function budgetLevel(learnerId: string): Promise<BudgetLevel> {
  if (exempt().has(learnerId)) return 'ok';
  const [learner, all] = await Promise.all([dayOf(learnerId), gameDay()]);
  return levelFor({ learnerUsd: learner.usd, gameUsd: all.usd, learnerMinutes: learner.minutes, gameMinutes: all.minutes, limits: limits(), exempt: false });
}

/**
 * Count something just spent against the learner whose request this is. The row is written without the caller
 * waiting; a failed write is logged with what was lost, and this server's own copy still has it until it restarts.
 */
export function spend(s: Spend): void {
  const learnerId = who.getStore();
  if (learnerId) void record(learnerId, s);
}

/** spend(), awaitable (tests); never rejects */
export function record(learnerId: string, s: Spend, now = new Date()): Promise<void> {
  const usd = costUsd(s);
  const day = today();
  const c = s.claude;
  return dayOf(learnerId)
    .then((held) => {
      held.usd += usd;
      const minute = Math.floor(now.getTime() / 60_000);
      const played = held.minute === minute ? 0 : 1;
      held.minute = minute;
      held.minutes += played;
      return query(
        `INSERT INTO usage_daily (day, country, learner_id, claude_calls, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, voice_chars, recordings, usd, minutes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (day, country, learner_id) DO UPDATE SET
           claude_calls = usage_daily.claude_calls + EXCLUDED.claude_calls,
           input_tokens = usage_daily.input_tokens + EXCLUDED.input_tokens,
           output_tokens = usage_daily.output_tokens + EXCLUDED.output_tokens,
           cache_read_tokens = usage_daily.cache_read_tokens + EXCLUDED.cache_read_tokens,
           cache_write_tokens = usage_daily.cache_write_tokens + EXCLUDED.cache_write_tokens,
           voice_chars = usage_daily.voice_chars + EXCLUDED.voice_chars,
           recordings = usage_daily.recordings + EXCLUDED.recordings,
           usd = usage_daily.usd + EXCLUDED.usd,
           minutes = usage_daily.minutes + EXCLUDED.minutes`,
        [day, country, learnerId, c ? 1 : 0, c?.inputTokens ?? 0, c?.outputTokens ?? 0, c?.cacheReadTokens ?? 0, c?.cacheWriteTokens ?? 0, s.voiceChars ?? 0, s.recordings ?? 0, usd, played]
      );
    })
    .then(
      () => undefined,
      (err) => {
        console.error(JSON.stringify({ level: 'error', event: 'budget-not-saved', learnerId, usd, error: err instanceof Error ? err.message : String(err) }));
      }
    );
}

/** Tests: forget what this server holds, so the next look reads the table */
export function forgetBudget(): void {
  mine.clear();
  game = undefined;
}
