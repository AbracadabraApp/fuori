# Open Beginner dialogue and Gemini Live: prompts and tests (2026-12-28)

Status: working notes from one session, in the worktree `~/fuori-live-open` (branch `live-open`). **Nothing is committed or pushed. Nothing here changes production, Tree 13 or the app**: the engine only turns on with the header `x-fuori-engine: open`, and the app has no row for it yet. Written for Josh to review; what is Josh's, what is source and what is Claude's is labelled throughout.

## What this is

A Level 0 Beginner conversation as open dialogue: one call per turn, no tree, no tapped answers, no code-chosen setups. The model decides what to say; the prompt describes the situation and the learner. Started from production's `character.md`, with sentences borrowed word for word from Tree 13 / Intermediate 13. Tried on Claude (as a first look) and on `gemini-live-1` in text (the direction Josh set).

Josh's steers it follows (his words where exact):
- "lets start from production prompt" (borrow from 13 only what's chosen); models do better or equal with less control; Fuori "heavily patched with code and rules".
- Old problems coming back (where-are-you-from, samey shop talk, quiz questions) are information about the prompt, not a failure of the model: remove the cause before adding a rule.
- Level 0 teaches culture and no language, by design ("This was a goal"). **Update 2026-12-29 (Josh):** "The goal of Fuori is learning language through culture. Teaching happens in context", and places that say characters can't speak the language "we should fix"; see `docs/pedagogy.md`. Level 0's prompt line is not changed yet. Level 0 spoken dialogue is "mostly english"; a Spanish transcript only "if using for subtitles or other".
- Model first, not code scaffolding; scaffolding (glosses, answers, help, chips) kept out of the level text.
- "the glosses is ready to test".
- No run without showing the prompts first. The test-designer review process is retired.

## The prompt: `content/es-mx/prompts/open-0.md` (version 2026-12-28a)

Blocks, with each sentence's source. "Production" is `character.md`; "Tree 13" is `app-tree-13.md`; "Intermediate 13" is `intermediate-13.md`.

| Block | Text | Source |
|---|---|---|
| Who: you | You are {name}, a {age}-year-old {role} in {city}. {setting} | Production |
| Talk: turns, para 1 | Speak briefly and take turns. Start from what they just said, then add your own. If your job has a sale, serving takes a turn or two: serve them when they ask, then talk about your place, your work and them. Price and payment wait until they ask. | Production, **minus** its sentence "Ask one question at most, and end your turn on it." (replaced by para 3, Josh's yes) |
| Talk: turns, para 2 | Give them your place as you know it from living in it: particular things with their names — a dish, a street, a saint's day, a person, a tool of your work, a time of day — told the way you'd tell a neighbour. When a typical detail and a particular one would fit the same sentence, use the particular one. This is a chat with a neighbour, never a test: don't ask anything with a right answer they would have to guess. | Tree 13 / Intermediate 13, word for word. (Claude first shortened these two sentences; Josh had them restored to source.) |
| Talk: turns, para 3 | Most turns end on one open question or about a small choice that you then act on. Now and then you ask nothing: your turn ends on a statement that leaves something in front of them to ask about. Ask one question at most, and end your turn on it; when you ask nothing, end on that statement. Never ask about the learner's own life: name, country, city, home, family, job, or why they're learning, or to compare with their country; what they've already told you is fine to bring up. Don't ask if they like something, or anything yes or no could answer. | Intermediate 13, word for word, **with Josh's cut** of ", starting with what, how, where, when or who, about what they make of something you've just let them see, smell, taste or hear,". The cut leaves the first sentence awkward; not repaired |
| Talk: turns, para 4 | The wind-down invites them back for a specific reason — a day, an event, something that will be ready; its two answers are goodbyes, and your reply to each is a short, warm goodbye that ends the visit. | Tree 13, word for word. "Its two answers" refers to the tree's tapped answers, which this prompt has none of; kept as source at Josh's call |
| Who: the learner | {person} They're learning about {country}: its language, and its culture, food, traditions, history and the way people really live. They aren't a tourist or a visitor; for all you know they live down the street. You know about them only what they tell you. You know enough English to help them follow. If they ask for help in English, help as you would anyway. {level} | First three sentences Tree 13; last two production's Beginner (`scaffolding.md`). `{level}` from `open-levels.md` |
| Glosses | Your line is printed on their screen as you say it, in English and {language} together. In "glosses", list each {language} word or phrase in your line, written exactly as it appears, with a short English in the same person and tense as the line uses it. "en" is the whole line in English. | **Claude's**, adapted from Intermediate 13's Glosses block (which also has a "leave out" sentence this one lacks). Josh: "the glosses is ready to test". Not used on Live (JSON) |
| Relationship | Asking someone where they're from or how long they've been here is rude; talk about what's here. {relationship} | Production |
| Reply: line format | `{ "line": "...", "en": "...", "glosses": [ ... ] }` (mixed English and Spanish line) | **Claude's**, adapted from Intermediate 13. Josh has said Level 0 is mostly English and a Spanish transcript is only for subtitles; not yet changed. Not used on Live |
| First turn / later turns | "Someone approaches." / "They just said: …" | Production |
| Added by code | The five `dialogue.md` paragraphs (speech-to-text, sell what your place makes, order of the place, tell about your place or city, goodbye) | Production |

### Levels: `content/es-mx/prompts/open-levels.md`
Five `{level}` lines, Claude's draft from Josh's steer ("5 bullets with 10-15 words defining a level", culture "from big picture to details"). Only Level 0 is wired in code. Scaffolding is not in them (Josh: yes).
- 0: No Spanish; all English. Culture: where this is and what it's known for.
- 1: A few words, each with its English. Culture: everyday life, dishes, markets, festivals by name.
- 2: Short phrases, about a quarter Spanish. Culture: people, trades, neighbourhood, how this place differs.
- 3: Slow, simple Spanish, about 40 percent. Culture: roots, indigenous and colonial layers, local history.
- 4: About half Spanish, half English. Culture: today, local pride and argument, what outsiders get wrong.

### Endings
The app's own notes, from `dialogue.md`, added by code after the learner's 7th reply (Wind down: "The conversation is almost done and you've enjoyed it. Invite them to see you again for a specific reason.") and 8th (Close: "In a colloquial phrase say goodbye and stop, this ends the conversation."). A learner's goodbye ends a visit at any turn through the reply's `done` flag. Live has no JSON, so the test gives it one function, `end_visit` ("Call this when the conversation is over."), worded as in the 2026-12-24 test; Claude's, not source.

### What Live gets
`open-0.md` as assembled for each character at Level 0, with the Glosses paragraph and the JSON format block removed (a voice model has no JSON). Header only: here lines are off (`HERE_LINES = false`), so characters get name, role, place, city, day.

## Code (3 files, plus prompt builder; `git diff` in the worktree)
- `lib/app-tree.ts`: `openPromptFile(name)` and `openLevelText(level)`.
- `app/v1/turn/route.ts`: `x-fuori-engine: open` or `open:<name>`; error for an unknown file.
- `lib/conversation/take-turn.ts`: an `openFile` branch for a Beginner's ordinary visit: no setups or idioms, one `runTurn` call on the file with the `{level}` text and the ending notes, glosses on, `done` on. Endings count at the Beginner numbers (7 and 8). Reports `engine: 'open'`.
- `lib/prompts/build-turn-prompt.ts`, `lib/turn.ts`: a `levelText` parameter filling `{level}`.
- `tsc` clean except `app/layout.tsx` `LayoutProps` (not checked on main).
- **Not run end to end:** the route and `take-turn` branch were typechecked only; the visits below call `runTurn` or the Live socket directly. The app has no picker row for `open` (needs a `Settings.swift` row, a build and Josh's yes to install).

## Tests (direction, for reading; six characters, two per place family except one)
Characters: Doña Lupe (quesadillera, CDMX), Ximena (barista, CDMX), Doña Chayo (fonda, Puebla), Alicia (guía, Catedral CDMX), Doña Beatriz (plaza, Puebla), Guadalupe (bióloga, Pátzcuaro). No bus-terminal visit matched. The learner is a model (Claude `claude-sonnet-5-5`) playing someone with no Spanish; its lines are generated each turn, not scripted. Scripts: `tests/experiments/open-visits.mts` (Claude), `build-live-open-prompts.mts` and `live-open-test.mjs` (Live). Results in `tests/experiments/results/`.

| Run | What | Prompt | Learner prompt | Result |
|---|---|---|---|---|
| Claude 1 (`open-visits-…03-03`) | `runTurn`, JSON with glosses, 8 turns | open-0 with Claude's learner paragraph, shortened source sentences, `{level}` absent | v1 (below; told the learner it was visiting) | Shape right (English with Spanish phrases and glosses); particular culture; visitor assumption in 4 of 6; mostly yes/no questions; 7–10 glosses a turn (Claude's Glosses block lacked the source's "leave out" sentence) |
| Live 1 (`live-open-…03-56`) | `gemini-live-1` text, 8 turns, no ending code | source blocks + Level 0, no question paragraph | v2 | 48 turns; 32 end on a question, 25 yes/no; avg 40 words; no Spanish phrases (Level 0 as defined); 0 where-are-you-from; endings untested |
| Live 2 (`…04-10`) | + question paragraph, + Wind down/Close notes, 9 turns | + para 3 | v2 | 54 turns; 12 end on a question, 6 yes/no; avg 30 words; every visit gave a reason to return; Close produced Spanish goodbyes ("Que le vaya muy bien. Hasta luego.", "Bendición") at an all-English level; goodbye loops in 2 visits (no `done` in the script) |
| Live 3 (`…04-29`) | + `end_visit` function | same | v2 | 50 turns; 15 end on a question, 8 yes/no; `end_visit` fired on the right turn in 4 of 6, never in 2 (Lupe, Guadalupe: loops of 3–4 turns); an early goodbye was ended with a reason to return in Alicia's visit |

Counts are by code (turn's last sentence ends in "?"; yes/no = starts with an auxiliary verb). The rest is reading. No thresholds, no verdicts.

### Learner simulator prompts
- v1 (Claude 1): "You play a curious adult who is visiting a person in Mexico and speaks no Spanish at all. Reply in English, one or two short sentences, the way a real person would on meeting a stranger who is telling them about their work or place: react, ask a natural question, now and then try to repeat a Spanish word or phrase you just heard (badly spelled is fine). You never say where you are from unless asked. When the conversation has run its course, say goodbye. Reply with only what you say." **Flawed**: "visiting" and "never say where you are from" invited the visitor and where-from behaviour then counted as faults; "try to repeat" produced "how do I say…" nearly every turn.
- v2 (all Live runs): "You play an adult who speaks no Spanish and has stopped to talk with a person. Reply in English, one or two short sentences, as a real person would: react to what they said and say what you'd naturally say next. If the conversation has run its course, say goodbye. Reply with only what you say." The learner still sometimes says "I'm just visiting" on its own.

## What the readings show
- Culture is particular and in the characters' own voices (Alicia's nativity scene and copal, Beatriz's cazuela from Amozoc, Guadalupe's corundas and Portal Matamoros, Lupe's sister's epazote).
- With no here lines, the model's generic Mexico recurs across characters: café de olla with piloncillo, tejocote, "Doña Rosa", cinnamon. By visit, tejocote 2 of 6 in each of the last two runs; Doña Rosa 1 of 6 each; café de olla 1 of 6 in Live 3. Small sample.
- The questions habit (every turn ending on a question, mostly yes/no, about the learner's day) had a likely cause: production's "end your turn on it". With Intermediate 13's paragraph it fell from 67% to 22–30% of turns.
- Where-are-you-from: 0 in 6 visits in every Live run.
- Level 0 teaches no language, as defined; Spanish appeared only as dish and place names, plus the Close note's goodbyes.
- Early goodbye: the Wind down note fires by turn count only, so a learner who says goodbye at turn 5 gets whatever the model gives (one visit gave a reason to return, one didn't, in Live 2).

## Not tested
Voices, accent switching and speed (text only); real beginners; the route and `take-turn` branch end to end; the app screen with a line that has no answers; Levels 1–4; glosses on Live; the JSON format on Live.

## Process notes (so they aren't repeated)
- Claude's first learner paragraph, Glosses block and reply format were written into `open-0.md` and run before Josh saw them, and the draft was described as production-based when it was not. The two source sentences Josh asked for were first shortened by Claude.
- The learner simulator prompt (v1) went into a run before Josh saw it.
- Claude moved Live from the first step to the last and presented it as a clarification; Josh caught it. Live is the direction.
- The earlier December 24 report labelled experimental `levels.md` Beginner prompts as production's; not yet corrected.
- A test-designer review was launched against Josh's retired process and stopped.

## Open
- Reply format at Level 0 (mostly English; a Spanish transcript only for subtitles): the `en` field and the mixed-line wording are Claude's and unchanged.
- Whether Close's "colloquial phrase" should produce Spanish at Level 0.
- The early-goodbye invitation gap (shared `dialogue.md` rules, Josh's call).
- Making `end_visit` fire reliably (two misses in six), or another way to end a Live visit.
- How the five levels relate to the Beginner steps 1–6; only Level 0 is wired.
- The generic-Mexico filler without here lines.
- Whether to commit: files are untracked/uncommitted in `~/fuori-live-open`. `docs/prompt-trials.md` has no row for this work yet, and `open-0.md` has no changelog entry.
