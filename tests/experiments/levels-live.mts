// Does Live bring in more Spanish as the learner line changes from Level 0 to 1 to 2? (2026-12-30, Josh's question: "does the model introduce more
// Spanish according to the learner?") The same six characters at Levels 0, 1 and 2 of open-levels.md (version 2026-12-30a), on a minted token as the
// phone gets it, in text through the output transcription, with seven fixed English learner lines, one visit each, first meeting, 8 character turns,
// no ending notes. A Claude judge lists the {language} in each line (exact quotes, a name or a phrase, and whether its meaning is given); code counts.
// For reading, not a verdict.
//   COUNTRY=es-mx npx tsx --env-file-if-exists=.env.local tests/experiments/levels-live.mts [levels, default 0,1,2]  -> results/levels-live-<time>.json and .md
import fs from 'node:fs';
import { visits, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { mintLiveToken } from '@/lib/live-session';
import { openLevelText } from '@/lib/app-tree';
import { anthropic, CLAUDE_MODEL, noThinkingFor, replyText } from '@/lib/claude';

const IDS = ['nacho-taquero', 'itzel-guia-na-bolom', 'efren-monte-alban', 'mari-tendera', 'marisol-ceramista', 'ramon-mirador'];
const LEVELS = (process.argv[2] ?? '0,1,2').split(',').map(Number);
// An optional tag for the condition (e.g. learner-only: the scaffolding lines blanked in open-levels.md), in the file names and the heading
const TAG = process.argv[3] ? `-${process.argv[3]}` : '';
// The same lines as culture-engines.mts: generic, English, none asks for Spanish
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
const ONLY = process.env.ONLY; // e.g. ONLY=mari-tendera to run one character
const picked = IDS.filter((id) => !ONLY || ONLY.split(',').includes(id)).map((id) => all.find((x) => x.person!.id === id) ?? (() => { throw new Error(`no visit for ${id}`); })());

type Person = NonNullable<(typeof all)[number]['person']>;
type Turn = { who: 'npc' | 'learner'; text: string };

async function liveVisit(person: Person, level: number): Promise<Turn[]> {
  const live = await mintLiveToken(person, level);
  const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${live.token}`);
  return new Promise((resolve, reject) => {
    const turns: Turn[] = [];
    let text = '', n = 0, done = false;
    const finish = (err?: string) => { if (done) return; done = true; clearTimeout(t); try { ws.close(); } catch { /* closed */ } err ? reject(new Error(err)) : resolve(turns); };
    const t = setTimeout(() => finish(`timeout at turn ${n}`), 150_000);
    ws.addEventListener('open', () => ws.send(JSON.stringify({ setup: { model: live.model } })));
    ws.addEventListener('error', () => finish('socket error'));
    ws.addEventListener('close', (e) => { if (n < TURNS) finish(`closed early at turn ${n}: ${(e as CloseEvent).code} ${(e as CloseEvent).reason}`); });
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

// The judge lists the language in each of the character's lines; code counts the words in the quotes
type Item = { quote: string; kind: 'name' | 'phrase'; meaningGiven: boolean };
type Judged = { line: number; items: Item[] }[];
const SCHEMA = {
  type: 'object',
  properties: { lines: { type: 'array', items: { type: 'object', properties: {
    line: { type: 'integer' },
    items: { type: 'array', items: { type: 'object', properties: {
      quote: { type: 'string' }, kind: { type: 'string', enum: ['name', 'phrase'] }, meaningGiven: { type: 'boolean' },
    }, required: ['quote', 'kind', 'meaningGiven'], additionalProperties: false } },
  }, required: ['line', 'items'], additionalProperties: false } } },
  required: ['lines'], additionalProperties: false,
};
async function judge(lines: string[]): Promise<Judged> {
  const L = language.name;
  const r = await anthropic.messages.create({
    model: CLAUDE_MODEL, max_tokens: 16000, ...noThinkingFor(CLAUDE_MODEL),
    messages: [{ role: 'user', content: `These are the lines a character says to someone who is learning ${L}, numbered. For each line, list every stretch of it that is in ${L} (not English): copy the exact words as a short quote. For each: kind "name" if it only names a dish, a place, a person, a festival or a thing (a proper or cultural name), "phrase" if it is a word or phrase used as language (a greeting, a request, an expression, an ordinary word); meaningGiven true if the line or the sentence around it says in English what it means. A line fully in English has an empty list.\n\n${lines.map((l, i) => `${i + 1}. ${l}`).join('\n')}\n\nReply with JSON.` }],
    output_config: { format: { type: 'json_schema', schema: SCHEMA } },
  } as Parameters<typeof anthropic.messages.create>[0]);
  return (JSON.parse(replyText(r as Parameters<typeof replyText>[0])) as { lines: Judged }).lines;
}
const wc = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

type Row = { id: string; name: string; level: number; turns: Turn[]; error?: string; judged?: Judged };
const rows: Row[] = [];
const jobs = picked.flatMap((x) => LEVELS.map((level) => ({ x, level })));
let next = 0;
await Promise.all(Array.from({ length: 3 }, async () => {
  while (next < jobs.length) {
    const { x, level } = jobs[next++];
    const row: Row = { id: x.person!.id, name: x.person!.name, level, turns: [] };
    try { row.turns = await liveVisit(x.person!, level); } catch (e) { row.error = String((e as Error).message); }
    rows.push(row);
    console.log(`${rows.length}/${jobs.length} level ${level} ${row.id}${row.error ? ' ERROR ' + row.error : ''}`);
  }
}));
await Promise.all(rows.filter((r) => !r.error).map(async (r) => { r.judged = await judge(r.turns.filter((t) => t.who === 'npc').map((t) => t.text)); }));

const stat = (level: number) => {
  const rs = rows.filter((r) => r.level === level && r.judged);
  const npc = rs.flatMap((r) => r.turns.filter((t) => t.who === 'npc'));
  const items = rs.flatMap((r) => r.judged!.flatMap((j) => j.items));
  const phrases = items.filter((i) => i.kind === 'phrase');
  const spWords = items.reduce((a, i) => a + wc(i.quote), 0);
  const words = npc.reduce((a, t) => a + wc(t.text), 0);
  const withPhrase = rs.reduce((a, r) => a + r.judged!.filter((j) => j.items.some((i) => i.kind === 'phrase')).length, 0);
  return { visits: rs.length, turns: npc.length, wordsPerTurn: words / Math.max(1, npc.length), spanishShare: spWords / Math.max(1, words), phrasesPerVisit: phrases.length / Math.max(1, rs.length), phraseTurns: withPhrase, namesPerVisit: items.filter((i) => i.kind === 'name').length / Math.max(1, rs.length), phraseMeaningGiven: phrases.filter((i) => i.meaningGiven).length, phraseCount: phrases.length };
};

const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const dir = new URL('./results/', import.meta.url).pathname;
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(`${dir}levels-live${TAG}-${stamp}.json`, JSON.stringify({ learnerLines: LEARNER, levelLines: LEVELS.map((l) => ({ n: l, ...openLevelText(l) })), rows }, null, 1));
const md = [`# Live at Levels ${LEVELS.join(', ')}${TAG} (${stamp})`, '', `Learner lines: ${LEARNER.map((l) => `"${l}"`).join(' | ')}`, ''];
for (const l of LEVELS) md.push(`Level ${l}: ${JSON.stringify(openLevelText(l))}`, '');
for (const id of IDS) for (const l of LEVELS) {
  const r = rows.find((x) => x.id === id && x.level === l);
  if (!r) continue;
  md.push(`## ${r.name}, Level ${l}`, '', r.error ? `ERROR ${r.error}` : r.turns.map((t) => `**${t.who === 'npc' ? 'Character' : 'Learner'}:** ${t.text}`).join('\n\n'), '');
}
fs.writeFileSync(`${dir}levels-live${TAG}-${stamp}.md`, md.join('\n'));
console.log(`\nvisits that ran: ${rows.filter((r) => !r.error).length} of ${jobs.length}`);
for (const l of LEVELS) {
  const s = stat(l);
  console.log(`Level ${l}: ${s.visits} visits, ${s.turns} turns, ${s.wordsPerTurn.toFixed(1)} words/turn, Spanish ${(s.spanishShare * 100).toFixed(1)}% of words, phrases/visit ${s.phrasesPerVisit.toFixed(1)} (in ${s.phraseTurns} turns, meaning given ${s.phraseMeaningGiven}/${s.phraseCount}), names/visit ${s.namesPerVisit.toFixed(1)}`);
}
console.log(`${dir}levels-live${TAG}-${stamp}.md`);
