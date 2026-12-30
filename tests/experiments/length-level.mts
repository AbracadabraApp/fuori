// Length at level, level 1 first (Josh, 2026-12-01: "lets see if it can hold length"; "pick a level to solve first").
// Josh's table: levels 1–2, one or two sentences then the question. Side by side on the same characters: 30c as live
// ("Speak briefly.") and 30c with that line in its place, worded as one unit so the sentences lead into the question
// (Josh: "it should think of the 2 sentences and question as a unit"). Counted by code: sentences in each turn's say
// list (question included, so 2–3 is in the table), words, replies and the wind-down apart. A direction count, no card.
// Level 3 (Josh, 2026-12-01: "pick one level", after Lalo and Lorena at step 3 ran 5 and 7 sentences a turn): LEVEL=3 picks
// his band for that level and counts what's heard before the learner speaks again: the reply to an answer plus the next
// trunk turn, as the engine sends them together (B69).
//   LEVEL=3 COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/length-level.mts <out dir> [characters=6]
import { mkdirSync, writeFileSync } from 'node:fs';
import { cities, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { writeWholeTree, treeSchema, TREE_TURNS, type Sentence, type TreeTurn } from '@/lib/app-tree';
import { readPromptFile, fill } from '@/lib/prompts/template';
import { withDialogueRules } from '@/lib/dialogue/rules';

const LEVEL = Number(process.env.LEVEL ?? 1);
// Josh's table: sentences before the question, levels 1–2: 1–2; 3–4: 2–3; 5–6: 3–4
const [LO, HI] = LEVEL <= 2 ? [1, 2] : LEVEL <= 4 ? [2, 3] : [3, 4];
const SAY = ['', 'one', 'two', 'three', 'four'];
const LINE = LEVEL === 1 ? 'At this level, each turn is one or two short sentences that lead into its question.'
  : `At this level, everything you say before they speak again, your reply to their answer included, is ${SAY[LO]} or ${SAY[HI]} short sentences that lead into its question.`;
const [dir, nArg] = process.argv.slice(2);
const N = Number(nArg ?? 6);
mkdirSync(dir, { recursive: true });

const base = withDialogueRules(fill(readPromptFile('app-tree.md').block('System'), { country: language.card.country, language: language.name }));
if (!base.includes('Speak briefly.')) throw new Error('30c no longer says "Speak briefly."');
const versions: Record<string, { system: string; schema?: object }> = { '30c': { system: base }, ...(process.env.LINE_TOO ? { 'level-line': { system: base.replace('Speak briefly.', LINE) } } : {}) };
// B76 at its source (Josh, 2026-12-01: "yes"): the question is its own field, so it can't share a sentence item
const withQuestion = JSON.parse(JSON.stringify(treeSchema(TREE_TURNS - 1)));
const turnDef = withQuestion.$defs.turn;
const sentence = turnDef.properties.say.items;
turnDef.properties = {
  lead: { type: 'array', items: sentence, description: 'The sentences before the question, leading into it' },
  question: { ...sentence, description: 'The question the turn ends on, alone: one sentence' },
  answers: turnDef.properties.answers,
};
turnDef.required = ['lead', 'question', 'answers'];
// Josh, 2026-12-01: his band includes the reply ("it includes reply"); the reply is one sentence, a short expression
// allowed ("replies look they wwould be responsive with 1 sentence - with spanish alowannce for the short expressions");
// the next turn fills the band's top after the reply and the question ("limit-reply+queestion")
const fill1 = SAY[HI - 1];
const versions_reply1 = () => REPLY1;
const REPLY1 = base.replace('Speak briefly.', `After they answer, they hear your reply and then your next turn together. Your reply is one sentence that responds to what they said; a short expression before it is fine. Each turn after the first is then ${fill1} short ${HI - 1 === 1 ? 'sentence' : 'sentences'} and its question. The first turn is ${SAY[HI]} short sentences and its question.`);
versions['reply-1'] = { system: REPLY1 };
// L1–L5 together (docs/archive/app-tree-edits.md; Josh, 2026-12-01: "ok - go"): L1 the line above; L2 the reply one sentence by
// format (no "more"); L3 "then add your own" out; L4 and L5 beside the answers
const oneReply = JSON.parse(JSON.stringify(treeSchema(TREE_TURNS - 1)));
const trim = (o: unknown): void => {
  if (!o || typeof o !== 'object') return;
  const x = o as { properties?: Record<string, { description?: string }>; required?: string[] };
  if (x.properties?.reply && x.properties?.more) {
    delete x.properties.more;
    x.required = x.required?.filter((r) => r !== 'more');
    x.properties.reply.description = 'The character\'s reply to this answer: one sentence; a short expression before it is fine';
  }
  Object.values(o).forEach(trim);
};
trim(oneReply);
if (JSON.stringify(oneReply).includes('"more"')) throw new Error('more still in the schema');
const L1 = versions['reply-1'].system;
for (const s of ['Start from what they just said, then add your own.', "never state a fact about their life you don't know."]) if (!L1.includes(s)) throw new Error(`30c no longer says: ${s}`);
versions['L1-L5'] = {
  system: L1.replace('Start from what they just said, then add your own.', 'Start from what they just said.')
    .replace("never state a fact about their life you don't know.", "never state a fact about their life you don't know. Both answers are right; your reply never tells them otherwise. Neither reply gives away what the next turn asks, and later turns use only what both replies said."),
  schema: oneReply,
};
// L3 undone (Josh, 2026-12-01: "1"): the L1-L5 run's replies turned to bare praise without "then add your own"
versions['L1-L5 no L3'] = { system: versions['L1-L5'].system.replace('Start from what they just said.', 'Start from what they just said, then add your own.'), schema: oneReply };
// The long source for the editor (Josh, 2026-12-01: "i thought we were editing level 6")
// A+B (Josh, 2026-12-01: "only the problematic settings - cafes in italy and churches in both"; "just do A+B"): one
// line by the place's kind, what life there is (A) and talk like a local, not a guidebook (B, Josh's, flowers and
// candles named: "i might risk it"). Only churches, and bars in Italy; every other place unchanged
const PLACE_LINES: Record<string, string> = {
  church: 'This church is a living parish. Talk to them as you would to someone from the parish. They don\'t need what a guidebook tells visitors, and this church isn\'t what an outsider imagines a church to be, flowers or candles: it\'s the faith and life of the people who come here: Mass, weddings, baptisms, first communions and funerals, the patron saint\'s day, processions, the choir, catechism, the neighbourhood\'s news.',
  bar: 'This is a neighbourhood bar. Talk to them as you would to a regular from the neighbourhood; they don\'t need the rules a guidebook tells tourists about Italian bars. Its life is its regulars and the rhythm of the day: who comes in when, the pastries from the bakery nearby, the newspaper and the football, the aperitivo, the family that runs it, the street outside.',
};
function withPlaceLine(system: string, c: { city: string; placeId?: string }): string {
  const place = cities.flatMap((x) => x.places).find((p) => p.id === c.placeId) as { kind?: string } | undefined;
  const kind = /church|chiesa/i.test(place?.kind ?? '') ? 'church' : place?.kind === 'bar' && process.env.COUNTRY !== 'es-mx' ? 'bar' : '';
  return kind ? `${system}\n\n${PLACE_LINES[kind]}` : system;
}
// The bar line alone, fixed (Josh, 2026-12-01: "its the particular rule"; "ok"): "as you would to a regular" out, since
// it turned the questions onto the learner's own habits
const BAR_LINE = 'This is a neighbourhood bar. They don\'t need the rules a guidebook tells tourists about Italian bars. Its life is its regulars and the rhythm of the day: who comes in when, the pastries from the bakery nearby, the newspaper and the football, the aperitivo, the family that runs it, the street outside.';
if (process.env.BAR_RUN) { for (const k of Object.keys(versions)) if (k !== '30c') delete versions[k]; versions['bar-line'] = { system: `${base}\n\n${BAR_LINE}` }; }
// The consultant (Josh, 2026-12-01: "go", on tree edit's memo to 30b/30c): 1 the reply one sentence by format (no
// "more"), 2 the length line, 3 "then add your own" kept, 5 the place's life where guidebook knowledge leans (Italian
// bars; churches only for clergy and sacristans, Josh: "I don't think we should change lines for restorers, etc" —
// matched by role here for the trial only; in the game it would be a field on those characters), 6 Josh's question line
const CHURCH_LINE = 'This church is a living parish. They don\'t need what a guidebook tells visitors: its life is the faith and the year of the people who come here: Mass, weddings, baptisms, first communions and funerals, the patron saint\'s day, processions, the choir, catechism, the neighbourhood\'s news.';
const QUESTION_LINE = 'Questions keep the conversation going. Ask about what you know: your place, your work, your world. Don\'t ask about the learner or their likes or preferences.';
function consultantSystem(system: string, c: { role: string; placeId?: string }): string {
  const place = cities.flatMap((x) => x.places).find((p) => p.id === c.placeId) as { kind?: string } | undefined;
  const line = /church|chiesa/i.test(place?.kind ?? '') && /parroc|sacerdot|padre|sacrist/i.test(c.role) ? CHURCH_LINE
    : place?.kind === 'bar' && process.env.COUNTRY !== 'es-mx' ? BAR_LINE : '';
  return [system, QUESTION_LINE, line].filter(Boolean).join('\n\n');
}
// The more field kept, told to stay empty (Josh, 2026-12-01: "yes"): removing it left 8 of 60 visits empty after turn 1,
// against 3 of 283 with it
const keepMore = JSON.parse(JSON.stringify(treeSchema(TREE_TURNS - 1)));
const emptyMore = (o: unknown): void => {
  if (!o || typeof o !== 'object') return;
  const x = o as { properties?: Record<string, { description?: string }> };
  if (x.properties?.reply && x.properties?.more) {
    x.properties.reply.description = 'The character\'s reply to this answer: one sentence; a short expression before it is fine';
    x.properties.more.description = 'Leave empty: the reply is one sentence';
  }
  Object.values(o).forEach(emptyMore);
};
emptyMore(keepMore);
if (process.env.CONSULTANT) { for (const k of Object.keys(versions)) delete versions[k]; versions['consultant'] = { system: versions_reply1(), schema: process.env.KEEP_MORE ? keepMore : oneReply }; }
if (process.env.AB_ONLY) { for (const k of Object.keys(versions)) delete versions[k]; versions['A+B'] = { system: base }; }
if (process.env.ONLY_30C) for (const k of Object.keys(versions)) if (k !== '30c') delete versions[k];
if (process.env.ONLY_NEW) { delete versions['reply-1']; delete versions['L1-L5']; }
if (false) versions['line+question'] = { system: versions['level-line'].system, schema: withQuestion };

// One character from each of the first N shown cities, the first place that has one
const cast = process.env.ALL_BARS ? cities.flatMap((c) => c.places.filter((p) => (p as { kind?: string }).kind === 'bar').flatMap((p) => { const ch = characterForVisit(c.id, p.id); return ch ? [ch] : []; })) : process.env.CAST ? process.env.CAST.split(',').map((x) => { const [c, p] = x.split('/'); const ch = characterForVisit(c, p); if (!ch) throw new Error(`no character at ${x}`); return ch; }) : cities.flatMap((c) => { const p = c.places.find((pl) => characterForVisit(c.id, pl.id)); return p ? [characterForVisit(c.id, p.id)!] : []; }).slice(0, N);

const words = (ss: Sentence[]) => ss.reduce((n, s) => n + s.text.replace(/\*/g, '').split(/\s+/).filter(Boolean).length, 0);
const rows: string[] = [];
const out: Record<string, unknown[]> = {};
for (const [name, { system, schema }] of Object.entries(versions)) {
  const trees = await Promise.all(cast.map(async (c) => {
    const sys = name === 'A+B' ? withPlaceLine(system, c) : name === 'consultant' ? consultantSystem(system, c) : system;
    try { const t0 = Date.now(); const tree = await writeWholeTree(c, LEVEL, undefined, new Date(), sys, false, TREE_TURNS - 1, schema); return { c, tree, ms: Date.now() - t0 }; }
    catch (e) { console.log(`${name} ${c.name}: ${(e as Error).message}`); return undefined; }
  }));
  out[name] = trees.filter(Boolean).map((t) => ({ who: `${t!.c.name}, ${t!.c.role}`, ms: t!.ms, turns: t!.tree.turns, windDown: t!.tree.windDown }));
  const turns: TreeTurn[] = trees.flatMap((t) => t?.tree.turns ?? []);
  // A sentence of three words or fewer is a short expression ("¡Muy bien!"), not counted (Josh's allowance)
  const real = (x: string) => x.replace(/\*/g, '').split(/(?<=[.!?…])\s+/).filter((y) => y.trim().split(/\s+/).length > 3).length;
  const said = turns.map((t) => real(t.say.map((x) => x.text).join(' ')));
  const merged = turns.flatMap((t) => t.say).filter((x) => real(x.text) > 1).length;
  const inTable = said.filter((n) => n >= LO + 1 && n <= HI + 1).length;
  // Heard after an answer: its reply, then the next trunk turn (the engine sends them together)
  const heard = trees.flatMap((t) => (t ? t.tree.turns.slice(1).flatMap((next, i) => t.tree.turns[i].answers.map((a) => real([...a.reply, ...next.say].map((x) => x.text).join(' ')))) : []));
  const heardIn = heard.filter((n) => n >= LO + 1 && n <= HI + 1).length;
  const chars = (ss: Sentence[]) => ss.reduce((n, s) => n + s.text.replace(/\*/g, '').length, 0);
  const heardChars = trees.flatMap((t) => (t ? t.tree.turns.slice(1).flatMap((next, i) => t.tree.turns[i].answers.map((a) => chars([...a.reply, ...next.say]))) : []));
  const replies = turns.flatMap((t) => t.answers.map((a) => a.reply.length));
  const wind = trees.flatMap((t) => (t ? [t.tree.windDown.say.length] : []));
  const avg = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)).toFixed(1);
  const dist = (xs: number[]) => Object.entries(xs.reduce<Record<number, number>>((m, x) => ({ ...m, [x]: (m[x] ?? 0) + 1 }), {})).map(([k, v]) => `${k}:${v}`).join(' ');
  const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
  rows.push(`| ${name} | ${trees.filter(Boolean).length} | ${heardIn}/${heard.length} | ${dist(heard)} | ${med(heard)} | ${med(heardChars)} | ${inTable}/${said.length} | ${merged} | ${dist(said)} | ${avg(turns.map((t) => words(t.say)))} | ${Math.max(...turns.map((t) => words(t.say)))} | ${avg(replies)} | ${dist(wind)} |`);
}
const table = [`Level ${LEVEL}, ${process.env.COUNTRY ?? 'it'}, ${cast.length} characters: ${cast.map((c) => c.name).join(', ')}`, '',
  `| version | trees | heard after an answer in band (${LO + 1}–${HI + 1} incl. Q) | heard sentences (n:turns) | heard, median | heard characters in the language, median | trunk turns in band | items holding 2+ sentences | trunk sentences (n:turns) | words per trunk turn, avg | words, longest | reply sentences, avg | wind-down sentences |`,
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|', ...rows].join('\n');
console.log(table);
writeFileSync(`${dir}/counts.md`, table + '\n');
const ex = Object.entries(out).map(([name, trees]) => [`## ${name}`, ...(trees as { who: string; turns: TreeTurn[] }[]).flatMap((v) => v.turns.slice(0, 3).flatMap((t, i) => i + 1 >= v.turns.length ? [] : [
  `**${v.who}**, turn ${i + 1}: ${t.say.map((x) => x.text).join(' ')}`, ...t.answers.map((a) => `- *${a.text}* → ${[...a.reply, ...v.turns[i + 1].say].map((x) => x.text).join(' ')}`), ''].slice(0, i === 0 ? 99 : 4)))].join('\n')).join('\n\n');
writeFileSync(`${dir}/examples.md`, ex.replace(/\*\*(?=[^*])/g, '**') + '\n');
writeFileSync(`${dir}/trees.json`, JSON.stringify(out, null, 1));
