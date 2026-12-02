// One path through each written visit, as a player gets it: what's heard (the reply to their pick and the next turn,
// said the step's way by production's saySentences), what's printed (the question and its English), the two answers,
// and the one they say. Josh, 2026-12-02: "i wonder if youve been reading output and not user paths": trees read whole,
// both answers side by side, hid what six guesses in a row are like to play.
//   COUNTRY=es-mx npx tsx tests/experiments/path-read.mts <visits.json>… [first pick: a|b]
// Picks alternate from the first, shifting by one each visit, so both sides of every fork get walked across a run.
//
// The output is a reading sheet (docs/reading-visits.md): under each turn, what code can see about it; under each visit,
// a Retell and a Wince line for the reader to fill with named causes (reading-causes.mts), counted by reading-tally.mts.
// With several files and KEY=<file.json>, the visits are shuffled and numbered and the key says which file each came
// from, so two trees are read without knowing which is which (SEED changes the order).
import { readFileSync, writeFileSync } from 'node:fs';
import { braced } from '@/lib/app-tree';
import { SETTINGS, saySentences, seedOf } from '@/lib/dialogue/pieces';
import { language } from '@/content';

type S = { text: string; en: string };
type A = S & { reply: S[] };
type T = { say: S[]; answers: A[] };
type V = { who: string; level: number; turns: T[]; windDown?: T; file: string };

const args = process.argv.slice(2);
const start = args.at(-1) === 'b' ? 1 : 0;
const files = args.filter((a) => a !== 'a' && a !== 'b');
if (!files.length) throw new Error('give one or more visits.json files');
let visits: V[] = files.flatMap((file) => (JSON.parse(readFileSync(file, 'utf8')) as V[]).map((v) => ({ ...v, file })));
if (process.env.KEY) {
  const seed = process.env.SEED ?? '1';
  visits = visits.map((v, i) => ({ v, at: seedOf(`${seed}${v.file}${i}`) })).sort((a, b) => a.at - b.at).map((x) => x.v);
  writeFileSync(process.env.KEY, JSON.stringify(Object.fromEntries(visits.map((v, i) => [i + 1, v.file])), null, 1));
}

const wordsOf = (s: string) => s.split(/\s+/).filter(Boolean);
const plain = (s: string) => s.replace(/\*/g, '');
const letters = (s: string) => plain(s).toLowerCase().replace(/[^\p{L}\s]/gu, ' ');
const asks = (s?: string) => !!s && /\?\s*$/.test(plain(s).trim());
const filler = (ss?: S[]) => !ss?.some((s) => s.text.trim() && s.text.trim() !== 'x');
// The names of the days, in the language and in English, from the calendar, not a list: a turn that says one is
// usually reading the header aloud
const days = [language.speechLang, 'en-US'].flatMap((l) => Array.from({ length: 7 }, (_, d) =>
  new Intl.DateTimeFormat(l, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 4 + d))).toLowerCase()));
/** Whether most of an answer's longer words are already in the question: the options were listed in it */
const inQuestion = (answer: string, question: string) => {
  const q = new Set(wordsOf(letters(question)));
  const w = wordsOf(letters(answer)).filter((x) => x.length > 3);
  return w.length > 0 && w.filter((x) => q.has(x)).length / w.length >= 0.6;
};

const run = { visits: 0, broken: 0, turns: 0, ask: 0, hand: 0, learnerAsks: 0, options: 0, sameReply: 0, day: 0, dayVisits: 0 };

visits.forEach((v, n) => {
  const setting = SETTINGS[v.level - 1]!;
  console.log(`\n## ${n + 1}. ${v.who}, step ${v.level}\n`);
  run.visits++;
  let reply: S[] = [];
  let saidDay = false;
  const turns = [...v.turns, ...(v.windDown ? [v.windDown] : [])];
  const brokenAt = v.turns.findIndex((t) => filler(t.say) || !t.answers?.length);
  if (brokenAt >= 0 || !v.windDown) run.broken++;
  turns.forEach((t, i) => {
    const all = [...reply, ...(t.say ?? [])].filter((s) => s.text.trim() && s.text !== 'x');
    if (filler(t.say)) { if (i === brokenAt) console.log(`**Broken from turn ${i + 1}:** the player hears nothing written for this visit from here.\n`); return; }
    const heard = saySentences(braced(all), setting, seedOf(`${v.who}${i}`));
    const q = t.say?.[t.say.length - 1];
    console.log(`**${i + 1}. Heard** (${wordsOf(heard).length} words): ${heard}`);
    const sees: string[] = [];
    if ([...reply, ...(t.say ?? [])].some((s) => s.text.trim() === 'x' || s.en.trim() === 'x')) sees.push('a filler sentence in the turn');
    if (wordsOf(letters(heard)).some((w) => days.includes(w))) { sees.push('names the day'); run.day++; saidDay = true; }
    if (!t.answers?.length) { if (sees.length) console.log(`**Code sees:** ${sees.join('; ')}`); return; }
    const wind = t === v.windDown;
    if (q && !wind) console.log(`**Printed:** ${plain(q.text)} / ${plain(q.en)}`);
    const pick = (start + n + i) % 2;
    const a = t.answers[pick] ?? t.answers[0];
    console.log(`**Answers:** ${t.answers.map((x, k) => `${k === pick ? '→ ' : ''}${x.text} (${x.en})`).join('  |  ')}`);
    if (!wind) {
      run.turns++;
      const theyAsk = t.answers.filter((x) => asks(x.text)).length;
      if (asks(q?.text)) { sees.push('ends on a question'); run.ask++; } else { sees.push('ends on a statement'); run.hand++; }
      if (theyAsk === t.answers.length) { sees.push('the player asks'); run.learnerAsks++; } else if (theyAsk) sees.push('one answer is a question');
      if (q && asks(q.text) && t.answers.every((x) => inQuestion(x.text, q.text))) { sees.push('both answers are in the question'); run.options++; }
      const [r1, r2] = t.answers.map((x) => letters((x.reply ?? []).map((s) => s.text).join(' ')).trim());
      if (r1 && r1 === r2) { sees.push('the two replies are the same'); run.sameReply++; }
    }
    sees.push(`says ${wordsOf(a.text).length} words`);
    console.log(`**Code sees:** ${sees.join('; ')}\n`);
    reply = a.reply ?? [];
  });
  if (saidDay) run.dayVisits++;
  const last = turns[turns.length - 1];
  if (last?.answers?.length && reply.length) console.log(`**Heard:** ${saySentences(braced(reply), setting, seedOf(`${v.who}end`))}\n`);
  console.log('**Retell:** \n**Wince:** ');
});

console.log(`\n## Counted by code\n`);
console.log(`- ${run.visits} visits, ${run.broken} broken; ${run.turns} turns walked`);
console.log(`- Turns ending on a question ${run.ask}, on a statement ${run.hand}; turns where the player asks ${run.learnerAsks}`);
console.log(`- Both answers in the question ${run.options}; the two replies the same ${run.sameReply}; the day named in ${run.day} turns of ${run.dayVisits} visits`);
