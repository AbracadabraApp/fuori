# Product: what Fuori is

Draft on trial, 2026-12-30. Josh's decisions, condensed from the ledger in `docs/product.md` (which has the full wording and his quotes) and checked against the code on `main` at `9f2cf950` where they describe code. Direction, revised by Josh as the product develops; where it differs from the code, the code is what plays today. Not linked from `CLAUDE.md`, the code or other docs yet. How a visit works is `dialogue.md`; how the game teaches is `teaching.md`.

## What it is

A voice-first game for learning a country, its language and its culture, by talking with characters in places. Two countries from one codebase: Italy (Fuori) and Mexico (Afuera). The primary product is the native iPhone app; the website is switched off (2026-10-26).

- **A language-learning game, not a language-generating game** (Josh, 2026-10-19): when teaching conflicts with speed, garbled-speech handling, character traits or liveliness, teaching wins.
- **A world, not an encyclopedia** (2026-11-23): the goal is a world in Italy and Mexico the learner can richly explore, not verifiable factual truth. Don't verify vaporetto fares or dispute where Caesar salad came from. The language the learner is taught to say is the exception: it must be correct.
- **Open-ended** (2026-11-13): Claude generates places, people and scenes during play; every day has 3–4 suggestions and a change of scenery. Hand-written content is limited to city pantries, Magda, level rules and an idiom store per language; beginner scaffolding levels 1–3, where the learner only taps a reply, may be scripted (2026-10-17, on hold until there's a spec). No character is special: everyone except Magda comes from the city files the same way.

## The learner

Someone learning about the country, its language and culture (2026-11-10). The game assumes nothing about where they're from, where they live or for how long: no newcomer, no visitor, no "staying for a while". Characters know only what the learner has told them, and remember them across days. (This replaced a persona that made characters ask everyone whether they were new.)

## The ladder

A level is a set of scaffolding, and English is scaffolding (2026-11-09). The levels:
- **Beginner 0**, on Gemini Live: the character talks mostly in English, dishes and places keep their names in the language. For now it plays only when Settings → Engine is "Live".
- **Beginner steps 1–6**: the English fades step by step, each step offered by level up and chosen by the learner. A Beginner's visit ends on one question, with two answers to say back or two questions to ask; only the question and its English are printed (2026-11-12, the cut-over).
- **Intermediate** and **Advanced**: the character speaks the language; help comes in English when the learner asks.

## Characters

They speak the language, forgive speech-recognition noise, and recast real errors in character. When the learner asks for help, in English or in the language, a character helps in English as much as it takes, then goes back (2026-10-16). Everyone teaches, always in role, as a real person in that role would; Josh's 2026-12-29 words on what that means are in `teaching.md`. **Magda** gives the explicit lessons and appears only in Learn, never in a city, a place or an ordinary conversation; there are no schools in the game (2026-11-07).

## The screen, in brief

The character speaks first, the mic opens by itself, and silence sends the turn (about 2.5 s); with nothing said for 5 s the mic closes and it's still the learner's turn (hands-free for everyone, 2026-10-26). The character's bubble types out in step with the voice and its English shows after. The bottom bar is one circle in two colours, green for you and terracotta for her; no Pause or Resume (2026-10-22). No AI notes in the game: explanations only in onboarding and Settings → About Fuori. One app for every country.

## How changes are judged

All Josh's, dated in the ledger.
- A change is judged first by what the learner learns, then by how it feels in play (2026-10-19, 2026-11-11). Proposals say first what the learner would hear or see differently, and what could go wrong in play; effort comes last (2026-11-23).
- Count for direction, don't test for proof: when play shows a problem, count how often it happens, try the change, count again on a small run, then Josh plays (2026-11-16). Reading many visits decides most dialogue work; one visit he plays is one visit (2026-12-01).
- Once Josh decides, the decision is settled (2026-11-23). New evidence is labelled and shown once.
- Cards are for experiments, not product development (2026-11-12): a feature built from Josh's play ships on his word with a changelog entry.

## Open

- What Level 0 teaches (see `teaching.md` → Open).
- Whether Live visits count toward the level-up (see `dialogue.md` → Open).
