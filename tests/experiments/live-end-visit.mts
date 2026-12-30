// How reliably does a character call end_visit? (2026-12-29, todo 10.) N characters across the cities, each run twice on a minted token, text in,
// her words from the output transcription, counted by code. Same scripted English learner lines for everyone.
//   A: the learner says goodbye at line 5, no note.     B: no goodbye; at line 5 the app's wind-down note, as in the plan for turn limits.
// COUNTRY=es-mx npx tsx --env-file-if-exists=.env.local tests/experiments/live-end-visit.mts [N characters] -> results/live-end-visit-<time>.json
import fs from 'node:fs';
import { cities } from '@/content';
import { characterForPlace } from '@/lib/characters/for-place';
import { mintLiveToken } from '@/lib/live-session';

const N = Number(process.argv[2] ?? 10);
const all = cities.flatMap((c) => c.places.map((p) => ({ c, p, person: characterForPlace(c, p) })).filter((x) => x.person));
const picked = Array.from({ length: N }, (_, i) => all[Math.floor((i * all.length) / N)]);
const LINES = ["Hi! I'd like to know what's good here.", 'That sounds great. What would you recommend?', 'Interesting! Tell me more about that.', 'Thanks, that sounds lovely.'];
const GOODBYE = 'Thank you so much, I have to go now. Goodbye!';
const NOTE = "Okay, sounds good.\n\n(Note from the app: the visit is almost over. Wrap it up now with a short, warm goodbye and invite them back for a specific reason.)";
const MAX_TURNS = 8;

type Result = { character: string; condition: 'A' | 'B'; endedAtTurn: number | null; turns: number; lastWords: string; error?: string };

async function run(person: NonNullable<(typeof all)[number]['person']>, condition: 'A' | 'B'): Promise<Result> {
  const live = await mintLiveToken(person, 0);
  const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${live.token}`);
  return new Promise((resolve) => {
    let text = '', turn = 0, endedAt: number | null = null, last = '';
    const finish = (error?: string) => { clearTimeout(t); try { ws.close(); } catch { /* closed */ } resolve({ character: person.name, condition, endedAtTurn: endedAt, turns: turn, lastWords: last.slice(0, 200), error }); };
    const t = setTimeout(() => finish('timeout'), 90_000);
    ws.addEventListener('open', () => ws.send(JSON.stringify({ setup: { model: live.model } })));
    ws.addEventListener('error', () => finish('socket error'));
    ws.addEventListener('close', () => finish());
    ws.addEventListener('message', async (ev) => {
      const m = JSON.parse(ev.data instanceof Blob ? await ev.data.text() : String(ev.data));
      if (m.setupComplete) ws.send(JSON.stringify({ realtimeInput: { text: live.firstTurn } }));
      const sc = m.serverContent;
      if (sc?.outputTranscription?.text) text += sc.outputTranscription.text;
      if (m.toolCall) { endedAt = turn + 1; ws.send(JSON.stringify({ toolResponse: { functionResponses: m.toolCall.functionCalls.map((f: { id: string; name: string }) => ({ id: f.id, name: f.name, response: { ok: true } })) } })); }
      if (sc?.turnComplete) {
        turn++; last = text.trim(); text = '';
        if (endedAt !== null) return finish();
        if (turn >= MAX_TURNS) return finish();
        // the learner's lines: turns 1-4 ordinary; at 5 the goodbye (A) or the note (B); after that, only "Okay, sure."
        const next = turn <= LINES.length ? LINES[turn - 1] : turn === LINES.length + 1 ? (condition === 'A' ? GOODBYE : NOTE) : 'Okay, sure.';
        ws.send(JSON.stringify({ realtimeInput: { text: next } }));
      }
    });
  });
}

const jobs = picked.flatMap((x) => (['A', 'B'] as const).map((cond) => ({ person: x.person!, cond })));
const results: Result[] = [];
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => { while (next < jobs.length) { const j = jobs[next++]; results.push(await run(j.person, j.cond).catch((e) => ({ character: j.person.name, condition: j.cond, endedAtTurn: null, turns: 0, lastWords: '', error: String(e) }))); } }));

const out = new URL(`./results/live-end-visit-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`, import.meta.url).pathname;
fs.writeFileSync(out, JSON.stringify(results, null, 1));
for (const c of ['A', 'B'] as const) {
  const r = results.filter((x) => x.condition === c);
  const ok = r.filter((x) => x.endedAtTurn !== null && !x.error);
  console.log(`${c}: end_visit in ${ok.length} of ${r.length}; turns it was called on: ${ok.map((x) => x.endedAtTurn).sort().join(',')}; errors: ${r.filter((x) => x.error).length}`);
}
console.log(out);
