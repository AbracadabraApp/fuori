// Third listening page (2026-12-24): five Gemini voices (through gemini-live-1, audio-live/) mixed blind with three of Afuera's ElevenLabs
// voices (content/es-mx/voices.ts) saying the same three lines. ElevenLabs clips use the app's model and settings (eleven_flash_v2_5,
// stability 0.5, similarity 0.75, style 0, speaker boost) and are cached in audio-el/. Reads ELEVENLABS_API_KEY from .env.local; never prints it.
//   node make-listening-page-vs.mjs   -> listening-test-mx-vs.html (the key to which voice is which is inside the answers JSON)
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const key = (env.match(/^ELEVENLABS_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
if (!key) { console.error('no ELEVENLABS_API_KEY in .env.local'); process.exit(1); }
const LINES = [
  '¡Pásele, pásele! Tome, pruebe un poquito de quesillo. Es de aquí, de Oaxaca, y está bien rico.',
  'Mire, le doy los chapulines con limón y sal. Y le pongo su pilón, ¿eh? Para que se acuerde de mí.',
  '¿Qué más le doy? ¿Un poquito de mole para llevar? Hoy me quedó muy bueno.',
];
const EL = { 'el-valentina': 'CQLNn2VcdhTOSAfK3xmF', 'el-lucia': 'akOBlaKhFd59YlK6xz9u', 'el-tony': 'lRf3yb6jZby4fn3q3Q7M' };
// The page's order (Voz 1 first); the mix is fixed so a rerun keeps the labels.
const ORDER = ['es-419-assistant-6', 'el-tony', 'es-419-concierge-7', 'el-valentina', 'es-419-assistant-2', 'es-419-tutor-3', 'el-lucia', 'es-419-concierge-2'];
fs.mkdirSync(here + 'audio-el', { recursive: true });
async function speak(id, text, file) {
  if (fs.existsSync(file)) return;
  for (let a = 1; a <= 3; a++) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${EL[id]}`, {
      method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: 'eleven_flash_v2_5', voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0, use_speaker_boost: true } }),
    });
    if (r.ok) { fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); return; }
    console.error(id, 'attempt', a, r.status, (await r.text()).slice(0, 120).replace(key, '<key>'));
    await new Promise((x) => setTimeout(x, 1500 * a));
  }
  process.exit(1);
}
const clips = [];
for (const id of ORDER) {
  const row = [];
  for (const [i, text] of LINES.entries()) {
    if (id.startsWith('el-')) { const f = `${here}audio-el/${id}-${i + 1}.mp3`; await speak(id, text, f); row.push('data:audio/mpeg;base64,' + fs.readFileSync(f).toString('base64')); }
    else { const f = `${here}audio-live/${id}-read-${i + 1}.wav`; if (!fs.existsSync(f)) { console.error('missing', f); process.exit(1); } row.push('data:audio/wav;base64,' + fs.readFileSync(f).toString('base64')); }
  }
  clips.push(row);
}
const data = { model: 'gemini-live-1 + elevenlabs eleven_flash_v2_5', voices: ORDER, lines: LINES, clips };
let t = fs.readFileSync(here + 'listening-test-mx-live.template.html', 'utf8');
t = t.replace('<strong>cinco voces</strong>', '<strong>ocho voces</strong>').replace('mx-voices-live5-2026-12-24', 'mx-voices-vs-2026-12-24').replace('mx-listening-live5-1', 'mx-listening-vs-1').replace('respuestas-voces-mx-live5.json', 'respuestas-voces-mx-vs.json').replace('<title>¿Suena a México? Cinco voces</title>', '<title>Ocho voces de México</title>');
fs.writeFileSync(here + 'listening-test-mx-vs.html', t.replace('/*DATA*/null', JSON.stringify(data)));
console.log('built', ORDER.map((v, i) => `Voz ${i + 1}=${v}`).join(' '));
