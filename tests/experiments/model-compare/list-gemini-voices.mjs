// Lists the Gemini Live voice library through the API and saves it, to see what AI Studio's
// ten-language filter leaves out (2026-12-23). Reads GEMINI_API_KEY (or GOOGLE_API_KEY) from
// .env.local; never prints it. Listing makes no audio, so it should cost nothing.
//   node list-gemini-voices.mjs
// The endpoint comes from a third-party report, not Google's docs: if it is wrong, the status
// and the first 400 characters of the reply are printed so the right one can be found.
import fs from 'node:fs';
const here = new URL('.', import.meta.url).pathname;
const env = fs.readFileSync(here + '../../../.env.local', 'utf8');
const pick = (n) => (env.match(new RegExp(`^${n}=(.*)$`, 'm'))?.[1] ?? '').trim().replace(/^["']|["']$/g, '');
const key = pick('GEMINI_API_KEY') || pick('GOOGLE_API_KEY');
if (!key) { console.error('Add GEMINI_API_KEY=... to .env.local first.'); process.exit(1); }

const base = 'https://generativelanguage.googleapis.com/v1beta/voices';
let all = [], token = '', pages = 0;
do {
  const url = `${base}?type=prebuilt&pageSize=1000${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`;
  const res = await fetch(url, { headers: { 'x-goog-api-key': key } });
  const text = await res.text();
  if (!res.ok) { console.error('status', res.status, '\n', text.slice(0, 400)); process.exit(1); }
  const j = JSON.parse(text);
  const list = j.voices ?? j.prebuiltVoices ?? j.items ?? [];
  if (!pages && !list.length) { console.error('No voice list in the reply. Top-level keys:', Object.keys(j)); fs.writeFileSync(here + 'gemini-voices-raw.json', text); process.exit(1); }
  all = all.concat(list); token = j.nextPageToken ?? j.next_page_token ?? ''; pages++;
} while (token && pages < 20);

fs.writeFileSync(here + 'gemini-voices.json', JSON.stringify(all, null, 2));
const flat = (v) => JSON.stringify(v).toLowerCase();
const count = (re) => all.filter((v) => re.test(flat(v))).length;
console.log(`voices: ${all.length}`);
console.log('fields on a voice:', Object.keys(all[0] ?? {}).join(', '));
console.log('first voice:', JSON.stringify(all[0]).slice(0, 500));
for (const [label, re] of [['mentions Mexico / es-MX', /mexic|es-mx|es_mx/], ['mentions Spain / Castilian / es-ES', /spain|castil|es-es/], ['mentions Latin America / es-419 / es-US', /latin am|es-419|es-us/], ['mentions Italy / it-IT', /ital|it-it/]])
  console.log(`${label}: ${count(re)}`);
const mx = all.filter((v) => /mexic|es-mx|es_mx/.test(flat(v)));
fs.writeFileSync(here + 'gemini-voices-mexico.json', JSON.stringify(mx, null, 2));
console.log('\nMexican voices (also saved to gemini-voices-mexico.json):');
for (const v of mx.slice(0, 60)) console.log(' -', v.displayName ?? v.name ?? v.voiceName ?? '', '|', (v.description ?? '').slice(0, 140));
