# Intermediate 13

Josh, 2026-12-03: "I'd like to be able to play an intermediate level that works and sounds like 13 but follows the previous rule ... but obviously might not be built like a tree, but I could have the same prompt otherwise." Then: "Design the whole thing and review then build and test."

## What the learner hears differently

An ordinary Intermediate (or Advanced) visit that talks like Tree 13: particular, named things from the character's place; one thread that builds across the visit; no question with a right answer to guess; most turns end on one open question (as production does, about 90%), now and then one on a statement that leaves something to ask about (version 2026-12-03b; the first, "about half" wording gave about a third). In the language only, no English frame, no answer buttons: the learner answers in their own words, as at Intermediate now.

## What could go wrong in play (from what we've seen)

- A statement turn with no answer buttons may leave the learner with nothing to say. Production's own statement turn (the questions-to-ask shape, about one turn in eight) has never said the hand-over aloud (0 of 13), and Tree 13 did in 15 of 120 turns when its prompt named "their turn to ask"; this prompt never names it (test:intermediate-13 checks the words are absent).
- "What do you see / smell / hear?" took over Tree 13's questions at step 1 once the quiz questions were gone; Intermediate may do the same.
- The "about half the turns ask nothing" rule was written for a tree where the learner's two answers were two questions. Without buttons a learner may not ask, and the visit becomes the character talking. The walk counts how often a turn ends on a question on both prompts.
- Tree 13's closing paragraph (the trunk, the forks, "the next turn follows either reply") doesn't apply and isn't carried over.

## The design

- **Prompt:** `content/<country>/prompts/intermediate-13.md`, both countries. It is `character.md` block for block, with one block replaced: "System prompt › Talk: turns" carries Tree 13's talk (particular things, one building thread, no guess-a-fact questions, most turns end on one open question, now and then a statement, never about the learner's own life, no yes/no) and keeps production's "Speak briefly and take turns", "Ask one question at most, and end your turn on it", and the sale sentence. Everything else (the learner line "They're learning X and follow most of it", the relationship lines, `dialogue.md`'s rules, the reply format) is production's, unchanged.
- **Engine:** one call per turn through production's `runTurn`, not a tree. `lib/app-tree.ts → upperPromptFile('app-tree-13.md')` gives `intermediate-13.md`; it's played when the app's switch is on (`x-fuori-engine: tree:13`), the visit is an ordinary Intermediate or Advanced one (`shaped && setup === null && !beginner`) and the file exists. The server then reports `engine: "tree"`, so the app's check ("the switch must be accurate", Josh 2026-11-30) passes. A picker prompt with no `intermediate-<name>.md` still stops an upper visit with the existing error, so nothing plays production unannounced.
- **Everything production does around the turn stays:** shapes (answer what they asked first), the Help-asked note, the wind-down after the 9th reply and the close after the 10th, goodbye ends it, memory, Learn cards, level up.
- **Saved version:** `intermediate-13-<file version>`. It counts toward the level up at Intermediate and Advanced (`ordinaryVisit`, and not one of the excluded kinds; `app-tree-` is excluded there since B81).
- **No picker row:** the existing Tree 13 row plays Beginner on the tree and Intermediate/Advanced on this. One row to switch on, one meaning: "Tree 13's way of talking".
- **Language-neutral:** nothing in the file or the code names a language; `{language}` and `{country}` fill from the pack (`test:language`).

## Checks

`npm run test:intermediate-13` (both countries; no Claude call): the file maps, has every block, carries Tree 13's talk and none of its Beginner or tree wording, never names the hand-over, is used only when asked for, saves a version that counts, and take-turn wires it for ordinary upper visits only. The walk (`tests/experiments/intermediate-13-walk.mts`, both countries): the same places on production's prompt and on this one with a simulated Intermediate learner, counted by code, transcripts read. Then Josh plays it.

## Glosses (2026-12-03c)

Josh, 2026-12-03 (B82, the visit was "almost all vocab and verbs and some speed"): new words are glossed inline in her bubble, in small type after the word, typed with the word, the voice saying only the language (docs/ideas/ideas.md → Glossing new words in her bubble). Server side, done: the reply's `glosses` list (`turnOutputWithGlossesJsonSchema`, asked for on every upper visit by take-turn), the prompt block, saving and history. App side, not built: it draws nothing until it does, so the lines print with no English as before. First run (docs/prompt-trials.md): 5.0 (Mexico) to 5.6 (Italy) glosses a turn; Josh read a turn: "The quality of the gloss is good". Not done: the new-things-a-turn cap and the simple-verbs line from B82.

