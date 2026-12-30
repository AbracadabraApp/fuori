// Can the ending live in the starting prompt instead of notes mid-visit? (2026-12-29, Josh: "can live take the end prompt at the beginning prompt?")
// The same Live prompt plus one paragraph at its end: production's Wind down and Close (dialogue.md, exact) tied to the learner's 7th and 8th replies.
// No notes during the visit; scripted English learner lines as text. Counts the turn end_visit fires on (expected 8 for the wind-down, 9 at the latest).
//   COUNTRY=es-mx npx tsx --env-file-if-exists=.env.local tests/experiments/live-end-inprompt.mts [N]
import fs from 'node:fs';
import { cities } from '@/content';
import { characterForPlace } from '@/lib/characters/for-place';
import { liveSetup, LIVE_FIRST_TURN } from '@/lib/live-session';

const N = Number(process.argv[2] ?? 4);
const dlg = fs.readFileSync(new URL('../../content/es-mx/prompts/dialogue.md', import.meta.url).pathname, 'utf8');
const note = (h: string) => dlg.match(new RegExp(`## ${h}\\n\\n\`\`\`\\n([\\s\\S]*?)\\n\`\`\``))![1].trim();
const ENDING = `\n\nCount their replies to you. When you answer their 7th reply: ${note('Wind down')} When you answer their 8th reply: ${note('Close')}`;
const all = cities.flatMap((c) => c.places.map((p) => characterForPlace(c, p)).filter(Boolean));
const people = Array.from({ length: N }, (_, i) => all[Math.floor((i * all.length) / N) + 1]!);
const LINES = ["Hi! I'd like to know what's good here.", 'That sounds great. What would you recommend?', 'Interesting! Tell me more about that.', 'Thanks, that sounds lovely.', 'Do many people come by in the mornings?', "That's nice to hear.", 'Okay, I see.', 'Sure, sounds good.'];
const key = process.env.GEMINI_API_KEY!;

async function token(person: NonNullable<(typeof all)[number]>) {
  const setup = liveSetup(person, 0) as { systemInstruction: { parts: { text: string }[] } };
  setup.systemInstruction.parts[0].text += ENDING;
  const now = Date.now();
  const res = await fetch('https://generativelanguage.googleapis.com/v1alpha/auth_tokens', { method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ uses: 1, expireTime: new Date(now + 30 * 60_000).toISOString(), newSessionExpireTime: new Date(now + 60_000).toISOString(), bidiGenerateContentSetup: setup }) });
  const j = (await res.json()) as { name?: string };
  return { token: j.name!, model: (setup as unknown as { model: string }).model };
}

async function run(person: NonNullable<(typeof all)[number]>) {
  const live = await token(person);
  const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${live.token}`);
  return new Promise<{ name: string; endedAt: number | null; turns: string[] }>((resolve) => {
    let text = '', turn = 0, endedAt: number | null = null; const turns: string[] = [];
    const finish = () => { clearTimeout(t); try { ws.close(); } catch { /* closed */ } resolve({ name: person.name, endedAt, turns }); };
    const t = setTimeout(finish, 180_000);
    ws.addEventListener('open', () => ws.send(JSON.stringify({ setup: { model: live.model } })));
    ws.addEventListener('close', finish);
    ws.addEventListener('message', async (ev) => {
      const m = JSON.parse(ev.data instanceof Blob ? await ev.data.text() : String(ev.data));
      if (m.setupComplete) ws.send(JSON.stringify({ realtimeInput: { text: LIVE_FIRST_TURN } }));
      const sc = m.serverContent;
      if (sc?.outputTranscription?.text) text += sc.outputTranscription.text;
      if (m.toolCall) { endedAt = turn + 1; ws.send(JSON.stringify({ toolResponse: { functionResponses: m.toolCall.functionCalls.map((f: { id: string; name: string }) => ({ id: f.id, name: f.name, response: { ok: true } })) } })); }
      if (sc?.turnComplete) {
        turn++; turns.push(text.trim()); text = '';
        if (endedAt !== null || turn >= 12) return finish();
        ws.send(JSON.stringify({ realtimeInput: { text: LINES[turn - 1] ?? 'Okay.' } }));
      }
    });
  });
}
const results = await Promise.all(people.map((p) => run(p)));
for (const r of results) console.log(`${r.name}: end_visit on her turn ${r.endedAt ?? 'never'} (of ${r.turns.length}); wind-down turn: ${(r.turns[7] ?? '-').slice(0, 200)}`);
console.log(`end_visit on turns ${results.map((r) => r.endedAt ?? '-').join(',')} (turn 8 answers their 7th reply)`);
process.exit(0);
