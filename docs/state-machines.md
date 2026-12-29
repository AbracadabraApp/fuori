# State machines

Every part of Fuori that moves through states: what the states are, what moves it, who writes it, what must hold, how it's tested, and what's known to be wrong. Read this before changing any of them; update it in the same commit when you do.

Made 2026-11-15 from a review of the whole app (two agents read the iPhone app and the server; Josh: "Find all the state machines in the app. make the best decision that will evaluate all 3: ux, dev x, agent x always without breaking anything"). The decision: map them and fix what reaches a player, each fix with a test; no rewrite into a formal state-machine library (the conversation screen and the turn code are the most played code; a rewrite would break things).

**Words that mean more than one thing:** "step" is the Beginner step 1–6 (`learners.step`), the old path's step 1–5 (`conversation_records.state`, still written for Intermediate records), a lesson's step id, and the welcome's step; "stage" is the old Beginner's S1–S4 (in older records only) and the scaffold's read/choose. When writing about them, say which.

## Server

### 1. Level and Beginner step: the level up
- **State:** `learners.level` (null, beginner, intermediate, advanced); `learners.step` 1–6, `step_since`, `level_up_asked_at` (lib/level-up.ts).
- **Moves:** after 3 counted conversations (ordinary visits at the learner's level with 3+ learner replies; at Beginner only those played at the stored step; since `step_since` or the last "Not yet"; `countedConversations`) the app's offer; "yes" goes up a step, at step 6 to Intermediate, at Intermediate to Advanced (`moveFrom`, `offerDue`, `answerLevelUp`); "Not yet" sets `level_up_asked_at`. Josh's stepper: `setStep`. Settings: `/v1/me/level` → `changeLevel`.
- **Must hold:** the level is written after onboarding only by `setLevel` (lib/onboarding.ts), which restarts the count; a "yes" moves only when an offer is due (a double tap moves once); nobody is moved down by a score (Josh, 2026-11-15: "we arent ready for downlevelling yet"); onboarding sets the starting step (`finishOnboarding` → `startingStep`: the record's `startStep`, which is 3 for a speaker judged Beginner and 1 from the welcome); an empty `step_since` is set to now on first read (`learnerStep`), so older players start counting fresh.
- **Tests:** test:level-up, test:level-count, test:level-move, test:level-writers, test:no-downlevel, test:starting-step.
- **Known:** `isDue` (used only by test:level-up) still says no offer at step 6. (Lessons, Magda and the welcome no longer count: 92a97783, 2026-11-16, Josh: "no".)

### 2. The old path and its records
- **State:** `conversation_records.state` (PathState: step 1–5, window, runs), `step`, `stage`, `moved`; placement `onboarding.startStep`, `placedAt` (lib/path.ts, lib/conversation-record.ts).
- **Moves:** nothing. The old Beginner's `decide` went with it (2026-11-15); `recordConversation` (lib/conversation-record.ts) still writes a record of counts for every conversation, and for an Intermediate learner `felt` and the hard run, which move nobody. A `+S` stage tag is read from older versions only.
- **Read by:** no turn. A Beginner is told from the level alone (take-turn); the step the Beginner plays is `learners.step`. `placement` (lib/path.ts) is still onboarding's (app/v1/onboarding/send-off).
- **Tests:** test:path. `recordConversation` untested.
- **Known:** idle-swept conversations (lib/sweep.ts) get memory but no record.

### 3. The Beginner turn's setup
- **State:** none stored; derived each request from the number of character turns, the step's cluster and a seed (`pickSetup`, lib/beginner-2.ts).
- **Moves:** turn 0 the opener (or, at a step with no answers, the step's own turn: fixed 2026-11-15, step 6 failed to open); turn 7 the wind-down and turn 8 on the close (`endingTurn`, lib/dialogue/ending.ts, which also gives Intermediate and Advanced their wind-down at turn 9 and close from turn 10, with the same dialogue.md notes; take-turn ends the visit on the close); between, a weighted draw with rules (no three in a row, no invitation after an invitation, none after the learner's own question; Notice left the draw 2026-11-16). About one visit in three an idiom replaces turn 3 (lib/idioms.ts). After the learner asks for help, every later turn carries the Help asked note (`hard` on a saved character turn).
- **Must hold:** every step can open a visit.
- **Tests:** test:beginner-2, test:idioms, test:help-asked.
- **Known:** the draw's chain doesn't know the idiom replaced turn 3.

### 4. A conversation's life
- **State:** `conversations` columns: `started_at`, `prompt_version` (opening only), `turns`, `ended_at`, `memory_turns`, `memory_at_start`; an in-memory save queue (`saveLater`, `savesDone`, lib/recording.ts).
- **Moves:** each turn appends (and reopens an ended conversation); the app's end → `markConversationEnded`, memory written once per new stretch (`claimForMemory`), the record written or rewritten (`recordAction`).
- **Known:** the server never refuses a turn after `done`; `claimForMemory` and `recordConversation` untested.
- **Learn 2.0's card (2026-11-23; source redesigned 2026-11-24, lib/learn-card-writer.ts):** in memory by conversation id: none → started (the turn before the level's wind-down, once: after the character's 6th line at Beginner, 8th at Intermediate and Advanced, `startAt`; an Intermediate learner seen at Beginner's moment is let go and started later, B56; not for the welcome, lessons or Magda) → a card, or no card (level up due, nothing written that keeps the rules or that isn't about a word or headline among the learner's last 20 cards, or a failure) → shown (the app's GET, only for the learner whose visit it is; a row in `learn_cards_shown`) → closed (`closed_at`). The card: one written per kind the visit supplies, code picks (not a kind of the last two cards, then KIND_ORDER). Every outcome is a `learn-card` log line. Not ready when the app asks = not shown. Kept 30 minutes; a server restart forgets it. Tests: tests/check-learn-card.ts. **Beginners only since 2026-12-01:** an Intermediate or Advanced learner's card is let go once the level is read (`review` in the log). **The line you said (2026-12-03):** a second call starts at the same moment (`writeSaid`, learn-said.md) and its item rides on the card as `said` when a card was picked and the item keeps the rules (`saidFrom`); when the call fails (reported) or the item is refused, the card is shown without it, as before. The log line's `said` is the need, `refused` or null. KIND_ORDER lost formal-informal and this-or-that the same day.
- **The review card (2026-12-01, lib/learn-review.ts; Intermediate and Advanced):** in memory by conversation id: none → summary started (once: when the learner's 7th line is in, REVIEW_LINES, or on a reply with `done` in a shorter visit; it covers the visit so far; a Beginner is let go once the level is read) → a summary, or none (level up due, a failure) → shown (the app's GET with `review=1`, never waiting, as the learn card; only for the learner whose visit it is; a `learn_cards_shown` row, kind `review`) → corrections written (the first POST with `corrections`, for the lines the summary named; kept, and added to the row) → closed. A GET without `review=1` (an older build) gets no card; a review that comes to nothing falls through to the learn card. Every outcome is a `learn-review` log line. Kept 30 minutes; a server restart forgets it. Tests: tests/check-learn-review.ts.

### 5. Onboarding and the welcome
- **State:** `learners.onboarding` (welcomed, path, startStep, placedAt), `onboarded_at`; the welcome's step derived from the learner's line count (lib/welcome.ts).
- **Moves:** the welcome's button (`finishWelcome`), the speaker path's send-off, Settings → Restart onboarding (`resetOnboarding`).
- **Tests:** test:welcome, test:onboarding, test:starting-step.

### 6. Lessons and culture stories
- **State:** the app sends the part and scene each turn; done is derived from saved conversation versions (`lessonsDone`).
- **Moves:** teach ends at 4 learner lines, practice at 3, review at 1; a culture story on its 3rd turn.
- **Known:** opening the review counts as done (Josh, 2026-11-15: keep it).

### 7. Others
- **Level check** (lib/learner-level.ts): off unless LEVEL_CHECK; through `setLevel`.
- **Hidden switches:** `x-fuori-cluster` 1–6 (plays that step for the request; a visit played at another step than the stored one doesn't count toward the level up). `x-fuori-beginner` (the old Beginner) is no longer read (2026-11-15).
- **A failed level read** fails the turn with a retryable error (2026-11-15), never a silent wrong level.
- **Magda's study file:** last write wins; two endings at once can drop one's notes.

## iPhone

### 1. A conversation turn (`ConversationModel.phase`)
- **States:** starting, speaking, listening, hearing, thinking, tapToTalk, choosing, micDenied, finished; with flags on top (`interrupted`, `awaitingQuestion`, `hearingLine`, `hearingAnswer`, `finishing`, `openingMic` and more).
- **Moves:** the opening reply → speaking → the voice ends → `openTurn` (listening, choosing, tapToTalk or finished); silence or a tap → thinking → the next reply; `interrupt()` on calls, Siri, route changes, sheets, backgrounding. Guard against stale work: `generation`, bumped by `interrupt`, the ending and `leave`.
- **Must hold:** the mic never reopens by itself after an interruption (CLAUDE.md); every exit saves through one leave, once (2026-11-15). The goodbye saves at `finished` (`saveAtGoodbye`, 2026-11-23), and `leave` then doesn't save again.
- **After `finished` (PersonView, Learn 2.0, 2026-11-23):** save → ask for the card while the 1.5 s wait runs → a card: its sheet over the person screen → closed by ✕, sliding down or a tap off it → the place list; no card: the place list as before. The welcome and lessons (`endButton`) keep their own ending. A review card (Intermediate and Advanced) opens the same way; inside it, Show corrections goes closed → loading ("Marking up…") → open, or none ("No corrections to show."), and back to closed; once loaded they're kept, so opening again doesn't ask twice. The sheet's height follows the card, so it grows when the corrections open.
- **Glosses (2026-12-03):** the reply's `glosses` (Intermediate 13 only; nil elsewhere) are held with `line` (`ConversationModel.glosses`, set wherever `line` is set: the whole line, an interruption's line, the rest after a head; cleared with the head) and `CharacterBubble.of` passes them only on a whole line (not a Beginner question, not after the learner's reply). `Subtitles` draws each after its word (`GlossRuns.insertions`: found as written, ignoring case and accents; one not in the line is left out) and it shows once `shown` has reached the word's end; VoiceOver reads the line without them.
- **Word chips (2026-12-07, Beginner, behind the hidden "Word chips (Beginner)" switch, `settings.wordChips`; the app then sends `x-fuori-chips: 1`):** the reply's `chips` (`text` as written in the line, `word` the dictionary form, `en`) are found in `line` by `WordChips.placements` (as written, ignoring case and accents; one not in the line is left out) and held in `ConversationModel` (`chipPlacements`, `chipsFired`) wherever `line` is set: `present` (after `shown = 0`) and `sayRest` (the head's words already passed count as shown, so none is late); a head, an interruption and `leave()` clear them. The reveal loop that moves `shown` (`startReveal`, every 33 ms, in step with the voice even when the sentence isn't printed) calls `fireChip`: when `shown` reaches the end of a chip's word (`WordChips.due`: the latest reached, each place once) `chip` is set to a new `ShownChip`. `WordChipView` (over the portrait at 42% of its height, in `PersonView`) pops it (0.28 s spring, cross-fade under Reduce Motion), holds it 1.5 s (2 s when the form used differs from the dictionary form) and fades it over 0.7 s; a new chip replaces the old one. Any phase other than `.speaking` clears `chip` (`phase.didSet`), so a chip never shows on the learner's turn and the last word of a line loses its fade when her voice ends. Hidden from VoiceOver. Intermediate and Advanced never get `chips`, so nothing shows.
- **Tests:** CharacterBubbleTests (what the bubble shows, from the flags; glosses go with the bubble), GlossRunsTests (where a gloss goes), WordChipsTests (where a chip goes, which is due at a point of the voice, what it prints), WordChipsReplyTests (the reply's `chips`); nothing drives transitions.
- **Known (Josh, 2026-11-15: skip for now):** an interruption while thinking is lost (the reply is spoken and the mic reopens under a sheet); hear-it and the answer bubble's speaker reopen the mic after an interruption (they don't bump `generation`).

### 2. The app (`AppModel.phase`)
- **States:** choosingCountry, loading, onboarding, welcome, ready, failed, tooOld; Settings changes wait for the sheet to close (`pendingCountry`, `pendingRestart`).
- **Known:** no guard on `load()`: picking the other country before the first load finishes can leave the old country's content.

### 3. Lessons (`LessonFlow.Stage`): loading → part k → done or failed. Easy to follow.

### 4. Flashcards (flags: settled, listening, checking, held, openingMic; the schedule in UserDefaults)
- **Must hold:** a pause (call, Siri, backgrounding) keeps the mic closed until a tap or a new card (fixed 2026-11-15 for a tap during the word).
- **Tests:** FlashcardScheduleTests (the schedule only).

### 5. Onboarding (`OnboardingModel`): dead while `greeterTour` is false; if revived, `stop()` during thinking leaves it stuck.

### 6. Others

### 7. The station's ticket sheet (`TripSheet`, presented by `PlaceListView`)
Picking a city on the departures board opens the sheet (a selection haptic). On appearing it plays the country's travel sound (`content.travelSound`) and starts a 3.5 s wait (`TravelMap.boardsAfter`; no wait with VoiceOver on). The trip starts when the wait ends or the ticket's arrow is tapped, whichever is first (a firm haptic, then `model.travel`). Cancel or swiping the sheet away ends the wait and the sound; nothing travels. (Josh, 2026-11-16.)
- **Level-up sheet:** shown when `AppModel.levelUp` is set after a save and no conversation is on screen (`AppModel.conversationOpen`, set by RootView as the person's screen appears and goes; B43: the save takes seconds, so the offer could arrive over the next conversation, which kept speaking behind it). An offer that arrives during a conversation waits and shows when the learner is back on the place list. Swiping it away sends no answer. The page (B42, 2026-11-16) has no states of its own beyond answering: the welcome's character asks (the offer's `asker`), the question in her bubble, and two buttons pinned at the bottom (layout A, 2026-11-23; no step bar, Josh: "id delete the timeline"; VoiceOver reads the step from the offer's `bar` on the next-step button): stay sends `not-yet`, the next-step button sends `yes`; both are disabled while the answer is sent.
- **Audio:** `Voice` (one finish, a watchdog), `Recorder`, `AudioSession` (stateless; every model activates and deactivates it globally: possibly racing when one lesson part hands over to the next).
- **Settings hidden panel:** a long press on Version. Its rows: Debug panel, Server, Learner, Step (sends `x-fuori-cluster`), Engine (2026-12-01, numbered in the order made: Production; Tree 1 `x-fuori-engine: tree:30a`; Tree 2 `tree`, App Tree 30c; Tree 3 `tree:01b`, the candidate, docs/app-tree-candidate.md; Tree 6 `tree:6`, Tree 3 with three lines added; Tree 13 `tree:13`, Tree 11 with no quiz, which took Tree 11's row 2026-12-02 (a phone left on `tree:11` moves to `tree:13` when the panel opens): a Beginner's ordinary visits play from the trial engine, lib/app-tree.ts; docs/app-tree-plan.md), Restart onboarding. App Tree changes no screen state: the turn comes back in production's shape. With App Tree on, each turn reports what played (`engine`); an ordinary visit's turn App Tree didn't play (a server without it, a visit above Beginner) stops the turn with an error note instead of playing production (Josh, 2026-11-30: "The switch should be accurate or give an error"); the welcome and lessons play as they are.

### The Live visit (Beginner 0, 2026-12-28; `LiveVisit`, `LiveVisitView`, `POST /v1/live`)
Played only when Settings → Engine is "Live, Beginner 0"; the conversation screen and `/v1/turn` are not used.
- **connecting**: the microphone is asked for; the server mints a token for the character (`/v1/live`: prompt, voice and `end_visit` locked in); the phone opens the Live socket and sends only the model name.
- **talking**: on `setupComplete` the phone sends the first message ("Someone approaches.") and streams the microphone (16 kHz, voice processing on so her voice isn't heard back). Live decides when the learner has finished. If the learner speaks over her (`interrupted`) what she had queued is dropped.
- **finished**: the back button, the swipe, backgrounding, or `end_visit` once she has finished speaking. Nothing is saved: no memory notes, no card. On the way out the phone sends the transcript (`POST /v1/live/transcript`); the server writes one `live-visit` line to its log (character, voice, seconds, turns, who ended it, the lines) and stores nothing. **The cards (2026-12-29):** when she ended the visit (`end_visit`) and the learner said something, the same POST starts the Beginner card (`startLearnCard`) and the review card (`startReview`) with `live: true`, under the visit's id: no level, line-count or level-up checks, a Beginner's. The app, after her goodbye, shows "Writing your card…" and asks `GET /v1/learn/card?conversation=<visitId>` (Beginner card, up to 30 s) and then with `review=1` (up to 10 s more, left out when its What worked and To work on are both empty), shows each in its sheet in turn (the learn card's and review card's sheets as after any visit), then goes back to the place. Back, the swipe or backgrounding: no cards. In memory on the server, as for every card.
- **failed**: no microphone, no token, or the socket closed; the screen says so and the back button works.
