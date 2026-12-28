// Second round (2026-12-24): the same six voices and three lines, spoken by gemini-live-1 (audio-live/, made by live-voice-test.mjs), one question.
// Builds a one-file listening test for native Mexican Spanish speakers (2026-12-23): six Gemini voices from the
// "Mexico Spanish" group each say three market lines; the page (in Spanish) collects blind ratings and hands the
// answers back as JSON. Audio comes from gemini-3.8-flash-tts (the Live model has no plain audio endpoint); it is
// cached in audio/ so a rerun costs nothing. Reads GEMINI_API_KEY from .env.local; never prints it.
//   node make-listening-page-live.mjs   -> listening-test-mx-live.html
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const key = (env.match(/^GEMINI_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');


const MODEL = 'gemini-live-1';
// The order is the page's order: Voz 1 is the first, and so on (the mapping is saved in each answer).
const VOICES = ['es-419-concierge-7', 'es-419-tutor-3', 'es-419-assistant-2', 'es-419-concierge-2', 'es-419-assistant-6']; // the first round's Voz 1-5 (Voz 6, concierge-8, left out)
const LINES = [
  '¡Pásele, pásele! Tome, pruebe un poquito de quesillo. Es de aquí, de Oaxaca, y está bien rico.',
  'Mire, le doy los chapulines con limón y sal. Y le pongo su pilón, ¿eh? Para que se acuerde de mí.',
  '¿Qué más le doy? ¿Un poquito de mole para llevar? Hoy me quedó muy bueno.',
];
const meta = JSON.parse(fs.readFileSync(here + 'gemini-voices-mexico.json', 'utf8'));


const clips = [];
for (const [vi, voice] of VOICES.entries()) {
  if (!meta.find((m) => m.id === voice)) { console.error('not a Mexico Spanish voice:', voice); process.exit(1); }
  const row = [];
  for (const [li, text] of LINES.entries()) {
    const file = `${here}audio-live/${voice}-read-${li + 1}.wav`;
    if (!fs.existsSync(file)) { console.error('missing', file); process.exit(1); }
    row.push('data:audio/wav;base64,' + fs.readFileSync(file).toString('base64'));
  }
  clips.push(row);
  console.log(`Voz ${vi + 1} ready`);
}

const data = { model: MODEL, voices: VOICES, lines: LINES, clips };
const html = fs.readFileSync(here + 'listening-test-mx-live.template.html', 'utf8').replace('/*DATA*/null', JSON.stringify(data));
fs.writeFileSync(here + 'listening-test-mx-live.html', html);
console.log(`listening-test-mx-live.html: ${(html.length / 1e6).toFixed(1)} MB`);
