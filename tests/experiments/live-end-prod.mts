// The ending on Live with production's exact notes (dialogue.md Wind down at the learner's 7th reply, Close at the 8th; lib/dialogue/ending.ts), 2026-12-29.
// The notes attach to the learner's line in parentheses, as live-open-test.mjs did; no words of mine. Text in, her transcript out, end_visit counted by code.
// Half size on purpose (Josh): N characters, one run each. COUNTRY=es-mx npx tsx --env-file-if-exists=.env.local tests/experiments/live-end-prod.mts [N]
import fs from 'node:fs';
import { cities } from '@/content';
import { characterForPlace } from '@/lib/characters/for-place';
import { mintLiveToken } from '@/lib/live-session';

const N = Number(process.argv[2] ?? 5);
const dlg = fs.readFileSync(new URL('../../content/es-mx/prompts/dialogue.md', import.meta.url).pathname, 'utf8');
const note = (h: string) => dlg.match(new RegExp(`## ${h}\\n\\n\`\`\`\\n([\\s\\S]*?)\\n\`\`\``))![1].trim();
const WIND_DOWN = note('Wind down'), CLOSE = note('Close');
const all = cities.flatMap((c) => c.places.map((p) => characterForPlace(c, p)).filter(Boolean));
const people = Array.from({ length: N }, (_, i) => all[Math.floor((i * all.length) / N) + 1]!);
const LINES = ["Hi! I'd like to know what's good here.", 'That sounds great. What would you recommend?', 'Interesting! Tell me more about that.', 'Thanks, that sounds lovely.', 'Do many people come by in the mornings?', "That's nice to hear.", 'Okay, I see.', 'Sure, sounds good.'];

async function run(person: NonNullable<(typeof all)[number]>) {
  const live = await mintLiveToken(person, 0);
  const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${live.token}`);
  return new Promise<{ name: string; endedAt: number | null; turns: string[]; timedOut: boolean }>((resolve) => {
    let text = '', turn = 0, endedAt: number | null = null, timedOut = false; const turns: string[] = []; const t0 = Date.now();
    const finish = () => { clearTimeout(t); try { ws.close(); } catch { /* closed */ } resolve({ name: person.name, endedAt, turns, timedOut }); };
    const t = setTimeout(() => { timedOut = true; finish(); }, 180_000);
    ws.addEventListener('open', () => ws.send(JSON.stringify({ setup: { model: live.model } })));
    ws.addEventListener('close', finish);
    ws.addEventListener('message', async (ev) => {
      const m = JSON.parse(ev.data instanceof Blob ? await ev.data.text() : String(ev.data));
      if (m.setupComplete) ws.send(JSON.stringify({ realtimeInput: { text: live.firstTurn } }));
      const sc = m.serverContent;
      if (sc?.outputTranscription?.text) text += sc.outputTranscription.text;
      if (m.toolCall) { endedAt = turn + 1; ws.send(JSON.stringify({ toolResponse: { functionResponses: m.toolCall.functionCalls.map((f: { id: string; name: string }) => ({ id: f.id, name: f.name, response: { ok: true } })) } })); }
      if (sc?.turnComplete) {
        turn++; turns.push(text.trim()); text = ''; console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${person.name}: turn ${turn} done${endedAt ? ' (end_visit)' : ''}`);
        if (endedAt !== null || turn >= 10) return finish();
        // reply n answers the learner's line n; her turn 1 is the opener, so her turn n+1 answers line n
        const n = turn;
        const said = LINES[n - 1] ?? 'Okay.';
        ws.send(JSON.stringify({ realtimeInput: { text: n === 7 ? `${said}\n\n(${WIND_DOWN})` : n === 8 ? `${said}\n\n(${CLOSE})` : said } }));
      }
    });
  });
}
const results = await Promise.all(people.map((p) => run(p)));
for (const r of results) {
  console.log(`\n=== ${r.name}: end_visit on her turn ${r.timedOut ? 'TIMED OUT' : (r.endedAt ?? 'never')} (of ${r.turns.length})`);
  console.log(`  turn 8 (answers the 7th reply, with Wind down): ${r.turns[7] ?? '-'}`);
  console.log(`  turn 9 (answers the 8th reply, with Close): ${r.turns[8] ?? '-'}`);
}
console.log(`\nend_visit fired in ${results.filter((r) => r.endedAt).length} of ${results.length}; on turns ${results.map((r) => r.endedAt ?? '-').join(',')}`);
