// Two-part listening test (2026-12-24).
// Part 1: five Gemini voices through gemini-live-1 (audio-live/, made by live-voice-test.mjs) say the same three lines; Mexican yes/no, 1-5.
// Part 2: five new phrases, each in two recordings, one Live and one ElevenLabs, the order alternating (round 1 Live first, round 2 ElevenLabs
// first, ...), the same two voices throughout so only the engine differs: Gemini es-419-assistant-2 (Voz 3 in the first rounds) against
// Afuera's ElevenLabs Valentina, with the app's model and settings (eleven_flash_v2_5, stability 0.5, similarity 0.75, style 0, speaker boost).
// Clips are cached (audio-live2/, audio-el2/). Reads GEMINI_API_KEY and ELEVENLABS_API_KEY from .env.local; never prints them.
//   node make-listening-page-2part.mjs   -> listening-test-mx-2part.html (a local file) and 2part-artifact.html in the scratchpad given as argv[2]
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const pick = (n) => (env.match(new RegExp(`^${n}=(.*)$`, 'm'))?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
const GKEY = pick('GEMINI_API_KEY'), EKEY = pick('ELEVENLABS_API_KEY');
if (!GKEY || !EKEY) { console.error('needs GEMINI_API_KEY and ELEVENLABS_API_KEY in .env.local'); process.exit(1); }
const redact = (s) => String(s).split(GKEY).join('<key>').split(EKEY).join('<key>');

const PART1_VOICES = ['es-419-concierge-7', 'es-419-tutor-3', 'es-419-assistant-2', 'es-419-concierge-2', 'es-419-assistant-6'];
const PART1_LINES = [
  '¡Pásele, pásele! Tome, pruebe un poquito de quesillo. Es de aquí, de Oaxaca, y está bien rico.',
  'Mire, le doy los chapulines con limón y sal. Y le pongo su pilón, ¿eh? Para que se acuerde de mí.',
  '¿Qué más le doy? ¿Un poquito de mole para llevar? Hoy me quedó muy bueno.',
];
const PHRASES = [
  'Buenas tardes, joven. ¿Qué se le antoja hoy? Tenemos tamales de mole recién hechos.',
  'Ahorita se lo preparo. ¿Lo quiere con salsa verde o con salsa roja?',
  'Pásele, pásele, aquí hay de todo. Pruebe el queso, no le cobro por probar.',
  'Mire, el mole negro lleva más de treinta ingredientes. Mi mamá lo hacía así.',
  'Qué bueno que le gustó. Vuelva mañana, que ya me quedó mejor el pan.',
];
const LIVE_VOICE = 'es-419-assistant-2';
const EL_VOICE = 'CQLNn2VcdhTOSAfK3xmF'; // Valentina, middle-aged, relaxed, conversational (content/es-mx/voices.ts)
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();

function wav(chunks) {
  const pcm = Buffer.concat(chunks), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
// One Live session, one turn per phrase; resolves a list of {wav, said}
function liveSay(voice, lines) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${GKEY}`);
    const out = []; let cur = [], said = '', idx = 0;
    const timer = setTimeout(() => { ws.close(); reject(new Error('live timeout')); }, 150_000);
    const send = (o) => ws.send(JSON.stringify(o));
    const next = () => { if (idx >= lines.length) { clearTimeout(timer); ws.close(); return resolve(out); } send({ realtimeInput: { text: lines[idx] } }); };
    ws.addEventListener('open', () => send({ setup: {
      model: 'models/gemini-live-1',
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
      systemInstruction: { parts: [{ text: 'Eres una vendedora de mercado en Oaxaca. Lo único que haces es decir en voz alta, tal cual y sin añadir nada, el texto que te manden. No saludes, no comentes, no traduzcas.' }] },
      outputAudioTranscription: {},
    } }));
    ws.addEventListener('message', async (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(await ev.data.arrayBuffer()).toString('utf8');
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m.setupComplete) return next();
      const sc = m.serverContent;
      if (sc?.outputTranscription?.text) said += sc.outputTranscription.text;
      for (const p of sc?.modelTurn?.parts ?? []) if (p.inlineData?.data) cur.push(Buffer.from(p.inlineData.data, 'base64'));
      if (sc?.turnComplete) { out.push({ wav: wav(cur), said: said.trim() }); cur = []; said = ''; idx++; setTimeout(next, 400); }
    });
    ws.addEventListener('error', (e) => { clearTimeout(timer); reject(new Error('socket ' + redact(e.message ?? e))); });
    ws.addEventListener('close', (e) => { if (idx < lines.length) { clearTimeout(timer); reject(new Error(`closed early at ${idx}: ${e.code} ${redact(e.reason)}`)); } });
  });
}
async function elSay(text, file) {
  if (fs.existsSync(file)) return;
  for (let a = 1; a <= 3; a++) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${EL_VOICE}`, {
      method: 'POST', headers: { 'xi-api-key': EKEY, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: 'eleven_flash_v2_5', voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0, use_speaker_boost: true } }),
    });
    if (r.ok) { fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); return; }
    console.error('elevenlabs attempt', a, r.status, redact(await r.text()).slice(0, 120));
    await new Promise((x) => setTimeout(x, 1500 * a));
  }
  process.exit(1);
}

fs.mkdirSync(here + 'audio-live2', { recursive: true });
fs.mkdirSync(here + 'audio-el2', { recursive: true });
const liveFiles = PHRASES.map((_, i) => `${here}audio-live2/${LIVE_VOICE}-p${i + 1}.wav`);
if (!liveFiles.every((f) => fs.existsSync(f))) {
  const got = await liveSay(LIVE_VOICE, PHRASES);
  got.forEach((g, i) => {
    fs.writeFileSync(liveFiles[i], g.wav);
    if (norm(g.said) !== norm(PHRASES[i])) console.warn(`WARNING phrase ${i + 1}: Live said something different:\n  wanted: ${PHRASES[i]}\n  said:   ${g.said}`);
  });
}
for (const [i, t] of PHRASES.entries()) await elSay(t, `${here}audio-el2/valentina-p${i + 1}.mp3`);

const uri = (f, mime) => `data:${mime};base64,` + fs.readFileSync(f).toString('base64');
const part1 = {
  voices: PART1_VOICES, lines: PART1_LINES,
  clips: PART1_VOICES.map((v) => PART1_LINES.map((_, li) => { const f = `${here}audio-live/${v}-read-${li + 1}.wav`; if (!fs.existsSync(f)) throw new Error('missing ' + f); return uri(f, 'audio/wav'); })),
};
// Rounds 1, 3, 5: Live is A; rounds 2, 4: ElevenLabs is A
const part2 = PHRASES.map((text, i) => {
  const live = uri(liveFiles[i], 'audio/wav'), el = uri(`${here}audio-el2/valentina-p${i + 1}.mp3`, 'audio/mpeg');
  const liveFirst = i % 2 === 0;
  return { text, engines: liveFirst ? ['Live', 'ElevenLabs'] : ['ElevenLabs', 'Live'], clips: liveFirst ? [live, el] : [el, live] };
});

const tpl = fs.readFileSync(here + 'listening-test-mx-2part.template.html', 'utf8');
const style = fs.readFileSync(here + 'listening-test-mx-live.template.html', 'utf8').match(/<style>[\s\S]*?<\/style>/)[0]
  .replace('</style>', '  h2.part { font-size: 1.35rem; margin: 32px 0 10px; }\n</style>');
const fragment = tpl.replace('/*STYLE*/', style).replace('/*DATA*/null', JSON.stringify({ part1, part2 }));
const title = fragment.match(/<title>.*?<\/title>/)[0];
fs.writeFileSync(here + 'listening-test-mx-2part.html', `<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${title}${style}</head><body>${fragment.replace(title, '').replace(style, '')}</body></html>`);
if (process.argv[2]) fs.writeFileSync(process.argv[2] + '/voces-2-partes.html', fragment);
console.log(`built: part 1 = ${PART1_VOICES.map((v, i) => `Voz ${i + 1} ${v.replace('es-419-', '')}`).join(', ')}; part 2 order = ${part2.map((r, i) => `${i + 1}:${r.engines.join('/')}`).join(' ')} (${(fragment.length / 1e6).toFixed(1)} MB)`);
