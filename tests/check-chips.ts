// Beginner word chips (hidden switch; lib/beginner-2.ts → chipsIn, frameBrief, lib/prompts/turn-output-schema.ts → withChips).
// No API calls: the chips the server keeps, the brief that asks for them, and the reply schema that carries them.
//   npm run test:chips            COUNTRY=es-mx npm run test:chips
import { chipsIn, frameBrief, lineWithAnswers, RUNGS, CLUSTER_1 } from '@/lib/beginner-2';
import { starredChips } from '@/lib/app-tree';
import { turnOutputWithAnswersJsonSchema, turnOutputWithDoneJsonSchema, withChips } from '@/lib/prompts/turn-output-schema';

const problems: string[] = [];
const check = (ok: boolean, what: string) => { if (!ok) problems.push(what); };

const chip = (text: string, word = text, en = 'x') => ({ text, word, en });

// Only a word the line says, found as written (case and accents don't matter), each word once, at most two
const line = 'Buongiorno! Oggi preparo un caffè speciale. Ecco il cornetto, è caldo. Vuoi un caffè?';
const kept = chipsIn(line, [chip('preparo', 'preparare', 'I prepare'), chip('CAFFE', 'il caffè', 'the coffee'), chip('caffè'), chip('cornetto', 'il cornetto', 'the pastry')]);
check(kept.map((c) => c.text).join() === 'preparo,CAFFE', `kept the first two distinct words in the line, got ${kept.map((c) => c.text).join()}`);
check(chipsIn(line, [chip('formaggio')]).length === 0, 'a word the line does not say is dropped');
check(chipsIn(line, [chip(' '), chip('preparo', '', 'I prepare'), chip('preparo', 'preparare', '')]).length === 0, 'a chip with nothing in a field is dropped');
check(chipsIn(line, []).length === 0, 'no chips stays none');

// The reply carries what was kept, and nothing when none were asked for
const setup = RUNGS[0];
const withChipsReply = lineWithAnswers({ line, en: 'x', answers: [{ text: 'Sì', en: 'Yes' }], chips: [chip('preparo', 'preparare', 'I prepare'), chip('formaggio')] }, setup, CLUSTER_1);
check(withChipsReply.chips?.length === 1 && withChipsReply.chips[0].word === 'preparare', 'lineWithAnswers keeps the chips the line says');
check(lineWithAnswers({ line, en: 'x', answers: [{ text: 'Sì', en: 'Yes' }] }, setup, CLUSTER_1).chips === undefined, 'no chips field when none were asked for');

// The brief and the schema ask for chips only when switched on
check(!frameBrief(CLUSTER_1).includes('"chips"'), 'the brief does not ask for chips by default');
check(frameBrief(CLUSTER_1, true).includes('"chips"'), 'the brief asks for chips when switched on');
for (const s of [turnOutputWithAnswersJsonSchema, turnOutputWithDoneJsonSchema]) {
  const w = withChips(s);
  check('chips' in w.properties && w.required.includes('chips') && !('chips' in s.properties), 'withChips adds and requires chips without touching the original');
}

// A tree's chips (Josh, 2026-12-07): every starred phrase, whole, with the English starred beside it; none for a
// sentence without a star or a phrase that is its own English; all of them kept, not two
const stars = starredChips([
  { text: 'Ecco *il pane caldo*.', en: 'Here is *the warm bread*.' },
  { text: 'Le piace *la pizza*?', en: 'Do you like *pizza*?' },
  { text: 'Questa è *Bologna*.', en: 'This is *Bologna*.' },
  { text: 'Va bene.', en: 'All right.' },
  { text: 'Costa *due euro*.', en: 'It costs *two euros*.' },
  { text: 'Apro *ogni mattina*.', en: 'I open *every morning*.' },
]);
check(stars.map((c) => c.text).join('|') === 'il pane caldo|la pizza|due euro|ogni mattina', `starred phrases become chips, got ${stars.map((c) => c.text).join('|')}`);
check(stars[0].word === 'il pane caldo' && stars[0].en === 'the warm bread', 'a tree chip prints the phrase as said, with its English');
check(chipsIn('Ecco il pane caldo. Le piace la pizza? Costa due euro.', stars, stars.length).length === 3, 'a tree keeps every chip the line says');
check(chipsIn('Ecco il pane caldo. Le piace la pizza? Costa due euro.', stars).length === 2, 'two at most stays the default');

if (problems.length) { console.error('FAIL:\n' + problems.map((p) => ' - ' + p).join('\n')); process.exit(1); }
console.log('OK: chips are kept only when the line says them, once each, two at most; the brief and schema carry them only when asked');
