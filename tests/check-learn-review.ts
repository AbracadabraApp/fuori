// The review card's code side (lib/learn-review.ts): the redline, rewrites dropped, the question before a line,
// quotes checked against the learner's own line, fixes grouped under the summary's problems, and when it starts.
// No Claude calls.
//   npm run test:learn-review
import { groupFixes, keepFix, linesToCorrect, questionBefore, redline, reviewMoment, summaryCard, type WrittenSummary } from '@/lib/learn-review';
import { getsReview } from '@/lib/learn-card-writer';
import { ENDING_AT } from '@/lib/dialogue/ending';
import type { Turn } from '@/lib/types';

const failures: string[] = [];
const eq = (what: string, got: unknown, want: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(want)) failures.push(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};

// The redline: only what changed is struck or put in; punctuation and capitals from speech-to-text aren't changes
eq('one word', redline('Mi serve due certificati.', 'Mi servono due certificati.'), [
  { text: 'Mi', kind: 'same' }, { text: 'serve', kind: 'del' }, { text: 'servono', kind: 'ins' }, { text: 'due certificati.', kind: 'same' },
]);
eq('a word put in', redline('Ho bisogno una marca', 'Ho bisogno di una marca'), [
  { text: 'Ho bisogno', kind: 'same' }, { text: 'di', kind: 'ins' }, { text: 'una marca', kind: 'same' },
]);
eq('punctuation is not a change', redline('si mi piace', 'Sì, mi piace.'), [
  { text: 'si', kind: 'del' }, { text: 'Sì,', kind: 'ins' }, { text: 'mi piace.', kind: 'same' },
]);
eq('a comma alone is not a change', redline('alla crema grazie', 'Alla crema, grazie.'), [{ text: 'Alla crema, grazie.', kind: 'same' }]);

// A rewrite isn't a correction (the a lei piacciono case: most of a correct line rewritten)
const said = 'anche le piace gli italiani molto';
if (!keepFix(said, redline(said, 'anche le piacciono gli italiani molto'))) failures.push('a one-word fix was dropped');
if (keepFix(said, redline(said, 'anche a lei piacciono molto gli italiani'))) failures.push('a rewrite of most of the line was kept');
if (keepFix(said, redline(said, said))) failures.push('a line with nothing changed was kept');

// The question before a line: the character's last sentence with a question mark
const t: Turn[] = [
  { who: 'npc', transcript: 'Buongiorno! Mi dica, cosa le preparo?' },
  { who: 'learner', transcript: 'Vorrei un caffè.' },
  { who: 'npc', transcript: 'Ecco qua. Le piace il dolce? I pasticcini li faccio io.' },
  { who: 'learner', transcript: 'Con mio muoge.' },
  { who: 'npc', transcript: 'Che bello.' },
  { who: 'learner', transcript: 'anche le piace gli italiani molto' },
];
eq('question', questionBefore(t, 1), 'Mi dica, cosa le preparo?');
eq('question mid-turn', questionBefore(t, 2), 'Le piace il dolce?');
eq('no question: the last sentence', questionBefore(t, 3), 'Che bello.');

// The summary: a quote that isn't in the learner's line is dropped, a problem with no real line is dropped
const w: WrittenSummary = {
  worked: [{ text: 'You ordered on your own.', quote: 'Vorrei un caffè', line: 1 }, { text: 'Made up.', quote: 'Non ho detto questo', line: 2 }],
  work: [
    { problem: 'Gender agreement', example: 'mia moglie', lines: [2] },
    { problem: 'Verb agreement', example: 'le piacciono', lines: [3, 2] },
    { problem: 'Nothing real', example: 'x', lines: [9] },
  ],
};
const card = summaryCard(w, t, '00000000-0000-0000-0000-000000000000', 'Sergio');
eq('quotes', card.worked, [{ text: 'You ordered on your own.', quote: 'Vorrei un caffè' }, { text: 'Made up.' }]);
eq('problems', card.work.map((x) => x.problem), ['Gender agreement', 'Verb agreement']);
eq('headline', card.headline, 'Your talk with Sergio');

// The lines to correct, each with every problem naming it; the fixes under the first problem that names the line
eq('lines', linesToCorrect(w, 3), [{ line: 2, problems: ['Gender agreement', 'Verb agreement'] }, { line: 3, problems: ['Verb agreement'] }]);
const grouped = groupFixes(w, [
  { line: 2, better: 'Con mia moglie.', note: 'Moglie is feminine: mia moglie.' },
  { line: 3, better: 'anche le piacciono gli italiani molto', note: 'Plural, so piacciono.' },
], t);
eq('groups', grouped.groups.map((g) => [g.problem, g.fixes.map((f) => f.question)]), [['Gender agreement', ['Le piace il dolce?']], ['Verb agreement', ['Che bello.']]]);

// Who and when
if (getsReview('beginner') || getsReview(null) || !getsReview('intermediate') || !getsReview('advanced')) failures.push('getsReview: Intermediate and Advanced only');
eq('not before the end', reviewMoment(ENDING_AT.intermediate.windDown - 2, false), false);
eq('the turn before the wind-down', reviewMoment(ENDING_AT.intermediate.windDown - 1, false), true);
eq('the goodbye', reviewMoment(ENDING_AT.intermediate.close, false), true);
eq('a reply that ends the visit early', reviewMoment(2, true), true);

if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('learn-review: ok');
