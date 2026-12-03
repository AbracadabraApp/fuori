// The daily budget (lib/budget.ts; Josh, 2026-12-03, for the App Store: "free to play - with limits on our server
// side"): where a day's spending puts a learner, what a call costs, and, with a database, that spending made inside
// a learner's request lands in usage_daily and turns the learner away once a limit is set.
import { randomUUID } from 'node:crypto';
import { asLearner, budgetLevel, costUsd, exempt, forgetBudget, levelFor, limits, record, spend } from '@/lib/budget';
import { logUsage } from '@/lib/claude';

const problems: string[] = [];
const check = (ok: boolean, msg: string) => { if (!ok) problems.push(msg); };

// No number set, no limit
const none = limits({});
check(levelFor({ learnerUsd: 1e6, gameUsd: 1e6, limits: none, exempt: false }) === 'ok', 'with no limit set nobody is limited');
check(limits({ BUDGET_VOICE_USD: 'abc', BUDGET_STOP_USD: '-1' }).voice === Infinity && limits({ BUDGET_STOP_USD: '-1' }).stop === Infinity, 'a limit that is not a number is no limit');

const l = limits({ BUDGET_VOICE_USD: '1', BUDGET_VISITS_USD: '2', BUDGET_STOP_USD: '4', BUDGET_GAME_USD: '20' });
const at = (learnerUsd: number, gameUsd = 0, ex = false) => levelFor({ learnerUsd, gameUsd, limits: l, exempt: ex });
check(at(0.99) === 'ok' && at(1) === 'voice' && at(2) === 'visits' && at(4) === 'stop', 'a learner moves ok → voice → visits → stop as the day adds up');
check(at(0, 20) === 'visits' && at(1.5, 20) === 'visits' && at(5, 20) === 'stop', 'the game at its ceiling stops new visits for everyone, and a learner past stop stays stopped');
check(at(100, 100, true) === 'ok', 'an exempt learner is never limited');
check(exempt(' a, b ,,').size === 2 && exempt(undefined).size === 0, 'BUDGET_EXEMPT is a comma-separated list');

// A character turn's size on the turn model: a few cents at most, and cache reads cost a tenth of input
const turn = costUsd({ claude: { model: 'claude-sonnet-5-5', inputTokens: 1000, outputTokens: 200, cacheReadTokens: 10000, cacheWriteTokens: 0 } });
check(Math.abs(turn - (1000 * 3 + 10000 * 0.3 + 200 * 15) / 1e6) < 1e-9, `a Claude call's cost is wrong: ${turn}`);
check(costUsd({ claude: { model: 'claude-haiku-5-5', inputTokens: 1e6, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 } }) === 1, 'the small model has its own price');
check(Math.abs(costUsd({ voiceChars: 1000, recordings: 1 }) - 0.1002) < 1e-9, 'voice characters and recordings cost');

async function withDatabase() {
  const { query, getPool } = await import('@/lib/db');
  const learner = randomUUID();
  const other = randomUUID();
  const mine = async () => (await query<{ claude_calls: number; voice_chars: string; recordings: number; usd: number }>('SELECT * FROM usage_daily WHERE learner_id = $1', [learner])).rows;
  const env = { ...process.env };
  try {
    // Outside a learner's request nothing is counted
    logUsage('budget-test', { model: 'claude-sonnet-5-5', usage: { input_tokens: 1000, output_tokens: 1000 } });
    // Inside one, logUsage (every Claude call) and spend() land on that learner's row, also after an await
    await asLearner(learner, async () => {
      await new Promise((r) => setTimeout(r, 5));
      const quiet = console.log;
      console.log = () => {};
      logUsage('budget-test', { model: 'claude-sonnet-5-5', usage: { input_tokens: 1000, output_tokens: 1000 } });
      console.log = quiet;
      spend({ voiceChars: 500 });
    });
    await record(learner, { recordings: 2 });
    const rows = await mine();
    check(rows.length === 1, `one row per learner and day, got ${rows.length}`);
    const row = rows[0];
    check(row?.claude_calls === 1 && Number(row.voice_chars) === 500 && row.recordings === 2, `the row's counts are wrong: ${JSON.stringify(row)}`);
    const expected = 0.018 + 0.05 + 0.0004;
    check(Math.abs(Number(row?.usd) - expected) < 1e-6, `the row's dollars should be ${expected}, got ${row?.usd}`);

    // Limits: read from the table after a restart (forgetBudget), the learner over, another learner not
    process.env.BUDGET_VOICE_USD = '0.05';
    process.env.BUDGET_VISITS_USD = '10';
    delete process.env.BUDGET_STOP_USD;
    delete process.env.BUDGET_GAME_USD;
    delete process.env.BUDGET_EXEMPT;
    forgetBudget();
    check((await budgetLevel(learner)) === 'voice', 'past the voice limit the learner is at "voice"');
    check((await budgetLevel(other)) === 'ok', 'another learner is not limited by this one');
    process.env.BUDGET_EXEMPT = learner;
    check((await budgetLevel(learner)) === 'ok', 'an exempt learner is ok');
    delete process.env.BUDGET_EXEMPT;
    // The game's ceiling counts everyone's spending
    process.env.BUDGET_GAME_USD = '0.01';
    forgetBudget();
    check((await budgetLevel(other)) === 'visits', 'the game past its ceiling puts every learner at "visits"');
  } finally {
    process.env = env;
    await query('DELETE FROM usage_daily WHERE learner_id = ANY($1)', [[learner, other]]);
    await getPool().end();
  }
}

async function main() {
  const db = !!process.env.DATABASE_URL;
  if (db) await withDatabase();
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log(`OK: daily budget${db ? ', with the database' : ' (no DATABASE_URL: the table was not checked)'}`);
}
main().catch((err) => { console.error(err); process.exit(1); });
