// Live and the Claude engine at Level 0 (English), the same six characters and the same fixed learner lines, read by culture-read.ts (2026-12-30).
// Josh: "measure here and measure later when live speaks spanish". One visit per character per engine, first meeting, no memory, 8 character
// turns, no ending notes (the wind-down and close are not part of this). Live runs in text through the output transcription on a minted token (what
// the phone gets); the Claude engine runs through a local server (`x-fuori-engine: open:0`, test database). For reading, not a verdict.
//   COUNTRY=es-mx npx tsx --env-file-if-exists=.env.local tests/experiments/culture-engines.mts [serverUrl]  -> results/culture-engines-<time>.json and .md
import fs from 'node:fs';
import { visits } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { mintLiveToken, liveSetup } from '@/lib/live-session';
import { cultureRead, type SetRead } from '../conversations/culture-read';
import type { Line } from '../conversations/measure';

const SERVER = process.argv[2] ?? 'http://localhost:3100';
const IDS = ['nacho-taquero', 'itzel-guia-na-bolom', 'efren-monte-alban', 'mari-tendera', 'marisol-ceramista', 'ramon-mirador'];
// The same seven lines for everyone and both engines: generic, English, none about the learner's own life
const LEARNER = [
  'Hi! What do you recommend?',
  'That sounds good. Tell me about this place.',
  "What's it like around here?",
  'How did you end up doing this work?',
  'What does a normal day look like for you?',
  'Is there anything special people do here at this time of year?',
  'That was interesting. I should get going, thanks for the chat!',
];
const TURNS = LEARNER.length + 1;

const all = visits.map((v) => ({ v, person: characterForVisit(v.city.id, v.place.id) })).filter((x) => x.person);
const picked = IDS.map((id) => all.find((x) => x.person!.id === id) ?? (() => { throw new Error(`no visit for ${id}`); })());

type Turn = { who: 'npc' | 'learner'; text: string; en?: string };

async function liveVisit(person: NonNullable<(typeof all)[number]['person']>): Promise<Turn[]> {
  const live = await mintLiveToken(person, 0);
  const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${live.token}`);
  return new Promise((resolve, reject) => {
    const turns: Turn[] = [];
    let text = '', n = 0, done = false;
    const finish = (err?: string) => { if (done) return; done = true; clearTimeout(t); try { ws.close(); } catch { /* closed */ } err ? reject(new Error(err)) : resolve(turns); };
    const t = setTimeout(() => finish(`timeout at turn ${n}`), 150_000);
    ws.addEventListener('open', () => ws.send(JSON.stringify({ setup: { model: live.model } })));
    ws.addEventListener('error', () => finish('socket error'));
    ws.addEventListener('close', () => { if (n < TURNS) finish(`closed early at turn ${n}`); });
    ws.addEventListener('message', async (ev) => {
      const m = JSON.parse(ev.data instanceof Blob ? await ev.data.text() : String(ev.data));
      if (m.setupComplete) ws.send(JSON.stringify({ realtimeInput: { text: live.firstTurn } }));
      if (m.toolCall) ws.send(JSON.stringify({ toolResponse: { functionResponses: m.toolCall.functionCalls.map((f: { id: string; name: string }) => ({ id: f.id, name: f.name, response: { ok: true } })) } }));
      const sc = m.serverContent;
      if (sc?.outputTranscription?.text) text += sc.outputTranscription.text;
      if (sc?.turnComplete) {
        n++; turns.push({ who: 'npc', text: text.trim() }); text = '';
        if (n >= TURNS) return finish();
        const said = LEARNER[n - 1];
        turns.push({ who: 'learner', text: said });
        ws.send(JSON.stringify({ realtimeInput: { text: said } }));
      }
    });
  });
}

let token = '';
async function claudeVisit(person: NonNullable<(typeof all)[number]['person']>, cityId: string, placeId: string): Promise<{ turns: Turn[]; promptVersion: string }> {
  const call = async (body: object) => {
    const res = await fetch(`${SERVER}/v1/turn`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, 'x-fuori-engine': 'open:0' }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error(`/v1/turn ${res.status} ${(await res.text()).slice(0, 200)}`);
    return (await res.json()) as { line: string; en?: string; conversationId: string; promptVersion?: string; engine?: string };
  };
  const turns: Turn[] = [];
  const first = await call({ cityId, placeId });
  if (first.engine !== 'open') throw new Error(`the open engine did not play: engine=${first.engine}, prompt ${first.promptVersion}`);
  turns.push({ who: 'npc', text: first.line, en: first.en });
  for (const said of LEARNER) {
    turns.push({ who: 'learner', text: said });
    const r = await call({ cityId, placeId, conversationId: first.conversationId, learnerSaid: said });
    turns.push({ who: 'npc', text: r.line, en: r.en });
  }
  return { turns, promptVersion: first.promptVersion ?? '' };
}

const reg = (await (await fetch(`${SERVER}/v1/auth/device`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json()) as { token: string };
token = reg.token;

type Row = { id: string; name: string; engine: 'live' | 'claude'; turns: Turn[]; promptVersion?: string; error?: string; read?: SetRead };
const rows: Row[] = [];
const jobs = picked.flatMap((x) => (['live', 'claude'] as const).map((engine) => ({ x, engine })));
let next = 0;
await Promise.all(Array.from({ length: 3 }, async () => {
  while (next < jobs.length) {
    const { x, engine } = jobs[next++];
    const person = x.person!;
    const row: Row = { id: person.id, name: person.name, engine, turns: [] };
    try {
      if (engine === 'live') row.turns = await liveVisit(person);
      else { const r = await claudeVisit(person, x.v.city.id, x.v.place.id); row.turns = r.turns; row.promptVersion = r.promptVersion; }
    } catch (e) { row.error = String((e as Error).message); }
    rows.push(row);
    console.log(`${rows.length}/${jobs.length} ${engine} ${person.id}${row.error ? ' ERROR ' + row.error : ''}`);
  }
}));

// The culture read, per character and engine (two readings each)
await Promise.all(rows.filter((r) => !r.error && r.turns.length).map(async (r) => {
  const lines: Line[] = r.turns.map((t) => ({ who: t.who, text: t.text }) as Line);
  r.read = await cultureRead([lines], r.name);
}));

const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const dir = new URL('./results/', import.meta.url).pathname;
fs.mkdirSync(dir, { recursive: true });
const prompts = Object.fromEntries(picked.map((x) => [x.person!.id, liveSetup(x.person!, 0).systemInstruction.parts[0].text]));
fs.writeFileSync(`${dir}culture-engines-${stamp}.json`, JSON.stringify({ learnerLines: LEARNER, rows: rows.map(({ read, ...r }) => ({ ...r, read: read && { ...read, readings: undefined } })), livePrompts: prompts }, null, 1));
const md = [`# Live and Claude at Level 0, culture read (${stamp})`, '', `Learner lines, the same for both: ${LEARNER.map((l) => `"${l}"`).join(' | ')}`, ''];
for (const id of IDS) for (const engine of ['live', 'claude'] as const) {
  const r = rows.find((x) => x.id === id && x.engine === engine);
  if (!r) continue;
  md.push(`## ${r.name} (${id}), ${engine}${r.promptVersion ? ` [${r.promptVersion}]` : ''}`, '', r.error ? `ERROR ${r.error}` : r.turns.map((t) => `**${t.who === 'npc' ? 'Character' : 'Learner'}:** ${t.text}`).join('\n\n'), '');
  if (r.read) md.push(`Read: ${r.read.items.toFixed(1)} items (stable ${r.read.stable.toFixed(1)}), particular and her own ${r.read.particularOwn.toFixed(1)}, reference share ${(r.read.referenceShare * 100).toFixed(0)}%`, '');
}
fs.writeFileSync(`${dir}culture-engines-${stamp}.md`, md.join('\n'));

// The summary: per engine, over the characters that ran on both
const ok = IDS.filter((id) => ['live', 'claude'].every((e) => rows.find((r) => r.id === id && r.engine === e && r.read)));
const sum = (engine: string, f: (r: SetRead) => number) => ok.reduce((a, id) => a + f(rows.find((r) => r.id === id && r.engine === engine)!.read!), 0);
console.log(`\ncharacters read on both engines: ${ok.length} of ${IDS.length}`);
for (const engine of ['live', 'claude']) {
  const sp = rows.filter((r) => r.engine === engine && r.id && ok.includes(r.id)).flatMap((r) => r.turns.filter((t) => t.who === 'npc'));
  const mixed = sp.filter((t) => t.en !== undefined && t.en.trim() !== t.text.trim()).length;
  console.log(`${engine}: items ${sum(engine, (r) => r.items).toFixed(1)}, stable ${sum(engine, (r) => r.stable).toFixed(1)}, particular+own ${sum(engine, (r) => r.particularOwn).toFixed(1)}, reference share ${(sum(engine, (r) => r.referenceShare) / Math.max(1, ok.length) * 100).toFixed(0)}%, character turns ${sp.length}${engine === 'claude' ? `, lines that differ from their English (have Spanish) ${mixed}` : ''}`);
}
console.log(`${dir}culture-engines-${stamp}.md`);
