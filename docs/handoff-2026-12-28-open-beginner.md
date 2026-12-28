# Handoff, 2026-12-28: the open Beginner on Gemini Live

For the next session (or agent) picking this up. Read `docs/open-beginner-live.md` first: it has the prompt block by block with each sentence's source, the tests and their counts. This file is where things stand, how to rerun, what Josh insisted on, and what is open.

## Where the work is
- Worktree `~/fuori-live-open`, branch `live-open`, pushed to origin (commit `95ed33d5`, plus this file). **Not merged to `main`, not released.** Production, Tree 13 and Intermediate are unchanged; the new engine runs only with the header `x-fuori-engine: open`, and the app has no picker row for it (it would be a row in `ios/FuoriKit/Sources/FuoriFeatures/Settings/Settings.swift`, a build and Josh's yes to install: never install on his phone without it).
- `node_modules` in the worktree is a clone (`cp -c -R` from `~/fuori`), and `.env.local` is a copy; both ignored by git. The Gemini key is in `.env.local` only and is never printed by the scripts. Josh was told to revoke it when finished with Live.
- Uncommitted in the main folder `~/fuori` (not part of this branch): `docs/00-tour.md`, `tests/conversations/culture-read.ts`, `tests/experiments/culture-read-calibrate.mts`, `culture-test-analyze.mts`, and `tests/experiments/model-compare/` (the earlier Live voice, accent, identity and culture tests, listening pages, the December 24 report). Check them before assuming they are committed.

## What Josh is after
A Beginner (Level 0) built on Live, in parallel to what exists, started from the production prompt with **less control**: the model decides what to say, the prompt describes the situation and the learner, code stays infrastructure. Old problems coming back (where-are-you-from, samey shop talk, quiz questions, scatter) are information about the prompt or header, to be read and caused-removed, not a verdict on the model. Level 0 teaches **culture and no language, by design** ("This was a goal"); its spoken dialogue is mostly English, with a Spanish transcript only for subtitles or other. Models first, code scaffolding later: scaffolding (glosses, answers, help, chips) is not in the level text.

## How to rerun (all text, no audio)
From `~/fuori-live-open`:
1. `npx tsx --env-file=.env.local tests/experiments/build-live-open-prompts.mts` builds the six Live prompts from `open-0.md` at Level 0 (JSON format and Glosses removed) into `tests/experiments/live-open-prompts.json`, printing the first assembled prompt.
2. `node tests/experiments/live-open-test.mjs 9` runs them on `gemini-live-1`, 9 character turns max, with the app's Wind down (after the 7th learner reply) and Close (8th) notes, the `end_visit` function, and Claude as the simulated learner. Writes `results/live-open-<time>.json` and `.md`.
3. `npx tsx --env-file=.env.local tests/experiments/open-visits.mts [perFamily] [turns]` plays the same on Claude through `runTurn` (JSON with glosses).
Counting used for the tables: a turn "ends on a question" if its last sentence ends in "?"; yes/no if that sentence starts with an auxiliary verb. Reading decides the rest.

## What Josh insisted on this session (do these)
- **Show every prompt in full before any run, each sentence labelled production, Tree 13 / Intermediate 13, or mine; wait for his go.** The learner-simulator prompt counts. A run I started without that was a repeated complaint.
- **Keep source text as source.** Where Claude shortened or reworded a source sentence, Josh had it restored ("keep source - delete your change"). Say plainly which lines are Claude's.
- **Say it when a plan changes, as a change.** Live was moved from first to last step and presented as a clarification; he called it misleading and persuasive. Live is the direction.
- Only test with a meaningful hypothesis; no pilot-fix loops; no test-designer review (retired; `CLAUDE.md` still says it is kept, which is out of date, not edited). A change goes to him as text first.
- Don't guess his reasons or invent his words: when unsure why something failed (e.g. why levels haven't worked), ask or read the docs.

## Decisions so far
- Prompt blocks and sources: see `docs/open-beginner-live.md`. Josh confirmed: particular-things sentences from source; "never a test" with its clause; the questions paragraph with his cut; wind-down sentence as source (including "its two answers"); learner = Tree 13's three sentences + production's two + `{level}`; glosses block "ready to test" (JSON path only); ending notes at the Beginner numbers 7 and 8.
- Five level lines are Claude's draft that Josh accepted as the shape (5 bullets of 10–15 words, language plus culture); wiring and wording of Levels 1–4 not decided, and not mapped to the Beginner steps 1–6.
- The character is not told a "level" in general; Josh floated `{level}` with definitions kept outside `character.md`. The October `docs/archive/language-levels-plan.md` records that characters inferring level from the learner's words "isn't working"; Josh said that isn't why levels haven't worked and the real reason is not recorded here: ask him.

## Open (Josh's calls unless marked)
1. **`end_visit` fired on the right turn in 4 of 6** (never in Lupe and Guadalupe, which then looped). Options discussed: a line in the system prompt about calling it; a code check; a judge call. A phrase list is ruled out by `CLAUDE.md`.
2. **Close note ("In a colloquial phrase say goodbye") gives Spanish at an all-English level** ("Que le vaya muy bien. Hasta luego."). It is the shared `dialogue.md` text.
3. **Early goodbye gets no invitation to return** when the learner leaves before turn 7: the Wind down note fires by turn count only. Also a shared `dialogue.md` question.
4. **Reply format at Level 0**: `line`/`en`/`glosses` is Claude's wording and unchanged; Josh wants mostly English with no Spanish transcript unless for subtitles. Claude proposed `{ "line", "glosses" }` without `en`; unconfirmed. Needs a schema change on the Claude path (the schema requires `en`); none on Live.
5. **The questions paragraph's first sentence is awkward** after Josh's cut ("one open question or about a small choice"). Left as he cut it.
6. **Generic-Mexico filler** appears across characters without here lines (tejocote, "Doña Rosa", café de olla, cinnamon). Josh had flagged café de olla. Here lines are off (`HERE_LINES = false`, his 2026-11-23 decision); not to be reopened by Claude.
7. **Not tested:** voices and accent switching in a mixed English/Spanish line (the Level 1+ question), real beginners, the route and `take-turn` branch end to end, how the Beginner screen shows a turn with no tapped answers, Levels 1–4, glosses on Live.
8. **Next likely steps:** the Live voice/listening page with Level 0 text (Josh's tester), the app row to play it (needs his yes to install), and corrections to the December 24 report (its "production Beginner" prompts used the experimental `levels.md` block; flagged in the doc, not fixed).

## Pitfalls
- `tsc` shows one error, `app/layout.tsx` `LayoutProps`, not from this work and not checked on main. `npm run test:language` flags `ios/FuoriKit/Tests/FuoriCoreTests/ContentTests.swift`, not touched here.
- `test:prompt` checks only `character.md`; it says nothing about `open-0.md`.
- The learner is a model; its lines vary from run to run, and it sometimes volunteers "I'm just visiting". Read the counts as direction.
- Live runs vary; six visits per run, one character per slot. No bus-terminal visit matched the picker, so "getting around" is untested.
- CLAUDE.md: other sessions work in the same repo; push to `main` only on Josh's word; `npm run release` is separate and needs a phone build.
