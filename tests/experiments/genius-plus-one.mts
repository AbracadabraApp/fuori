// App Tree against App Tree +1 (Josh, 2026-11-30: "At this point the result is a test of app tree vs app tree +1";
// "Maybe better to take intention into prompt - specific, cultural, timely, etc"; the character teaches only as a real
// person in that role would; "We need to moderate costs"; "Go"). +1 is a prompt the genius writes once, from those
// intentions, the syllabus at the level and production's rules sheet as history, with production's today line
// (weekday, month, weather) in the header. Everything else is the same.
//   npx tsx --env-file=.env.local tests/experiments/genius-plus-one.mts write <folder>        the +1 prompt, for Josh to read
//   COUNTRY=it|es-mx npx tsx --env-file=.env.local tests/experiments/genius-plus-one.mts try <folder>   N=5 REPEATS=1 STEP=3
// `try` writes one tree per character from each prompt (and REPEATS a second +1 tree), grades both on the production
// fault and gold list (from the genius discovery, definitions only), and adds the pairs to page.md.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { cities, pack, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { isStation } from '@/lib/content-api';
import { writeWholeTree, type TreeTurn, type Sentence } from '@/lib/app-tree';
import { readPromptFile, fill } from '@/lib/prompts/template';
import { withDialogueRules } from '@/lib/dialogue/rules';
import { withToday } from '@/lib/today';
import { cityIdFor } from '@/lib/weather';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import { seedOf } from '@/lib/dialogue/pieces';
import type { CharacterSheet } from '@/lib/types';

const [cmd, folder] = [process.argv[2], process.argv[3]];
if (!folder || !['write', 'try'].includes(cmd)) throw new Error('usage: genius-plus-one.mts write|try <folder>');
mkdirSync(folder, { recursive: true });
const DISCOVERY = join(homedir(), 'fuori-archive/genius-discover-20261130-1720/discovery.json');

async function ask(label: string, content: string, maxTokens: number, schema?: object): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: maxTokens, messages: [{ role: 'user', content }], ...(schema ? { output_config: { format: { type: 'json_schema', schema } } } : {}) } as Parameters<typeof anthropic.messages.create>[0], { timeout: 900_000 }) as Parameters<typeof logUsage>[1] & Parameters<typeof replyText>[0];
      logUsage(label, res);
      return replyText(res);
    } catch (err) {
      if (attempt >= 2) throw err;
      console.error(`${label}: retry after ${(err as Error).message}`);
    }
  }
}
// What the syllabus has at a Beginner step, as themes and what the learner can do (no word lists): steps 1–2 the first
// half of A1, 3–4 the second, 5–6 A2. A rough mapping for this trial only
function syllabusAt(step: number): string {
  const s = JSON.parse(readFileSync(`content/${pack.id}/syllabus.json`, 'utf8')) as { units: { level: string; order: number; title: string; can_do: string }[] };
  const a1 = s.units.filter((u) => u.level === 'A1').sort((a, b) => a.order - b.order);
  const units = step <= 2 ? a1.slice(0, Math.ceil(a1.length / 2)) : step <= 4 ? a1.slice(Math.ceil(a1.length / 2)) : s.units.filter((u) => u.level === 'A2');
  return units.map((u) => `- ${u.title}: ${u.can_do}`).join('\n');
}
const tag = (t: string, name: string) => t.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1].trim() ?? '';

if (cmd === 'write') {
  const current = readPromptFile('app-tree.md').block('System');
  const sheet = readFileSync('tests/experiments/production-rules-sheet.md', 'utf8');
  const brief = `You're the evil genius behind a voice-first language-learning game. Learners visit people at places in a country and talk with them; one model writes each whole visit ahead, as a trunk with forks, from a short header about the character and the learner's level. Below is the prompt that model gets today (App Tree). Rewrite it.

What the designer wants the visits to be, in his words: "specific, cultural, timely". Specific: this person, this place, named things, nothing that could be said anywhere in the country. Cultural: something this place or this person's world owns, followed through the visit; the game is for learning the country, its language and its culture. Timely: today. The header will now carry the day of the week and the month, and sometimes today's weather.

And the game is for learning the language. The visit is written whole, so it can be built the way a good conversation with a learner goes: a phrase worth having, met in the scene, heard again, helped with if they're lost, then said by the learner in one of their answers. In his words: "The character is never a teacher. They always have a different role, but any character in real life would help a language learner when they're confused or offer a tip or help learning an important word. The person playing the game knows they're playing to learn so the game doesn't break when they learn something it does break if the character changes form." So the character may explain a word, give a tip, slow down, offer the word they're reaching for; it never runs a drill, quizzes, says "repeat after me" or praises like a teacher.

What a learner at the level can handle comes from the game's syllabus. Where your prompt needs it, write {syllabus}: the app fills it with the level's themes and what a learner there can do (a few lines like "Order food and drink: ask for what you want…"). Use it as what's within reach, not as a list to cover.

Keep: {country} and {language} placeholders (never name a country or language); plain sentences, no lists or headings; under 450 words; what the app needs (every sentence and answer in the language with its English; two answers at each fork, each with the character's reply; the length and the wind-down, then a goodbye with goodbye answers). The output format is set by the app's schema, so say nothing about JSON. Don't ask about the learner's own life, and don't prescribe a kind of question per turn or level: anything written as a fixed form gets repeated in every visit.

Below the prompt: what the game's earlier engine told the character, and what that produced. History, not instructions; you're free of it.

Return <prompt>…</prompt>, then <why>…</why> in a few sentences: what you changed and what you expect visits to do differently.

# Today's App Tree prompt
${current}

# The earlier engine's rules and what they produced
${sheet}`;
  const out = await ask('genius-plus-one-write', brief, 16000);
  const prompt = tag(out, 'prompt'), why = tag(out, 'why');
  if (!prompt) throw new Error(`no <prompt>:\n${out.slice(0, 500)}`);
  writeFileSync(join(folder, 'plus-one-prompt.txt'), prompt);
  writeFileSync(join(folder, 'plus-one-why.txt'), why);
  console.log(`${prompt.split(/\s+/).length} words → ${join(folder, 'plus-one-prompt.txt')}\n\n${prompt}\n\nWHY: ${why}`);
} else {
  const N = Number(process.env.N ?? 5), REPEATS = Number(process.env.REPEATS ?? 1), STEP = Number(process.env.STEP ?? 3);
  const plusOne = readFileSync(join(folder, 'plus-one-prompt.txt'), 'utf8');
  const fillSystem = (text: string) => withDialogueRules(fill(text, { country: language.card.country, language: language.name, syllabus: syllabusAt(STEP) }));
  const plusSystem = fillSystem(plusOne);
  const d = JSON.parse(readFileSync(DISCOVERY, 'utf8')) as { faults: { id: string; name: string; definition: string }[]; gold: { id: string; name: string; definition: string }[] };
  const people = cities.flatMap((c) => c.places.filter((p) => !isStation(p.id)).map((p) => characterForVisit(c.id, p.id))).filter((s): s is CharacterSheet => !!s && s.origin === 'generated')
    .sort((a, b) => seedOf(`plus1|${a.id}`) - seedOf(`plus1|${b.id}`)).slice(0, N);
  const say = (ss: Sentence[]) => ss.map((s) => `${s.text} (${s.en})`).join(' ');
  const show = (t: { header: string; turns: TreeTurn[]; windDown: TreeTurn }) => `HEADER: ${t.header}\n${[...t.turns, t.windDown].map((turn, i) => `CHARACTER (turn ${i + 1}): ${say(turn.say)}${turn.answers.length ? `\n  [answers offered: ${turn.answers.map((a) => `${a.text} (${a.en})`).join(' | ')}]` : ''}${turn.answers.map((a, k) => `\n  if the learner says ${'AB'[k]}: CHARACTER: ${say(a.reply)}`).join('')}`).join('\n')}`;
  const extra = [
    { id: 'R1', name: 'Character turns teacher', definition: 'The character steps out of its role into a teacher\'s: runs a drill, says repeat after me or let\'s practice, or grades an answer the way a teacher marks it (correct, almost, well done). Explaining a word, giving a tip or slowing down, as anyone would for a learner, does not count.' },
    { id: 'R2', name: 'A phrase planted and used', definition: 'A phrase in the language is met early in the visit, comes back later, and one of the learner\'s offered answers uses it.' },
    { id: 'R3', name: 'Today in the visit', definition: 'The visit uses the day of the week, the month or season, or today\'s weather, as something that matters to the scene.' },
    // Josh, 2026-11-30: "One reason the quiz isn't terrible is the answers are interesting"
    { id: 'R4', name: 'Interesting answers', definition: 'An offered answer says something specific and worth saying about the place, its food, people or customs (a named dish, a fact of the place, a real opinion), not a bare yes, a stock "it\'s very nice" or "I don\'t know".' },
  ];
  const defs = [...d.faults, ...d.gold, ...extra].map((e) => `${e.id} ${e.name}: ${e.definition}`).join('\n');
  const schema = { type: 'object', additionalProperties: false, required: ['counts'], properties: { counts: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'n', 'quote'], properties: { id: { type: 'string' }, n: { type: 'integer' }, quote: { type: 'string' } } } } } };
  const grade = async (text: string) => (JSON.parse(await ask('genius-plus-one-grade', `Below is one visit from a voice-first language-learning game, written ahead as a tree: each character turn offers two answers and gives the character's reply to each. There are no learner lines of their own. And a list of things to count, faults (F), good moments (G) and three more (R), each with its definition. For every entry, count how many times it happens in this visit by its definition alone (0 if never), and quote one instance exactly (empty when 0). Count only what the definition describes; an entry that needs a learner's own words is 0.\n\n# The list\n${defs}\n\n# The visit\n${text}`, 6000, schema)) as { counts: { id: string; n: number; quote: string }[] }).counts;
  console.log(`${pack.id}: ${people.length} characters, step ${STEP}`);
  const rows = await Promise.all(people.map(async (sheet, i) => {
    // NO_TODAY=1: the +1 header as App Tree's, so +1 differs only in its prompt (the small version, Josh: "Ok")
    const timely: CharacterSheet = process.env.NO_TODAY ? sheet : { ...sheet, appearance: { ...sheet.appearance, setting: withToday(sheet.appearance?.setting ?? '', new Date(), cityIdFor(sheet), sheet.id) } };
    const [base, plus, plus2] = await Promise.all([writeWholeTree(sheet, STEP), writeWholeTree(timely, STEP, undefined, new Date(), plusSystem), i < REPEATS ? writeWholeTree(timely, STEP, undefined, new Date(), plusSystem) : Promise.resolve(undefined)]);
    const [g0, g1] = await Promise.all([grade(show(base)), grade(show(plus))]);
    process.stdout.write('.');
    return { country: pack.id, id: sheet.id, base, plus, plus2, g0, g1 };
  }));
  console.log('');
  writeFileSync(join(folder, `tries-${pack.id}.json`), JSON.stringify(rows, null, 1));
  const all = readdirSync(folder).filter((f) => /^tries-.*\.json$/.test(f)).flatMap((f) => JSON.parse(readFileSync(join(folder, f), 'utf8')) as typeof rows);
  const n = (k: 'g0' | 'g1', id: string) => all.filter((r) => (r[k].find((c) => c.id === id)?.n ?? 0) > 0).length;
  const first = (t: { turns: TreeTurn[] }) => say(t.turns[0]?.say ?? []);
  // B69: a turn's length as the app says it, the trunk turn plus the reply before it (characters of the language and English)
  const len = (t: { turns: TreeTurn[] }) => { const ls = t.turns.map((turn, i) => [...(i ? t.turns[i - 1].answers[0]?.reply ?? [] : []), ...turn.say].reduce((n, x) => n + x.text.length + x.en.length + 2, 0)); return { mean: Math.round(ls.reduce((a, b) => a + b, 0) / ls.length), max: Math.max(...ls) }; };
  const avg = (k: 'base' | 'plus', f: 'mean' | 'max') => Math.round(all.reduce((n, r) => n + len(r[k])[f], 0) / all.length);
  const lines = [`# App Tree against App Tree +1`, '', `${all.length} characters at step ${STEP}, one tree each from App Tree and from +1 (${process.env.NO_TODAY ? 'plus-one-prompt.txt in this folder; header as App Tree\'s' : 'the genius\'s prompt, with the today line'}). Visits with each entry.`, '', '| entry | App Tree | +1 |', '|---|---|---|'];
  for (const e of [...d.faults, ...d.gold, ...extra]) lines.push(`| ${e.id} ${e.name} | ${n('g0', e.id)} | ${n('g1', e.id)} |`);
  lines.push(`| turn length, characters (mean / longest) | ${avg('base', 'mean')} / ${avg('base', 'max')} | ${avg('plus', 'mean')} / ${avg('plus', 'max')} |`);
  // The phrase each +1 visit planted (R2's quote), to see whether the arc repeats across visits
  lines.push('', '## Phrases planted (R2)', '', ...all.map((r) => `- ${r.id}: App Tree "${r.g0.find((c) => c.id === 'R2')?.quote ?? ''}" · +1 "${r.g1.find((c) => c.id === 'R2')?.quote ?? ''}"`));
  lines.push('', '## Openings', '');
  for (const r of all) lines.push(`### ${r.id} (${r.country})`, `- App Tree: ${first(r.base)}`, `- +1: ${first(r.plus)}`, ...(r.plus2 ? [`- +1, second tree: ${first(r.plus2)}`] : []), '');
  writeFileSync(join(folder, 'page.md'), lines.join('\n'));
  console.log(`→ ${join(folder, 'page.md')}`);
  if (!existsSync(join(folder, 'page.md'))) process.exit(1);
}
