// Speaks through gemini-live-1 (the Live model) in one of the Mexico Spanish voices and saves the audio as WAV, so it can be
// heard next to the same voice from the text-to-speech model (make-listening-page.mjs). 2026-12-23.
// Reads GEMINI_API_KEY from .env.local; never prints it (or the URL it goes in).
//   node live-voice-test.mjs <voice-id> read   -> the model says the three listening-test lines, as written
//   node live-voice-test.mjs <voice-id> chela  -> Doña Chela's prompt, a learner says hello and answers once (what a visit sounds like)
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const key = (env.match(/^GEMINI_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
if (!key) { console.error('Add GEMINI_API_KEY=... to .env.local first.'); process.exit(1); }
const [voice, mode = 'read'] = process.argv.slice(2);
if (!voice) { console.error('usage: node live-voice-test.mjs <voice-id> read|chela'); process.exit(1); }
const MODEL = process.env.LIVE_MODEL || 'gemini-live-1';

const LINES = [
  '¡Pásele, pásele! Tome, pruebe un poquito de quesillo. Es de aquí, de Oaxaca, y está bien rico.',
  'Mire, le doy los chapulines con limón y sal. Y le pongo su pilón, ¿eh? Para que se acuerde de mí.',
  '¿Qué más le doy? ¿Un poquito de mole para llevar? Hoy me quedó muy bueno.',
];
const chela = fs.readFileSync(here + 'chela-prompt.txt', 'utf8').trim();
const system = mode === 'read'
  ? 'Eres una vendedora de mercado en Oaxaca. Lo único que haces es decir en voz alta, tal cual y sin añadir nada, el texto que te manden. No saludes, no comentes, no traduzcas.'
  : chela;
const turns = mode === 'read' ? LINES : ['Hola, buenas tardes.', 'Sí, bueno. Me llamo Josué.'];

const url = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${key}`;
const ws = new WebSocket(url);
const clips = []; let current = []; let transcript = ''; let turnIdx = 0; let sentAt = 0; const firstAudioMs = [];
const redact = (s) => String(s).split(key).join('<key>');

const send = (o) => ws.send(JSON.stringify(o));
const nextTurn = () => {
  if (turnIdx >= turns.length) { ws.close(); return; }
  sentAt = Date.now();
  send({ realtimeInput: { text: turns[turnIdx] } });
};
const timer = setTimeout(() => { console.error('timeout after 120 s'); finish(1); }, 120_000);

function wav(chunks) {
  const pcm = Buffer.concat(chunks), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
function finish(code) {
  clearTimeout(timer);
  fs.mkdirSync(here + 'audio-live', { recursive: true });
  clips.forEach((c, i) => fs.writeFileSync(`${here}audio-live/${voice}-${mode}-${i + 1}.wav`, wav(c)));
  console.log(`${voice} ${mode}: ${clips.length} clips saved to audio-live/; first audio after ${firstAudioMs.join(', ')} ms`);
  if (transcript) console.log('what it said:', transcript.trim());
  process.exit(code);
}

ws.addEventListener('open', () => {
  send({
    setup: {
      model: `models/${MODEL}`,
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
      },
      systemInstruction: { parts: [{ text: system }] },
      outputAudioTranscription: {},
    },
  });
});
ws.addEventListener('message', async (ev) => {
  const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(await ev.data.arrayBuffer()).toString('utf8');
  let m; try { m = JSON.parse(raw); } catch { console.error('non-JSON message:', redact(raw).slice(0, 200)); return; }
  if (m.setupComplete) { nextTurn(); return; }
  const sc = m.serverContent;
  if (sc?.outputTranscription?.text) transcript += sc.outputTranscription.text;
  for (const p of sc?.modelTurn?.parts ?? []) {
    if (p.inlineData?.data) {
      if (!current.length) firstAudioMs[turnIdx] = Date.now() - sentAt;
      current.push(Buffer.from(p.inlineData.data, 'base64'));
    }
  }
  if (sc?.turnComplete) {
    clips.push(current); current = []; transcript += '\n'; turnIdx++;
    setTimeout(nextTurn, 400);
  }
  if (m.error || m.goAway) console.error('server message:', redact(JSON.stringify(m)).slice(0, 300));
});
ws.addEventListener('error', (e) => { console.error('socket error:', redact(e.message ?? e)); });
ws.addEventListener('close', (e) => {
  if (turnIdx >= turns.length) return finish(0);
  console.error(`closed early: code ${e.code} ${redact(e.reason)}`); finish(clips.length ? 0 : 1);
});
