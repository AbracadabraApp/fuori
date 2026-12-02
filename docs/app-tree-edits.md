# App Tree: edits under consideration

Josh, 2026-12-01: "keep track of your edits". Proposed changes to App Tree 30c (`content/<country>/prompts/app-tree.md`,
the schema in `lib/app-tree.ts`), none made in the game yet. Each says where it sits, what it changes in play, and its state.

## Length (Josh's bands include the reply: "it includes reply")

Josh's bands, everything heard before the learner speaks again, question included: levels 1–2: 3; 3–4: 4; 5–6: 5.
The reply is one sentence, a short expression ("¡Muy bien!") allowed and not counted ("with spanish alowannce for the
short expressions"); the next turn fills the rest ("limit-reply+queestion").

| # | Edit | Where | State |
|---|---|---|---|
| L1 | Replace "Speak briefly." with: you hear the reply and the next turn together; reply one sentence, short expression fine; then N sentences and the question (N = band top − 2); first turn N+1 and the question | app-tree.md ¶3 | Counted (`length-reply1-20261201`): in band 0–1/60 → 12–27/60, median one sentence shorter. Replies still 1.5–1.8 sentences |
| L2 | Remove `more` ("The rest of that reply, if any", required) so the reply is one sentence by format | `lib/app-tree.ts` fixedAnswer | Proposed. Likely why replies run to two sentences; `reply` stays required, so B71's guard holds |
| L3 | Drop "then add your own" from "Start from what they just said, then add your own." | app-tree.md ¶5 | Proposed. Asks every reply for a second thing: the extra sentence and the leaks |
| L4 | "Branches never leak": what a reply introduces stays in that reply; later turns use only what both branches heard (creator round 6) | app-tree.md ¶6 (trunk and forks) | Proposed. Josh: "there is no good reason the reply should weaken the question" |
| L5 (dropped: Josh, 2026-12-01, "its fine - these quiz queestions arent clearly worse than others") | Both offered answers are right; the reply never says "almost" or "no" to one (creator round 6) | app-tree.md ¶6, beside the answers | Proposed. Counted in `length-reply1-20261201`: 1–10 of 72 replies open "Almost!", "Close" or "No" to an answer the game offered (more with L1, which keeps only the reply's first sentence) |

Claude's pick from round 6 (Josh: "only take what you think looks uaeful"): L4 and L5. Left out, nothing seen in play
calls for them: turns per level, one question mark, the learner as subject, the thread phrase, a local thing every
turn (30c's visits are already particular), address and gender, language per level (Josh 2026-11-30: undecided).

**Run 2026-12-01, all five at level 1** (`length-l1l5-20261201`): in band it 0 → 48/60, mx 2 → 39/60; replies one
sentence. Read: without "add your own" (L3) the replies turned to bare praise ("A very tasty flavor!"); more
this-or-that and opinion questions ("in your opinion, soft or crunchy?"); less about the place each turn; 2 of 6
Mexico trees empty after turn 1. Next tried: L3 undone, so the one-sentence reply still adds something.

## Questions about the learner's taste (Josh, 2026-12-01: "any answr about do you like a color requires a fix")

30c already says "Don't ask if they like something", yet asks what they prefer or want: 38 of 499 questions in the
length runs ("Which do you prefer, a croissant or a biscuit?", "Which color do you prefer for a ring?"); about the
same share in every version, so not caused by the length edits. Some are a seller taking an order ("What do you want
on your tlayuda?"). Open: whether those count too, then the fix.

Dropped: the question as its own field (B76, 3 of 696 lines; Josh: not worth fixing).

## Standing ideas (2026-12-01, not run unless marked)

Write long and edit is the direction (Josh's idea). The editing prompt is **tree edit** (Josh, 2026-12-01), now in `tests/experiments/edit-tree.mts` (v3, in his words; `EDITOR=e1` adds the guidebook culture line); in the game it would be `content/<country>/prompts/tree-edit.md`.

| # | Idea | From | State |
|---|---|---|---|
| E1 | Editor's culture line: keep what a local would tell a friend, not what a guidebook says; drop the fact every visitor knows (the cappuccino rule, candles, colours: B67) | Claude, after Josh's "demon" | Run on churches, artists, cafés (`e1-20261201`): little effect (Italy cappuccino rule 4/4/4, Mexico candles 4/4/3, colours 7/5/3: long/v3/E1). The cliché is the visit's spine; an editor can't remove it |
| E2 | Writer told its draft will be cut: give several things particular to this person and place | Claude | Not run |
| E3 | Draft at Beginner level 6, edit down | Josh | Run: richer at level 1, harder words (level judge 1/30 and 0/30 lines followable); level 3 barely shrinks in words |
| E4 | Editor rewrites a wrong offered answer instead of dodging it | Claude | In v3 ("rewrite answers"): "almost" replies 0 |
| E5 | A word limit per level, not just a sentence count | Claude, after the side agent's note | Not run; only needed for drafts above the learner's level |
| E6 | Speed: edit turn 1 alone in a fast call, the rest while the character speaks | Claude | Not built; the editor's added wait is untested |
| E7 | One long visit serves every level: written once, cut to the learner's level; more of it as they level up | Claude | Idea |
| E8 | Cut material isn't waste: it feeds Learn or a return visit ("last time I didn't tell you…") | Claude | Idea |
| E9 | Write one turn ahead: the next turn for both answers, in parallel, while the character speaks | Claude, after Josh's "multiple trees" | Idea; check `lib/draft-turns.ts` first |
| Q1 | Does a seller taking an order ("Which meat do you want?") count as a taste question? | Claude | Open for Josh |

## Game rules: creator round 6 against 30c

Round 6: `tests/experiments/results/creator-loop-20261130-1503/round-6/instructions.txt` (written, never run).
30c gets its own prompt plus dialogue.md's "Every conversation" (speech-to-text, sell what your place makes, order of
the place, tell about your place, goodbye).

| Game rule in round 6 | In 30c? |
|---|---|
| A turn is reply + new speech + question; a total per level | No ("Speak briefly.") |
| Turns per level: 4 at levels 1–3, 5 at 4–6 | No: six turns and the wind-down at every level |
| Exactly one question mark per turn, on the last sentence; none in replies or goodbyes | Partly: "Ask one question at most, and end your turn on it" |
| Question opens what / which / where / how / why / this-or-that; never yes/no; links to the sentence before | Yes, nearly: "what, how, where or who about something you've just shown or told them"; no yes/no |
| The learner is never the subject of the question | Partly: never about their own life; no "do you like" |
| Two answers: different ideas, specific, all valid, no wrong answer, never "almost" or "no" | Partly: different and differently worded; nothing on wrong answers |
| Answers aren't a bare yes, a bare noun, a stock compliment or a generic reason | No |
| Each reply takes up its answer, adds something new, differs from the other reply | Partly: "Start from what they just said, then add your own" |
| Branches never leak | No (L4) |
| Thread: one reusable phrase early, returns, said by the learner in an answer | No |
| Every turn names a local thing; turn 1 names the place | No |
| One form of address all visit, no gendered words, no plural "you" | No |
| Language per level (tenses, words per sentence, answer length) | No (¶2 in general words) |
| Goodbye: one, after the last turn, a reason to come back as a statement, two different goodbyes | Yes: the wind-down, in the schema |
