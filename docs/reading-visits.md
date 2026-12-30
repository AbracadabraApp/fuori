# Reading visits: retell and wince, with named causes

How written visits (App Tree trials, `tests/experiments/fair-cast.mts`) are read so the reading shows what a player
gets. Josh, 2026-12-02: "most important is the retell/wince test"; "i wonder if youve been reading output and not user
paths"; "finalize your tree output reading test framework to recreate user experience -- build around retell/wince --
but incorporate the specifics of what makes you retell/wince so you can be specific when needed". A reading gives
direction; it changes nothing in production by itself (docs/product.md → How Josh and Claude judge a product change).

## What went wrong before

- Trees were read whole, both answers side by side. Tree 11 was rated best and every question in it was a guess at a
  fact (Josh's play: "11 is unplayable with question types").
- "What would I retell" was answered with facts, so a visit of six quiz questions scored well.
- Endings and answers were skimmed across a run instead of one visit being walked from its first turn to its goodbye.

## The method

1. **Write the visits**: `COUNTRY=it SEED=1 N=10 TREES=app-tree-13.md npx tsx --env-file=.env.local
   tests/experiments/fair-cast.mts <dir>` (cast drawn from `visits`, so only people a learner can meet).
2. **Make the sheet**: `COUNTRY=it npx tsx tests/experiments/path-read.mts <visits.json> > <dir>/reading-it.md`. One
   path a visit, picks alternating so both sides of the forks get walked across a run. Per turn: what is heard at the
   step's setting (production's `saySentences`), what is printed, the two answers and the one said, and a **Code sees**
   line. Comparing two trees: give both files and `KEY=<dir>/key.json`; the visits are shuffled and numbered and the key
   is opened only by the tally.
3. **Read each visit in order, once, as the player at that step.** Mark a wince at the turn it happens, before reading
   on. At the goodbye, without looking back, write what you would tell someone about the visit tonight; if you have to
   look back to find something, the answer is `none`.
4. **Fill the two lines** under the visit, every mark with a cause from the list below:
   - `**Retell:** named: the sfogliatella cut in two; person: signor Gennaro's spritz at six` (or `none`)
   - `**Wince:** t2 handover: "ask me whatever you want"; t4 broken!: stops mid-visit` (or `none`). `!` marks a wince
     the player would stop the visit over.
5. **Tally**: `npx tsx tests/experiments/reading-tally.mts <sheet.md> [key.json]`: visits with something to retell,
   visits with no wince, by step, then every cause with the visits, turns and quoted words it was seen in. An unlisted
   cause stops the tally.

Report the two headline counts first, then the causes that carry them, with their examples.

## The causes (`tests/experiments/reading-causes.mts`)

Retell, why a visit is worth telling: `named` (a particular thing of the place, with its name), `arrives` (the thread
builds and ends somewhere it didn't start), `did` (what the player chose or asked changed what the character did or
showed), `sense` (something to see, smell, taste or hear), `person` (the character as a person), `said` (a line the
player would want to say again).

Wince, where and why: `quiz`, `handover` ("ask me anything"), `no-cue`, `options` (answers listed in the question),
`yes-no`, `see-ask` (asked what they see, smell or hear, which they can only guess; added 2026-12-02), `your-life`, `teacher`, `announced` (the header said aloud), `world` (the world contradicts itself), `lost`
(the turn leans on a reply not heard), `broken`, `job-talk` (above step 1, the visit is about how the job is done or
the order taken; Josh: at level 1 a seller taking orders "is not doing anything wrong"), `scattered`, `too-much`,
`mouthful`, `same`, `language`.

Add a cause when a reading meets something that fits none; don't stretch one to cover it.

## What code counts, and what it can't

`path-read.mts` counts without any word list: broken visits, a filler sentence inside a turn, turns ending on a
question or a statement, turns where the player asks, both answers already in the question, two identical replies, a
day of the week named (from the calendar), words heard, words to say. These are facts for the reader, not winces:
"names the day" includes "come back on Saturday".

## A model as the reader (tried 2026-12-02)

`reading-model.mts` has a model fill the same sheet. On 20 visits (`fair-20261202/check13p-time`), beside Claude's own
reading of 62 winces: the small model and the mid model each marked about 150. Both said every visit had something to
retell, including the two that broke (the old failure: facts counted as retelling). The mid model agreed on `handover`
(7 of 8 visits) and found every `quiz` visit plus 8 more, calling any open question a guess; the small model missed
`scattered`, `world` and most of `quiz`. Neither sees `world`. So a model's sheet is a second reader for one-turn causes,
never the count. A cause moves to code or to a narrow model check once it has agreed with reading on a run.
