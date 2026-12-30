# Dialogue ideas

Ideas about how conversations with characters should go: what they say, when the learner speaks, how the scene moves. Started by Josh on 2026-11-04, after playing Florence (Ardit at Trattoria Mario, Lorenzo in Piazza Santa Croce). Nothing here is scheduled. An idea moves to the roadmap once Josh decides it. Josh's words are quoted; anything else is marked as Claude's proposal.

Problems seen in play are not here: the open ones are in [bugs.md](../bugs.md) and the fixed or overtaken ones are in [dialogue-problems-2026-11.md](../archive/dialogue-problems-2026-11.md) (moved 2026-12-30).

## Open-ended talk doesn't need a question every turn

Josh, 2026-11-04, on Lorenzo: "when the conversation is open ended like Lorenzo - no questions is fine". A statement the learner can react to (Dante's statue, "Bologna, la dotta, la grassa") is a fine turn.

## Kind: how it's used, and what makes a place lively (2026-11-08)

**How kind is used today** (read from the code):
1. **In the prompt it's one word in brackets.** The character's setting reads "Pizzeria Da Gigi (pizza al taglio), Testaccio", then the here line (`lib/characters/for-place.ts`; added 10-29 so nobody gets an invented job). No rule depends on it and nothing describes what goes on at a bar as opposed to a piazza; the commerce rules leave the model to work out from the role and that word whether anything is sold.
2. **Elsewhere it's mechanical:** the place feed avoids two of the same kind in a row; lessons pick practice partners by matching kind text; the app gets it with each place.
3. **Kinds are free text from the generator, and messy.** Italy: 654 places, 78 kinds, with duplicates (wine bar, wine_bar, enoteca; station, train-station; restaurant, ristorante) and generic ones (bar 119, bakery 62, market 59). Mexico: 75 places, 28 kinds, specific (shoe-shine stand, tlayuda grill, chocolate-mill, ceramics workshop).
4. **Real play is nearly all commerce:** of 89 real conversations, about 75 at a bar, bakery, market stall, café, osteria or shoeshine stand; about 12 at a piazza, park, church, university or landmark.
5. **The Beginner prompt adds a place opener; Intermediate doesn't** ("Open with one line in English about the place… sometimes a bit of its history"), which is where the guidebook openings in the Beginner top 10 come from.

**Josh's hypothesis:** "I don't know what kind does, but I bet church steps are more lively conversation than a bar. A salumeria more than a pharmacy." What might make one kind livelier than another (Claude, building on it): time to stay (no queue behind you); something to show or taste; a craft the person is proud of; the place's own story; a talker by nature. Roughly: liveliest steps, piazza, park, market stall, salumeria, shoeshine stand, osteria in the quiet hour; in between bakery, gelateria, café, bookshop; flattest bar at the counter, pharmacy, tabaccheria, ticket office. Fits the lively ones seen (Nonna Gina on the steps, Lorenzo with his dog, Chucho at his stand, Franco at his stall, Nunzio in the park). A hypothesis, not known: too few real conversations away from commerce.

**Place types shown in Italy over time** (`content/it/showcase.ts`). Josh had said the easiest way to reduce boring talk was to remove boring places; it was done:

| Date | Shown | Everyday business (bar, pharmacy, bakery, gelateria…) | Open space or landmark | City's own (market, deli, workshop) | Restaurant |
|---|---|---|---|---|---|
| Oct 14 | 230 | **56%** (40 bars, 18 enotecas, 13 pharmacies) | 13% | 21% | 9% |
| Oct 27 | 207 | 48% (bakeries and wine bars hidden) | 15% | 25% | 10% |
| Nov 5 | 212 | 46% | 18% | 25% | 9% |
| **Nov 6** | 226 | **27%** | **38%** | 24% | 9% |
| Nov 8 | 218 | 28% | 39% | 22% | 9% |

The big change was Nov 6 (a431cd9, Josh's approved list in `docs/archive/conversation-variety.md`). Real visits since then are too few to tell whether it worked (4 by 11-08, all Josh's: a bar, a pastry shop, a market, an osteria), and both top 10s come from before it.

**Display order.** Josh's picks matched the first cards in a fixed feed order (11-08: "I think it probably says more about display order"), so what gets played says as much about order as about appeal. Since b31c916 cities and places come in a new order each day, unvisited first, with an open space in the first three.

## Mixed dialogue: the English and the language together (Josh, 2026-11-13)

Josh: "Need to get mixed dialogue working better." The Beginner turn, mostly English with the language slotted in as whole phrases (CLAUDE.md; docs/dialogue-model.md → Beginner goals), and the step-by-step move to less English. Already on the screen list as "the English/Spanish mix to improve" (progress.md, 2026-11-12, item h). What play shows today is in docs/bugs.md: B1 (turns with no English), B7 ("mucho mucho inglés por favor", "puede hablar más despacio?"). Josh's examples of what "better" means: to collect.
Josh, again after play the same day: "Need to get mixed dialogue working better." With it: "Some character adapted to use more English" (kept, bugs.md) and "Intermediate didn't back off" (B13).

## Josh's dialogue ideas, 2026-11-13 (after play)

Not decided; nothing built. Josh's words as written.
- **The intro, rethought.** "the intro concept doesn't win, but parts of idea were good. First turn shoulld offer something that iss a break from getting quizzed, but in character mode - no subtitles or sheet. For it to work the english/spanish mix needs to be good." (bugs.md B23: the intro long and passive.)
- **Return visits about something else.** "return visit intros and dialogue should be less about something and more about something else. The obvioud first is less about job or weather, more about the culture or family or something else." (Close to "characters tell their own story", ideas.md.)
- **The character asks the learner a favor: say it in English.** "another dialogue to to consider is returning to say it in English - In englese come si dice? Explain inn English -- not the previous \"you can answer in Englis\" - the character is asking you for a favor - the system helps put it into sspanish". (The old "invite English" setup is in scaffolding.md, "Setup: invite English"; this is the other way round: the character wants the learner's English.) Josh, later the same day: "in beginner - you'd probably still need bubbles". Then: "but now the bubble could be more testing comprehension thn preference": today's bubbles are nearly all preferences (either is right); here one is right ("¿El comal para qué es?" → "Para tostar tortillas" / "Para lavar los platos"), and a wrong pick gets a light recast in role (it may be a mishearing). With the recall idea (docs/mix.md, "do you remember how we use the comal?"), one feature: once a visit, a check of understanding that feels like conversation.
- **A pastiche: mixed, then echo, then mixed.** "we might want to come up with pastiche of mixed then echo - then mix".
- **Levels as plain amounts.** "Could level prompts be as easy as saying not much, a bit more, more" (after seeing that a character asked for less Spanish gave less). First measure, 2026-11-13 (scaffolding.md changelog 13a): a step 1 that only said "mostly in English, with only a little {language}" got 30% Spanish against 45% today, but its Spanish was nearly all the closing question, with no phrases slotted in.

## Comment or question: a turn doesn't have to end on a question (Josh, 2026-11-14; Beginner)

Josh, after reading the closing questions and the offered answers of five Mexico Beginner visits: "Why always Q? A. Why not just talk - comment or Q." The character's turn ends on a comment or a question, and the two bubbles are things to say, usually one comment and one question. On the five visits rewritten that way: "The thing that stands out uid the character question gets an echo. The comment is hard to reply without the English (maybe final sentence is echoed or at least shown in English".

- What the visits showed: 27 of 55 bubble pairs were yes and no, the yes an echo of the question ("¿Quiere ver…?" / "Sí, quiero ver…"); the turns that closed on no question and offered two questions to ask were taken 6 times of 7; Josh added something of his own to 33 of 56 replies, mostly about himself or a question. Across ten days the yes/no share was lower before 11-12i, and lowest where the place sells something.
- Claude's proposal from Josh's two remarks: every turn ends on one short sentence with its English; one bubble uses that sentence's words (the easy one), the other is new (a question or the learner's own thought).
- Also there: seven categories of what a turn is about (Josh's Preferences, Senses, Biography, Comprehension; Claude's Words, Help, Play), with example questions, and which gap bubbles ("Me llamo …") learners fill.
- Close to "Open-ended talk doesn't need a question every turn" above (Josh, 2026-11-04) and to "Interviewing by multiple choice" in the top 10.

Everything is in [questions-and-bubbles.md](../archive/questions-and-bubbles.md), a draft. Nothing is built or in a prompt.

## The levels re-cut: today's Intermediate as Advanced, a new Intermediate in between (Josh, 2026-11-14, night)

After playing Nunzio and Elena at Intermediate ("the intermediate is Hard"; "its also vocab with Nunzio and verb tense with ELena"; bugs.md B13), Josh: "Just a thought while I was waiting - maybe our intermediate is our advanced level - and a new intermediate is in spanish heavy mix - and no bubbles for the learner - you speak spanish if you can or you say what you want in English and get back how to say it - maybe there is more drilling on intermediate wwith learn sheets -- just a few ideas".

So, as he put it:
- Today's Intermediate (all in the language, new vocabulary and tenses as they come) becomes Advanced.
- A new Intermediate: a mix that is mostly the language; no offered answers; the learner speaks the language if they can, or says it in English and is given how to say it ("How do I say it", say-it.md); more drilling, through the Learn sheets (dialogue-plan.md D51).

Close to what exists: Beginner steps 4–6 (mostly the language, then no answers; built 2026-11-14, played by nobody: bugs.md B33); the say-it flow. Nothing decided.

## Hearing more of the language than you can read (Josh, 2026-11-16)

After his first visits at step 2 (every sentence echoed; Chuy, Memo, Valeria in Guadalajara, f71312f9 and two more that morning): "it felt strange to hear more spanish but not read it - not trying to change the design". The app prints only the question and its English (his 2026-11-11 call), so the step that adds the language adds it to the ear only. Then: "once i was on level 2 - 40% was bin spanish - but only questio printed". The debug panel's share for his step 2 turns that morning was 45–48% (the ratings' context, f71312f9). An observation, not a request; nothing changed.

## Did you catch it: a sentence heard, a question about it (Josh, 2026-11-23; Beginner)

Josh: "take an easy enough phrase - working for forty years - drawing the museum - said in spanish -- no question or translation - bubble is - what is she drawing - how long has he been cooking"; then "the answer can be english in early beginner - maybe spanish with the spanish bubble but no english showing - question is in english - the character could even ask".

**How it plays:**
1. The character says one easy sentence in the language, about their own work or place, with no English and no question: *Cocino aquí desde hace cuarenta años.* / *Estoy dibujando el museo.*
2. Then a question about it, in English: on the learner's bubble ("How long has he been cooking here?") or asked by the character ("Did you catch it? How long have I been cooking here?").
3. The learner answers:
   - **Early Beginner:** in English ("Forty years").
   - **Later:** in the language, from an answer bubble that shows only the language, no English (*Cuarenta años*).
4. The character carries on in character: confirms (*¡Eso, cuarenta años!*), or says it again slower if it was missed.

**Why:** the one moment in a Beginner visit where the learner has to understand the language with nothing to lean on: textbook listening comprehension, in role, and short.

**Not decided:** how often (once a visit, like the idiom turn's spacing?); which steps of scaffolding answer in English and which in the language; whether the character asks or the bubble does. Would be a new setup beside the question, the idiom and the goodbye (lib/beginner-2.ts).

## Step 3's open question, and what could stand in for it (Josh, 2026-11-24; Beginner step 3)

**What prompted it:** Ismael, the Morismas costume maker (Zacatecas, 63afafc2, step 3), on a no-answers turn: "¿Usted tiene algún pasatiempo que requiera paciencia? Do you have a hobby that takes patience?" Josh answered in English ("It's called parenting"). Josh: "the open one is pretty wild for a beginner - we might need to give some scaffolding at this level". Step 3 is where the no-answers turn first appears (lib/beginner-2.ts CLUSTERS, weight 2 of 8, about a quarter of drawn turns; two in each of the three visits of 2026-11-23). Its whole instruction is "end on one short question in {language} they can answer in their own words" (scaffolding.md, Setup: no answers). An open question with no answers was tried at step 1 on 2026-11-11 and pulled (Josh: "difficult for this level").

**Josh's idea: a question about the language just heard.** Josh: "A different idea for that ideas doc could be a question like, \"Did you hear how to say \"you want\"; did you hear the name for church\"". The character asks about something it has just said in the language, in this visit: a word (*la iglesia*, *la cantera*) or a way of saying something (*¿quiere…?*, *me gusta*). The learner answers with the words they heard: *Iglesia*, *Quiere*.
- **Next to "Did you catch it"** (above): that one asks what a sentence meant (*How long has he been cooking?*, answered "forty years"); this one asks how a thing was said, so the learner says it back from their ear: noticing a form, not understanding a fact.
- **What it gives at step 3:** a question with no bubbles that a beginner can still answer, because the answer was in the last few lines; and it pulls out the phrase the step marks in each sentence (the asterisked phrase in Level: sentences, pieces.ts), so what they're asked about is what the visit was teaching.
- **How it could sound, in role:** Refugio, after the workshop line: "*¿Se fijó cómo le digo a la piedra? Did you catch what I call the stone?*" → *Cantera*. Abel: "*¿Oyó cómo se dice \"you want\"? Did you hear how to say \"you want\"?*" → *Quiere*.
- **Ways it could grow:** the answer said in the language from step 3, with no bubble; a bubble that shows only the first letter, or the English, as a hint, for a learner who stalls; the word or phrase becomes the visit's Learn card.

**The other direction raised the same day (Claude, building on Josh's "some scaffolding"):** keep the open question but scaffold it: a frame with a gap (*Sí, me gusta… porque…*) at step 3, only the first words (*Yo…*) at step 4, nothing at 5 and 6 (the fading ladder in ideas.md → A new Intermediate); or keep step 3's no-answers questions to ones answerable from the visit so far (yes or no, either/or, a preference) and leave "about you" questions to steps 5 and 6.

**Not decided:** which of these, or both; how often; whether it replaces the no-answers turn at step 3 or sits beside it.

**Josh, the same day, the root of it:** "the open questions require you have some vocabulary or phrases - but we haven't focused there". An open question is answered from phrases the learner owns, and nothing so far gives them any: up to step 3 every answer is read off a bubble, which is reading aloud, not retrieving. The same gap ideas.md → A new Intermediate names (Claude, 2026-11-14: "Beginner leaves no phrases the learner can produce alone"), with the same starting points there: a small stock of phrases that recur across visits (*Me gusta… porque…*, *¿Qué es…?*, *Quisiera…*, *Más despacio, por favor*), each bubble fading for a phrase once it has been said back a few times, and Learn cards that drill them. Josh's "did you hear how to say" question is one way in: it hands the learner a phrase from the visit and has them say it from memory, a step before using it in their own answer. So the open question may belong after that stock exists, not at step 3.

**Josh: "we could even plant them in the dialogue".** The character works one phrase from the stock into its own lines, in role, two or three times in the visit (*A mí me gusta la cantera porque…*, *¿Quiere tocarla?*). Then the listening question asks for it ("Did you hear how I said *I like*?"), and later an open question can be answered with it (*Me gusta… porque…*). So a visit teaches one phrase three ways: heard in use, said back from memory, used in their own answer. Pieces that exist: each Beginner sentence already marks one phrase most worth catching (Level: sentences, lib/dialogue/pieces.ts), the idiom turn already places one chosen thing in a visit and checks it the turn after (lib/idioms.ts), and the learner's record knows what they've said back, so the phrase could be one they've met but not yet produced. Not decided: who picks the phrase (a stock per country in content/, like the idiom store, or the character's own choice), how many visits a phrase stays planted, and how the next phrase is chosen.

**It has happened once already: introductions** (Josh: "the app use to teach you how to intrduce yourself *open bug* that was an example of same general idea"; docs/bugs.md B55). In early November the answer bubbles led to introductions in 24 of 90 visits (*Me llamo…*, *¿Cómo se llama?*), and the character introduced itself back. That is the whole idea on one phrase: met in the bubbles visit after visit, said back, and now produced unprompted: on 2026-11-23 Josh introduced himself in 6 of 7 visits with no bubble offering it ("Me llamo Joshua"). The bubbles stopped leading there with the Beginner 2 cut-over (Nov 12), so a new learner today wouldn't get it.

## A pointer, not a correction: how people here say it (Josh, 2026-11-23; above Beginner step 1)

Josh: "as you move up from beginner 1 - the character could softly correct or point something out about spanish - i said much gusto after introducing myself -- and I said it again as goodbye - i don't know if that is right - but he could hve told me this is how we say nice to meet you we met. . . i don't have a great example".

His example: *mucho gusto* at the goodbye is fine in Mexico; the more usual parting is *fue un gusto* or *un gusto*. So the character could say, in passing: *¡Igualmente! Y al despedirnos también decimos "fue un gusto".*

**Shape:** from step 2 up, at most once a visit, when something the learner said gives a natural hook (a greeting, a goodbye, a word reached for). The character adds how people here say it, in role and in passing, then carries on. It doesn't judge the learner's words (mishearings make bad corrections; bugs.md B26), it only adds one. A pointer like this is a natural card for the visit's Learn sheet ("When you say goodbye").

**Not decided:** which steps; how the hook is found (a judge on the learner's last line, or the character's own choice); whether the English of the pointer shows.

## Natural correction, not recast-only (Josh, 2026-11-29; left alone for now)
Josh: "People naturally teach. We don't want a taxi driver starting to conjugate verbs, but correcting agreement or gender is what people do." Today's line (`content/it/prompts/dialogue.md:16`) allows a silent recast only ("without remark"); the plain-prompt visits (B67 trials) corrected with a short remark ("si dice la stanza è piccola") and Josh said teaching behaviour isn't a problem in itself. A possible wording, untested: "When they say something wrong and you're sure of what they meant, fix it the way a person in your job would: a quick word on the right form, then carry on." Risks: a correction every turn; correcting speech-to-text mishearings. **Not decided:** Josh said this can be left alone for now.
