// Speaks two lines in each of Live's Mexican Spanish voices (gemini-live-1) and saves WAVs, for the yes/no listening page (2026-12-29).
//   node make-clips.mjs            -> every voice in gemini-voices-mexico.json
// Reads GEMINI_API_KEY from .env.local; never prints it.
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const key = (env.match(/^GEMINI_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
if (!key) { console.error('Add GEMINI_API_KEY=... to .env.local first.'); process.exit(1); }
const voices = JSON.parse(fs.readFileSync(here + '../model-compare/gemini-voices-mexico.json', 'utf8'));
const LINES = {
  casual: '¡Pásele, joven! ¿Cuántos va a querer, de pastor o de suadero? Le pongo su cebollita y su cilantro, ¿eh?',
  formal: 'Buenos días. Hoy vamos a ver cómo nació esta ciudad, y por qué sus calles guardan tanta historia. Pónganse cómodos, por favor.',
};
const system = 'Eres una persona que lo único que hace es decir en voz alta, tal cual y sin añadir nada, el texto que te manden. No saludes, no comentes, no traduzcas.';
fs.mkdirSync(here + 'audio', { recursive: true });
function wav(chunks) {
  const pcm = Buffer.concat(chunks), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
function run(voice) {
  return new Promise((resolve) => {
    const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${key}`);
    const kinds = Object.keys(LINES); let i = 0; let cur = []; const done = [];
    const timer = setTimeout(() => { try { ws.close(); } catch {} resolve(done.length); }, 60_000);
    const next = () => { if (i >= kinds.length) { clearTimeout(timer); ws.close(); resolve(done.length); return; } ws.send(JSON.stringify({ realtimeInput: { text: LINES[kinds[i]] } })); };
    ws.addEventListener('open', () => ws.send(JSON.stringify({ setup: { model: 'models/gemini-live-1', generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } }, systemInstruction: { parts: [{ text: system }] } } })));
    ws.addEventListener('message', async (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(await ev.data.arrayBuffer()).toString('utf8');
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m.setupComplete) { next(); return; }
      const sc = m.serverContent;
      for (const p of sc?.modelTurn?.parts ?? []) if (p.inlineData?.data) cur.push(Buffer.from(p.inlineData.data, 'base64'));
      if (sc?.turnComplete) { fs.writeFileSync(`${here}audio/${voice}-${kinds[i]}.wav`, wav(cur)); done.push(kinds[i]); cur = []; i++; next(); }
    });
    ws.addEventListener('error', () => { clearTimeout(timer); resolve(done.length); });
  });
}
for (const v of voices) { const n = await run(v.id); console.log(v.id, v.gender, n === 2 ? 'ok' : `only ${n} clips`); }
