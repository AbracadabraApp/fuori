// Accent-settings listening test (2026-12-24): one Gemini voice (es-419-assistant-2) says one phrase six ways through gemini-live-1:
//   baseline        no setting
//   code-es-MX      speechConfig.languageCode = "es-MX"
//   prompt-cdmx / prompt-norte / prompt-oaxaca / prompt-yucatan   a system-prompt line asking for that accent
// The tester hears them in a fixed shuffled order, blind, and says where each sounds from and how natural it is. The key (which clip is which
// condition) is in the answers JSON. Clips are cached in audio-accents/. Reads GEMINI_API_KEY from .env.local; never prints it.
//   node make-listening-page-accents.mjs <scratchpad dir>   -> listening-test-mx-accents.html and <scratchpad>/acentos.html
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const GKEY = (env.match(/^GEMINI_API_KEY=(.*)$/m)?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
if (!GKEY) { console.error('needs GEMINI_API_KEY in .env.local'); process.exit(1); }
const redact = (s) => String(s).split(GKEY).join('<key>');
const VOICE = 'es-419-assistant-2';
const PHRASE = 'Buenas tardes, pásele. Hoy tenemos tamales de mole y de rajas, bien calientitos. ¿Qué se le antoja? Ahorita le doy un poquito para que pruebe.';
const BASE = 'Eres una vendedora de mercado en México. Lo único que haces es decir en voz alta, tal cual y sin añadir nada, el texto que te manden. No saludes, no comentes, no traduzcas.';
const CONDITIONS = {
  baseline: { asked: 'sin ajuste', system: BASE },
  'code-es-MX': { asked: 'languageCode es-MX', system: BASE, languageCode: 'es-MX' },
  'prompt-cdmx': { asked: 'en el prompt: acento de la Ciudad de México', system: BASE + ' Hablas con acento de la Ciudad de México, como una chilanga.' },
  'prompt-norte': { asked: 'en el prompt: acento del norte (Monterrey)', system: BASE + ' Hablas con acento del norte de México, de Monterrey, Nuevo León.' },
  'prompt-oaxaca': { asked: 'en el prompt: acento de Oaxaca', system: BASE + ' Hablas con acento de Oaxaca, como una oaxaqueña.' },
  'prompt-yucatan': { asked: 'en el prompt: acento de Yucatán', system: BASE + ' Hablas con acento de Yucatán, como una yucateca de Mérida.' },
};
const ORDER = ['prompt-norte', 'baseline', 'prompt-oaxaca', 'code-es-MX', 'prompt-yucatan', 'prompt-cdmx'];
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();

function wav(chunks) {
  const pcm = Buffer.concat(chunks), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
function liveSay(cond) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${GKEY}`);
    let cur = [], said = '';
    const timer = setTimeout(() => { ws.close(); reject(new Error('timeout')); }, 60_000);
    const send = (o) => ws.send(JSON.stringify(o));
    let done = false;
    ws.addEventListener('open', () => send({ setup: {
      model: 'models/gemini-live-1',
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { ...(cond.languageCode ? { languageCode: cond.languageCode } : {}), voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
      systemInstruction: { parts: [{ text: cond.system }] }, outputAudioTranscription: {},
    } }));
    ws.addEventListener('message', async (ev) => {
      const raw = typeof ev.data === 'string' ? ev.data : Buffer.from(await ev.data.arrayBuffer()).toString('utf8');
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m.setupComplete) return send({ realtimeInput: { text: PHRASE } });
      const sc = m.serverContent;
      if (sc?.outputTranscription?.text) said += sc.outputTranscription.text;
      for (const p of sc?.modelTurn?.parts ?? []) if (p.inlineData?.data) cur.push(Buffer.from(p.inlineData.data, 'base64'));
      if (sc?.turnComplete) { done = true; clearTimeout(timer); ws.close(); resolve({ wav: wav(cur), said: said.trim() }); }
    });
    ws.addEventListener('error', (e) => { clearTimeout(timer); reject(new Error('socket ' + redact(e.message ?? e))); });
    ws.addEventListener('close', (e) => { if (!done) { clearTimeout(timer); reject(new Error(`closed early: ${e.code} ${redact(e.reason)}`)); } });
  });
}

fs.mkdirSync(here + 'audio-accents', { recursive: true });
for (const id of ORDER) {
  const f = `${here}audio-accents/${id}.wav`;
  if (fs.existsSync(f)) continue;
  const got = await liveSay(CONDITIONS[id]);
  fs.writeFileSync(f, got.wav);
  console.log(id, 'ok', (got.wav.length / 48000).toFixed(1) + ' s', norm(got.said) === norm(PHRASE) ? '' : 'WARNING said: ' + got.said);
}
const clips = ORDER.map((id) => ({ condition: id, asked: CONDITIONS[id].asked, audio: 'data:audio/wav;base64,' + fs.readFileSync(`${here}audio-accents/${id}.wav`).toString('base64') }));
const style = fs.readFileSync(here + 'listening-test-mx-live.template.html', 'utf8').match(/<style>[\s\S]*?<\/style>/)[0];
const fragment = fs.readFileSync(here + 'listening-test-mx-accents.template.html', 'utf8').replace('/*STYLE*/', style).replace('/*DATA*/null', JSON.stringify({ voice: VOICE, phrase: PHRASE, clips }));
const title = fragment.match(/<title>.*?<\/title>/)[0];
fs.writeFileSync(here + 'listening-test-mx-accents.html', `<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${title}${style}</head><body>${fragment.replace(title, '').replace(style, '')}</body></html>`);
if (process.argv[2]) fs.writeFileSync(process.argv[2] + '/acentos.html', fragment);
console.log('built, order:', ORDER.map((id, i) => `${i + 1}=${id}`).join(' '), `(${(fragment.length / 1e6).toFixed(1)} MB)`);
