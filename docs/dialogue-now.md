# Dialogue now: how it works today

Checked against the code and prompts on `main` at f039f1fe, 2026-11-14 (Mac mini session; both countries, whose prompt texts match apart from example phrases). Sections 1 to 3 and 5 were rewritten that day after the fifteen changes of 2026-11-13 and 14 (the intro cut, the endings, the comment, idiom and help turns, steps 4–6, the level-up past the steps, memory without gender), and rechecked against `main` at 53098286 on 2026-11-17 (the old Beginner and the intro's code removed, the steps as settings, notice out of the draw, the level-up count, the prompts of 2026-11-16); section 4's counts are still the 2026-11-12 snapshot. This describes what the code does, not what was decided or planned: decisions are in [dialogue-model.md](dialogue-model.md), the work in [dialogue-plan.md](dialogue-plan.md), the bids model, the bid menu and how a Beginner turn ends in [bids.md](bids.md), the terms in [dialogue-structure-reference.md](dialogue-structure-reference.md), what plays wrong in [bugs.md](bugs.md), each known dialogue problem with production's fix in [dialogue-catalogue.md](dialogue-catalogue.md) (DC1…), ideas in [dialogue-ideas.md](ideas/dialogue-ideas.md). Rewrite this page when the code changes; a line here that the code no longer does is a bug in the page.

**Update 2026-12-30, against the code on `main`:** the default is no longer the engine described below. With no `x-fuori-engine` header the server plays `tree:13` (`DEFAULT_ENGINE` in `lib/app-tree.ts`, since 2026-12-10): a Beginner's visit is App Tree 13 and an Intermediate or Advanced visit is `intermediate-13.md`. Sections 1 to 3 describe the engine a learner gets with Settings → Engine set to `production`, and where this page says App Tree is behind a hidden switch it is out of date. Engine `live` plays Beginner 0 on Gemini Live (`lib/live-session.ts`). The rest of the page was last checked 2026-11-17 and is not rewritten.


**Live or not:** check `git log origin/live` and `/healthz` (it reports the commit), not `progress.md`. On 2026-11-17 everything described here was live (origin/live at 42d920f7).

## 1. A turn

`takeTurn` (`lib/conversation/take-turn.ts`) loads the character's memory and the learner's level, then picks the kind of conversation in a single conditional (the rows below). A Beginner is a learner whose level is Beginner or not yet set, decided from the level alone. Under it are two engines:

- **The line engine** (`runTurn`, `lib/turn.ts`): one flowing line in the character's voice with its English; optionally answers to say back and a done flag. The first sentence can go to the voice while the rest is written.
- **The parts engine** (`runBeginnerTurn`, `lib/beginner.ts`): the reply as parts (english, word, question, answer), which code may rewrite and joins into the spoken line. Only the welcome and the lessons use it.

Every reply: thinking off (`thinking: between_tools`; `noThinkingFor` in the parts engine); the system prompt plus the whole conversation as messages; on some turns a bracketed note at the end of the newest message. The shared rules of `dialogue.md` (mishearings; sell what your place makes and send them elsewhere for the rest; do things in your place's order; culture as your place or city has it; their goodbye ends it) go into every kind.

| # | Kind | Engine | What it's given | Who gets it |
|---|---|---|---|---|
| 1 | Intermediate visit (and Advanced) | line | `character.md` (with the level fact: "They're learning {language} and follow most of it" / "They speak {language} well") + `dialogue.md` + the place's name, kind and neighbourhood (its person's here line only if `HERE_LINES` is on in lib/characters/for-place.ts; off since 2026-11-23) + memory; a shape note only when they asked something; the Help asked note after they asked for help; the Close note after the learner's 10th reply | Learners at Intermediate or Advanced |
| 2 | Intro | none | Cut on 2026-11-13 at every level; its code and `intro.md` removed 2026-11-15 (e2ae62cc): a visit opens on the character's first ordinary turn | Nobody |
| 3 | Beginner, steps 1–6 | line | the Intermediate prompt + `scaffolding.md` → Level: sentences (one text for every step: each sentence in the language and in English, in braces) + Answers + Reply: line and answers + a setup note on every turn + shapes; code says each sentence by the step's setting; the answers come with the reply and go to the app as answer parts | Every Beginner, on the stored step |
| 4, 5 | (Beginner on the parts format; the old Beginner) | parts | Removed 2026-11-15 (5f523ea7 the server, 6ce24283 the iPhone's Old/New picker, D22). The app's `x-fuori-beginner` header is no longer read | Nobody |
| 6 | Welcome | parts | `beginner.md` + `welcome.md`, step counted by code; English only | A learner who hasn't finished it |
| 7 | Lessons | parts (Beginner format) or line (Italy's Intermediate lessons) | `beginner.md` or `character.md` + a `lesson-flow.md` brief; ended by turn count | Learn → Lessons |
| 8 | Magda outside a lesson | line | her tutor prompt | (the server answers her only inside a lesson) |

Cultural lessons (`culture.md` → Story) play as a lesson part, in the Beginner or the speaking format by level.

## 2. By level

**Intermediate 13 (2026-12-03, behind the App Tree switch).** With the switch on and the picker on Tree 13, an ordinary Intermediate or Advanced turn plays `intermediate-13.md` (production's `character.md` with the one block "Talk: turns" carrying Tree 13's talk; `docs/intermediate-13.md`) through the same one-call turn, and the server reports `engine: tree`; the saved version is `intermediate-13-<version>`. Since 2026-12-03c the reply also carries `glosses` (the file's block "System prompt › Glosses"; `glosses: true` on `runTurn`): the words of the line the learner couldn't get from English or earlier in the visit, as written in the line, each with a short English in the line's person and tense; saved on the turn (`lib/recording.ts`) so a later turn sees them and doesn't gloss them again, and sent to the app in the reply. The voice says the line only. The app doesn't draw them yet (docs/ideas/ideas.md → Glossing new words in her bubble). Everything around the turn (shapes, Help asked, wind-down, close, memory) is production's. A picker prompt with no `intermediate-<name>.md` still stops an upper visit with the App Tree error.

**Intermediate and Advanced.** No intro. The character gets one fact about the learner's level (`character.md` → Learner: Intermediate / Advanced) and no other level rules. The director is silent except "Answer what they asked first" when the learner's line has `?` or `¿` (`lib/shapes.ts`). The visit ends when the learner says goodbye or that they have to go, in any words (the reply's `done`), after the learner's 9th reply the character gets the Wind down note, and after the 10th the Close note and closes the visit itself (lib/dialogue/ending.ts; Josh, 2026-11-17: "Change Intermediate to 10", it was the 15th; the same words as Beginner's). Once the learner asks for help or says it's hard, the reply's `hard` flag is saved on the turn and every later turn of the visit gets the Help asked note (short sentences, known words, a new word's English right after it).

**Beginner** (`lib/beginner-2.ts`; `docs/beginner-2.md`). Six steps on one screen and one reply format, each taking a support away:

Since 2026-11-15 the steps are settings in code (`SETTINGS`, `lib/dialogue/pieces.ts`): at every step the character writes each sentence as `{language | English}`, the phrase most worth catching marked with asterisks, and code says each sentence one of five ways: *mixed* (the English sentence with the marked phrase in the language and its English), *echoed* (the language, then its English), *glossed* (the language, the marked phrase's English after it), *bare* (the language only), or English. A country can set its own (`content/<country>/language.ts` → `stepSettings`; Italy's step 4).

| Step | How its sentences are said | Kinds of turn in the draw | The last line's English |
|---|---|---|---|
| 1 | mixed 70%, English 30% | two answers, questions to ask, comment | printed and said |
| 2 | every sentence echoed | the same | printed and said |
| 3 | half echoed, half glossed | the same, and no answers | printed and said |
| 4 | half echoed, half bare (Italy: 30% echoed, 70% bare) | the same as step 3 | said, not printed |
| 5 | all bare | the same as step 3 | said, not printed |
| 6 | all bare | no answers | neither |

- **The draw** (`pickSetup`): seeded by the conversation and the turn, by weight: two answers 3, comment 2, no answers 2, questions to ask 1. Never the same kind three times running; questions to ask never twice running, nor after the learner's own question. Notice left the draw on 2026-11-16 (scaffolding 16f). The first turn is the opener (the place, two answers); at step 6, which has no answers, the step's own turn.
- **Comment** (D6, D7): the turn ends on a comment of the character's own, not a question; one answer takes up its words, one is new. Its last line is printed and said by the same ladder as a question's (`lastLineOf`, `withLastEnglish`).
- **Answers** (`scaffolding.md` → System prompt › Answers, 2026-11-16h): two answers, each a different idea, each two short sentences a local would say: one replying, one keeping the talk going; a blank (…) only for their name, a place or a number; now and then one answer asks what a word left without English means, or to say it again more slowly. Answers keep their English at every step. A turn that asks for answers always has them.
- **Idiom** (D13, `lib/idioms.ts`): about one visit in three, on the 4th character turn, in place of a turn that gives answers. Code picks one from `content/<country>/idioms.json`, weighted to the common and easy, leaving out the learner's idioms from their last 30 visits; the character says it with its words in English and asks what it means; the answers are two guesses; the next turn says what it means. Saved on the turn only when it was said.
- **Endings** (one place since 2026-11-17: lib/dialogue/ending.ts says which turn, dialogue.md holds the words, the same at every level; Josh: "yes" to "any reason not to use exactly the same language/code?"): the wind-down, dialogue.md → Wind down, "The conversation is almost done and you've enjoyed it. Invite them to see you again for a specific reason.", which Beginner follows with "Their two answers are goodbyes." (scaffolding.md → Setup: goodbye); then the close, dialogue.md → Close, "In a colloquial phrase say goodbye and stop, this ends the conversation.", and the visit ends there whatever the reply says. Beginner: the wind-down after the learner's 7th reply, the close after the 8th; Intermediate and Advanced: after the 9th and the 10th. Before that, their goodbye in any words ends it (the reply's done flag; dialogue.md: "When they say goodbye, say goodbye back, briefly and warmly; that's your whole turn, and it ends the conversation."), and at Beginner the character winds down by itself when the talk has run its course (the Answers rule). Every Beginner setup note except the opener's, the wind-down's and the close's carries "If they've said goodbye or have to go, say goodbye back instead."
- **Help asked:** as at Intermediate.
- **Moving up** (`lib/level-up.ts`): after 3 ordinary visits of 3 or more replies at the learner's step (lessons, Magda, the welcome and visits played at another step don't count; since 92a97783, 2026-11-16), the game offers the next; the learner chooses; "not yet" asks again 3 visits later; every level change restarts the count. At step 6 the offer is Intermediate, and at Intermediate it is Advanced (D34, D35). Nothing offers a step down.

**The old Beginner** was removed on 2026-11-15 (D22). What's left of `lib/path.ts` is onboarding's placement and the shape of the record kept for an Intermediate learner's conversations (how it felt, moving nobody). The welcome and the lessons still play on `beginner.md` and the parts format (rows 6 and 7).

### App Tree, behind the hidden switch (2026-11-30)

With the hidden panel's App Tree on, the app sends `x-fuori-engine: tree` and a Beginner's ordinary visit plays from `lib/app-tree.ts` instead of the per-turn Beginner call (`lib/conversation/take-turn.ts`, the branch before it). One streamed call (`content/<country>/prompts/app-tree.md` → System, with dialogue.md's Every conversation rules, the header, production's relationship and person lines, and the step as the level) writes the visit as JSON: six turns and a wind-down, each a list of `{text, en}` sentences ending on a question, with two answers and the character's reply to each. Each turn is used as its JSON closes. A line said back (`readHeard`) gets that answer's reply and the next turn; anything else gets one call that rewrites the rest from there (→ Continue; the help note after help was asked; `hard` from the reply). The turn returns as production's raw reply (braced line, English, answers, done), so the step's setting, saving, drafts, memory and the debug panel are unchanged. Kept in memory per learner and character; a restart loses it and the next turn rewrites. Prompt version `app-tree-<version>/s<step>`. Checked: `npm run test:app-tree` (`-- --live` plays a visit), `scripts/app-tree-local.mts` through `/v1/turn`. Not on by default; nothing else reads the header. On main since 2026-11-30b (not live until released): the header has no traits (B72), the prompt asks for at most two short sentences before each question, fewer at low levels, and a one-sentence reply (B69), and a whole tree that comes back short (`treeProblems`: a missing turn, an answer with no reply) is logged as `app-tree-short` and rewritten from the next turn (B71).

### Word chips, behind the hidden switch (2026-12-07)

With the hidden panel's Word chips on, the app sends `x-fuori-chips: 1` and a Beginner's ordinary reply (the production path, not App Tree) also carries `chips`: up to two words of the line as written in it, each with its dictionary form and a short English that follows the line's person and tense (`scaffolding.md` → Reply: chips, `lib/turn.ts` → `chips`, schema `withChips`). Code keeps only a chip whose word is in the line as said, each once (`chipsIn`, `lib/beginner-2.ts`). The model picks the words; no word list. The app pops each over the portrait as the voice reaches it and fades it (`docs/ideas/ideas.md` → Word chips for Beginner). Off, nothing changes. Checked: `npm run test:chips` (both countries), and one opener per character against Claude in both countries.

## 3. Memory

At the end of a visit `remember.ts` runs `memory.md` once, as an observer, not the character. It writes two things.

- **Notes:** up to 10 short lines in English of what this character would remember about this person and what it told them, rewritten from the character's earlier notes (keep, update, drop). Kept per character and per learner; no character reads another's (Josh, 2026-11-14: "character knowledge should be siloed - unless we introduce gossip"). Next visit `character.md` → "Met before" gives them to the character. Since 2026-11-14 the notes say "they", don't record what the character calls the learner, and rewrite any note that says man or woman; how to address the learner comes only from the learner's own setting.
- **The review:** useful phrases, mistakes, missed phrases, English used. `lib/study-file.ts` folds it into Magda's study file, which only her lessons read. No turn of an ordinary visit reads it. The Learn page behind the Learn link is a separate call, written when the learner opens it (`lib/learn.ts`).

Because notes are rewritten from notes, an error is carried forward until something removes it: a misheard name (B8), a wrong name for a relative (B9), a gender (B10, fixed). Nothing checks a note against the transcript.

The told-ledger ("Told them about: …") was filled from the intro's beats; it went with the intro's code on 2026-11-15 (`lib/remember.ts`).

## 4. What the saved visits show (2026-11-12 snapshot; before the changes above)

From `~/fuori-archive/conversations-2026-11-12.json` (private): 271 ordinary visits by 44 learners, smoke-test learners, lessons, Magda and the welcome left out. Script: `node scripts/bid-count.mjs ~/fuori-archive/conversations-<date>.json`. "Said back" is the reply close to one of the offered answers (word overlap); "left" is the visit ending on that turn, which for a statement is usually the character's goodbye.

| Level | Bid | Bids | Left after it | Of replies: said back | Own words | Median words |
|---|---|---|---|---|---|---|
| Beginner 2 | two answers | 87 | 11% | 82% | 18% | 5 |
| Beginner 2 | questions to ask | 32 | 3% | 61% | 39% | 5 |
| Beginner 2 | question, no answers | 16 | 0% | 0% | 100% | 4 |
| Beginner 2 | intro | 8 | 3 of 8 | 60% | 40% | 4 |
| Beginner 2 | goodbye setup | 15 | 20% | 67% | 33% | 6 |
| Beginner 1 | two answers | 111 | 17% | 54% | 46% | 4 |
| Beginner 1 | one answer | 57 | 12% | 74% | 26% | 6 |
| Beginner 1 | fill in (…) | 55 | 27% | 45% | 55% | 4 |
| Intermediate before 11-10 | question at the end | 293 | 18% | n/a | all | 6 |
| Intermediate before 11-10 | asks, then carries on | 44 | 43% | n/a | all | 10 |
| Intermediate before 11-10 | statement | 119 | 34% | n/a | all | 5 |
| Intermediate 11-10q on | question at the end | 10 | 0 | n/a | all | 9 |
| Intermediate 11-10q on | asks, then carries on | 3 | 0 | n/a | all | 10 |

Readings, not conclusions (one or two learners carry most rows): offered answers are mostly said back, more at Beginner 2 (82%) than Beginner 1 (54%); a frame to finish (…) is the bid most often left on (27%); the open question with no answers, pulled on 2026-11-11 as "difficult for this level", was never left and got own words every time (16 bids, one evening); Intermediate since 11-10q has 18 bids, too few to read. The intro "left" cases are three Palermo visits opened and closed within a minute (2026-11-12 00:17–00:18), more likely browsing than a verdict.

**Return visits since the told-ledger:** none yet. Two visits have stored beats (Raymundo and Isidro, Guanajuato, 2026-11-12 morning), each a first meeting; the ledger is written (Isidro's notes carry it twice, once as prose and once as the "Told them about" line). Plan item 3.3 waits for a second visit to either.

## 4a. Tools for checking dialogue

- **Replay real visits through today's code:** `COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/b2-turn-length.mts <snapshot.json> <conversation id prefix>… [--takes=2] [--level=<file>]`. Each of the learner's real lines, at the same point in the visit, goes through the call the game makes at Beginner step 1; it prints each reply with its words, sentences, Spanish words and whether it ends on a question. The most useful check of 2026-11-12: it showed the cause of the long turns, Notice repeating, and the replayed return visit. A check, not an experiment.
- **What learners do after each kind of bid:** `node scripts/bid-count.mjs <snapshot.json>` (§ 4). Rerun after 20 new-Beginner visits with three or more replies (dialogue-plan.md).
- **The snapshot:** `node scripts/archive-conversations.mjs`, run from `~/fuori` (the folder linked to Railway), writes `~/fuori-archive/conversations-<date>T<hhmm>.json` (private, never in git). `--since=<day>` writes a separate `partial-conversations-…` file, so a full copy is never overwritten.

## 5. Inconsistencies open today (2026-11-17)

The work list is [dialogue-plan.md](dialogue-plan.md) → To do; what plays wrong is [bugs.md](bugs.md). In the code itself:

- The welcome and the lessons still run on the old Beginner's prompt (`beginner.md`) and the parts format, so a fix to the Beginner's scaffolding doesn't reach them.
- `scaffolding.md` still carries blocks nothing reads since the steps became settings and the old Beginner went: Level: 1, 1b, 2, 2b and 3 (`LEVEL_OF_CLUSTER` reads only Level: sentences, `lib/beginner-2.ts`), Setup: one answer and Setup: invite English (in no step's draw), and System prompt › Who: the learner and › Reply: parts format (read only by the parts engine with `scaffolding.md`, which nothing calls). Its header still says it plays "only when Beginner 2 is switched on".
- Section 4's counts predate all of this; rerun `scripts/bid-count.mjs` after 20 visits on the live version (D16).

## 6. The shared dialogue layer (Claude's proposal, 2026-11-05; Josh: "think about ways the code should be written to make changes to dialogue issues consistent as well as changes to dialogue scaffolding")

Moved here from dialogue-model.md on 2026-11-12: a proposal, not a decision. Built: `lib/dialogue/rules.ts` with `dialogue.md` (in every kind's prompt; `npm run test:dialogue` checks it) and `lib/dialogue/heard.ts`. Not built: `level.ts`. The text as written:

Today `lib/conversation/take-turn.ts` picks one of five prompt paths by kind of conversation, and each path's prompt file carries its own rules about English, answers and corrections, so a fix in one never reaches the others. The target:

- **`lib/dialogue/`: the one place dialogue behaviour lives.**
  - `rules.ts` with `content/<country>/prompts/dialogue.md`: the rules that hold in every conversation (corrections, mishearings, and later questions and answers by level), added to every system prompt by one function. A fix to how characters handle the learner goes here, once.
  - `heard.ts`: reads what the learner said against what was offered (any language, no phrase list) and adds a short note to their message for the character. The said-back fact.
  - `level.ts` (later): the learner's place on the path resolved once, setting the reply form (parts or a line), the stage blocks and the answer limit. Scaffolding changes go here and reach every kind.
- **Kinds supply briefs only:** a lesson, a cultural story or the welcome gives its topic and when it ends; its prompt file says nothing about English, answers or corrections.
- **A test** builds the prompt for every kind and checks the shared rules are in each, so a new kind or a new prompt can't miss them.
