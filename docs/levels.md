# Levels: where everything is

Josh, 2026-12-01: "reorganize learning level material to comeback to later so it doesn't require rediscovery". This is
the index: what "level" means in the game today, what was decided, what exists to measure it, what was tried, and
what's open. Read it before any work on levels, steps, length or how hard the language is.

## What the game uses today

- **Words.** Levels 1–6 are Beginner levels (Josh, 2026-12-01: "levels 1-6 are beginner levels"); above them,
  Intermediate and Advanced. Older docs and the code call them steps (`steps.cluster`, the Step stepper); same thing.
- **Production's steps change the language mix only** (Josh, 2026-11-09: a level is a set of scaffolding; English is
  scaffolding). Every step gets "Two short, simple sentences a local would say… then one question"
  (`content/<country>/prompts/scaffolding.md` → Level: sentences). Measured 2026-12-01 on 262 real visits since 11-16:
  2–3 sentences in the language a turn at every step, 7–9 words a sentence, English 2.1 → 0 sentences a turn from step
  1 to step 6. Production is not easier or shorter at step 1; only the English changes.
- **The criteria so far are length and the mix, not learner ability** (Josh, 2026-12-01: "learner ability hasn't been
  a prompt criteria - its been length and language mix").
- **Josh's length table for App Tree** (2026-12-01): sentences heard after an answer, the character's reply included
  ("it includes reply"), the question included: steps 1–2: 3; 3–4: 4; 5–6: 5. The reply is one sentence; a short
  expression ("¡Muy bien!") isn't counted. Production has no length by step.
- **How hard the language is: the model decides from the step number** (Josh, 2026-11-28: tell it it's a learning app,
  Beginners climb six levels, and which one). App Tree's ¶2 carries that. On 2026-11-30 Josh called language by level
  undecided. It holds when the writer writes at the learner's step; writing at step 6 and cutting down
  (`docs/archive/app-tree-edits.md`) carries step 6's words and long sentences into steps 1 and 3.

## What exists to measure or define it

| What | Where | Notes |
|---|---|---|
| Level judge: share of a line's words a beginner knows; "lines a beginner can follow" = 90%+ | `lib/level.ts`, `content/<country>/prompts/level.md`, `npm run test:level` | Four imagined learners, a few weeks to several years. Goal set 11-02: 90–95% |
| CEFR judge (names a line's CEFR level) | research, `docs/research/leveling/00-what-we-know.md` §2–3 | The best measure tried: 0.89 against exam lines; rates graded readers too easy |
| Syllabus word list, CEFR level and unit per word | `content/it/syllabus-words.csv` (3,906), `content/es-mx/syllabus-words.csv` (3,300) | Code can mark words above A1, no call. Agreed with the judge only 0.28–0.36 (gaps, lemma errors) |
| Syllabus, A1–C1 units, phrases, grammar | `docs/syllabus-it.md`, `docs/syllabus-es-mx.md`, `content/<country>/syllabus.json` | Magda's; about the language, not the game |
| CEFR definitions A1–B1 | `content/it/levels/*.ts` | Research only; nothing in the game imports them |
| The learner's own level check | `lib/learner-level.ts`, `npm run test:learner-level` | Built, off |
| Level-up offer | `content/<country>/prompts/level-up.md`, glossary → Level up | The learner chooses; no score decides |

## What was tried (most in October and November, for production)

- `docs/ideas/level-research-plan.md` (11-02): the problem in Josh's words, the plan, three questions for him.
- `docs/research/leveling/` 00–07: what we know (00, with a table of everything tried and why it worked or not),
  learning science (01), other products (02), controlling generation (03), measuring the learner (04), designs (05),
  the first run (06), the model Josh accepted on 11-02 (07: one number per learner, settings that put followable words
  at 90–95%). Prototype: `tests/experiments/leveling/` (ladder, dials, simulated learners).
- `docs/research/language-app-levels.md`: how other apps handle level ("Tell the character, then measure it").
- `docs/ideas/proposal-level1-teaching.md` (10-19): characters teach their lines at level 1; proposed, not built.
- Prompt history: `content/<country>/prompts/levels.md`, `leveling.md`, and `docs/prompt-trials.md`.
- Notable result (00 §3): a rewrite pass for beginner lines, 10-16: "Simpler, but lost persona, place, teaching; +1–3 s";
  "Better with whole conversation in view". Today's App Tree editor is that idea with the whole visit in view.

## Measured 2026-12-01 (App Tree work, `docs/archive/app-tree-edits.md`)

- Length by step: `tests/experiments/length-level.mts`; results `tests/experiments/results/length-*-20261201`.
  30c ran 5–6 sentences after an answer at steps 1 and 3 alike; the editor (`tests/experiments/edit-tree.mts`) brought
  59–60 of 60 into Josh's band.
- Level judge on four sets (`tests/experiments/level-bench.mts`, `results/level-bench-20261201`), words a beginner knows
  / lines a beginner can follow, Italy and Mexico, 30 lines each: production step 1 85% 12/30, 83% 11/30; 30c long at
  step 1 86% 9/30, 86% 11/30; edited from a step-1 draft 85% 11/30, 85% 8/30; edited from a step-6 draft 79% 1/30,
  77% 0/30. Background, not a criterion.
- Production by step from real visits: above (What the game uses today).

## Measured 2026-12-07 (Tree 13 Beginner, Josh: "grade tree 13 beginner dialog for language level")

One run, 30 lines a set (what's heard after an answer), written trees from `results/fair-20261202/check13r`
(Tree 13, 2026-12-02r) against real production step-1 turns since 11-16. Level judge (`lib/level.ts`) and the
October CEFR-named judge, plus one call a line for tense and address. Scratch scripts, nothing kept in the repo.

| Set | Words a beginner knows | Lines followable (90%+) | CEFR A1/A2/B1/B2 | Verbs in the present | Address |
|---|---|---|---|---|---|
| Italy, production step 1 | 87% | 15/30 | 5/17/8/0 | 47/51 | formal 19, informal 1 |
| Italy, Tree 13 level 1 | 80% | 1/30 | 0/11/19/0 | 129/137 | informal 18 |
| Italy, Tree 13 level 4 | 83% | 6/24 | 0/0/17/1 (18 judged) | 88/125 | informal 13 |
| Mexico, production step 1 | 86% | 12/30 | 8/16/6/0 | 36/45 | formal 20, informal 2 |
| Mexico, Tree 13 level 1 | 81% | 4/30 | 0/15/15/0 | 149/156 | informal 13, formal 1 |
| Mexico, Tree 13 level 4 | 76% | 1/30 | 0/0/28/2 | 194/221 | informal 15, formal 5 |

- Names are not the gap: of the hard words in Tree 13 level 1, 9 of 179 (Italy) and 3 of 196 (Mexico) are names.
- Vocabulary is (Josh: "vocab is what defines hard I think"): in Tree 13 level 1 the shorter half of the lines is no
  easier than the longer half (78% / 82% Italy, 81% / 82% Mexico), so cutting length wouldn't move it.
- Tense is on level at level 1 and steps up at level 4 unasked. Production addresses the learner formally, the
  trees informally; nobody decided either.
- Production's figure is helped by the English mixed into its step-1 lines, which the judges count as known.
- Josh, 2026-12-07: "As the app has developed it's become clear it is tough for beginners and may have too little
  teaching for new Learners." Ideas raised, none decided: describe the listener to the writer instead of a level
  number; grade a written tree and send it back once with its hard words; a scripted level 0 (`docs/ideas/ideas.md`).

## Open

- Whether how hard the language is should become a criterion at all (Josh: it hasn't been).
- Whether App Tree drafts at the learner's step or at step 6 (richer, harder words; `docs/archive/app-tree-edits.md`).
