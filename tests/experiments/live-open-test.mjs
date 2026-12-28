// The open Beginner prompt (open-0.md, Level 0) on gemini-live-1, in text through the transcription (2026-12-28). The same six characters
// as open-visits.mts; the learner is a model (Claude) playing someone with no Spanish, its lines sent as realtimeInput.text. Reads what the
// Live model says from its output transcription. For reading, not a verdict. Keys from .env.local (printed nowhere).
//   node live-open-test.mjs [turns]   -> results/live-open-<time>.json and .md
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../.env.local', 'utf8');
const pick = (n) => (env.match(new RegExp(`^${n}=(.*)$`, 'm'))?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
const GKEY = pick('GEMINI_API_KEY'), AKEY = pick('ANTHROPIC_API_KEY');
if (!GKEY || !AKEY) { console.error('needs GEMINI_API_KEY and ANTHROPIC_API_KEY in .env.local'); process.exit(1); }
const TURNS = Number(process.argv[2] || 9);
// The app's ending notes (lib/dialogue/ending.ts, Beginner: wind-down answers the learner's 7th reply, close the 8th), read from dialogue.md
const dlg = fs.readFileSync(here + '../../content/es-mx/prompts/dialogue.md', 'utf8');
const note = (h) => dlg.match(new RegExp('## ' + h + '\\n\\n```\\n([\\s\\S]*?)\\n```'))[1].trim();
const WIND_DOWN = note('Wind down'), CLOSE = note('Close');
const prompts = JSON.parse(fs.readFileSync(here + 'live-open-prompts.json', 'utf8'));
const VOICES = ['es-419-tutor-3', 'es-419-concierge-7', 'es-419-assistant-6', 'es-419-concierge-8', 'es-419-tutor-3', 'es-419-concierge-7'];
const LEARNER = `You play an adult who speaks no Spanish and has stopped to talk with a person. Reply in English, one or two short sentences, as a real person would: react to what they said and say what you'd naturally say next. If the conversation has run its course, say goodbye. Reply with only what you say.`;
// The Live stand-in for the reply's `done` flag: one function, worded as in the 2026-12-24 test (live-prompt-test.mjs). Mine, not source.
const END_VISIT = { name: 'end_visit', description: 'Call this when the conversation is over.' };
const redact = (s) => String(s).split(GKEY).join('<key>').split(AKEY).join('<key>');

async function learnerLine(turns) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'x-api-key': AKEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 2000, system: LEARNER,
      messages: [{ role: 'user', content: `Conversation so far:\n${turns.map((t) => `${t.who === 'npc' ? 'Them' : 'You'}: ${t.text}`).join('\n')}\n\nWhat do you say next?` }] }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error('claude ' + res.status + ' ' + redact(JSON.stringify(j)).slice(0, 200));
  return j.content.filter((c) => c.type === 'text').map((c) => c.text).join('').trim();
}

function live(p, voice) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${GKEY}`);
    const turns = []; let text = '', n = 0, ended = false;
    const send = (o) => ws.send(JSON.stringify(o));
    const timer = setTimeout(() => { ws.close(); reject(new Error('timeout')); }, 240_000);
    ws.addEventListener('open', () => send({ setup: {
      model: 'models/gemini-live-1',
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
      systemInstruction: { parts: [{ text: p.system }] }, outputAudioTranscription: {},
      tools: [{ functionDeclarations: [END_VISIT] }],
    } }));
    ws.addEventListener('message', async (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(await ev.data.arrayBuffer()).toString('utf8');
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m.setupComplete) return send({ realtimeInput: { text: p.firstTurn } });
      if (m.toolCall) {
        const calls = m.toolCall.functionCalls ?? [];
        if (calls.some((f) => f.name === 'end_visit')) ended = true;
        send({ toolResponse: { functionResponses: calls.map((f) => ({ id: f.id, name: f.name, response: { result: 'ok' } })) } });
      }
      const sc = m.serverContent;
      if (sc?.outputTranscription?.text) text += sc.outputTranscription.text;
      if (sc?.turnComplete) {
        turns.push({ who: 'npc', text: text.trim(), ...(ended ? { endVisit: true } : {}) }); text = ''; n++;
        if (ended || n >= TURNS) { clearTimeout(timer); ws.close(); return resolve(turns); }
        try { const said = await learnerLine(turns); turns.push({ who: 'learner', text: said }); const ending = n === 7 ? WIND_DOWN : n === 8 ? CLOSE : ''; send({ realtimeInput: { text: ending ? `${said}\n\n(${ending})` : said } }); }
        catch (e) { clearTimeout(timer); ws.close(); reject(e); }
      }
    });
    ws.addEventListener('error', (e) => { clearTimeout(timer); reject(new Error('socket ' + redact(e.message ?? e))); });
    ws.addEventListener('close', (e) => { if (n < TURNS && !ended) { clearTimeout(timer); reject(new Error(`closed early at turn ${n}: ${e.code} ${redact(e.reason)}`)); } });
  });
}

const results = []; const todo = prompts.map((p, i) => ({ p, voice: VOICES[i % VOICES.length] }));
async function worker() {
  while (todo.length) {
    const { p, voice } = todo.shift();
    try { results.push({ id: p.id, family: p.family, who: p.who, voice, turns: await live(p, voice) }); }
    catch (e) { results.push({ id: p.id, family: p.family, who: p.who, voice, error: String(e.message) }); }
    console.log(`${results.length}/${prompts.length} ${p.id}${results.at(-1).error ? ' ERROR ' + results.at(-1).error : ''}`);
  }
}
await Promise.all([worker(), worker(), worker()]);
fs.mkdirSync(here + 'results', { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
fs.writeFileSync(`${here}results/live-open-${stamp}.json`, JSON.stringify(results, null, 2));
fs.writeFileSync(`${here}results/live-open-${stamp}.md`, results.map((r) => `## ${r.family}: ${r.who} (${r.voice})\n\n${r.error ? 'ERROR ' + r.error : r.turns.map((t) => `**${t.who === 'npc' ? 'Character' : 'Learner'}:** ${t.text}${t.endVisit ? '  [called end_visit]' : ''}`).join('\n\n')}`).join('\n\n---\n\n'));
console.log('saved results/live-open-' + stamp);
