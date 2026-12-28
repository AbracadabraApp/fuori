// Verbatim check (2026-12-27): do the six Mexican voices read the three listening-test lines word for word? Re-generates (does not overwrite audio-live/) and compares Live's output transcription to the text sent.
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const KEY = (env.match(/^GEMINI_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
const LINES = ['¡Pásele, pásele! Tome, pruebe un poquito de quesillo. Es de aquí, de Oaxaca, y está bien rico.', 'Mire, le doy los chapulines con limón y sal. Y le pongo su pilón, ¿eh? Para que se acuerde de mí.', '¿Qué más le doy? ¿Un poquito de mole para llevar? Hoy me quedó muy bueno.'];
const SYS = 'Eres una vendedora de mercado en Oaxaca. Lo único que haces es decir en voz alta, tal cual y sin añadir nada, el texto que te manden. No saludes, no comentes, no traduzcas.';
const VOICES = ['es-419-concierge-7', 'es-419-tutor-3', 'es-419-assistant-2', 'es-419-concierge-2', 'es-419-assistant-6', 'es-419-concierge-8'];
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
const run = (voice) => new Promise((resolve, reject) => {
  const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${KEY}`);
  const out = []; let said = '', idx = 0; const t = setTimeout(() => { ws.close(); reject(new Error('timeout')); }, 90000);
  const send = (o) => ws.send(JSON.stringify(o));
  ws.addEventListener('open', () => send({ setup: { model: 'models/gemini-live-1', generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } }, systemInstruction: { parts: [{ text: SYS }] }, outputAudioTranscription: {} } }));
  ws.addEventListener('message', async (ev) => { const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(await ev.data.arrayBuffer()).toString('utf8'); let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.setupComplete) return send({ realtimeInput: { text: LINES[0] } });
    const sc = m.serverContent; if (sc?.outputTranscription?.text) said += sc.outputTranscription.text;
    if (sc?.turnComplete) { out.push(said.trim()); said = ''; idx++; if (idx >= LINES.length) { clearTimeout(t); ws.close(); return resolve(out); } setTimeout(() => send({ realtimeInput: { text: LINES[idx] } }), 400); } });
  ws.addEventListener('error', (e) => { clearTimeout(t); reject(new Error('socket')); });
});
let ok = 0, n = 0;
for (const v of VOICES) { const got = await run(v); got.forEach((g, i) => { n++; const same = norm(g) === norm(LINES[i]); if (same) ok++; else console.log(`MISMATCH ${v} line ${i + 1}:\n  sent: ${LINES[i]}\n  said: ${g}`); }); console.log(v, 'done'); }
console.log(`verbatim: ${ok}/${n}`);
