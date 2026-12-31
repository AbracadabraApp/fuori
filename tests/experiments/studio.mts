// Fuori studio: paste a prompt, edit it in place, talk to it, switch model. A page on this computer only.
//
//   npm run studio            then open the address it prints
//   STUDIO_DRY=1 npm run studio   made-up replies, no paid calls (for checking the page)
//
// What it does (Josh, 2026-12-31: "Cut paste prompt. Edit in place. Run on model. It's fast."):
//   - The prompt box is the whole system prompt, exactly as sent. Nothing is added to it.
//   - Claude: the prompt is read fresh on every line, so an edit takes effect on the next thing you type.
//   - Gemini Live: a conversation locks its prompt when it starts (as in the app), so an edit starts a new
//     conversation. It runs in text here: you type, and her line is the transcript of what she would say aloud.
//   - Nothing is saved: the page holds the conversation until you start a new one.
//
// Next round (Josh): saving each conversation with its prompt and model; menus for people; a voice picker.
// Until then, `smart-visit.mts --show-prompt` prints a person's prompt to paste.
// It listens on 127.0.0.1 only and is never deployed (tests/ is not shipped, and proxy.ts serves no such page).
import http from 'node:http';
import { anthropic, TURN_MODEL, noThinkingFor, logUsage, replyText } from '@/lib/claude';
import { LIVE_MODEL, LIVE_FIRST_TURN } from '@/lib/live-session';
import { liveVoiceFor } from '@/content';

const PORT = Number(process.env.STUDIO_PORT || 3200);
const DRY = process.env.STUDIO_DRY === '1';
const VOICE = process.env.STUDIO_VOICE || liveVoiceFor('studio', 'm', 35, '');

type Line = { who: 'you' | 'her'; text: string; ms?: number };
type Talk = { model: 'claude' | 'live'; lines: Line[]; live?: LiveSession };

const talks = new Map<string, Talk>();

// ---- Claude: the whole conversation is sent each time, with the prompt as it stands now
async function claudeLine(system: string, lines: Line[]): Promise<string> {
  if (DRY) return `Dry Claude reply ${lines.filter((l) => l.who === 'you').length}.`;
  const r = await anthropic.messages.create({
    model: TURN_MODEL, max_tokens: 800, ...noThinkingFor(TURN_MODEL),
    system,
    messages: lines.map((l) => ({ role: l.who === 'you' ? 'user' as const : 'assistant' as const, content: l.text })),
  } as Parameters<typeof anthropic.messages.create>[0]);
  logUsage('studio', r as Parameters<typeof logUsage>[1]);
  return replyText(r as Parameters<typeof replyText>[0]).trim();
}

// ---- Gemini Live in text: one socket per conversation, its prompt locked at the start
type LiveSession = { system: string; say: (text: string) => Promise<string>; close: () => void };

async function openLive(system: string): Promise<LiveSession> {
  if (DRY) { let n = 0; return { system, say: async () => `Dry Live reply ${++n}.`, close: () => {} }; }
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  if (!VOICE) throw new Error('No Live voice for this country: run with COUNTRY=es-mx, or set STUDIO_VOICE');
  const now = Date.now();
  const setup = {
    model: LIVE_MODEL,
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
    systemInstruction: { parts: [{ text: system }] },
    outputAudioTranscription: {},
  };
  const res = await fetch('https://generativelanguage.googleapis.com/v1alpha/auth_tokens', {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ uses: 1, expireTime: new Date(now + 30 * 60_000).toISOString(), newSessionExpireTime: new Date(now + 60_000).toISOString(), bidiGenerateContentSetup: setup }),
  });
  const json = (await res.json().catch(() => ({}))) as { name?: string; error?: { message?: string } };
  if (!res.ok || !json.name) throw new Error(`Gemini token request failed (${res.status}): ${json.error?.message ?? 'no token'}`);
  const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${json.name}`);
  let text = '';
  let waiting: { resolve: (s: string) => void; reject: (e: Error) => void; timer: NodeJS.Timeout } | undefined;
  const settle = (err?: string) => {
    const w = waiting; waiting = undefined;
    if (!w) return;
    clearTimeout(w.timer);
    if (err) w.reject(new Error(err)); else w.resolve(text.trim());
    text = '';
  };
  const ready = new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Live did not start in 20 s')), 20_000);
    ws.addEventListener('open', () => ws.send(JSON.stringify({ setup: { model: LIVE_MODEL } })));
    ws.addEventListener('error', () => { clearTimeout(t); reject(new Error('Live socket error')); settle('Live socket error'); });
    ws.addEventListener('close', () => settle('Live closed the conversation: start a new one'));
    ws.addEventListener('message', async (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(await (ev.data as Blob).arrayBuffer()).toString('utf8');
      const m = JSON.parse(raw);
      if (m.setupComplete) { clearTimeout(t); resolve(); }
      const sc = m.serverContent;
      if (sc?.outputTranscription?.text) text += sc.outputTranscription.text;
      if (sc?.turnComplete) settle();
    });
  });
  await ready;
  return {
    system,
    say: (said) => new Promise<string>((resolve, reject) => {
      if (waiting) return reject(new Error('She is still answering'));
      waiting = { resolve, reject, timer: setTimeout(() => settle('No reply from Live in 45 s'), 45_000) };
      ws.send(JSON.stringify({ realtimeInput: { text: said } }));
    }),
    close: () => { try { ws.close(); } catch { /* closed */ } },
  };
}

async function turn(body: { id: string; model: 'claude' | 'live'; system: string; said: string }): Promise<{ text: string; ms: number }> {
  const system = body.system;
  if (!system.trim()) throw new Error('The prompt is empty');
  if (!body.said.trim()) throw new Error('Nothing to say');
  if (body.model !== 'claude' && body.model !== 'live') throw new Error('model: claude or live');
  let t = talks.get(body.id);
  // Live locks its prompt, and the two models can't share a conversation: either change starts a new one under the same page
  if (t && (t.model !== body.model || (t.model === 'live' && t.live && t.live.system !== system))) {
    t.live?.close();
    talks.delete(body.id);
    t = undefined;
  }
  if (!t) {
    t = { model: body.model, lines: [] };
    talks.set(body.id, t);
  }
  t.lines.push({ who: 'you', text: body.said });
  const started = Date.now();
  let text: string;
  try {
    if (t.model === 'claude') text = await claudeLine(system, t.lines);
    else { t.live ??= await openLive(system); text = await t.live.say(body.said); }
  } catch (e) {
    t.lines.pop();
    if (t.model === 'live') { t.live?.close(); t.live = undefined; }
    throw e;
  }
  const ms = Date.now() - started;
  t.lines.push({ who: 'her', text, ms });
  return { text, ms };
}

const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fuori studio</title>
<style>
  :root { color-scheme: light dark; --line: #8884; --you: #2a6; --her: #c63; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 15px/1.45 system-ui, sans-serif; height: 100vh; display: grid; grid-template-rows: auto 1fr; }
  header { display: flex; gap: 12px; align-items: center; padding: 8px 12px; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
  header b { margin-right: 8px; }
  main { display: grid; grid-template-columns: 1fr 1fr; min-height: 0; }
  @media (max-width: 800px) { main { grid-template-columns: 1fr; grid-template-rows: 40vh 1fr; } }
  textarea#prompt { width: 100%; height: 100%; border: 0; border-right: 1px solid var(--line); padding: 12px; resize: none; font: 13px/1.5 ui-monospace, Menlo, monospace; background: transparent; color: inherit; outline: none; }
  #right { display: grid; grid-template-rows: 1fr auto; min-height: 0; }
  #log { overflow: auto; padding: 12px; }
  .l { margin: 0 0 10px; white-space: pre-wrap; }
  .l b { font-weight: 600; }
  .you b { color: var(--you); } .her b { color: var(--her); }
  .note { opacity: .6; font-size: 13px; margin: 0 0 10px; }
  .err { color: #c22; }
  form { display: flex; gap: 8px; padding: 10px 12px; border-top: 1px solid var(--line); }
  input#say { flex: 1; padding: 9px 10px; font: inherit; border: 1px solid var(--line); border-radius: 6px; background: transparent; color: inherit; }
  button, select { font: inherit; padding: 7px 12px; border: 1px solid var(--line); border-radius: 6px; background: transparent; color: inherit; cursor: pointer; }
  button:disabled { opacity: .5; cursor: default; }
  #status { opacity: .6; font-size: 13px; margin-left: auto; }
</style></head><body>
<header>
  <b>Fuori studio</b>
  <label>Model <select id="model"><option value="claude">Claude (__CLAUDE__)</option><option value="live">Gemini Live, in text (__LIVE__)</option></select></label>
  <button id="new" type="button">New conversation</button>
  <button id="approach" type="button" title="What the app sends to open a Live visit">Send “__FIRST__”</button>
  <span id="status"></span>
</header>
<main>
  <textarea id="prompt" spellcheck="false" placeholder="Paste the system prompt here. It is sent exactly as written."></textarea>
  <div id="right">
    <div id="log"></div>
    <form id="f"><input id="say" autocomplete="off" placeholder="Say something…" autofocus><button id="send">Send</button></form>
  </div>
</main>
<script>
const $ = (id) => document.getElementById(id);
const prompt = $('prompt'), log = $('log'), say = $('say'), model = $('model'), status = $('status');
let page = String(Date.now()) + Math.random().toString(36).slice(2), busy = false, started = false, sent = '';
try { prompt.value = localStorage.getItem('studio-prompt') || ''; model.value = localStorage.getItem('studio-model') || 'claude'; } catch {}
const keep = () => { try { localStorage.setItem('studio-prompt', prompt.value); localStorage.setItem('studio-model', model.value); } catch {} };
function add(cls, who, text) { const p = document.createElement('p'); p.className = cls; if (who) { const b = document.createElement('b'); b.textContent = who + ': '; p.appendChild(b); } p.appendChild(document.createTextNode(text)); log.appendChild(p); log.scrollTop = log.scrollHeight; return p; }
function fresh(why) { page = String(Date.now()) + Math.random().toString(36).slice(2); started = false; log.textContent = ''; if (why) add('note', '', why); status.textContent = ''; say.focus(); }
prompt.addEventListener('input', () => { keep(); if (started && prompt.value !== sent) status.textContent = model.value === 'live' ? 'Prompt edited: Live will start a new conversation on your next line' : 'Prompt edited: Claude uses it from your next line'; });
model.addEventListener('change', () => { keep(); if (started) fresh('Model changed: new conversation.'); });
$('new').addEventListener('click', () => fresh(''));
async function send(text) {
  if (busy || !text.trim()) return;
  busy = true; $('send').disabled = true;
  const system = prompt.value;
  if (started && model.value === 'live' && system !== sent) { log.textContent = ''; add('note', '', 'Prompt changed: new conversation.'); }
  add('l you', 'You', text);
  const wait = add('note', '', '…');
  try {
    const r = await fetch('/turn', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: page, model: model.value, system, said: text }) });
    const j = await r.json();
    wait.remove();
    if (!r.ok) { add('note err', '', j.error || 'Failed'); }
    else { add('l her', 'Her', j.text); started = true; sent = system; status.textContent = (j.ms / 1000).toFixed(1) + ' s'; }
  } catch (e) { wait.remove(); add('note err', '', String(e)); }
  busy = false; $('send').disabled = false; say.focus();
}
$('f').addEventListener('submit', (e) => { e.preventDefault(); const t = say.value; say.value = ''; send(t); });
$('approach').addEventListener('click', () => send(__FIRSTJSON__));
</script></body></html>`;

const page = PAGE.replaceAll('__CLAUDE__', TURN_MODEL).replaceAll('__LIVE__', LIVE_MODEL.replace(/^models\//, '')).replaceAll('__FIRSTJSON__', JSON.stringify(LIVE_FIRST_TURN)).replaceAll('__FIRST__', LIVE_FIRST_TURN);

const server = http.createServer(async (req, res) => {
  const json = (code: number, body: unknown) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); };
  try {
    if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(page); return; }
    if (req.method === 'POST' && req.url === '/turn') {
      // Only this page may ask: a page on another site, open in the same browser, must not be able to spend the keys
      const origin = req.headers.origin;
      if (origin && origin !== `http://127.0.0.1:${PORT}` && origin !== `http://localhost:${PORT}`) return json(403, { error: 'Not from the studio page' });
      if (!(req.headers['content-type'] ?? '').includes('application/json')) return json(415, { error: 'JSON only' });
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 400_000) return json(413, { error: 'Too long' }); }
      const body = JSON.parse(raw) as { id?: unknown; model?: unknown; system?: unknown; said?: unknown };
      if (typeof body.id !== 'string' || typeof body.system !== 'string' || typeof body.said !== 'string' || typeof body.model !== 'string') return json(400, { error: 'id, model, system and said are needed' });
      return json(200, await turn(body as Parameters<typeof turn>[0]));
    }
    json(404, { error: 'Not found' });
  } catch (e) {
    json(500, { error: e instanceof Error ? e.message : String(e) });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Fuori studio${DRY ? ' (dry: made-up replies, no paid calls)' : ''}: open http://127.0.0.1:${PORT}`);
  console.log(`Claude: ${TURN_MODEL}. Gemini Live: ${LIVE_MODEL}${VOICE ? '' : ' (no voice for this country: Live needs COUNTRY=es-mx or STUDIO_VOICE)'}.`);
});
