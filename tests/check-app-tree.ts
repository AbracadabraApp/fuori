// App Tree (lib/app-tree.ts; docs/app-tree-plan.md). Without --live: the stream reader, the braced line and the
// prompt's blocks, no API calls. With --live (loads .env.local): one visit played against Claude through treeTurn:
// the opening, answers said back, a line of their own, a request for help, then answers said back to the goodbye.
//   npm run test:app-tree            COUNTRY=es-mx npm run test:app-tree
//   npm run test:app-tree -- --live      (TREE_FILE=app-tree-01b.md plays the candidate)
import { closedTurns, sayWritten, braced, treeTurn, soFar, clearTreeVisits, treeProblems, toTurns, treeSchema, treePromptFile, playsTraits, firstTurnAsWritten, systemFor, writesOneSentenceReply, endsOnOffer, inCity, TREE_TURNS, type TreeTurn } from '@/lib/app-tree';
import { readPromptFile } from '@/lib/prompts/template';
import { cities, pack } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import type { Turn } from '@/lib/types';

const problems: string[] = [];
const check = (ok: boolean, what: string) => { if (!ok) problems.push(what); };

// The stream reader: turns come out as their JSON closes, never half a turn, strings with braces and quotes intact
const t1: TreeTurn = { say: [{ text: 'Uno {raro} "dos"', en: 'One' }], answers: [{ text: 'A', en: 'A', reply: [{ text: 'R]', en: 'R' }] }] };
const t2: TreeTurn = { say: [{ text: 'Tre', en: 'Three' }], answers: [] };
const whole = JSON.stringify({ hard: false, turns: [t1, t2] });
check(closedTurns(whole).length === 2, 'closedTurns: a whole tree should give two turns');
check(JSON.stringify(closedTurns(whole)[0]) === JSON.stringify(t1), 'closedTurns: the first turn should come back unchanged (braces and quotes inside strings)');
for (let cut = 0; cut < whole.length; cut++) {
  const got = closedTurns(whole.slice(0, cut)).length;
  const end1 = whole.indexOf(JSON.stringify(t1)) + JSON.stringify(t1).length;
  if (got > (cut >= end1 ? 2 : 0) || (cut < end1 && got !== 0)) { problems.push(`closedTurns: ${got} turns at ${cut} of ${whole.length} characters`); break; }
}
// The early voice's reader (2026-11-30): the first turn's sentences as each closes, while the turn is unfinished
const two: TreeTurn = { say: [{ text: 'Ciao "a" {b}.', en: 'Hi.' }, { text: 'Due?', en: 'Two?' }], answers: [{ text: 'A', en: 'A', reply: [{ text: 'R', en: 'R' }] }] };
const stream = JSON.stringify({ hard: false, turns: [two, t2] });
const firstEnd = stream.indexOf(JSON.stringify(two.say[0])) + JSON.stringify(two.say[0]).length;
check(sayWritten(stream.slice(0, firstEnd - 1), 0).length === 0, 'sayWritten: nothing before the first sentence closes');
check(sayWritten(stream.slice(0, firstEnd), 0).length === 1 && sayWritten(stream.slice(0, firstEnd), 0)[0].text === two.say[0].text, 'sayWritten: the first sentence as soon as it closes, quotes and braces intact');
check(sayWritten(stream, 0).length === 2, 'sayWritten: both sentences of turn 0, not its reply sentences');
check(sayWritten(stream, 1).length === 1 && sayWritten(stream, 1)[0].text === 'Tre', 'sayWritten: turn 1 read on its own');
// Fixed fields (B71): turns t1…tn with answers a and b, each reply's first sentence its own field, read back as TreeTurns
const fixed = (t: TreeTurn) => ({ lead: t.say.slice(0, -1), question: t.say[t.say.length - 1], answers: { a: { text: t.answers[0].text, en: t.answers[0].en, reply: t.answers[0].reply[0], more: t.answers[0].reply.slice(1) }, b: { text: 'B', en: 'B', reply: { text: 'RB', en: 'RB' }, more: [] } } });
const twoReplies: TreeTurn = { say: [{ text: 'Uno {x} "y"?', en: 'One?' }], answers: [{ text: 'A', en: 'A', reply: [{ text: 'R1}', en: 'R1' }, { text: 'R2', en: 'R2' }] }, { text: 'B', en: 'B', reply: [{ text: 'RB', en: 'RB' }] }] };
const fixedStream = JSON.stringify({ hard: false, turns: { t1: fixed(twoReplies), t2: fixed(twoReplies) }, windDown: t2 });
check(JSON.stringify(closedTurns(fixedStream)[0]) === JSON.stringify(twoReplies) && closedTurns(fixedStream).length === 2, 'closedTurns: fixed fields t1, t2 come back as TreeTurns, reply sentences in order');
check(closedTurns(fixedStream.slice(0, fixedStream.indexOf('"t2"'))).length === 1, 'closedTurns: fixed fields, t1 as soon as it closes');
check(sayWritten(fixedStream, 0).length === 1 && sayWritten(fixedStream, 1)[0].text === twoReplies.say[0].text, 'sayWritten: fixed fields, each turn read on its own');
check(JSON.stringify(toTurns({ t2: fixed(twoReplies), t1: fixed(t1) })[0].say) === JSON.stringify(t1.say), 'toTurns: fixed fields in order t1, t2 whatever order they arrive');
// B76 at its source: the lead, then the question in its own field; the early voice reads both as they close
const led: TreeTurn = { say: [{ text: 'Prima {a}.', en: 'First.' }, { text: 'Poi "b".', en: 'Then.' }, { text: 'Domanda?', en: 'Question?' }], answers: twoReplies.answers };
const ledStream = JSON.stringify({ hard: false, turns: { t1: fixed(led), t2: fixed(twoReplies) }, windDown: t2 });
check(JSON.stringify(closedTurns(ledStream)[0].say) === JSON.stringify(led.say), 'closedTurns: lead and question come back as one say list, the question last');
const qAt = ledStream.indexOf('"question"');
check(sayWritten(ledStream.slice(0, qAt), 0).length === 2, 'sayWritten: the lead sentences before the question is written');
check(sayWritten(ledStream, 0).length === 3 && sayWritten(ledStream, 0)[2].text === 'Domanda?', 'sayWritten: then the question, last');
check(sayWritten(ledStream, 1).length === 1 && sayWritten(ledStream, 1)[0].text === twoReplies.say[0].text, 'sayWritten: a turn with no lead is its question');
const sch = treeSchema(6) as { properties: { turns: { required: string[] } } };
check(sch.properties.turns.required.join() === 't1,t2,t3,t4,t5,t6', 'treeSchema: six turns, all required');
// B71's empty trees (2026-12-01): turn 1 whole, then every field an empty string. The format refuses blank text and a turn with no sentence
const schemaText = JSON.stringify(treeSchema(6));
const turnDef = (treeSchema(6) as { $defs: { turn: { required: string[]; properties: { lead: { items: { properties: { text: { pattern?: string } } } }; question: { properties: { text: { pattern?: string } } }; answers: { properties: { a: { properties: { text: { pattern?: string }; reply: { properties: { text: { pattern?: string } } } } } } } } } } }).$defs.turn;
check(turnDef.required.includes('question') && turnDef.properties.question.properties.text.pattern === '\\S', 'treeSchema: a trunk turn ends on its own question, which can\'t be blank (B76, B71)');
check(turnDef.properties.lead.items.properties.text.pattern === '\\S' && turnDef.properties.answers.properties.a.properties.reply.properties.text.pattern === '\\S', 'treeSchema: a sentence and a reply can\'t be blank (B71)');
check(!/"minItems":\s*([2-9]|\d\d)/.test(schemaText), 'treeSchema: no minItems above 1 (the API refuses them)');
// The prompt picker: no name is the current prompt, 30a is kept as its own file, an unknown or unsafe name has none
check(treePromptFile() === 'app-tree.md', 'treePromptFile: no name gives the current prompt');
check(treePromptFile('30a') === 'app-tree-30a.md', 'treePromptFile: 30a is kept as app-tree-30a.md');
check(treePromptFile('nope') === undefined && treePromptFile('../x') === undefined, 'treePromptFile: an unknown or unsafe name has no file');
check(readPromptFile('app-tree-30a.md').version === '2026-11-30a', 'app-tree-30a.md is 30a');
check(playsTraits('app-tree-30a.md') && !playsTraits('app-tree.md'), 'playsTraits: 30a is played with traits as it was live, the current prompt without (B72)');
// The deployment candidate (2026-12-01b, docs/app-tree-candidate.md), beside App Tree, which stays as it is
check(treePromptFile('6') === 'app-tree-6.md' && writesOneSentenceReply('app-tree-6.md'), 'treePromptFile: Tree 6 has its file and writes the one-sentence reply');
check(treePromptFile('01b') === 'app-tree-01b.md' && readPromptFile('app-tree-01b.md').version === '2026-12-01b', 'treePromptFile: the candidate is app-tree-01b.md');
check(writesOneSentenceReply('app-tree-01b.md') && !writesOneSentenceReply('app-tree.md') && !writesOneSentenceReply('app-tree-30a.md'), 'writesOneSentenceReply: only the candidate');
const replyDesc = (n: boolean) => JSON.stringify(treeSchema(6, n));
check(replyDesc(true).includes('Leave empty: the reply is one sentence') && !replyDesc(false).includes('Leave empty'), 'treeSchema: the candidate keeps more, told to stay empty; App Tree keeps its own');
const people = cities.flatMap((c) => c.places.flatMap((p) => { const ch = characterForVisit(c.id, p.id); return ch ? [{ ch, kind: p.kind }] : []; }));
const anyone = people.find((x) => !x.ch.parish && x.kind !== 'bar')!.ch;
const s1 = systemFor('app-tree-01b.md', 1, anyone), s4 = systemFor('app-tree-01b.md', 4, anyone), s6 = systemFor('app-tree-01b.md', 6, anyone);
check(s1.includes('then one short sentence and its question') && s1.includes('The first turn is two short sentences'), 'systemFor: Beginner level 1 hears a reply, one sentence and the question (Josh\'s table: 3)');
check(s4.includes('then two short sentences and its question') && s6.includes('then three short sentences and its question'), 'systemFor: levels 3–4 and 5–6 one and two sentences more');
check(!/\{\w+\}/.test(s1) && s1.includes('Questions keep the conversation going'), 'systemFor: every placeholder filled, Josh\'s question line in');
check(systemFor('app-tree.md', 1, anyone).includes('Speak briefly.'), 'systemFor: App Tree itself is unchanged');
const parish = people.filter((x) => x.ch.parish);
check(parish.length === 5, `parish: five clergy or sacristans in ${pack.id} (found ${parish.length})`);
check(parish.every((x) => systemFor('app-tree-01b.md', 1, x.ch).includes('living parish')), 'systemFor: clergy and sacristans get the church line');
const otherChurch = people.find((x) => /church|chiesa/.test(x.kind) && !x.ch.parish);
check(!otherChurch || !systemFor('app-tree-01b.md', 1, otherChurch.ch).includes('living parish'), 'systemFor: other people at a church (a restorer, a catechist) don\'t');
const bar = people.find((x) => x.kind === 'bar');
check(pack.id === 'it' ? !!bar && systemFor('app-tree-01b.md', 1, bar.ch).includes('neighbourhood bar') : !bar || !systemFor('app-tree-01b.md', 1, bar.ch).includes('neighbourhood bar'), 'systemFor: the bar line for Italian bars only');
// No pattern on an answer (2026-12-01: the blank-text pattern there made 24 of 240 answers come back with asterisks)
check(!(turnDef.properties.answers.properties.a.properties.text as { pattern?: string }).pattern, 'treeSchema: no pattern on an answer');
check(braced([{ text: 'Hola, *amigo*.', en: 'Hi, *friend*.' }, { text: ' ', en: '' }]) === '{Hola, *amigo*. | Hi, *friend*.}', 'braced: sentences as {text | en}, blank ones dropped');

// B71: a tree of one turn whose answers have no replies (trial runs, 2026-11-30) is caught; a whole one passes; a
// goodbye-only rewrite for a learner who's leaving is whole
const turn = (reply: boolean): TreeTurn => ({ say: [{ text: 'T', en: 'T' }], answers: [{ text: 'A', en: 'A', reply: reply ? [{ text: 'R', en: 'R' }] : [] }, { text: 'B', en: 'B', reply: reply ? [{ text: 'R', en: 'R' }] : [] }] });
const bye: TreeTurn = { say: [{ text: 'Adiós', en: 'Bye' }], answers: [] };
check(treeProblems({ turns: [turn(false)], windDown: bye }, TREE_TURNS - 1).length >= 2, 'treeProblems: a one-turn tree with no replies should be caught');
check(treeProblems({ turns: Array.from({ length: TREE_TURNS - 1 }, () => ({ ...turn(true), say: [{ text: 'T?', en: 'T?' }] })), windDown: bye }, TREE_TURNS - 1).length === 0, 'treeProblems: a whole tree should pass');
check(treeProblems({ turns: [], windDown: bye }, 3).length === 0, 'treeProblems: a goodbye for a learner who is leaving is whole');
const blank: TreeTurn = { say: [{ text: '', en: '' }], answers: [{ text: '', en: '', reply: [{ text: '', en: '' }] }, { text: '', en: '', reply: [{ text: '', en: '' }] }] };
check(treeProblems({ turns: [turn(true), ...Array.from({ length: TREE_TURNS - 2 }, () => blank)], windDown: bye }, TREE_TURNS - 1).some((x) => /says nothing/.test(x)), 'treeProblems: turn 1 whole, the rest blank, should be caught (B71, 2026-12-01)');
const filler: TreeTurn = { say: [{ text: 'x', en: 'x' }], answers: [{ text: 'x', en: 'x', reply: [{ text: 'x', en: 'x' }] }, { text: 'x', en: 'x', reply: [{ text: 'x', en: 'x' }] }] };
const asked: TreeTurn = { say: [{ text: 'Che cosa?', en: 'What?' }], answers: turn(true).answers };
check(treeProblems({ turns: [asked, ...Array.from({ length: TREE_TURNS - 2 }, () => filler)], windDown: bye }, TREE_TURNS - 1).some((x) => /end on its question/.test(x)), 'treeProblems: turns written as "x" should be caught (2026-12-01)');
check(treeProblems({ turns: Array.from({ length: TREE_TURNS - 1 }, () => asked), windDown: bye }, TREE_TURNS - 1).length === 0, 'treeProblems: turns ending on their question pass');
// Tree 13 (2026-12-02o): a turn may end on an offer when it is the learner's turn to ask; the field is `ending`
const offerDef = (treeSchema(6, true, true) as { $defs: { turn: { required: string[]; properties: Record<string, { properties?: { text: { pattern?: string } } }> } } }).$defs.turn;
check(offerDef.required.includes('ending') && !offerDef.properties.question && offerDef.properties.ending.properties?.text.pattern === '\\S', 'treeSchema: an offer prompt ends its turns on `ending`, which cannot be blank');
check(endsOnOffer('app-tree-13.md') && !endsOnOffer('app-tree-6.md') && !endsOnOffer('app-tree.md') && turnDef.required.includes('question'), 'endsOnOffer: only Tree 13; the others keep their question');
const offered: TreeTurn = { say: [{ text: 'Guarda il panforte.', en: 'Look at the panforte.' }], answers: turn(true).answers };
check(treeProblems({ turns: Array.from({ length: TREE_TURNS - 1 }, () => offered), windDown: bye }, TREE_TURNS - 1, true).length === 0 && treeProblems({ turns: Array.from({ length: TREE_TURNS - 1 }, () => offered), windDown: bye }, TREE_TURNS - 1).length > 0, 'treeProblems: a turn ending on an offer passes for an offer prompt only');
check(treeProblems({ turns: [offered, ...Array.from({ length: TREE_TURNS - 2 }, () => filler)], windDown: bye }, TREE_TURNS - 1, true).length > 0, 'treeProblems: turns written as "x" are still caught for an offer prompt');
const endStream = JSON.stringify({ hard: false, turns: { t1: { lead: [{ text: 'Uno.', en: 'One.' }], ending: { text: 'Ecco il forno.', en: 'Here is the oven.' }, answers: { a: { text: 'A', en: 'A', reply: { text: 'R', en: 'R' }, more: [] }, b: { text: 'B', en: 'B', reply: { text: 'R', en: 'R' }, more: [] } } } } });
check(closedTurns(endStream)[0].say.length === 2 && closedTurns(endStream)[0].say[1].text === 'Ecco il forno.' && sayWritten(endStream, 0).length === 2, 'closedTurns, sayWritten: the ending is said last, as a question is');
const asWritten = firstTurnAsWritten(turn(true));
check(/^You: /.test(asWritten) && /A\) They: /.test(asWritten) && /B\) They: /.test(asWritten), 'firstTurnAsWritten: what was said, then both answers with their replies');
// B79: a rewrite reads the two answers offered and production's note that the line may be a mishearing
const garbled = soFar([{ who: 'npc', transcript: '¿Qué lleva el kibi?' } as Turn], 'Liev apoyo erroso.', ['Lleva carne y trigo.', 'Lleva pollo y arroz.']);
check(garbled.includes('"Lleva carne y trigo." / "Lleva pollo y arroz."') && garbled.endsWith(`They: Liev apoyo erroso.\n${readPromptFile('dialogue.md').block('Heard: other')}`), 'soFar: a line that is neither answer is followed by the answers offered and the Heard: other note');
check(soFar([], 'Ciao') === '\nThey: Ciao', 'soFar: no note when no answers were offered');
// The prompt: both blocks there, filled without leftovers
const f = readPromptFile('app-tree.md');
check(/\{country\}/.test(f.block('System')) && /\{language\}/.test(f.block('System')), 'app-tree.md System: {country} and {language} placeholders');
check(/\{said\}/.test(f.block('Continue')) && /\{left\}/.test(f.block('Continue')), 'app-tree.md Continue: {said} and {left} placeholders');
check(/\{left\}/.test(f.block('Complete')), 'app-tree.md Complete: {left} placeholder (B71)');

async function live() {
  const city = cities.find((c) => c.places.some((p) => characterForVisit(c.id, p.id)?.origin === 'generated'))!;
  const place = city.places.find((p) => characterForVisit(city.id, p.id))!;
  const character = characterForVisit(city.id, place.id)!;
  clearTreeVisits();
  const transcript: Turn[] = [];
  const play = async (said?: string) => {
    const t0 = Date.now();
    let firstSay = 0;
    const r = await treeTurn({ learnerId: null, character, transcript, learnerSaid: said, step: 2, onSay: () => { firstSay ||= Date.now() - t0; }, ...(process.env.TREE_FILE ? { file: process.env.TREE_FILE } : {}) });
    if (firstSay) console.log(`      first sentence for the voice at ${(firstSay / 1000).toFixed(1)}s`);
    if (said) transcript.push({ who: 'learner', transcript: said } as Turn);
    transcript.push({ who: 'npc', transcript: r.line, translation: r.en, ...(r.hard ? { hard: true } : {}), offered: r.answers.map((a) => a.text) } as Turn);
    console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s ${said ? `[${said}] ` : ''}→ ${r.line.slice(0, 140)}${r.answers.length ? `\n      answers: ${r.answers.map((a) => a.text).join(' | ')}` : ''}${r.done ? '  (done)' : ''}${r.hard ? '  (hard)' : ''}`);
    return r;
  };
  console.log(`${pack.id}: ${character.name}, ${place.name}`);
  let r = await play();
  check(r.answers.length === 2 && /\{[^}]*\|[^}]*\}/.test(r.line), 'live: the opening should be braced with two answers');
  r = await play(r.answers[0].text);
  check(r.answers.length === 2, 'live: an answer said back should get the next turn with two answers');
  const offTree = await play(language().other);
  check(offTree.answers.length > 0 || offTree.done, 'live: a line of their own should get a rewritten turn');
  const helped = await play(language().help);
  check(helped.hard === true, 'live: asking for help should set hard');
  r = helped;
  let turns = transcript.filter((t) => t.who === 'npc').length;
  while (!r.done && turns < TREE_TURNS + 4) { r = await play(r.answers[0].text); turns++; }
  check(r.done, `live: saying answers back should reach the goodbye (stopped after ${turns} turns)`);
}
// A line of their own and a request for help, in the learner's own words (English: what any learner might say)
function language() { return { other: 'Sorry, I was looking at the dog over there. Is it yours?', help: "I don't understand, can you say that in English?" }; }

(async () => {
  if (process.argv.includes('--live')) await live();
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log(`OK: ${pack.id} app tree${process.argv.includes('--live') ? ' (live visit)' : ''}`);
})().catch((err) => { console.error(err); process.exit(1); });

// The header names the city (Josh, 2026-12-02): after the place and neighbourhood, before anything else in the setting, once
check(inCity('Terminal ADO (bus terminal), Centro', 'Veracruz') === 'Terminal ADO (bus terminal), Centro, Veracruz', 'inCity: the city follows the neighbourhood');
check(inCity('Stazione (station), Centro. You sell tickets.', 'Lucca') === 'Stazione (station), Centro, Lucca. You sell tickets.' && inCity('Duomo di Orvieto (landmark), Duomo', 'Orvieto') === 'Duomo di Orvieto (landmark), Duomo' && inCity('', 'Siena') === 'Siena', 'inCity: before a second sentence; not twice; alone when there is no place');
