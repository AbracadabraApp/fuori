# Dialogue: how a visit works

Draft on trial, 2026-12-30. Checked against the code on `main` at `192c8858`. Where this page and the code differ, the code is right and this page is the bug. Nothing here is linked from `CLAUDE.md`, the code or other docs yet. What the player sees on screen is in `docs/product.md` → The conversation screen; the long form of everything below is in `docs/dialogue-now.md` and `docs/state-machines.md`, both older than this page.

## 1. The shape of a visit

A visit is one conversation with one character in one place. The character opens with their first ordinary turn (the intro was cut 2026-11-13). The learner speaks; the character answers, in turns. The visit ends in one of three ways: the learner says goodbye or that they have to go (the reply carries `done`), the character's closing note is reached, or the learner leaves.

**The ending is the same words at every level** (`lib/dialogue/ending.ts`; the notes are the blocks "Wind down" and "Close" in `content/<country>/prompts/dialogue.md`):
- Wind down: "The conversation is almost done and you've enjoyed it. Invite them to see you again for a specific reason."
- Close: "In a colloquial phrase say goodbye and stop, this ends the conversation."
- Beginner: wind down after the learner's 7th reply, close after the 8th. Intermediate and Advanced: after the 9th and 10th. On Live the same notes come after the character's 7th and 8th turn.

**After the visit** (the same for every route, Live included): the transcript is saved; the character's memory is written (a Claude call summarizes the visit into notes, if the learner spoke at least twice; the next visit's relationship line carries the visit count and the notes); a record of counts is kept; a Learn card or a review card is offered; and the game may offer the next level.

## 2. What plays, by default and behind the hidden Engine setting

The app sends `x-fuori-engine` only when Settings → Engine (hold the version) has been changed. With nothing sent, the server plays `DEFAULT_ENGINE`, `tree:13`, set 2026-12-10 (`lib/app-tree.ts`).

| Who or what | Plays | Where |
|---|---|---|
| Beginner, default | **App Tree 13**: one streamed call writes the visit ahead as JSON, six turns and a wind-down, each a few sentences in the language and English ending on a question, with two answers and the character's reply to each; each turn is used as its JSON closes | `lib/app-tree.ts`, `content/<country>/prompts/app-tree-13.md` |
| Intermediate and Advanced, default | **Intermediate 13**: production's character prompt with Tree 13's talk block; one call per turn; the reply also carries glosses for words the learner couldn't get | `content/<country>/prompts/intermediate-13.md` |
| Engine = `production` | Beginner steps 1–6 per turn (`lib/beginner-2.ts`); Intermediate and Advanced on `character.md` | `lib/turn.ts` |
| Engine = `open:<level>` | A Beginner's visit as open dialogue, one call per turn, no tapped answers, the learner's level a number 0–4 | `open.md`, `open-levels.md` |
| Engine = Live | **Beginner 0**: Gemini Live speaks the visit; the server only mints the token and takes the transcript afterwards | `lib/live-session.ts`, `open-live.md` |
| Welcome and lessons | The parts engine, on `beginner.md` | `lib/beginner.ts` |

Magda answers only inside a lesson.

## 3. The Beginner ladder (the production engine's steps)

Six steps take support away one at a time. At every step each sentence is written as language and English, and code says it one of five ways: mixed (English with the marked phrase in the language), echoed (the language, then its English), glossed (the language, the marked phrase's English after it), bare (the language only), or English.

| Step | Sentences | Last line's English |
|---|---|---|
| 1 | mixed 70%, English 30% | printed and said |
| 2 | all echoed | printed and said |
| 3 | half echoed, half glossed; some turns have no answers | printed and said |
| 4 | half echoed, half bare | said, not printed |
| 5 | all bare | said, not printed |
| 6 | all bare, no answers | neither |

Each turn is one of: two answers, questions to ask, a comment, or no answers. Answers keep their English at every step. About one visit in three has an idiom on the character's 4th turn. After 3 ordinary visits at the stored step the game offers the next step; the learner chooses; "not yet" asks again 3 visits later. Nobody is moved down.

## 4. Beginner 0 on Live

- The server mints a token for the character: prompt (`open.md` with Live's swaps from `open-live.md`), voice and an `end_visit` tool are locked in at that moment, with the character's memory in the relationship line. The phone opens the Live socket and sends the first message, "Someone approaches.".
- Live decides when the learner has finished speaking. If the learner speaks over the character, what she had queued is dropped.
- After her 7th and 8th turn the phone puts the Wind down and Close notes into her context as non-turn text. A note sent any other way made her end the visit unasked or cut her reply off (tests of 2026-12-29). If she hasn't called `end_visit` by her 9th turn, the app ends the visit.
- After the goodbye the phone posts the transcript once; everything in section 1 happens as for any visit; within 1.5 seconds the card or a level-up offer is shown.
- Level 0's prompt: "They don't speak any {language}, and they know nothing about this place yet." and "Talk to them in English; dishes and places keep their {language} names." (`open-levels.md`).

## 5. Open (not decided; none of it is a rule)

- Level 0's language line: whether Beginner 0 characters teach language in the visit, and how (the line above is the current wording, not a decision).
- Whether Live visits count toward the level-up for Beginners. Today they don't (the count for Beginners reads only certain prompt versions); for Intermediate and Advanced they do.
- Live per-turn times: each line is saved with the time its first words arrived (the phone stamps it, 2026-12-30; branch `live-turn-times`, not yet on a phone). A phone that sends no times, or a time outside the visit, gets the old single timestamp.
- Whether the spoken wind-down note ever cuts the character off or adds a turn on a real phone.
- `docs/dialogue-now.md` still describes App Tree as a hidden switch and the production path as the default; this page follows the code.
