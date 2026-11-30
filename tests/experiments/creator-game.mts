// What the creator loop holds fixed (tests/experiments/creator-loop.mts): the game as Josh set it, 2026-11-30, and the
// ten characters every round's visits are written for.

/** The six levels as Josh set them (2026-11-30: "Use it"; "Give it to QA and creator"): the creator gets them in the game
 *  facts, and QA checks each visit's turns, language and answers against its level's line */
export const LEVELS = `  - Level 1: knows almost nothing. A turn is very short: one or two short sentences, then the question. Present tense, the most common words, one idea at a time. Their answers are a few words.
  - Level 2: knows a little. Short turns; present tense, common words. Their answers are a short sentence.
  - Level 3: follows simple talk. Short turns, one detail more; present, and what someone did. Their answers are a sentence.
  - Level 4: follows familiar topics. Short to medium turns; the past comes in. Their answers are a sentence or two.
  - Level 5: follows most everyday talk. Medium turns; how things were, and plans. Their answers are their own short sentences.
  - Level 6: familiar with the language. Medium turns, never more than three sentences before their turn; normal everyday speech. Their answers are their own words.`;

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
export const CAST: [string, string, number][] = [
  ['es-mx', 'veracruz/lanchas-boca-del-rio', 1], ['es-mx', 'veracruz/lanchas-boca-del-rio', 6], ['es-mx', 'ciudad-de-mexico/murales-palacio-nacional', 2],
  ['es-mx', 'veracruz/casita-blanca-agustin-lara', 3], ['es-mx', 'san-cristobal-de-las-casas/templo-de-san-juan-chamula', 5],
  ['it', 'lucca/orto-botanico', 1], ['it', 'torino/piazza-castello', 3], ['it', 'matera/libreria-matera', 6], ['it', 'lucca/caffe-di-simo', 2], ['it', 'firenze/trattoria-mario-nuova', 4],
];

/** Josh's goals for a visit, 2026-11-30 ("I'd set goals for length/level;< 3 yes/no; <2 personal questions, no drift on
 *  place; cultural themes"; then where, form and answers: "These are good"). QA checks each visit against them; a round passes when every visit meets every goal */
export const GOALS = [
  { id: 'length', goal: "Each turn fits its level: level 1 one or two short sentences before the question, short at 2 and 3, short to medium at 4, medium at 5 and 6, and never more than three sentences before the learner's turn; the language (tenses, words) and the answers fit the level too." },
  { id: 'yesno', goal: 'Fewer than 3 questions in the visit that yes or no could answer.' },
  { id: 'personal', goal: "Fewer than 2 questions in the visit about the learner's own life, tastes or habits." },
  { id: 'place', goal: "No drift from the place: the talk stays with this place and the character's world, not general facts about the country." },
  { id: 'culture', goal: 'The visit carries cultural themes: something of the culture, food, traditions, history or way of life, from this place.' },
  // Added by Josh the same day ("These are good")
  { id: 'where', goal: 'The visit says where the learner is: what this place is, early, so they know where they are standing.' },
  { id: 'form', goal: 'The character never turns teacher: no drills, no lessons, nothing a teacher would say rather than someone in their role. (Telling the learner they were right or almost right is not counted here.)' },
  { id: 'answers', goal: 'The answers the learner can say are worth saying: something specific and real about the place, its food, people or customs, not a bare yes or a stock compliment.' },
];
