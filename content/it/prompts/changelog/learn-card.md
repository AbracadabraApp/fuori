# learn-card.md changelog

Newest first. One entry per version: what changed, why, what prompted it. The prompt is `../learn-card.md`; its models are `../learn-card-models.md`.

### 2026-12-03a: Formal and informal and This or that retired
- **Changed:** the writer no longer writes formal-informal or this-or-that, and their models are gone (learn-card-models.md 2026-12-03a); KIND_ORDER in lib/learn-card-writer.ts drops them.
- **Why:** the Beginner card now opens on a line the learner said, with its need and one sentence on the words that do it (learn-said.md), and this card's block sits under it. Josh, 2026-12-03: "we may be able to make it better by retiring some green card types"; "this or that, and formal andd informal - i agree could retire - When You and Learn it are complimentary I think"; the kinds left are for "variety and fallbacks". Of the 23 archived Beginner visits, 4 had one of the two picked; each had another kind written (a When you, all four).
- **Not done:** the block isn't matched to the line above it; the picker is as it was.

### 2026-12-02a: Learn it opens on how the word is used and when
- **Changed:** the learn-it kind asks for a first plain English line saying how the word is used and when you'd say it (in answer to what, to whom), then the examples. The models' Learn it (learn-card-models.md 2026-12-02a) shows it: its note says when the word is said, and its "Why it works" reads "first how it's used and when you'd say it" where it read "first why it matters". A plain line is asked for without the word "Note". In code (lib/learn-card-writer.ts), a Learn it card whose line arrives in the note field becomes its first line; the app draws a note under the rows.
- **Why:** Josh, 2026-12-02: "Learn it was what I thought would be better with some context- how it used - when? Etc"; his concern with a card: "makes you infer the point". A replay of the writer on 23 archived Beginner visits (11 Italy, 12 Mexico) gave 14 Learn it cards: the line first on 5, under the examples on 7, missing on 2; about half said only the meaning and "people use it all the time", the old model's wording; 7 plain lines across kinds began with the word "Note:". Mock-up of four of them both ways: https://claude.ai/artifact/F6w8gMvuYZGs9QCk19mWsw (Josh: "Go").
- **Not done:** Formal and informal and This or that, which never say what they teach (8 and 12 cards in the same replay); Mexico's model word is still ahorita, which the writer made a card of in 5 of 12 visits.

### 2026-11-24a: one card per kind from the visit, code picks; no bank
- **Changed:** the writer no longer picks from about thirty bank cards or says none. It writes one card for each kind the conversation can supply (when-you, learn-it, a-saying, formal-informal, a-word-from-here, this-or-that, about-this-place, culture, vocabulary), and code picks the kind: not one of the learner's last two cards, situations first (lib/learn-card-writer.ts). The language lines come from the conversation as said; place and culture are written from the scene and what the model knows, as the Learn page's good-to-know already is. The models' A word from here carries the word in its headline (design rule 15). Place and culture notes are asked for under 40 words, the limit code holds them to (the first replay lost two to it, at 44 and 47 words).
- **Why:** Josh, 2026-11-24, after his six Mexico visits of 11-23 ended on three cards, one of them a plaza fact from the bank: "I think the \"card bank\" idea took it in a wrong direction. In the table - the source was never a goal - the rest of them were"; then, of this design, "seems like a better design for the source"; of its mock-ups, "they are good"; "start". The variety is in code because a prompt asked to vary gives the same thing every time (docs/bugs.md B31).

### 2026-11-23b: first version
Pick a bank card the visit involved, make one from what was said, or say none (docs/learn-sheet-2-plan.md → Picking).
