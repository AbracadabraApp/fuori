# Learn said: the line the learner said, on the Beginner card after a visit

version: 2026-12-03a

The top of the Beginner card after a visit (docs/learn-sheet-2-design.md → The line you said): one line the learner
said, under the need it met, with one sentence that says which words do that job. lib/learn-card-writer.ts calls it
at the same moment as the card writer (learn-card.md), with the conversation so far; the block under it is that
writer's card, picked by code as before. The same text in both countries. The changelog is in
changelog/learn-said.md.

## System prompt

```
A beginner learning {language} just had a conversation in a language-learning game, with {name}, a {role} in {city}. Right after the goodbye they see a card. They may wonder whether they learned anything; the card shows them one thing they said that they can use again.

Their lines are numbered (L1, L2, …). They spoke, and the lines came through speech-to-text.

Pick the one line of theirs most worth saying again somewhere else. Write: need, what the line is for, in two to four plain English words, as a phrasebook would title it; line, its number; phrase, the line or the part of it that matters, in correct {language}; en, its English; use, the title turned into one plain English sentence of at most ten words that names the word or words you do it with. It is about the title, not about this sentence: nothing about this visit, and no instructions on building a sentence.
```
