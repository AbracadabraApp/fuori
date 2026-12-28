// Builds a one-file listening test for native Mexican Spanish speakers (2026-12-23): six Gemini voices from the
// "Mexico Spanish" group each say three market lines; the page (in Spanish) collects blind ratings and hands the
// answers back as JSON. Audio comes from gemini-3.8-flash-tts (the Live model has no plain audio endpoint); it is
// cached in audio/ so a rerun costs nothing. Reads GEMINI_API_KEY from .env.local; never prints it.
//   node make-listening-page.mjs        -> listening-test-mx.html
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const key = (env.match(/^GEMINI_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
if (!key) { console.error('Add GEMINI_API_KEY=... to .env.local first.'); process.exit(1); }

const MODEL = 'gemini-3.8-flash-tts';
// The order is the page's order: Voz 1 is the first, and so on (the mapping is saved in each answer).
const VOICES = ['es-419-concierge-7', 'es-419-tutor-3', 'es-419-assistant-2', 'es-419-concierge-2', 'es-419-assistant-6', 'es-419-concierge-8'];
const LINES = [
  '¡Pásele, pásele! Tome, pruebe un poquito de quesillo. Es de aquí, de Oaxaca, y está bien rico.',
  'Mire, le doy los chapulines con limón y sal. Y le pongo su pilón, ¿eh? Para que se acuerde de mí.',
  '¿Qué más le doy? ¿Un poquito de mole para llevar? Hoy me quedó muy bueno.',
];
const meta = JSON.parse(fs.readFileSync(here + 'gemini-voices-mexico.json', 'utf8'));

fs.mkdirSync(here + 'audio', { recursive: true });
async function speak(voice, text, file) {
  if (fs.existsSync(file)) return;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
      }),
    });
    const j = await res.json();
    const part = j.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (res.ok && part) { fs.writeFileSync(file, Buffer.from(part.inlineData.data, 'base64')); return; }
    console.error(`${voice}: attempt ${attempt} failed (${res.status}) ${JSON.stringify(j).slice(0, 200)}`);
    await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
  console.error(`giving up on ${voice} / ${text.slice(0, 30)}`); process.exit(1);
}

const clips = [];
for (const [vi, voice] of VOICES.entries()) {
  if (!meta.find((m) => m.id === voice)) { console.error('not a Mexico Spanish voice:', voice); process.exit(1); }
  const row = [];
  for (const [li, text] of LINES.entries()) {
    const file = `${here}audio/${voice}-${li + 1}.wav`;
    await speak(voice, text, file);
    row.push('data:audio/wav;base64,' + fs.readFileSync(file).toString('base64'));
  }
  clips.push(row);
  console.log(`Voz ${vi + 1} ready`);
}

const data = { model: MODEL, voices: VOICES, lines: LINES, clips };
const html = fs.readFileSync(here + 'listening-test-mx.template.html', 'utf8').replace('/*DATA*/null', JSON.stringify(data));
fs.writeFileSync(here + 'listening-test-mx.html', html);
console.log(`listening-test-mx.html: ${(html.length / 1e6).toFixed(1)} MB`);
