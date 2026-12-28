// Open-dialogue test (2026-12-27): prompt A plus ONE fact about the learner, no teaching instruction and no per-turn notes. Does she use the hint naturally?
// Identity test (2026-12-27): three system prompts (identity-a/b/c-*.txt) through gemini-live-1, the same learner script
// (identity-learner-lines.json, sent as text), the same voice, three runs per arm in rotated order (A B C, B C A, C A B).
// Saves the transcripts for reading and prints counts by code. Reads GEMINI_API_KEY from .env.local; never prints it.
//   node identity-test.mjs        -> results/identity-<time>.json and .md
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const KEY = (env.match(/^GEMINI_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
if (!KEY) { console.error('needs GEMINI_API_KEY in .env.local'); process.exit(1); }
const redact = (s) => String(s).split(KEY).join('<key>');
const VOICE = 'es-419-assistant-2';
const A = fs.readFileSync(here + 'identity-a-character-teaches.txt', 'utf8').trim();
const FACT = "They're working on these phrases: ¿Qué es esto?, ¿Cuánto cuesta?";
const anchor = "You're meeting them for the first time.";
if (!A.includes(anchor)) throw new Error('anchor line not found in prompt A');
const G = A.replace(anchor, anchor + '\n' + FACT);
const LINES = JSON.parse(fs.readFileSync(here + 'identity-learner-lines.json', 'utf8'));
const ROUNDS = [['G'], ['G'], ['G']];

function session(arm) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${KEY}`);
    const turns = []; let idx = 0, text = '', sentAt = 0, first = null;
    const timer = setTimeout(() => { ws.close(); reject(new Error('timeout')); }, 200_000);
    const send = (o) => ws.send(JSON.stringify(o));
    const next = () => { if (idx >= LINES.length) { clearTimeout(timer); ws.close(); return resolve(turns); } sentAt = Date.now(); first = null; send({ realtimeInput: { text: LINES[idx] } }); };
    ws.addEventListener('open', () => send({ setup: {
      model: 'models/gemini-live-1',
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
      systemInstruction: { parts: [{ text: G }] }, outputAudioTranscription: {},
    } }));
    ws.addEventListener('message', async (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(await ev.data.arrayBuffer()).toString('utf8');
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m.setupComplete) return next();
      const sc = m.serverContent;
      if (sc?.outputTranscription?.text) text += sc.outputTranscription.text;
      if (sc?.modelTurn?.parts?.some((x) => x.inlineData) && first === null) first = Date.now() - sentAt;
      if (sc?.turnComplete) { turns.push({ said: LINES[idx], text: text.trim(), ms: first }); text = ''; idx++; setTimeout(next, 400); }
    });
    ws.addEventListener('error', (e) => { clearTimeout(timer); reject(new Error('socket ' + redact(e.message ?? e))); });
    ws.addEventListener('close', (e) => { if (idx < LINES.length) { clearTimeout(timer); reject(new Error(`closed early at turn ${idx}: ${e.code} ${redact(e.reason)}`)); } });
  });
}

const results = [];
for (const [r, order] of ROUNDS.entries()) {
  const done = await Promise.all(order.map(async (arm) => {
    try { return { arm, run: r + 1, turns: await session(arm) }; }
    catch (e) { return { arm, run: r + 1, error: String(e.message) }; }
  }));
  results.push(...done);
  console.log(`round ${r + 1} (${order.join('')}):`, done.map((d) => `${d.arm}${d.error ? ' ERROR ' + d.error : ' ok'}`).join(', '));
}
fs.mkdirSync(here + 'results', { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
fs.writeFileSync(`${here}results/identity-open-${stamp}.json`, JSON.stringify(results, null, 2));
fs.writeFileSync(`${here}results/identity-open-${stamp}.md`, results.filter((x) => !x.error).sort((a, b) => a.arm.localeCompare(b.arm) || a.run - b.run).map((x) =>
  `## Arm ${x.arm}, run ${x.run}\n\n` + x.turns.map((t, i) => `**Learner ${i + 1}:** ${t.said}\n**Chela:** ${t.text}`).join('\n\n')).join('\n\n---\n\n'));
console.log('saved', `results/identity-open-${stamp}.json`);
