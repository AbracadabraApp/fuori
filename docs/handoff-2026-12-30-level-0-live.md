# Handoff, 2026-12-30: Beginner 0 on Live, what is done and what is not

For the next session. What plays and how it is built: `docs/state-machines.md` → The Live visit (kept current) and `docs/product/dialogue.md` §4 (a draft, on trial). The todo list is at the top of `progress.md`. Written from the git log and the session's tests; nothing here was played on a phone after the last release.

## How a Live visit is played

Settings → touch and hold Version → Engine → "Live". Beginner 0 is not the default: with nothing chosen the server plays Tree 13 (`DEFAULT_ENGINE`, `lib/app-tree.ts`). The phone asks `POST /v1/live` for a Gemini Live token (`lib/live-session.ts`; prompt, voice and `end_visit` are locked in at mint time, so changing any of them needs a new token), talks to Google directly, and posts the transcript to `POST /v1/live/transcript`. The prompt is `content/es-mx/prompts/open.md` (2026-12-28e) with Live's swaps from `open-live.md` (2026-12-28h) and the learner and scaffolding lines from `open-levels.md`. Mexico only.

## Done (todo items completed, with the commits)

- **Level 0 characters remember** the learner: the character's memory is read into open.md's relationship line when the token is minted, and written after the visit (`b4ca8094`). Tests: `test:live-prompt`, `test:live-session`, `test:live-memory` (needs `DATABASE_URL`); `tests/experiments/live-memory-real.mts`.
- **The visit is saved and processed as production's is** (Josh, 2026-12-29: the post-dialogue experience is the same): saved as a conversation under the visit's id with prompt version `open-live-<version>` (`b4ca8094`), the numbers-only record (`134995c5`), the Learn card or review card after her goodbye (`0c7a4d3e`), the level-up check replacing the card when due, and the card writers offered the transcript after every turn (`f50f0cde`).
- **The end of a visit uses production's exact notes and counts.** Wind down after her 7th turn and Close after her 8th, the words from `dialogue.md`; if she hasn't called `end_visit` by her 9th turn the app ends the visit (`f50f0cde`). Delivery results, in text and in spoken audio (`tests/experiments/live-end-*.mts`; `results/live-end-visit-2026-12-30-02-12.json`): a note sent as `clientContent` with `turnComplete:false` after her 7th turn worked 2 of 2; `end_visit` followed the notes 5 of 5 in text; the ending written into the starting prompt was on time 2 of 4; a note sent as plain text makes her end the visit unasked; a note sent while the learner is being heard cuts her reply off.
- **Voices:** 15 voices mapped by gender and age (`2ec7fe80`), then your yes/no picks, casual and formal (`5480e282`). The 66 listening clips for the 33 voices are in `tests/experiments/voice-yes-no/audio/` (git-ignored).
- **Goal and docs:** the teaching goal is in `CLAUDE.md`'s successor `docs/product.md` and `docs/pedagogy.md`; `CLAUDE.md` is down to 11.7 KB of checkable lines; docs are split into bugs, ideas, documentation and archive.

## Released or not

The server work above is on `live` (origin/live at `b51be988`, 2026-12-29), so it is released. `main` is 20 commits ahead of `live`, all docs, comments, tests and the results file; no behavior change. Whether the matching iPhone build is installed on Josh's phone is not verified; installing needs his yes each time.

## Not verified (the Test on Phone list)

1. The wind-down after her 7th turn in real audio: no cut-off, no extra turn.
2. The card within about 1.5 s of the goodbye, and a level-up replacing the card.
3. Whether talking over her counts as an extra turn (a barge-in may count as two).
4. Memory for Level 0 across two real visits with the same character.
5. More voices.

## Open decisions (all Josh's; on the todo list)

- **Item 4, the Level 0 language line** (`open-levels.md`): "Talk to them in English; dishes and places keep their {language} names." Claude's recommendation is to add one whole phrase "once or twice in a visit"; wording is Josh's, then a small trial on a few voices.
- **Item 7, whether Live visits count toward the level-up.** They do not for Beginners (the count reads only `beginner-2-` and `app-tree-` versions) and do for Intermediate and Advanced. Recommendation: leave it.
- Items 9, 10, 12 and 13: what the study file and score from Live visits could improve; review the Claude calls after a Live visit; the slow first load, breathy voice and not repeating the last visit's voice; real per-turn times (all turns are saved with one timestamp).

## Working rules that bit this week

Work in your own worktree and remove it when the topic ends (copy git-ignored files first and check the count). Install on the phone only on Josh's yes; release only on his say. Prod means production; "prod dev work" means `docs/product/` (on trial, unlinked). A removal of functionality needs his agreement first.
