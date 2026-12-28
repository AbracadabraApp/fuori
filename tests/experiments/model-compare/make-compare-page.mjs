// A local side-by-side page (compare-tts-live.html) for listening: per voice, the three listening-test lines from the
// text-to-speech model and from gemini-live-1, then the Live model's in-character clips. Audio is linked by relative path
// (audio/, audio-live/), so open the page from this folder. Not for testers; the tester page is listening-test-mx.html.
//   node make-compare-page.mjs
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const VOICES = ['concierge-7', 'tutor-3', 'assistant-2', 'concierge-2', 'assistant-6', 'concierge-8'].map((v) => 'es-419-' + v);
const meta = JSON.parse(fs.readFileSync(here + 'gemini-voices-mexico.json', 'utf8'));
const has = (f) => fs.existsSync(here + f);
const player = (f) => (has(f) ? `<audio controls preload="none" src="${f}"></audio>` : '<em>missing</em>');
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

let body = '';
VOICES.forEach((id, i) => {
  const m = meta.find((x) => x.id === id);
  body += `<section><h2>Voz ${i + 1}: ${esc(m.display_name)} <small>${esc(m.gender)}, ${esc(m.description.split('.')[0])}</small></h2>`;
  body += '<table><tr><th>Línea</th><th>Texto a voz (TTS)</th><th>gemini-live-1</th></tr>';
  for (const n of [1, 2, 3]) body += `<tr><td>${n}</td><td>${player(`audio/${id}-${n}.wav`)}</td><td>${player(`audio-live/${id}-read-${n}.wav`)}</td></tr>`;
  body += '</table>';
  const chela = [1, 2].filter((n) => has(`audio-live/${id}-chela-${n}.wav`));
  if (chela.length) body += `<p>Live, as Doña Chela (a learner says hello, then "me llamo Josué"):</p>` + chela.map((n) => player(`audio-live/${id}-chela-${n}.wav`)).join('');
  body += '</section>';
});

fs.writeFileSync(here + 'compare-tts-live.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>TTS vs Live voices</title>
<style>body{font:16px/1.5 system-ui;max-width:860px;margin:0 auto;padding:16px;background:#faf6ef;color:#2b2420}@media(prefers-color-scheme:dark){body{background:#1c1815;color:#f1e9de}}
section{margin:20px 0;padding:14px;border:1px solid #8884;border-radius:12px}small{font-weight:400;opacity:.7}table{width:100%;border-collapse:collapse}td,th{padding:6px;text-align:left}audio{width:100%}</style></head>
<body><h1>Same voices: text-to-speech model vs gemini-live-1</h1><p>Same six Mexico Spanish voices, same three lines. The Live model was told only to say the text it was sent. Open this file from its own folder.</p>${body}</body></html>`);
console.log('compare-tts-live.html written');
