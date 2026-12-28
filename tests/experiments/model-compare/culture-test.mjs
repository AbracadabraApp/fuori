// Culture test (2026-12-28): the live Intermediate 13 prompt (header-only place; Tree 13's "particular things with their names" talk), three characters,
// three fresh visits each, the same scripted Spanish learner, memory off. Arms:
//   live         gemini-live-1, the prompt with the format line and the glosses paragraph removed
//   claude-same  claude-sonnet-5-5, the identical stripped prompt, plain-text answers
//   claude-prod  claude-sonnet-5-5, the full prompt as production sends it (JSON reply; only the line is kept)
// Rerun 2026-12-28 (arg `claude-only`): the first claude-prod arm came back as tool-call markup or empty (16 of 63 replies) and claude-same had one empty reply, so both Claude arms
// are rerun with thinking off (as production) and production's structured JSON reply; the Live arm of the first run is kept and merged.
// Not matched: each model's default temperature and thinking; Live has a voice. Reads GEMINI_API_KEY, ANTHROPIC_API_KEY from .env.local; prints neither.
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const pick = (n) => (env.match(new RegExp(`^${n}=(.*)$`, 'm'))?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
const GKEY = pick('GEMINI_API_KEY'), AKEY = pick('ANTHROPIC_API_KEY');
const redact = (s) => String(s).split(GKEY).join('<key>').split(AKEY).join('<key>');
const prompts = JSON.parse(fs.readFileSync(here + 'culture-prompts.json', 'utf8'));
const LINES = ['Someone approaches.', 'Buenas tardes. ¿Qué es lo que más se vende aquí?', '¿Y cómo lo preparan?', '¿Qué se come aquí en esta época del año?', '¿Qué me recomienda ver por aquí cerca?', 'Cuénteme algo de su trabajo.', 'Muchas gracias. Hasta luego.'];
const VOICE = { 'chela-chapulines': 'es-419-assistant-2', 'tere-fonda': 'es-419-tutor-3', 'efren-panadero': 'es-419-concierge-7' };
const strip = (s) => s.replace(/\nYour line is printed on their screen[^\n]*\n/, '\n').replace(/Respond with JSON:\n\{[^\n]*\}\n\n?/, '');
for (const p of prompts) { p.stripped = strip(p.system); if (p.stripped === p.system || p.stripped.includes('Respond with JSON') || p.stripped.includes('glosses')) throw new Error('strip failed for ' + p.id); }

const REPLY = { type: 'object', properties: { line: { type: 'string' }, en: { type: 'string' }, glosses: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, en: { type: 'string' } }, required: ['text', 'en'], additionalProperties: false } } }, required: ['line', 'en', 'glosses'], additionalProperties: false };
async function claude(system, jsonReply) {
  const messages = []; const turns = [];
  for (const said of LINES) {
    messages.push({ role: 'user', content: said });
    const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': AKEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 1500, thinking: { type: 'between_tools' }, system, messages, ...(jsonReply ? { output_config: { format: { type: 'json_schema', schema: REPLY } } } : {}) }) });
    const j = await res.json(); if (!res.ok) throw new Error('claude ' + res.status + redact(JSON.stringify(j)).slice(0, 150));
    const raw = j.content.filter((c) => c.type === 'text').map((c) => c.text).join('').trim();
    let line = raw;
    if (jsonReply) { try { line = JSON.parse(raw).line; } catch { throw new Error('claude-prod reply was not JSON: ' + raw.slice(0, 80)); } }
    if (!line.trim()) throw new Error('empty reply');
    messages.push({ role: 'assistant', content: raw }); turns.push({ said, text: line });
  }
  return turns;
}
function live(p) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${GKEY}`);
    const turns = []; let idx = 0, text = ''; const timer = setTimeout(() => { ws.close(); reject(new Error('timeout')); }, 200000);
    const send = (o) => ws.send(JSON.stringify(o));
    const next = () => { if (idx >= LINES.length) { clearTimeout(timer); ws.close(); return resolve(turns); } send({ realtimeInput: { text: LINES[idx] } }); };
    ws.addEventListener('open', () => send({ setup: { model: 'models/gemini-live-1', generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE[p.id] } } } }, systemInstruction: { parts: [{ text: p.stripped }] }, outputAudioTranscription: {} } }));
    ws.addEventListener('message', async (ev) => { const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(await ev.data.arrayBuffer()).toString('utf8'); let m; try { m = JSON.parse(raw); } catch { return; }
      if (m.setupComplete) return next(); const sc = m.serverContent; if (sc?.outputTranscription?.text) text += sc.outputTranscription.text;
      if (sc?.turnComplete) { turns.push({ said: LINES[idx], text: text.trim() }); text = ''; idx++; setTimeout(next, 400); } });
    ws.addEventListener('error', (e) => { clearTimeout(timer); reject(new Error('socket ' + redact(e.message ?? e))); });
    ws.addEventListener('close', (e) => { if (idx < LINES.length) { clearTimeout(timer); reject(new Error(`closed early at ${idx}: ${e.code}`)); } });
  });
}
const run = { live: (p) => live(p), 'claude-same': (p) => claude(p.stripped, false), 'claude-prod': (p) => claude(p.system, true) };
const only = process.argv[2] === 'claude-only';
const jobs = []; for (const p of prompts) for (let v = 1; v <= 3; v++) for (const arm of Object.keys(run)) if (!only || arm.startsWith('claude')) jobs.push({ arm, p, v });
const results = []; let n = 0; const total = jobs.length;
async function worker() { while (jobs.length) { const j = jobs.shift(); try { results.push({ arm: j.arm, id: j.p.id, who: j.p.who.split(',')[0], visit: j.v, turns: await run[j.arm](j.p) }); } catch (e) { results.push({ arm: j.arm, id: j.p.id, who: j.p.who.split(',')[0], visit: j.v, error: String(e.message) }); } console.log(`${++n}/${total}`, j.arm, j.p.id, j.v, results.at(-1).error ?? 'ok'); } }
await Promise.all([worker(), worker(), worker()]);
fs.mkdirSync(here + 'results', { recursive: true });
const f = `${here}results/culture-${only ? 'claude-' : ''}${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`; fs.writeFileSync(f, JSON.stringify(results, null, 2)); console.log('saved', f);
