// Tree edit (Josh, 2026-12-01: the name). Write long, then edit (Josh, 2026-12-01: "another idea i had is write long and edit"; "go"). 30c's long trees from
// the length runs are cut to his band for the level by a second call that only edits: the reply one sentence, the
// question following from the sentence before it, nothing a reply gives away of the next question, no wrong answers,
// no question about what they like. Counted as length-level.mts counts (heard after an answer, sentences of three
// words or fewer not counted), with the long and edited forks side by side in English. A direction count, no card.
//   npx tsx --env-file=.env.local tests/experiments/edit-tree.mts <trees.json> <level> <out dir> [country]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ask } from './common.mjs';
import { TURN_MODEL } from '@/lib/claude';
import { language } from '@/content';

type S = { text: string; en: string };
type Turn = { say: S[]; answers: { text: string; en: string; reply: S[] }[] };
type Tree = { who: string; turns: Turn[]; windDown: Turn };

const [file, levelArg, dir] = process.argv.slice(2);
const LEVEL = Number(levelArg);
const [LO, HI] = LEVEL <= 2 ? [1, 2] : LEVEL <= 4 ? [2, 3] : [3, 4];
const SAY = ['no', 'one', 'two', 'three', 'four'];
mkdirSync(dir, { recursive: true });
const trees = (JSON.parse(readFileSync(file, 'utf8')) as Record<string, Tree[]>)['30c'];

// EDITOR=e1: E1's culture line (docs/archive/app-tree-edits.md; Josh: "yes - but you need to run vs. a church, artist, cafe")
// v3 (Josh, 2026-12-01): more power to the editor ("save culturre, avoid questions to answer with a single word"),
// fewer directions in order ("a lot and a bit jumbled"), his question line ("questions keep the conversation going - ask
// about what you know - don't ask about the learner or their likes or preferences"), the level as App Tree's ¶2 says it
const levels = 'Beginners climb six levels. At level 1 the learner knows almost no {language}: short sentences, short answers. Each level asks a little more, with longer sentences and fuller answers, and by level 6 they can hold a simple conversation in their own words.';
const system = process.env.EDITOR === 'v1' ? `You edit one visit of a spoken language-learning game. It's a trunk with forks: each turn ends on a question; the learner says one of two answers; they then hear your reply to that answer and the next turn, together.

Cut it to fit level ${LEVEL}. After an answer they hear ${HI + 1} sentences in all, the question included: a reply of one sentence that takes up their answer (a short expression like "Bravo!" before it is fine and isn't counted), then ${SAY[HI - 1]} ${HI - 1 === 1 ? 'sentence' : 'sentences'} and the question. Turn 1 has no reply: ${SAY[HI]} sentences and its question.

Cut; don't add. In each turn keep the most interesting thing particular to the place and drop the rest. The question follows from the sentence just before it. A reply never gives away what the next turn asks, and the next turn works after either reply. Both answers are right; no reply tells them otherwise. No question asks what they like or prefer. Keep each sentence's language, English and asterisks as written; reword only where a cut leaves a seam. Keep the answers unless the question they answer changed. Keep the wind-down.` : `You edit one visit of a spoken language-learning game, written as a trunk with forks: each turn ends on a question, the learner says one of two answers, and then hears the character's reply and the next turn together. You may cut, join and reword, and rewrite answers.

Level. ${levels.replace('{language}', language.name)} This visit is for level ${LEVEL}: after an answer they hear ${HI + 1} sentences, a one-sentence reply and then the rest of the turn ending on its question. Turn 1 has no reply: ${SAY[HI]} sentences and its question. A short expression like "Bravo!" doesn't count.

Keep the culture. ${process.env.EDITOR === 'e1' ? 'In each turn, keep what a local would tell a friend, not what a guidebook says; drop the fact every visitor already knows.' : "In each turn, keep what's particular to this place and its people over general remarks and praise."}

Questions. Questions keep the conversation going. Ask about what the character knows: their place, work and world. Don't ask about the learner or their likes or preferences. Each question follows from the sentence before it and takes more than a word to answer, where possible.

Answers. Both are right, and neither reply gives away the next question.`;

const sentence = { type: 'object', properties: { text: { type: 'string' }, en: { type: 'string' } }, required: ['text', 'en'], additionalProperties: false };
const turn = {
  type: 'object',
  properties: {
    say: { type: 'array', items: sentence },
    answers: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, en: { type: 'string' }, reply: { type: 'array', items: sentence } }, required: ['text', 'en', 'reply'], additionalProperties: false } },
  },
  required: ['say', 'answers'],
  additionalProperties: false,
};
const schema = { type: 'object', properties: { turns: { type: 'array', items: turn }, windDown: turn }, required: ['turns', 'windDown'], additionalProperties: false };

const edited = await Promise.all(trees.map(async (t) => {
  if (t.turns.some((x) => !x.say.length)) return undefined;
  try {
    const out = JSON.parse(await ask(JSON.stringify({ turns: t.turns, windDown: t.windDown }), { system, schema, max: 16000, model: TURN_MODEL })) as { turns: Turn[]; windDown: Turn };
    return { who: t.who, ...out };
  } catch (e) { console.log(`${t.who}: ${(e as Error).message}`); return undefined; }
}));

const real = (ss: S[]) => ss.map((s) => s.text).join(' ').replace(/\*/g, '').split(/(?<=[.!?…])\s+/).filter((y) => y.trim().split(/\s+/).length > 3).length;
const heard = (ts: Turn[]) => ts.slice(1).flatMap((next, i) => ts[i].answers.map((a) => real([...a.reply, ...next.say])));
const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const dist = (xs: number[]) => Object.entries(xs.reduce<Record<number, number>>((m, x) => ({ ...m, [x]: (m[x] ?? 0) + 1 }), {})).map(([k, v]) => `${k}:${v}`).join(' ');
const pairs = trees.map((t, i) => [t, edited[i]] as const).filter(([, e]) => e);
const rows = (['long', 'edited'] as const).map((name, j) => {
  const h = pairs.flatMap((p) => heard((p[j] as Tree).turns));
  const aw = pairs.flatMap((p) => (p[j] as Tree).turns.flatMap((t) => t.answers.map((a) => a.text.split(/\s+/).filter(Boolean).length)));
  const ww = pairs.flatMap((p) => { const ts = (p[j] as Tree).turns; return ts.slice(1).flatMap((n, i) => ts[i].answers.map((a) => [...a.reply, ...n.say].map((x) => x.text).join(' ').split(/\s+/).length)); });
  return `| ${name} | ${pairs.length} | ${h.filter((n) => n >= LO + 1 && n <= HI + 1).length}/${h.length} | ${dist(h)} | ${med(h)} | ${med(ww)} | ${med(aw)} | ${aw.filter((n) => n <= 2).length}/${aw.length} |`;
});
const table = [`Level ${LEVEL}, ${process.argv[5] ?? ''} ${pairs.length} trees`, '', '| version | trees | heard after an answer in band | heard sentences (n:turns) | median | words heard, median | answer words, median | answers of 1–2 words |', '|---|---|---|---|---|---|---|---|', ...rows].join('\n');
console.log(table);

const en = (ss: S[]) => ss.map((s) => s.en.replace(/\*/g, '')).join(' ');
const side = pairs.flatMap(([t, e]) => [`## ${t.who}`, ...[0, 1, 2].flatMap((i) => i + 1 >= t.turns.length ? [] : [0, 1].flatMap((k) => {
  const a = t.turns[i].answers[k]; const b = e!.turns[i]?.answers[k];
  return [`**Turn ${i + 1}, answer "${a.en}"**`, `- long: ${en([...a.reply, ...t.turns[i + 1].say])}`, `- edited: ${b && e!.turns[i + 1] ? `${b.en !== a.en ? `(answer now "${b.en}") ` : ''}${en([...b.reply, ...e!.turns[i + 1].say])}` : '(missing)'}`, ''];
}))]).join('\n');
writeFileSync(`${dir}/counts.md`, table + '\n');
writeFileSync(`${dir}/side-by-side.md`, side + '\n');
writeFileSync(`${dir}/edited.json`, JSON.stringify(edited.filter(Boolean), null, 1));
