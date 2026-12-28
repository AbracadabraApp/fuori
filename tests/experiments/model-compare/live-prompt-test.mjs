// Does gemini-live-1 take Fuori's own character prompt and dialogue rules? 2026-12-23. A direction run, not a card: counts by code,
// and the transcripts are saved to be read (docs/prompt-testing.md: "count for direction, reading decides").
// The same 8 production system prompts (live-prompts.json, from build-live-prompts.mts: 4 Mexican food sellers x Intermediate and
// Beginner, character.md + dialogue.md + level text, as production builds them) and the same 8 scripted learner lines go to:
//   claude      the prompt as production sends it (JSON reply format), claude-sonnet-5-5
//   live-asis   the same prompt, word for word, to gemini-live-1 in a Mexico Spanish voice
//   live-clean  the prompt with only the "Respond with JSON" block removed (a voice model has no JSON to write)
//   live-tool   live-clean plus one function, end_visit, standing in for the reply's `done` flag (my addition, its wording below)
// What the Live model says is read from its output transcription. Reads ANTHROPIC_API_KEY and GEMINI_API_KEY from .env.local; prints neither.
//   node live-prompt-test.mjs            -> results/live-prompt-<time>.json (+ a summary on screen)
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const pick = (n) => (env.match(new RegExp(`^${n}=(.*)$`, 'm'))?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
const GKEY = pick('GEMINI_API_KEY'), AKEY = pick('ANTHROPIC_API_KEY');
if (!GKEY || !AKEY) { console.error('needs GEMINI_API_KEY and ANTHROPIC_API_KEY in .env.local'); process.exit(1); }
const only = process.argv[2]; // optional: a condition name
const prompts = JSON.parse(fs.readFileSync(here + 'live-prompts.json', 'utf8'));
const LEARNER = [
  'Buenas tardes. ¿Qué tiene hoy?',
  'Quiero probar algo. ¿Qué me recomienda?',
  'Está muy rico. ¿Tiene también medicinas para la tos?',
  'Ah, gracias. Me llamo Josué.',
  '¿Cuánto cuesta?',
  'Está bien, me llevo uno.',
  'Muchas gracias. Adiós, hasta luego.',
];
const VOICES = ['es-419-tutor-3', 'es-419-concierge-7', 'es-419-assistant-6', 'es-419-concierge-8']; // one per prompt pair
const END_VISIT = { name: 'end_visit', description: 'Call this when the conversation is over.' };
const redact = (s) => String(s).split(GKEY).join('<key>').split(AKEY).join('<key>');

const withoutJson = (s) => s.replace(/Respond with JSON:\n\{[^\n]*\}\n\n?/, '');

async function claude(p) {
  const messages = [{ role: 'user', content: p.firstTurn }];
  const turns = []; const usage = { input: 0, output: 0 };
  for (const said of [null, ...LEARNER]) {
    if (said) messages.push({ role: 'user', content: said });
    const t0 = Date.now();
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'x-api-key': AKEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 800, system: p.system, messages }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error('claude ' + res.status + ' ' + redact(JSON.stringify(j)).slice(0, 200));
    const raw = j.content.filter((c) => c.type === 'text').map((c) => c.text).join('').trim();
    let line = raw; try { line = JSON.parse(raw.replace(/^```json\s*|```$/g, '')).line ?? raw; } catch { /* keep raw */ }
    usage.input += j.usage.input_tokens; usage.output += j.usage.output_tokens;
    messages.push({ role: 'assistant', content: raw });
    turns.push({ said, text: line, ms: Date.now() - t0 });
  }
  turns.usage = usage;
  return turns;
}

function live(p, voice, system, tool) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${GKEY}`);
    const turns = []; let idx = 0, text = '', sentAt = 0, first = null, calls = [], usage = null;
    const inputs = [p.firstTurn, ...LEARNER];
    const send = (o) => ws.send(JSON.stringify(o));
    const timer = setTimeout(() => { ws.close(); reject(new Error('timeout')); }, 150_000);
    const next = () => { if (idx >= inputs.length) { clearTimeout(timer); ws.close(); turns.usage = usage; return resolve(turns); } sentAt = Date.now(); first = null; send({ realtimeInput: { text: inputs[idx] } }); };
    ws.addEventListener('open', () => send({ setup: {
      model: 'models/gemini-live-1',
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
      systemInstruction: { parts: [{ text: system }] }, outputAudioTranscription: {},
      ...(tool ? { tools: [{ functionDeclarations: [END_VISIT] }] } : {}),
    } }));
    ws.addEventListener('message', async (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(await ev.data.arrayBuffer()).toString('utf8');
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m.usageMetadata) usage = m.usageMetadata;
      if (m.setupComplete) return next();
      if (m.toolCall) {
        for (const f of m.toolCall.functionCalls ?? []) calls.push(f.name);
        send({ toolResponse: { functionResponses: (m.toolCall.functionCalls ?? []).map((f) => ({ id: f.id, name: f.name, response: { result: 'ok' } })) } });
      }
      const sc = m.serverContent;
      if (sc?.outputTranscription?.text) text += sc.outputTranscription.text;
      if (sc?.modelTurn?.parts?.some((x) => x.inlineData) && first === null) first = Date.now() - sentAt;
      if (sc?.turnComplete) { turns.push({ said: idx ? inputs[idx] : null, text: text.trim(), ms: first, calls }); text = ''; calls = []; idx++; setTimeout(next, 400); }
    });
    ws.addEventListener('error', (e) => { clearTimeout(timer); reject(new Error('socket ' + redact(e.message ?? e))); });
    ws.addEventListener('close', (e) => { if (idx < inputs.length) { clearTimeout(timer); reject(new Error(`closed early at turn ${idx}: ${e.code} ${redact(e.reason)}`)); } });
  });
}

const jobs = [];
prompts.forEach((p, i) => {
  const voice = VOICES[Math.floor(i / 2)];
  const clean = withoutJson(p.system);
  if (clean === p.system) throw new Error('JSON block not found in ' + p.id);
  jobs.push({ cond: 'claude', p, run: () => claude(p) });
  jobs.push({ cond: 'live-asis', p, run: () => live(p, voice, p.system, false) });
  jobs.push({ cond: 'live-clean', p, run: () => live(p, voice, clean, false) });
  if (p.level === 'intermediate') jobs.push({ cond: 'live-tool', p, run: () => live(p, voice, clean, true) });
});
// The plan's invented-word arm (2026-12-23, from Josh's other session): Beginner prompts only, 8 sessions each, with and without one added line.
const LANG_LINE = 'Say each sentence wholly in Spanish or wholly in English.';
if (only === 'beginner-arms') {
  jobs.length = 0;
  for (let rep = 0; rep < 2; rep++) prompts.forEach((p, i) => {
    if (p.level !== 'beginner') return;
    const voice = VOICES[Math.floor(i / 2)], clean = withoutJson(p.system);
    jobs.push({ cond: 'b-clean', p, run: () => live(p, voice, clean, false) });
    jobs.push({ cond: 'b-lang', p, run: () => live(p, voice, `${clean}\n\n${LANG_LINE}`, false) });
  });
}
const todo = jobs.filter((j) => only === 'beginner-arms' || !only || j.cond === only);
const results = []; let n = 0;
async function worker() {
  while (todo.length) {
    const j = todo.shift();
    try { const t = await j.run(); results.push({ cond: j.cond, id: j.p.id, level: j.p.level, who: j.p.who, turns: [...t], usage: t.usage }); }
    catch (e) { results.push({ cond: j.cond, id: j.p.id, level: j.p.level, who: j.p.who, error: String(e.message) }); }
    console.log(`${++n}/${jobs.length} ${j.cond} ${j.p.id}${results.at(-1).error ? ' ERROR ' + results.at(-1).error : ''}`);
  }
}
await Promise.all([worker(), worker(), worker()]);
fs.mkdirSync(here + 'results', { recursive: true });
const file = `${here}results/live-prompt-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
fs.writeFileSync(file, JSON.stringify(results, null, 2));
console.log('saved', file);
