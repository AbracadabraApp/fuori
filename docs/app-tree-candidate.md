# App Tree deployment candidate: Tree 3 in the Engine picker (2026-12-01)

Josh, 2026-12-01: "Let's save that as is for a deployment candidate". 30c with tree edit's advice ("the consultant"),
one call a visit, no editing step. Built 2026-12-01 (ad31072c) as `content/<country>/prompts/app-tree-01b.md`, played as
Tree 3 (`x-fuori-engine: tree:01b`); not released. The experiment version is `tests/experiments/length-level.mts`
(`CONSULTANT=1 KEEP_MORE=1 LEVEL=<n>`); the built one is checked by `tests/experiments/built-check.mts`. Evidence: `docs/archive/app-tree-edits.md`;
results `tests/experiments/results/consultant-more-20261201/`, `vs-prod-20261201/`.

## What changes from 30c, word for word

The game's `app-tree.md` (2026-12-01a: 30c plus the B71 Complete block) with these five changes.

1. **Reply format** (`lib/app-tree.ts`, fixedAnswer): `more` stays required; descriptions become
   - `reply`: "The character's reply to this answer: one sentence; a short expression before it is fine"
   - `more`: "Leave empty: the reply is one sentence"
   (Removing `more` left 8 of 60 visits empty after turn 1; kept and described so, 0 of 24 and `more` filled 0 of 288.)
2. **Length line**, in place of "Speak briefly.", with the level's numbers from Josh's table (N = 1 at Beginner levels
   1–2, 2 at 3–4, 3 at 5–6):
   > After they answer, they hear your reply and then your next turn together. Your reply is one sentence that responds
   > to what they said; a short expression before it is fine. Each turn after the first is then {N} short sentence(s)
   > and its question. The first turn is {N+1} short sentences and its question.
   The level's numbers are filled by code (the learner's Beginner level is known per visit).
3. **"Start from what they just said, then add your own."** stays as it is (taking out "then add your own" turned the
   replies into bare praise).
4. **Place lines**, after the system prompt, only for these places:
   - Italian bars (place kind `bar`, Italy only):
     > This is a neighbourhood bar. They don't need the rules a guidebook tells tourists about Italian bars. Its life is
     > its regulars and the rhythm of the day: who comes in when, the pastries from the bakery nearby, the newspaper and
     > the football, the aperitivo, the family that runs it, the street outside.
   - Churches, both countries, only for clergy and sacristans (Josh: "I don't think we should change lines for
     restorers, etc"; in the trial matched by role, in the game a field on those characters):
     > This church is a living parish. They don't need what a guidebook tells visitors: its life is the faith and the year
     > of the people who come here: Mass, weddings, baptisms, first communions and funerals, the patron saint's day,
     > processions, the choir, catechism, the neighbourhood's news.
5. **Josh's question line**, after the system prompt, every visit:
   > Questions keep the conversation going. Ask about what you know: your place, your work, your world. Don't ask about
   > the learner or their likes or preferences.

## Measured (direction, small runs)

- Against production, same 20 characters, Beginner levels 1 and 4: questions about the learner 4 of 108 against 70 of
  94; yes/no 2 against 60; things about the country taught per visit, median 12–13 against 11 (culture judge); about
  half the tokens' cost; later turns about 0.5 s against 2.8 s.
- Length in Josh's band after an answer: level 1 40–54 of 60; level 3 50–60 of 60; level 4 27 of 40 (left as is: small
  sample, Josh's "level obsession" check).
- Italian bars, all 19 (bar line alone): the cappuccino rule 14 → 5 of 19 visits.

## Built (2026-12-01): what it took

- The five changes in `content/<country>/prompts/app-tree.md` (new version, changelog) and `lib/app-tree.ts` (the reply
  descriptions; the level's numbers; the place line by kind and the church field).
- A field on the clergy and sacristans in the character data for the church line (a content edit, about a dozen).
- A row in the Engine picker (`Settings.swift`), a phone build and Josh's yes to install.
