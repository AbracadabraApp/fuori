// Intermediate 13 (docs/intermediate-13.md): an ordinary Intermediate or Advanced visit with the App Tree switch on and the
// picker on Tree 13 plays intermediate-13.md, the production turn with Tree 13's talk. No Claude call.
// Run in both countries: COUNTRY=es-mx npm run test:intermediate-13
import { readFileSync } from 'node:fs';
import { cities } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { upperPromptFile, treePromptFile } from '@/lib/app-tree';
import { buildTurnPrompt, loadTemplate } from '@/lib/prompts/build-turn-prompt';
import { readPromptFile } from '@/lib/prompts/template';
import { ordinaryVisit } from '@/lib/level-up';

const problems: string[] = [];
const check = (ok: boolean, what: string) => { if (!ok) problems.push(what); };

// The picker's name finds the file; a name with no intermediate file finds none (the app then stops the visit, as before)
check(upperPromptFile('app-tree-13.md') === 'intermediate-13.md', 'Tree 13 maps to intermediate-13.md');
check(upperPromptFile('app-tree.md') === undefined && upperPromptFile('app-tree-30a.md') === undefined && upperPromptFile(undefined) === undefined, 'a tree prompt without an intermediate file maps to nothing');
check(treePromptFile('13') === 'app-tree-13.md', 'the picker name 13 is still Tree 13');

// The file has every block the template reads, and the same ones as character.md
const f = readPromptFile('intermediate-13.md');
const c = readPromptFile('character.md');
for (const b of ['System prompt', 'First turn', 'Relationship: first meeting', 'Relationship: met before', 'Later turns: earlier in the conversation']) {
  check(f.block(b).trim() !== '' && c.block(b).trim() !== '', `block "${b}" is in both files`);
}
check(/^\d{4}-\d{2}-\d{2}[a-z]?$/.test(f.version), 'the file has a version');

// Its talk is Tree 13's and carries nothing of the Beginner levels, the answers or the tree
const sys = loadTemplate('intermediate-13.md').system;
check(/never a test: don't ask anything with a right answer they would have to guess/.test(sys), 'the talk has no guess-a-fact questions');
check(/Most turns end on one open question/.test(sys) && /Now and then you ask nothing/.test(sys), 'most turns end on one open question, now and then a statement');
check(/Ask one question at most, and end your turn on it/.test(sys), "production's one-question rule is kept");
check(/Never ask about the learner's own life/.test(sys), 'nothing about the learner\'s own life');
check(!/Beginners climb|level 1|trunk|fork|\{after\}|\{first\}|their turn to ask|two answers/i.test(sys), 'none of the Beginner or tree wording is in it');
check(!/their turn to ask|hands them the turn|ask me anything|puoi chiedermi|pregunta/i.test(sys), 'the hand-over is never named (Tree 13 said it aloud in 15 of 120 turns)');
check(/Speak briefly and take turns/.test(sys) && /particular things with their names/.test(sys), 'the production opening and the particular-things line are there');

// A built prompt uses the file, and the default still uses character.md
const city = cities[0];
const ch = characterForVisit(city.id, city.places.find((pl) => characterForVisit(city.id, pl.id))!.id)!;
const upper = buildTurnPrompt({ character: ch, transcript: [], promptFile: 'intermediate-13.md', learnerLevel: 'intermediate' });
const prod = buildTurnPrompt({ character: ch, transcript: [], learnerLevel: 'intermediate' });
check(upper.system.includes('never a test') && !prod.system.includes('never a test'), 'the prompt file is used only when asked for');
check(upper.system.includes(ch.name) && !/\{[a-z]+\}/.test(upper.system), 'the character is filled in and no placeholder is left');
check(upper.version === f.version && prod.version === c.version, 'the versions are each file\'s own');

// The saved version counts at Intermediate and Advanced (and isn't one of the excluded kinds)
const saved = `intermediate-13-${f.version}`;
check(ordinaryVisit('intermediate', saved) && ordinaryVisit('advanced', saved), 'an Intermediate 13 visit counts toward level up');
check(!ordinaryVisit('beginner', saved), 'and is not a Beginner visit');

// take-turn wires it: the picker plays it only for an ordinary upper visit and reports the tree engine
const tt = readFileSync('lib/conversation/take-turn.ts', 'utf8');
check(/upperPromptFile\(p\.treePrompt\)/.test(tt) && /p\.engine === 'tree' && shaped && setup === null && !beginner/.test(tt), 'take-turn plays it only for an ordinary Intermediate or Advanced turn on the tree picker');
check(/\.\.\.\(upperFile \? \{ promptFile: upperFile \} : \{\}\)/.test(tt) && /if \(upperFile\) treePlayed = true/.test(tt), 'the file goes to the turn and the switch reports tree');

// Glosses (docs/ideas/ideas.md → Glossing new words in her bubble): the prompt asks for them, the reply format lists them, the turn asks for
// them only on an upper visit, and the saved turn keeps them
check(/In "glosses", list each word or phrase/.test(sys) && /Your line has no English in it and no brackets/.test(sys), 'the Glosses block is in the file');
check(/"glosses": \[/.test(sys), 'the reply format lists glosses');
check(!/glosses/.test(prod.system), 'production character.md says nothing of glosses');
check(/\.\.\.\(upperFile \? \{ glosses: true \} : \{\}\)/.test(tt), 'take-turn asks for glosses only for an upper visit');
const rec = readFileSync('lib/recording.ts', 'utf8');
check(/p\.reply\.glosses\?\.length \? \{ glosses: p\.reply\.glosses \}/.test(rec) && /t\.glosses\?\.length \? \{ glosses: t\.glosses \}/.test(rec), 'a turn saves its glosses and the history loads them');
check(/glosses: z\.array/.test(readFileSync('lib/turn-request.ts', 'utf8')), 'the request schema accepts them on the history');
const hist = buildTurnPrompt({ character: ch, transcript: [{ who: 'npc', transcript: 'Una frase.', translation: 'A sentence.', glosses: [{ text: 'frase', en: 'sentence' }] } as never, { who: 'learner', transcript: 'Sì.' }], learnerSaid: 'Ok', promptFile: 'intermediate-13.md', learnerLevel: 'intermediate' });
check(hist.messages.some((m) => m.role === 'assistant' && m.content.includes('"glosses"')), 'a later turn sees what was glossed');

if (problems.length) { console.error('check-intermediate-13: FAILED\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('check-intermediate-13: ok');
