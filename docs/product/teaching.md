# Teaching: how the game teaches

Draft on trial, 2026-12-30, built from `docs/pedagogy.md` (Josh's words and Claude's wording, marked), the checked parts of `docs/learn.md` and `docs/state-machines.md`, and the code on `main` at `9f2cf950`. Where it differs from the code, the code is right. Not linked from `CLAUDE.md`, the code or other docs yet.

## The goal

"The goal of Fuori is learning language through culture. Teaching happens in context." "The goal is not to avoid teaching but to make it be experiential satisfying - not a series of drills or quizzes." (Josh, 2026-12-29)

The game teaches a country, Italy or Mexico: its language and its culture, food, traditions, history and geography, so the learner can talk about real things with real people there (Josh, 2026-11-04). "Culture first": learning culture is more important than language in this game, since it is easier and drives interest (Josh, 2026-11-12).

**The rule, in one sentence** (wording Claude's, from three of Josh's statements; Josh edits): teaching is the point and outranks speed, garbled-speech handling, character traits and liveliness (2026-10-19); a change is judged by how it feels in play, because nobody learns from a conversation they leave (2026-11-11); and the teaching itself must be experiential and in context, never a series of drills or quizzes (2026-12-29). The question is never teaching or not. It is good teaching, inside the scene, against bad: drills and quizzes.

## Where teaching happens

| Where | What teaches | How it behaves |
|---|---|---|
| **In the visit** | The character, in role, as a real person in that place would | Helps in English when asked (a word, a phrase, a short explanation) and goes back to the language; recasts a real error, only when clearly heard, not every turn and never pronunciation; uses English to carry culture or an explanation, not instead of teaching; at Beginner the English fades step by step (see `dialogue.md`) |
| **After a Beginner's visit** | A Learn card written from the visit | One card per visit, picked by code from the kinds the visit supplied; never the same kind as the last two cards or a word among the last 20 |
| **After an Intermediate or Advanced visit** | A review card | A summary after the learner's 7th line, with corrections for the lines it names |
| **Learn → Lessons** | Magda, in explicit lessons | She is the only place that teaches like a teacher, in English and the language, using the learner's record to choose what to work on; she appears nowhere else |
| **Flashcards** | Phrases the learner has met | Built 2026-10-27 (`docs/flashcards.md`) |
| **Moving up** | The next level, offered after 3 ordinary visits and chosen by the learner | Nobody is moved down |

## Good teaching and bad teaching

**Good: experiential, satisfying, inside the scene.** Each is Josh's unless marked.
- Help when the learner is confused: a tip, a word explained, "here we say…" (2026-11-30).
- A natural correction of agreement or gender, the kind people make, but not on every turn (2026-11-29; "Rita correcting on every turn is the problem, not correcting", 2026-10-12).
- English that carries culture, history or an explanation (2026-10-27).
- A phrase met three ways in one visit: heard in use, said back, used in the learner's own answer (idea, 2026-11-24, not built).
- A tip or card worth having on its own, with no instant quiz after it (2026-12-07).
- Guess-the-answer questions when the content is interesting; yes/no questions are the no-go.
- *Mine:* language that comes out of the scene (what you'd say here, to this person, now); a question the learner can answer with something they own.

**Bad: drills and quizzes.**
- "Repeat after me", "let's practice", a lesson plan.
- Grading the learner's answer: it changes the character's form (2026-11-30).
- A teacher managing the lesson rather than a local (2026-11-09).
- Correcting every turn.
- Scripting facts for characters to say: "it feels wrong" (2026-11-16).
- Yes/no as the only thing to answer.
- *Mine:* lectures.

**How a Learn card or lesson should teach** (Josh's reactions, 2026-10-20, and his lesson design, 2026-10-28):
1. At the learner's level, one step above where they are, never three.
2. Choose like a teacher: first what blocked understanding, then what they'll need again, then what keeps coming back; skip rare words and speech-to-text noise.
3. Examples first, then the rule; plain words, no grammar terms for beginners; light tables.
4. Hear it, then say it.
5. Only correct models: a character's line is an example only if it's right.
6. A lesson is Magda teaching one principle in a warm "here's how you…" tone, short practice scenes with a character whose role fits, then Magda reviewing what the learner said: what went well, one fix, a last "say it".

## Open (Josh's own statements that don't settle each other; none decided)

- The Level 0 prompt says "They don't speak any {language}" and "Talk to them in English; dishes and places keep their {language} names" (`open-levels.md`). On 2026-12-28 Level 0 was "culture and no language, by design"; with the goal above, is a phrase given in the scene, which is language, in or out at Level 0? This line is why Live characters teach no language.
- `open.md` says "never a test: don't ask anything with a right answer they would have to guess", while guess-the-answer questions with interesting content are fine. Which holds at Level 0?
- Magda needs an overhaul (Josh, 2026-12-29), and her review leaving the learner's experience as a lesson-review card (2026-12-01) is not built.
- How the study file and dialogue score from Live visits could improve the dialogue.
