// Fuori studio: paste a prompt, edit it in place, talk to it, switch model. A page on this computer only.
//
//   npm run studio            then open the address it prints
//   STUDIO_DRY=1 npm run studio   made-up replies, no paid calls (for checking the page)
//
// What it does (Josh, 2026-12-31: "Cut paste prompt. Edit in place. Run on model. It's fast."):
//   - The prompt box is the whole system prompt, exactly as sent. Nothing is added to it.
//   - Claude: the prompt is read fresh on every line, so an edit takes effect on the next thing you type.
//   - Gemini Live: a conversation locks its prompt when it starts (as in the app), so an edit starts a new
//     conversation. Typed, her line is the transcript of what she would say aloud.
//   - Talk (Gemini Live only): the page opens the microphone and speaks with her as the phone does: it gets a
//     one-use token from this server and connects to Gemini Live itself. Both sides are written out as they are
//     said, and typing still works during it. Use headphones, or she hears herself.
//   - Load lists the named prompts in tests/experiments/studio-prompts/, so a prompt has a name and Copy says which
//     one ran (and whether it was edited after loading).
//   - Nothing is saved: the page holds the conversation until you start a new one.
//
// Next round (Josh): saving each conversation with its prompt and model; menus for people; a voice picker;
// Claude by voice (the app's chain: transcribe, Claude, speak).
// Until then, `smart-visit.mts --show-prompt` prints a person's prompt to paste.
// It listens on 127.0.0.1 only and is never deployed (tests/ is not shipped, and proxy.ts serves no such page).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { anthropic, TURN_MODEL, noThinkingFor, logUsage, replyText } from '@/lib/claude';
import { LIVE_MODEL, LIVE_FIRST_TURN } from '@/lib/live-session';
import { liveVoiceFor } from '@/content';

const PORT = Number(process.env.STUDIO_PORT || 3200);
// 127.0.0.1 keeps it to this computer; STUDIO_HOST=0.0.0.0 lets a phone on the same Wi-Fi open it (anyone on that Wi-Fi can then spend the keys)
const HOST = process.env.STUDIO_HOST || '127.0.0.1';
const DRY = process.env.STUDIO_DRY === '1';
/** Named prompts to load, one .txt file each (tests/experiments/studio-prompts/README.md); read each time the menu asks, so a git pull is enough */
const PROMPTS = path.join(process.cwd(), 'tests/experiments/studio-prompts');
const prompts = () => (fs.existsSync(PROMPTS) ? fs.readdirSync(PROMPTS) : []).filter((f) => f.endsWith('.txt')).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map((f) => ({ name: f.replace(/\.txt$/, ''), text: fs.readFileSync(path.join(PROMPTS, f), 'utf8').trim() }));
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

/** A one-use token that carries the whole setup: her prompt, her voice, and transcripts of both sides (as lib/live-session.ts mints for the app, without end_visit) */
async function mintLive(system: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  if (!VOICE) throw new Error('No Live voice for this country: run with COUNTRY=es-mx, or set STUDIO_VOICE');
  const now = Date.now();
  const setup = {
    model: LIVE_MODEL,
    generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
    systemInstruction: { parts: [{ text: system }] },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
  };
  const res = await fetch('https://generativelanguage.googleapis.com/v1alpha/auth_tokens', {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ uses: 1, expireTime: new Date(now + 30 * 60_000).toISOString(), newSessionExpireTime: new Date(now + 60_000).toISOString(), bidiGenerateContentSetup: setup }),
  });
  const json = (await res.json().catch(() => ({}))) as { name?: string; error?: { message?: string } };
  if (!res.ok || !json.name) throw new Error(`Gemini token request failed (${res.status}): ${json.error?.message ?? 'no token'}`);
  return json.name;
}

async function openLive(system: string): Promise<LiveSession> {
  if (DRY) { let n = 0; return { system, say: async () => `Dry Live reply ${++n}.`, close: () => {} }; }
  const token = await mintLive(system);
  const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${token}`);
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
  #log { overflow: auto; padding: 12px; user-select: text; -webkit-user-select: text; }
  .l { margin: 0 0 10px; white-space: pre-wrap; }
  .l b { font-weight: 600; }
  .you b { color: var(--you); } .her b { color: var(--her); }
  .note { opacity: .6; font-size: 13px; margin: 0 0 10px; }
  .err { color: #c22; }
  form { display: flex; gap: 8px; padding: 10px 12px; border-top: 1px solid var(--line); }
  input#say { flex: 1; padding: 9px 10px; font: inherit; border: 1px solid var(--line); border-radius: 6px; background: transparent; color: inherit; }
  button, select { font: inherit; padding: 7px 12px; border: 1px solid var(--line); border-radius: 6px; background: transparent; color: inherit; cursor: pointer; }
  button:disabled { opacity: .5; cursor: default; }
  button.on { background: #c22; color: #fff; border-color: #c22; }
  #status { opacity: .6; font-size: 13px; margin-left: auto; }
</style></head><body>
<header>
  <b>Fuori studio</b>
  <label>Model <select id="model"><option value="claude">Claude (__CLAUDE__)</option><option value="live">Gemini Live (__LIVE__)</option></select></label>
  <select id="load" title="Named prompts from tests/experiments/studio-prompts/"><option value="">Load a prompt…</option></select>
  <span id="named" style="font-size:13px;opacity:.7"></span>
  <button id="new" type="button">New conversation</button>
  <button id="approach" type="button" title="What the app sends to open a Live visit">Send “__FIRST__”</button>
  <button id="talk" type="button" title="Speak with her through the microphone (Gemini Live)">Talk</button>
  <button id="copy" type="button" title="Copy the model, the prompt and the conversation, to paste somewhere else">Copy</button>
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
let loaded = null;
try { loaded = JSON.parse(localStorage.getItem('studio-loaded') || 'null'); } catch {}
const keep = () => { try { localStorage.setItem('studio-prompt', prompt.value); localStorage.setItem('studio-model', model.value); localStorage.setItem('studio-loaded', JSON.stringify(loaded)); } catch {} };
// Which named prompt is in the box, and whether it has been changed since it was loaded
const nameNow = () => !loaded ? 'not from a file' : loaded.name + (prompt.value.trim() === loaded.text ? '' : ' (edited)');
const showName = () => { $('named').textContent = loaded ? nameNow() : ''; };
async function fillLoad() {
  try {
    const list = await (await fetch('/prompts')).json(), sel = $('load');
    while (sel.options.length > 1) sel.remove(1);
    for (const p of list) { const o = document.createElement('option'); o.value = p.name; o.textContent = p.name; o._text = p.text; sel.appendChild(o); }
  } catch {}
}
$('load').addEventListener('mousedown', fillLoad); $('load').addEventListener('focus', fillLoad);
$('load').addEventListener('change', () => {
  const o = $('load').selectedOptions[0]; if (!o || !o.value) return;
  prompt.value = o._text; loaded = { name: o.value, text: o._text }; $('load').value = ''; keep(); showName();
  if (started || voice) fresh('Loaded ' + loaded.name + ': new conversation.');
});
function add(cls, who, text) { const p = document.createElement('p'); p.className = cls; if (who) { const b = document.createElement('b'); b.textContent = who + ': '; p.appendChild(b); } p.appendChild(document.createTextNode(text)); log.appendChild(p); log.scrollTop = log.scrollHeight; return p; }
function fresh(why) { stopVoice(); page = String(Date.now()) + Math.random().toString(36).slice(2); started = false; log.textContent = ''; if (why) add('note', '', why); status.textContent = ''; say.focus(); }
prompt.addEventListener('input', () => { keep(); showName(); if (voice) status.textContent = 'Prompt edited: stop and press Talk again to use it'; else if (started && prompt.value !== sent) status.textContent = model.value === 'live' ? 'Prompt edited: Live will start a new conversation on your next line' : 'Prompt edited: Claude uses it from your next line'; });
const showTalk = () => { $('talk').style.display = model.value === 'live' ? '' : 'none'; };
model.addEventListener('change', () => { keep(); showTalk(); if (started || voice) fresh('Model changed: new conversation.'); });
showTalk(); showName(); fillLoad();
$('new').addEventListener('click', () => fresh(''));
async function send(text) {
  if (!text.trim()) return;
  if (voice) { said('you', text, true); voice.ws.send(JSON.stringify({ realtimeInput: { text } })); return; }
  if (busy) return;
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

// Copy: the model, the prompt as it stands and what was said, as one block of plain text
$('copy').addEventListener('click', async () => {
  const lines = Array.from(log.querySelectorAll('p.l')).map((p) => p.textContent.trim()).filter(Boolean);
  const text = ['Model: ' + model.options[model.selectedIndex].text + (voice ? ', by voice' : ''), 'Prompt: ' + nameNow(), '', prompt.value.trim(), '', 'Conversation:', lines.join('\n\n')].join('\n');
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    const t = document.createElement('textarea'); t.value = text; t.style.position = 'absolute'; t.style.left = '-9999px'; document.body.appendChild(t); t.select();
    try { ok = document.execCommand('copy'); } catch {} t.remove();
  }
  status.textContent = ok ? 'Copied: model, prompt and ' + lines.length + ' lines' : 'Could not copy: select the conversation and copy it by hand';
});

// ---- Talk: the microphone to Gemini Live and her voice back, as the phone does it (16 kHz PCM up, 24 kHz PCM down)
let voice = null, cur = null;
function said(who, text, whole) {
  if (!cur || cur.who !== who || whole) { const p = add('l ' + (who === 'you' ? 'you' : 'her'), who === 'you' ? 'You' : 'Her', ''); cur = whole ? null : { who, node: p.lastChild }; if (whole) { p.lastChild.textContent = text; return; } }
  cur.node.textContent += text; log.scrollTop = log.scrollHeight;
}
const WORKLET = 'class Mic extends AudioWorkletProcessor { constructor() { super(); this.buf = []; this.n = 0; } process(inputs) { const c = inputs[0] && inputs[0][0]; if (c) { this.buf.push(c.slice(0)); this.n += c.length; if (this.n >= 2048) { const out = new Float32Array(this.n); let o = 0; for (const b of this.buf) { out.set(b, o); o += b.length; } this.buf = []; this.n = 0; this.port.postMessage(out, [out.buffer]); } } return true; } } registerProcessor("mic", Mic);';
// Mean of each stretch of input that one 16 kHz sample covers; the remainder carries over to the next chunk
function downsampler(rate) {
  const step = rate / 16000; let rest = new Float32Array(0), pos = 0;
  return (chunk) => {
    const inp = new Float32Array(rest.length + chunk.length); inp.set(rest); inp.set(chunk, rest.length);
    const out = [];
    while (pos + step <= inp.length) { const a = Math.floor(pos), b = Math.max(a + 1, Math.floor(pos + step)); let sum = 0; for (let i = a; i < b; i++) sum += inp[i]; out.push(sum / (b - a)); pos += step; }
    const used = Math.floor(pos); rest = inp.slice(used); pos -= used;
    const pcm = new Int16Array(out.length); for (let i = 0; i < out.length; i++) { const v = Math.max(-1, Math.min(1, out[i])); pcm[i] = v < 0 ? v * 32768 : v * 32767; }
    return pcm;
  };
}
function b64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return btoa(s); }
function stopVoice(why) {
  const v = voice; if (!v) return; voice = null; cur = null;
  try { v.ws.close(); } catch {}
  try { v.stream && v.stream.getTracks().forEach((t) => t.stop()); } catch {}
  try { v.ctx && v.ctx.close(); } catch {}
  $('talk').textContent = 'Talk'; $('talk').classList.remove('on'); $('talk').disabled = false;
  if (why) add('note', '', why);
  status.textContent = '';
}
async function startVoice() {
  const system = prompt.value;
  if (!system.trim()) { add('note err', '', 'The prompt is empty'); return; }
  $('talk').disabled = true; status.textContent = 'Starting…';
  const v = { ws: null, ctx: null, stream: null, at: 0, playing: new Set() };
  try {
    // Asked for first, while the click still counts as permission to use the microphone and to play sound
    v.ctx = new (window.AudioContext || window.webkitAudioContext)();
    v.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
    await v.ctx.resume();
    await v.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' })));
    const r = await fetch('/live-token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ system }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'No token');
    v.ws = new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=' + encodeURIComponent(j.token));
    v.ws.addEventListener('open', () => v.ws.send(JSON.stringify({ setup: { model: j.model } })));
    v.ws.addEventListener('error', () => { if (voice === v) stopVoice('Live connection error.'); });
    v.ws.addEventListener('close', (e) => { if (voice === v) stopVoice('Live ended the conversation' + (e.reason ? ': ' + e.reason : '.')); });
    v.ws.addEventListener('message', async (ev) => {
      const m = JSON.parse(typeof ev.data === 'string' ? ev.data : await ev.data.text());
      if (m.setupComplete) {
        const src = v.ctx.createMediaStreamSource(v.stream), node = new AudioWorkletNode(v.ctx, 'mic'), down = downsampler(v.ctx.sampleRate);
        node.port.onmessage = (e) => { if (voice !== v || v.ws.readyState !== 1) return; const pcm = down(e.data); if (pcm.length) v.ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64(new Uint8Array(pcm.buffer)), mimeType: 'audio/pcm;rate=16000' } } })); };
        src.connect(node);
        $('talk').textContent = 'Stop'; $('talk').classList.add('on'); $('talk').disabled = false;
        status.textContent = 'Listening. Speak, or type. Headphones stop her hearing herself.';
      }
      const sc = m.serverContent; if (!sc) return;
      if (sc.interrupted) { v.playing.forEach((s) => { try { s.stop(); } catch {} }); v.playing.clear(); v.at = 0; }
      for (const part of (sc.modelTurn && sc.modelTurn.parts) || []) {
        const d = part.inlineData; if (!d || !d.data) continue;
        const bin = atob(d.data), pcm = new Int16Array(bin.length >> 1);
        for (let i = 0; i < pcm.length; i++) { const lo = bin.charCodeAt(2 * i), hi = bin.charCodeAt(2 * i + 1); const x = (hi << 8) | lo; pcm[i] = x >= 32768 ? x - 65536 : x; }
        const buf = v.ctx.createBuffer(1, pcm.length, 24000), ch = buf.getChannelData(0);
        for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768;
        const s = v.ctx.createBufferSource(); s.buffer = buf; s.connect(v.ctx.destination);
        v.at = Math.max(v.at, v.ctx.currentTime + 0.05); s.start(v.at); v.at += buf.duration;
        v.playing.add(s); s.onended = () => v.playing.delete(s);
      }
      if (sc.inputTranscription && sc.inputTranscription.text) said('you', sc.inputTranscription.text);
      if (sc.outputTranscription && sc.outputTranscription.text) said('her', sc.outputTranscription.text);
    });
    voice = v; sent = system;
  } catch (e) {
    voice = v; stopVoice();
    add('note err', '', String(e && e.message ? e.message : e));
  }
}
$('talk').addEventListener('click', () => { if (voice) stopVoice('Stopped.'); else { log.textContent = ''; started = false; startVoice(); } });
</script></body></html>`;

const page = PAGE.replaceAll('__CLAUDE__', TURN_MODEL).replaceAll('__LIVE__', LIVE_MODEL.replace(/^models\//, '')).replaceAll('__FIRSTJSON__', JSON.stringify(LIVE_FIRST_TURN)).replaceAll('__FIRST__', LIVE_FIRST_TURN);

const server = http.createServer(async (req, res) => {
  const json = (code: number, body: unknown) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); };
  try {
    if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(page); return; }
    if (req.method === 'GET' && req.url === '/prompts') return json(200, prompts());
    if (req.method === 'POST' && (req.url === '/turn' || req.url === '/live-token')) {
      // Only this page may ask: a page on another site, open in the same browser, must not be able to spend the keys
      const origin = req.headers.origin;
      if (origin && origin !== `http://127.0.0.1:${PORT}` && origin !== `http://localhost:${PORT}` && !(HOST !== '127.0.0.1' && origin === `http://${req.headers.host}`)) return json(403, { error: 'Not from the studio page' });
      if (!(req.headers['content-type'] ?? '').includes('application/json')) return json(415, { error: 'JSON only' });
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (raw.length > 400_000) return json(413, { error: 'Too long' }); }
      const body = JSON.parse(raw) as { id?: unknown; model?: unknown; system?: unknown; said?: unknown };
      if (req.url === '/live-token') {
        // Voice: the page talks to Gemini Live itself, as the phone does, on a token minted here so the key stays on this side
        if (typeof body.system !== 'string' || !body.system.trim()) return json(400, { error: 'The prompt is empty' });
        if (DRY) return json(400, { error: 'Dry run: voice needs the real service' });
        return json(200, { token: await mintLive(body.system), model: LIVE_MODEL });
      }
      if (typeof body.id !== 'string' || typeof body.system !== 'string' || typeof body.said !== 'string' || typeof body.model !== 'string') return json(400, { error: 'id, model, system and said are needed' });
      return json(200, await turn(body as Parameters<typeof turn>[0]));
    }
    json(404, { error: 'Not found' });
  } catch (e) {
    json(500, { error: e instanceof Error ? e.message : String(e) });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Fuori studio${DRY ? ' (dry: made-up replies, no paid calls)' : ''}: open http://127.0.0.1:${PORT}${HOST === '127.0.0.1' ? '' : ` (listening on ${HOST}: open it from a phone at this computer's Wi-Fi address)`}`);
  console.log(`Claude: ${TURN_MODEL}. Gemini Live: ${LIVE_MODEL}${VOICE ? '' : ' (no voice for this country: Live needs COUNTRY=es-mx or STUDIO_VOICE)'}.`);
});
