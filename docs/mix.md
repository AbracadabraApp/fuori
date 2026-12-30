# The mix: code-switching with glosses

A draft, not decided (2026-11-13). Josh: "I want to try and formalize this mix use - because it is going to be the model ffor all beginner levels, replace into, and may be used in intermediate." Everything below that isn't quoted is Claude's proposal.

## Where it stands (2026-11-15)

**Built and live:**
- **The fixed shape at Beginner step 1** (7162a0f, scaffolding.md 13b; D14): the character writes each piece as `{piece | English}` and code says the piece, then its English (`lib/dialogue/pieces.ts` → `assemblePieces`, used in `lib/conversation/take-turn.ts` and, while the line streams, `lib/voice/early-voice.ts`). A piece whose English only repeats it (a name, a dish) is said alone. Step 1 asks for "one or two" pieces a turn, everything outside the braces in English, and every piece glossed, thanks and goodbyes too.
- **The intro cut at every level** (B23): a visit opens on the character's first ordinary turn.
- **Idioms at Beginner** (92d315a7, D13; `lib/idioms.ts`): about one visit in three, on the 4th character turn, code picks one idiom by weight (how common × A-level or B1, none from B2 up), leaving out the ones this learner met in their last 30 visits. The character says it with its picture in English and asks what it means. The two answers are guesses, one right, and the next turn says what it means. Printed: only the question, opening with the saying.

**Not yet:**
- Steps 1b–3 don't use the braces: they ask for the English "right after it" in words, so nothing guarantees support above step 1.
- Every piece is glossed every time it's said. The rule below ("what was glossed earlier in the visit" counts as known) isn't in code.
- Idioms at Intermediate, saying an idiom back, and recall later (the comal) aren't built. Of the two recencies under Weighting, only the learner's is in code (their recent idioms left out), not the game's.
- The richer first turn (with the intro gone) isn't built.

**Open bugs from play** (docs/bugs.md):
- **B32, too much English at Beginner.** Josh, 2026-11-14 night, after eight visits, all at step 1: "My greatest dissapointment is that mix of spanish english is still not where I want it. It is good, but not enough spanish, the challenge is it has to approach echoing to be the right balance, but echoing is not as good to the ear as what we have now. Bpottom line though - too much english". About a quarter of a turn is in the language (Juana, c7c75e92). It's the other side of B7 (too much Spanish, too fast, 2026-11-13), which the mostly-English step 1 answered.
- **B29, a word glossed with itself, and pieces that break English sentences.** Josh to Giuseppe (6ee0e530): "you are repeating an Italian word with another Italian word" ("il rustico, the rustico": the article gets past the check for an English that only repeats the piece). And a piece put in as the subject of an English sentence: "A coleto, person from San Cristóbal is someone born here" (c7c75e92).
- **B27, an idiom turn used "gringo" about the learner.** "Gringo" is a word, not a saying, and applying it assumes where the learner is from.

**Proposals for B32 and B29 (Claude, 2026-11-15; not decided).** Echo reaches 50% because each gloss is as long as its piece. The mix sounds better because the English carries the conversation, and that same English crowds out the language. So the way to more of the language without the echo is to make the English cheaper, not to have more of it:
1. *Gloss once a visit:* code remembers what it has glossed this visit and says a repeat without its English (the "new ones" row of the dials). Code only, any language.
2. *Short glosses:* the English gives the gist, not a translation (`{¿Le pongo salsa? | salsa?}`). Supported like echo, at about half the English.
3. *Bigger pieces, less English around them:* two or three pieces a turn, a piece can be a short sentence, one short English sentence of the character's own (step 1b's text, with the braces).
4. *A piece is a whole thing said* (a greeting, an instruction, a sentence), not a noun inside an English sentence (B29).

Measure by replaying the eight visits of 2026-11-14 for the language's share and unsupported runs, then Josh plays. Step 1 is about 25% now and echo about 50%. Where between those is right is for Josh's ear to decide.

## Josh's ear on one line at every tenth (2026-11-15, the other Mac's session)

One real turn (Doña Juana's tamal, San Cristóbal) written at eleven levels, 0% to 100% of the line in Spanish, voiced in her game voice on a page, each level two ways: the Spanish alone, and each Spanish piece followed by its English (echo). Josh listened.
- **Spanish alone: he stopped following at the 40% row** (39% of words in Spanish, nothing repeated in English). His word: "40".
- Asked for the echo version: "I think more echo".
- **With echo: "60-70"**, the rows where five of the line's seven pieces are in Spanish, each with its English after it, and two pieces are in English only. Counted: 36 to 39% Spanish, 59 to 62 words (the same turn is 37 words in English; full echo is 73 words and 48% Spanish). Claude's reading, not confirmed: this is the range he wants, not where he lost it.
- Against the game today (scripts/walk-live.mjs, both countries): step 1 is 19 to 22% Spanish, step 2 is 31 to 45%, step 3 is 25 to 34% (less than step 2), step 4 is 70 to 73%. So the range he named sits at step 2, and nothing between step 3 and step 4 covers 45 to 70%.
- The automatic reader (tests/experiments/follow-dial.mts, six turns, Spanish alone) fell under half at about 30% of words, a little before Josh's 40.

## The steps as settings in code, not paragraphs (proposed and built 2026-11-15; on main, not released, not heard)

**Built** (Josh: "all that in order"; a56303fb and the commit after it; card S1 in prompt-trials.md): all six steps share one level text and lib/dialogue/pieces.ts → SETTINGS says each sentence as English, mix, echo or bare. Measured share of the language by step, Mexico 31/40/46/57/66/87, Italy 31/38/44/51/69/92 (before: 19/31/25/70/63/95 and 22/45/34/73/76/95). The proposal as written:

From Josh's questions the same afternoon ("if you were starting over with the same goals for dialogue in the game what would you still need to keep"; "what if you knew dialogue needed mix and echo"; "so what should we change"). The six Beginner steps are five paragraphs of level text (scaffolding.md, Level: 1 to 3), each written on its own; measured by the walk they don't run in order (above: step 3 under step 2 in both countries, step 5 under step 4 in Mexico, a 40-point leap from 3 to 4).

- **The character writes every sentence in both languages**, the key phrase marked in each, at every Beginner step. It stops deciding how much of the language to use.
- **Code says each sentence one of four ways:** English ("I wrap it in corn husk."), mix ("I wrap it en hoja de maíz, in corn husk."), echo ("Y lo envuelvo en hoja de maíz. And I wrap it in corn husk."), bare ("Y lo envuelvo en hoja de maíz."). The braces of step 1, extended to whole sentences.
- **A step is a setting:** 1 mostly English, two mixed phrases, the question echoed (about 20%); 2 about half the sentences echoed (35 to 40%, the rows Josh named); 3 every sentence echoed (50%); 4 easy sentences bare, the rest echoed (65%); 5 mostly bare, the hard sentence echoed (85%); 6 all in the language, no answers (95%). Past 50% the only way up is to take the English off some sentences; nothing does that gradually today.
- **What comes with it:** steps can't run out of order; the mix is counted exactly; the level-up preview is the same line rendered at the next setting by code (B34's previews that looked the same); asking for help moves the visit down a setting.
- **Risks:** lines put together by code may sound stitched (one line heard so far, on the page); the character writes twice as much a turn, so the first words may come later.
- **Test:** scripts/walk-live.mjs for the order, Josh's ear through the hidden Step setting, the debug panel's measured mix. Josh's to decide: whether new learners start at step 1 or step 2, and which session builds it.

## Scaffolding throughout (Josh, 2026-11-15)

Josh: "i think we should think of it as scaffolding throughout the game"; "focus on characters - i meant at all levels, across characters, betweeen conversations, between turns". On tracking the learner word by word: "not to change the plan - but I'm skeptikal of using be words or errrors".

**Most important** (Josh, 2026-11-15): "learner can follow; level stays consistent; mix progresses; tappable for help".

What that means for the design (Claude's reading, not decided):
- **The learner can follow:** the one rule (below). Every piece they don't know has its English.
- **The level stays consistent:** the learner's level of the mix stays the same turn to turn, character to character and visit to visit, and isn't changed by guesses about how the visit is going. This level isn't necessarily the game's levels and steps (Josh, 2026-11-15: "i don't think the \"level\" neccesarily maps to how we use it in game, not yet anyway"); how they relate is open. Josh, 2026-11-15: "we might have 100 levels of mix by % of English - and the fine tune to game level": the mix as one dial, the share of English, in 100 levels, and the game's levels fine-tuned onto it. Claude's reading, not decided: the braces let code count the English in every turn exactly, in any language, so the dial can be measured, steered (how many pieces, how big) and checked over a visit; each game level is a point or range on it, and the mix moves along it in small steps.
- **The mix progresses:** the learner moves up a level of the mix, and each level shifts the settings (how much, piece size, what gets English). Whether that's the game's level up is open, as above.
- **Tappable for help** (Josh: "tappable I only meant available"): help is always there. The learner asks, in English or the language, and the character helps in English as much as it takes; help lasts for the rest of the visit (D12). This already works.

**Tracking words is a learning feature, not the mix** (Josh, 2026-11-15: "so this is a learning feature - not a spanish/english scaffolding issue: characters"). What the learner met and said can be tracked, and it serves learning: recycling (pieces come back from other characters), recall in character, level up from what the learner knows, and material for Learn (dialogue-plan.md D52; Josh: "and these are as well"). It doesn't set how much English the learner hears; the learner's level of the mix does. So the three bins, the record feeding them and the check after each visit (below, From the walk-through) are out of the mix.

What bilinguals do when they talk to someone who doesn't share their language: they speak English, slip in a phrase of their own language because it carries the meaning, the feeling or the place, and **gloss** it (say what it means in English). Linguists call it **code-switching** (within a sentence, **code-mixing**); the wider view is **translanguaging**. Josh's research, 2026-11-13: idioms and culturally loaded phrases are said in the language and then glossed; ordinary ideas are said straight in English.

That is the Beginner turn already: a bilingual local talking to a visitor. Proposed words for the glossary:
- **the mix**: a turn in English with pieces of the language in it.
- **the character's question** (Josh, 2026-11-13): "How much English does this learner need to follow me?" Every level is an answer to it.
- **piece**: a word, phrase or short sentence in the language.
- **gloss**: a piece's English, right beside it.
- **echo**: a whole sentence in the language, then the same sentence in English (Josh, 2026-11-13: "echo 50/50 can be easier than mix 70/30").
- **unsupported run**: a piece the learner gets no English for.

## What it's for

The learner understands every line, and hears the language in pieces small enough to catch and say back. Josh, 2026-11-13: "I bigger issue is the runs of spanish without English support"; "5-10% less sspanish is hard for a non spanish speaker to pick out". So the measure is support, not the amount.

## One rule, every level

**Every piece the learner doesn't already know has its gloss.** The only language without one is what they already know: what they said themselves, what was glossed earlier in the visit, and greetings.

## The dials (by level)

Josh: "Could level prompts be as easy as saying not much, a bit more, more".

| | Step 1 | Step 2 | Step 3 | Intermediate |
|---|---|---|---|---|
| How much | not much | a bit more | more | mostly the language |
| Piece size | a word or phrase | a phrase | a short sentence | sentences |
| Which pieces get a gloss | all | new ones | new ones | when asked |
| Patterns | mix | mix, echo | mix, echo | — |

Patterns can be combined in a turn: Josh, 2026-11-13: "pastiche of mixed then echo - then mix".

## Where it's used

- **All Beginner steps:** the table above.
- **The first turn of a visit:** Josh, 2026-11-13: "I'd cut the intro as it is now and just start as before in the charracters conversation". The visit opens on an ordinary turn of the character's conversation, in the mix like every other turn; no sheet, no subtitles. (Built and live, at every level: B23.) The feature idea that remains (Josh, 2026-11-13): "with the intro gone, enrich the content in the first turrn". With it, his earlier words: a first turn that "should offer something that iss a break from getting quizzed, but in character mode", and on return visits "less about job or weather, more about the culture or family or something else".
- **Intermediate: the same model, less English** (Josh, 2026-11-13): "i think this one \"mixed model\" coulld expand to intermediate. Our intermediate is HARD. so a mixed model still has a role there. I think the mental model of the character should be \"How muuch english does this learrner need to follow me\" an intermediaatte speaker needs a lot less, but if the charactter wants to start using more complicated verb tenses or talking about more partticular vocab, mixed would help". So one question for every character at every level; Intermediate's line is mostly the language, with the hard bits (a new tense, a particular word) marked and glossed in the same shape (Claude: "Le radici {scendono | come down} dai rami"). Fits B13 (Nunzio's "corteccia", "scendono"). Also when the learner asks for help.
- **The other way round (an idea):** the character asks the learner a favour, "come si dice in inglese?" (dialogue-ideas.md, 2026-11-13).

## What the numbers say (2026-11-13)

Turns with a run of 3+ words in the language and no English (`tests/experiments/unsupported-runs.mts`, a judge; the replays are `tests/experiments/b2-turn-length.mts` on five of Josh's 11-12 visits, 40 turns):

| | Unsupported runs | Spanish |
|---|---|---|
| Josh's real turns, 11-12 evening (100) | 62% | ~50% |
| Step 1 as it was (12i), replayed | 63% | 45% |
| Step 1 on main (13a), replayed | 46% | 32% |
| 13a told "each with its English right after it, like an echo: never {language} on its own", replayed | 41% | 28% |

The wording moves it, but not to zero: what's left is mostly stock phrases ("que le vaya muy bien", "qué bueno, joven", "fue un gusto") and a sentence the character adds of its own.

## How to get it to zero (proposal)

Prompt wording asks for the rule; structure would guarantee it. The character writes its turn as pieces, each piece in the language with its gloss, and English in between; the code puts the line together, so an unsupported run can't happen, and the level's dials (how many pieces, which get a gloss, echo or not) become settings in code rather than sentences in a prompt (dialogue-model.md, "Content and display are separate", 2026-11-07). **Built at step 1** (7162a0f, 2026-11-13; Josh, 2026-11-14: "yes"): unsupported runs 62% of real turns → 15–22% replayed. The dials (how many, gloss new ones only, echo) are still sentences in the prompt.

History to know: Beginner step 1 used a parts reply until 2026-11-10q and was moved to one line, after Josh called a phrase repeated around its English a "sandwich" ("weird"; tests/check-beginner-2.ts). The proposal isn't the sandwich: each piece is said once, with its gloss once.

## Research (2026-11-13; Josh: "I like the proposal but lets research a bit more")

**Teaching methods that already do this:**
- **The diglot weave** (Robert Blair, Power-Glide courses): words and phrases of the target language woven into a text mostly in the learner's own language, more of them as the learner goes; also called the substitution method or "sandwich stories". The closest match to the steps. Claims of large vocabulary gains come mostly from companies that sell it; a caution from the Open University: it can teach a habit of mixing, and it gets harder with more and harder words.
- **Dodson's bilingual method** (1967) and its **sandwich technique**: the teacher says a phrase in the target language, its meaning in the learner's language, then the phrase again, so the learner can say it back. Revived by Butzkamm & Caldwell (2009); some classroom studies supported it. It's the echo with the phrase said again at the end. **Decided: not in Fuori** (Josh, 2026-11-13: "makes sense for a teacher - dora the explora - seems like weird conversation"): each piece is said once, with its English. **Instead, recall later** (Josh, 2026-11-13: "you could do a sort of sandwich by having the character ask if they remember? the comal, the griddle, where we toast tortillas . . . next/later -- do you remember how we use the comal?"): retrieval practice, spaced. The fixed shape makes it possible in any language: code knows every piece glossed ({el comal | the griddle}) and can give the character one to ask about, once a visit in its second half, or on the next visit from the record; idioms the same way (a Mexican says the first half of a dicho, the listener finishes it). Rare and in character: Josh wants a break from being quizzed. Not built. (The step-1 check bans a "sandwich repeat" Josh called "weird", tests/check-beginner-2.ts.)
- **Research on learners and code-switching** is mostly about advanced learners reading or hearing it (e.g. Treadway, Higdon & Valdés Kroff, Isogloss 2025, eye-tracking with L2 Spanish learners); nothing found on glossing by an AI for beginners.

**Outside design input (an AI answer Josh passed on), against Fuori:**
- *Fits:* the language for what carries meaning or culture (idioms, set phrases, the local thing), English for the rest; a short conversational gloss, not a dictionary one; switches at phrase boundaries; density as a dial; staged generation (plan, insert, gloss), which is the structure proposed above; a check after generation that every piece has its gloss (`unsupported-runs.mts` is that check, run offline).
- *Different here:* it's written for a bilingual voice talking to an English speaker; Fuori's learner is learning, so what goes in the language should also be what they can catch and say back, and grow with the level (the diglot weave's point).
- *Open (Josh's call):* a bank of local phrases per city with glosses (its "idiom memory") would be pantry content, which docs/product.md allows; few-shot examples against "keep the prompt short".

## Idioms (Josh, 2026-11-13)

Josh: "I know italian better than Spanish - in Italy idioms are a major part of daily speech and an imporrtant way of showwingnig fluency -- i saw a note about city based idioms (which can exists especially in places like Palermo, Rome, Venezia, Napoli) where dialect is strong -- but 98% of idioms are national. The using phrases you've \"heard\" seems importanrt, but so much of what you hear doesnt really register. Idioms stick".

Claude's proposals from it, not decided:
- Idioms at every level, glossed in two parts, the picture then the meaning, so the picture is the hook: {in bocca al lupo | into the wolf's mouth: good luck}.
- Layer C (the outside design's "idiom memory") as a store per language, with a few local ones for dialect cities, not a phrasebook per city.
- Recycling: the idioms a learner has met come back from other characters (the conversation record already keeps what they met).
- **A rate, not one a visit** (Josh, 2026-11-13: "1 / visit could be a lot"; he played about ten visits one evening): new idioms rarely (a first guess: one every three or four visits at Beginner, more often higher up), recalls of met ones in between, and only when the moment fits (the code allows one; the character may skip it). The rate is scaffolding, set per level; the ability (an idiom with its picture-then-meaning gloss) is dialogue, at every level. Was: one idiom a visit, where it fits, not one a turn (what's in the prompt gets copied: the "Mire" lesson: 72% of turns at 12h, 33% at 12i once the example went).
- **The stores, started** (Josh, 2026-11-13: "I wouldn't wait - start the list and I'll get youo edits later"; "if they always come with an echo it doesnt really matter if we picked thee right 100"): `content/it/idioms.json` and `content/es-mx/idioms.json`, 120 each (the shortlist's 100 plus 20 common biblical sayings), with picture, meaning, how common, level, when it fits, origin where a source gave one, and a group. In play at Beginner since 2026-11-14 (above, Where it stands). Checking is by play (Josh, 2026-11-13: "just let them play. Playing is be far the easiest way to test something"): Sophia and Chema play Mexico, Josh Italy; a dud or a wrong one is dropped when it turns up. No list review.
- **Where the idioms come from** (Josh, 2026-11-13: "the syllaabi may be a good source - maybe they are easy to come by"): the syllabi are data already, checked by a second teacher. Italian: b2-13 "Colloquial Italian among friends" and c1-13 "How Italians really talk" (about 10 each: sono al verde, quattro gatti, ce l'ho messa tutta, daje); Mexico: c1-11 "Sayings and idioms" (about 10: ¡échale ganas!, la regué, ponte las pilas, camarón que se duerme…). Each with its gloss, situations and culture note; the unit's level gives a first importance. Small, and only at B2–C1, so: (1) those units, (2) idioms tagged from the other units' key phrases (about 610 a language) with their unit's level, (3) common national idioms the syllabi lack, written by a model and checked (Josh for Italian, a native speaker for Mexico).
- **Short and common** (Josh, 2026-11-13: "we might favor shotter and common"): the first stores (books-private/syllabus-working/shortlist-it.md, shortlist-mx.md, 100 each) take very common or common idioms of 2 to 6 words (Josh: "2-6 is short; hardd to have a 2"), and in Mexico by shares: 50 Mexican-only dichos, 25 said everywhere, 25 slang, with the number of books only a tie-break, since counting books favoured pan-Hispanic proverbs (a review Josh passed on); slang as a share of its own (Josh: "slang is very common in Mexico", "its part of how mexican spanish difffers from spain"; 25 of the 100; vulgar slang, albures and güey left out by the readers; only 35 clean slang candidates so far, since the Chilango list lost its Spanish: Mexican slang needs a better source), ranked by how common, then found in more sources; a short idiom is easier to catch and say back. Sources read 2026-11-13: for Italy, the slang book, Zullo, 1001 phrases, Les 800 expressions, four modi di dire collections and Un tesoro di lingua (842 merged); for Mexico, Seven Keys, Word Power, the Compendio temático, Iribarren's El porqué de los dichos, refranes lists, food dichos and two web pages (5,555 merged, 3,258 said in Mexico); biblical sayings for both (Josh: "i included the bible idioms intentionally"). The Academia Mexicana's Refranero mexicano was not collected: its robots.txt bars AI crawlers (a reference for a person checking).
- **Weighting (Josh, 2026-11-13):** "the game will sound crazy if people just echo the idiom over and over. I know it goes against some of the rules - but weighting can help with variety - the most important idioms (+) and how recently it was used (-)". Code picks one idiom and gives it to the character (no list in the prompt to copy), as Beginner setups are already picked by weight (lib/beginner-2.ts pickSetup). Claude's refinement: two recencies, the game's (not twice from one character or in one evening) and the learner's (the spacing effect: an idiom met before comes back when due, after a growing gap): score ≈ importance × due for this learner − heard just now. The rule it touched: CLAUDE.md limited hand-written content to city pantries, Magda and level rules; **an idiom store per language is allowed (Josh, 2026-11-13: "3 yes"), and CLAUDE.md now says so**; it isn't a phrase list in "no phrase lists" (that rule is about predicting what people say).

## From the walk-through of the outside design (2026-11-13)

Josh and Claude went through its five layers (A the model, B the brief, C a phrase store, D the chooser, E the editor). What it added to this draft, not decided:
- **Three bins, not two**, sorted by "how much English does this learner need": known (the language, no gloss), new and worth catching (the language with its gloss), too hard now (English). The ladder is the first bin growing. Josh's example: Nunzio's "le radici scendono dai rami" (67edfe03) belonged in the second bin, for the words and for the thing itself (roots that come down); it was played as the first, and the help came only after he asked twice.
- **Code sets the budget, the model spends it** (layer D): code decides how many pieces, whether there's an idiom and which, gloss all or only new; the character picks the words. No thinking pass or separate chooser: both cost the wait before the voice.
- **One record of the learner** (what they met, said and missed; the visit summaries already keep most of it) feeds the bins, the idiom spacing and a check after each visit of what was left unglossed for them.
- **The learner's signals count:** asking for help moves things into the second bin for the rest of the visit (B13).
- **Editing** (layer E): live, the braces and the code check (assemblePieces); afterwards, the model judge (unsupported-runs.mts). No live rewrite: Josh: "speed" (the voice starts on the first sentence).
- **No fine-tuning** (layer A): the model writes the mix well; the fixes are in the brief and the code around it.

## Measures

The amount of the language, unsupported runs, turn length; and Josh's ear, which decides.

## Earlier

The first try at a mix, the summary and the "mixed" turn of card B2-E5 (2026-11-10: Josh followed 1 of 8, "not good enough to release"), is in [archive/summary-and-mixed.md](archive/summary-and-mixed.md), with the Frame mix list Josh judged "strong" that the Beginner frame grew from.
