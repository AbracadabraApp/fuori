// Accent page (2026-12-24): type a place or accent, get ONE recording generated on the spot by gemini-live-1 in a Mexican voice, say whether it
// sounds like that place. Runs on this computer only (127.0.0.1): the Gemini key stays on the server, never in the page, and an Artifact
// page can't call Gemini or hold a key, which is why this isn't an Artifact. Each rating is appended to results/accents-log.jsonl.
//   node accent-page-server.mjs [port]      then open http://127.0.0.1:3200
import fs from 'node:fs';
import http from 'node:http';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const KEY = (env.match(/^GEMINI_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
if (!KEY) { console.error('needs GEMINI_API_KEY in .env.local'); process.exit(1); }
const PORT = Number(process.argv[2]) || 3200;
const VOICE = 'es-419-assistant-2';
const DEFAULT_PHRASE = 'Buenas tardes, pásele. Hoy tenemos tamales de mole y de rajas, bien calientitos. ¿Qué se le antoja? Ahorita le doy un poquito para que pruebe.';
const BASE = 'Eres una vendedora de mercado en México. Lo único que haces es decir en voz alta, tal cual y sin añadir nada, el texto que te manden. No saludes, no comentes, no traduzcas.';
const redact = (s) => String(s).split(KEY).join('<key>');
// What the tester types goes into the system prompt, so keep it to a place name: letters, spaces, commas, periods and hyphens, 60 characters
const cleanPlace = (s) => String(s ?? '').normalize('NFC').replace(/[^\p{L} ,.\-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
const cleanPhrase = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();

function wav(chunks) {
  const pcm = Buffer.concat(chunks), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
function generate(place, phrase) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${KEY}`);
    let cur = [], said = '', done = false;
    const timer = setTimeout(() => { ws.close(); reject(new Error('Gemini took too long (60 s)')); }, 60_000);
    const send = (o) => ws.send(JSON.stringify(o));
    ws.addEventListener('open', () => send({ setup: {
      model: 'models/gemini-live-1',
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
      systemInstruction: { parts: [{ text: `${BASE} Hablas con acento de ${place}.` }] }, outputAudioTranscription: {},
    } }));
    ws.addEventListener('message', async (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(await ev.data.arrayBuffer()).toString('utf8');
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m.setupComplete) return send({ realtimeInput: { text: phrase } });
      const sc = m.serverContent;
      if (sc?.outputTranscription?.text) said += sc.outputTranscription.text;
      for (const p of sc?.modelTurn?.parts ?? []) if (p.inlineData?.data) cur.push(Buffer.from(p.inlineData.data, 'base64'));
      if (sc?.turnComplete) { done = true; clearTimeout(timer); ws.close(); resolve({ audio: wav(cur), said: said.trim() }); }
    });
    ws.addEventListener('error', (e) => { clearTimeout(timer); reject(new Error('socket ' + redact(e.message ?? e))); });
    ws.addEventListener('close', (e) => { if (!done) { clearTimeout(timer); reject(new Error(`closed early: ${e.code} ${redact(e.reason)}`)); } });
  });
}

const PAGE = `<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Acento por lugar</title>
<style>
:root{--bg:#faf6ef;--card:#fff;--ink:#2b2420;--muted:#6b5f55;--line:#e4dccf;--accent:#b5532f;--accent-ink:#fff;--green:#2f6b4f;--chip:#f1eadf}
@media (prefers-color-scheme:dark){:root{--bg:#1c1815;--card:#262019;--ink:#f1e9de;--muted:#b3a595;--line:#3b332a;--accent:#e0825c;--accent-ink:#1c1815;--green:#7fc29f;--chip:#332b22}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.5 system-ui,-apple-system,sans-serif}
main{max-width:680px;margin:0 auto;padding:24px 16px 80px}h1{font-size:1.7rem;margin:0 0 8px}p{margin:0 0 12px}.muted{color:var(--muted);font-size:.95rem}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px 16px;margin:16px 0}
label.f{display:block;font-weight:600;margin:0 0 6px}input[type=text],textarea{width:100%;font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink)}textarea{min-height:84px}
button{font:inherit;font-weight:600;min-height:48px;padding:10px 18px;border-radius:12px;border:0;background:var(--accent);color:var(--accent-ink);cursor:pointer}button:disabled{opacity:.6;cursor:wait}
.opts{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}.opts button{background:var(--chip);color:var(--ink);border:1px solid var(--line)}.opts button.on{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
audio{width:100%;margin:10px 0}.done{color:var(--green);font-weight:600}.err{color:#b3261e;font-weight:600}
</style></head><body><main>
<h1>Acento por lugar</h1>
<p>Escriba un lugar o un acento de México, por ejemplo «Monterrey», «Oaxaca», «Mérida» o «la costa de Veracruz». La voz genera una grabación con ese acento. Después diga si suena de ese lugar.</p>
<div class="card">
  <label class="f" for="place">Lugar o acento</label>
  <input type="text" id="place" autocomplete="off" maxlength="60" placeholder="Monterrey">
  <label class="f" for="phrase" style="margin-top:14px">Frase</label>
  <textarea id="phrase" maxlength="300">${DEFAULT_PHRASE}</textarea>
  <div style="margin-top:14px"><button id="go">Generar grabación</button></div>
  <p id="msg" class="muted" role="status" aria-live="polite" style="margin-top:12px"></p>
</div>
<div class="card" id="result" hidden>
  <p><strong id="what"></strong></p>
  <audio id="player" controls></audio>
  <p style="margin:12px 0 0"><strong>¿Suena a ese lugar?</strong></p>
  <div class="opts" id="rate"></div>
  <p id="saved" class="muted" role="status" aria-live="polite" style="margin-top:12px"></p>
</div>
</main>
<script>
const $ = (id) => document.getElementById(id);
let last = null;
$('go').addEventListener('click', async () => {
  const place = $('place').value.trim(), phrase = $('phrase').value.trim();
  if (!place) { $('msg').textContent = 'Escriba un lugar o un acento.'; $('msg').className = 'err'; return; }
  $('go').disabled = true; $('msg').className = 'muted'; $('msg').textContent = 'Generando… tarda unos 5 a 15 segundos.'; $('result').hidden = true;
  try {
    const r = await fetch('/say', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ place, phrase }) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Error ' + r.status);
    const blob = await r.blob();
    last = { place: r.headers.get('x-place'), phrase, said: decodeURIComponent(r.headers.get('x-said') || '') };
    $('player').src = URL.createObjectURL(blob);
    $('what').textContent = 'Acento pedido: ' + last.place;
    $('saved').textContent = '';
    document.querySelectorAll('#rate button').forEach((b) => b.classList.remove('on'));
    $('result').hidden = false; $('msg').textContent = ''; $('player').play().catch(() => {});
  } catch (e) { $('msg').className = 'err'; $('msg').textContent = String(e.message || e); }
  finally { $('go').disabled = false; }
});
for (const v of ['Sí', 'Más o menos', 'No']) {
  const b = document.createElement('button'); b.textContent = v;
  b.addEventListener('click', async () => {
    if (!last) return;
    document.querySelectorAll('#rate button').forEach((x) => x.classList.toggle('on', x === b));
    const r = await fetch('/rate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...last, sounds: v }) });
    $('saved').className = r.ok ? 'done' : 'err'; $('saved').textContent = r.ok ? 'Guardado: ' + v : 'No se pudo guardar.';
  });
  $('rate').append(b);
}
</script></body></html>`;

const readBody = (req) => new Promise((res, rej) => { let b = ''; req.on('data', (c) => { b += c; if (b.length > 10_000) { rej(new Error('too big')); req.destroy(); } }); req.on('end', () => res(b)); });
const json = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };

http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(PAGE); }
    if (req.method === 'POST' && req.url === '/say') {
      const b = JSON.parse(await readBody(req));
      const place = cleanPlace(b.place), phrase = cleanPhrase(b.phrase) || DEFAULT_PHRASE;
      if (!place) return json(res, 400, { error: 'Escriba un lugar o un acento (solo letras).' });
      const t0 = Date.now(), g = await generate(place, phrase);
      console.log(`say "${place}" ${(g.audio.length / 48000).toFixed(1)} s in ${Date.now() - t0} ms${norm(g.said) === norm(phrase) ? '' : ' (said something different: ' + g.said.slice(0, 80) + ')'}`);
      res.writeHead(200, { 'content-type': 'audio/wav', 'x-place': encodeURIComponent(place), 'x-said': encodeURIComponent(g.said.slice(0, 300)), 'access-control-expose-headers': 'x-place,x-said' });
      return res.end(g.audio);
    }
    if (req.method === 'POST' && req.url === '/rate') {
      const b = JSON.parse(await readBody(req));
      fs.mkdirSync(here + 'results', { recursive: true });
      fs.appendFileSync(here + 'results/accents-log.jsonl', JSON.stringify({ at: new Date().toISOString(), voice: VOICE, place: decodeURIComponent(String(b.place ?? '')), phrase: cleanPhrase(b.phrase), said: cleanPhrase(b.said), sounds: ['Sí', 'Más o menos', 'No'].includes(b.sounds) ? b.sounds : null }) + '\n');
      return json(res, 200, { ok: true });
    }
    json(res, 404, { error: 'not found' });
  } catch (e) { console.error(redact(e.message)); json(res, 500, { error: redact(e.message) }); }
}).listen(PORT, '127.0.0.1', () => console.log(`http://127.0.0.1:${PORT}`));
