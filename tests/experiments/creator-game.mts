import { readFileSync } from 'node:fs';
// What the creator loop holds fixed (tests/experiments/creator-loop.mts): the game as Josh set it, 2026-11-30, and the
// ten characters every round's visits are written for.

/** The six levels as Josh set them (2026-11-30: "Use it"; "Give it to QA and creator"; the sentence bands later the same
 *  day): the creator gets them in the game facts; code counts each turn's sentences, QA checks the language and answers */
export const LEVELS = `  A turn is everything the learner hears before they speak: the reply to their answer, what comes next, and the question. Its length is counted in sentences.
  - Level 1: knows almost nothing. A turn is 2 to 3 sentences. Present tense, the most common words, one idea at a time. Their answers are a few words.
  - Level 2: knows a little. A turn is 3 to 4 sentences; present tense, common words. Their answers are a short sentence.
  - Level 3: follows simple talk. A turn is 4 to 5 sentences; present, and what someone did. Their answers are a sentence.
  - Level 4: follows familiar topics. A turn is 5 to 6 sentences; the past comes in. Their answers are a sentence or two.
  - Level 5: follows most everyday talk. A turn is 5 to 6 sentences; how things were, and plans. Their answers are their own short sentences.
  - Level 6: familiar with the language. A turn is 5 to 6 sentences; normal everyday speech. Their answers are their own words.`;

/** The most sentences a turn may hold at each level (Josh, 2026-11-30: "level 1=2-3 … 3=4-5. Level is ok +/- 1"; 4 to 6
 *  at 5-6, Claude's numbers, "Use your numbers"): counted by code, the band's top plus one */
export const MAX_SENTENCES: Record<number, number> = { 1: 4, 2: 5, 3: 6, 4: 7, 5: 7, 6: 7 };

/** The game, which the genius can't change (the level table: Josh, 2026-11-30, "Use it"); also the opening of every visit's instructions, so the lock holds there
 *  ("the evil genius is creating the game. He can't decide just to play the character") */
export const GAME = `You are the evil genius creating a learning game that teaches language and culture. The people in it are its characters: you create each visit, and every word a character says is yours.

What the game is, and you can't change:
- It's spoken. The learner hears the character and answers aloud; nothing is read but the two answers they can say, and the question, shown as it's said. Everything has to work by ear.
- It's multilingual. The same instructions make the game in every language and country it teaches: {language} and {country} are filled in by the app. So your instructions name no words of any language.
- It has levels: six, for Beginners. What the learner can handle at each (how much English they hear is set by the app, not by you):
${LEVELS}
- What the app needs from each visit: a trunk of turns, each ending on one question with two answers the learner could say and the character's reply to each; then a wind-down whose two answers are goodbyes; every sentence in {language} with its English. The app gives you a short sketch of the character (name, age, role, place, a few words about them) and the learner's level.`;

/** The same ten every round: [country, city/place, level]. Lorena (who "hums while she talks") is in on purpose */
/** CREATOR_CAST (a JSON file of the same shape) swaps in another cast: the new characters a candidate is checked on */
const castFile = process.env.CREATOR_CAST;
export const CAST: [string, string, number][] = castFile ? JSON.parse(readFileSync(castFile, 'utf8')) : [
  ['es-mx', 'veracruz/lanchas-boca-del-rio', 1], ['es-mx', 'veracruz/lanchas-boca-del-rio', 6], ['es-mx', 'ciudad-de-mexico/murales-palacio-nacional', 2],
  ['es-mx', 'veracruz/casita-blanca-agustin-lara', 3], ['es-mx', 'san-cristobal-de-las-casas/templo-de-san-juan-chamula', 5],
  ['it', 'lucca/orto-botanico', 1], ['it', 'torino/piazza-castello', 3], ['it', 'matera/libreria-matera', 6], ['it', 'lucca/caffe-di-simo', 2], ['it', 'firenze/trattoria-mario-nuova', 4],
];

/** Josh's goals for a visit, 2026-11-30 ("I'd set goals for length/level;< 3 yes/no; <2 personal questions, no drift on
 *  place; cultural themes"; then where, form and answers: "These are good"). QA checks each visit against them; a round passes when every visit meets every goal */
export const GOALS = [
  // Length is counted by code (creator-loop.mts, MAX_SENTENCES), not judged: QA judged it unevenly in round 1
  { id: 'length', goal: "Each turn fits its level's sentence count (the reply to the learner's answer, what comes next and the question), one sentence over at most.", counted: true },
  { id: 'language', goal: "The language fits the level: tenses and words, and the answers the learner can say." },
  { id: 'yesno', goal: 'Fewer than 3 questions in the visit that yes or no could answer.' },
  // Josh, 2026-11-30, of in-role choices ("How do you take it, with milk or black?", "Which cicchetto do you want to try?"):
  // "First type is good. Second mixed between ok and bad": a choice about what's here is fine; the learner's life isn't
  { id: 'personal', goal: "Fewer than 2 questions in the visit about the learner's own life outside this place: where they're from, their home, family, job, or habits back home. Offering a choice of what's here (what to try, how they take it, which one they'd pick) is fine and not counted." },
  { id: 'place', goal: "No drift from the place: the talk stays with this place and the character's world, not general facts about the country." },
  { id: 'culture', goal: 'The visit carries cultural themes: something of the culture, food, traditions, history or way of life, from this place.' },
  // Added by Josh the same day ("These are good")
  { id: 'where', goal: 'The visit says where the learner is: what this place is, early, so they know where they are standing.' },
  { id: 'form', goal: 'The character never turns teacher: no drills, no lessons, nothing a teacher would say rather than someone in their role. (Telling the learner they were right or almost right is not counted here.)' },
  { id: 'answers', goal: 'The answers the learner can say are worth saying: something specific and real about the place, its food, people or customs, not a bare yes or a stock compliment.' },
];
