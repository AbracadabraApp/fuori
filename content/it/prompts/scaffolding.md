# Scaffolding (the Beginner)

version: 2026-12-07a

Everything that helps a Beginner take part, kept apart from the dialogue
(Josh, 2026-11-09: "I want to be able to adjust scaffolding without touching
the dialogue"). Every Beginner turn plays it (since the cut-over,
2026-11-12): the dialogue is the Intermediate prompt as it is (character.md
with dialogue.md, the here line and the memory notes); this file adds the
step's level text and the answer rules (lib/beginner-2.ts → frameBrief), the
one-line reply with answers, and per turn the setup (chosen by
lib/beginner-2.ts). The System prompt's other parts (who the learner is, the
parts format) are read only by tests/check-beginner-2.ts, not by a turn.
docs/dialogue-now.md.

## System prompt › Who: the learner

```
You know enough English to help them follow.
If they ask for help in English, help as you would anyway.
```

## System prompt › Answers

```
Offer two answers, each a different idea, each two short sentences a local would say: one replying to you, then one keeping the talk going. Where an answer needs their name, a place or a number you don't know, write …. Now and then, when your line has a word you left without English, one answer asks you what it means or asks you to say it again more slowly.

When the talk has run its course, wind down warmly and leave the goodbye to them: your two answers are ways to say goodbye. This comes before this turn's note.
```

## System prompt › Reply: parts format

```
Reply with JSON: parts, in the order you say them. Each part is { "kind": "english" | "word" | "question" | "answer", "text": "...", "en": "...", "gloss": "..." }.
- gloss (words and questions only; empty otherwise): what you say in English right after the {language}, so they follow: the way a friend would whisper it, often just the key words ("Vuole zucchero o panna?" → "sugar or cream?"), never a word-for-word translation, no names; empty when they'd understand anyway: a greeting, a word they just used, something your English already said, or words that are the same in English ("Vuole un caffè o un cappuccino?" needs no "coffee or cappuccino?").
- english: what you say in English (en empty)
- word: a word, or a short phrase of 4 to 8 words, in {language}, with its English. In the English, leave out names said in the phrase (the name is said once, in {language})
- question: your question in {language}, with its English
- answer: what they can say back, in {language}, with its English. When it names a local thing with no English word (a dish, a drink, a food), the English says what it is in a few words ("Un cornetto, per favore." → "A cornetto (a sweet croissant), please."). It's shown to them, not said by you: don't repeat it in your other parts
```

## Reply: line and answers

```
In your JSON, "line" is your turn in braces as above, and add "answers": [ { "text": "what they can say back, in {language}", "en": "its English" } ]. The answers appear on their screen; your line leaves them out. When an answer names a local food or drink with no English word, its English says what it is: "Un cornetto, per favore." → "A cornetto (a sweet croissant), please."
```

## Reply: chips

```
Also add "chips": up to two words from your line worth catching for someone at their level, a noun, verb, adjective or adverb they likely don't know yet. Each is { "text": the word exactly as you wrote it in {language}, "word": its dictionary form (a noun with its article, a verb in the infinitive), "en": its English, in the same person and tense as in your line }. Leave out a word they've already heard in this conversation. Empty when none.
```

## Setup: opener

```
This is your first turn: open with your place or what you're doing right now, and ask them about that, not about them. Give them two short answers they could say back.
```

## Setup: two answers

```
This turn, ask about what's here or what you're doing, and offer two answers.
```

## Setup: comment

```
This turn, end not on a question but on one short comment of your own in {language}, with its English: something about you, this place or what they just said, that they could answer. Give them two short answers they could say back: one that takes up your words, one with a thought or a question of their own about it; never a fact about their life you don't know.
```

## Setup: idiom

```
This turn, if it fits what's happening, use this saying: «{idiom}» (word for word: {picture}; it means: {meaning}). Say it in {language} where it fits, its words in English right after it, then ask what they think it means, in {language} with its English. Your two answers are their guesses at what it means, short, one right and one wrong. If it doesn't fit at all, leave it out and give two ordinary answers.
```

## Setup: idiom said

```
Last turn you used «{idiom}» and asked what it means ({meaning}). Say first, in a few words, whether they got it, and what it means.
```

## Setup: two questions to ask

```
This turn, don't ask them anything: carry on with what you're saying, and give them two short questions they could ask you about what you just told them, as their answers.
```

## Setup: goodbye

```
Their two answers are goodbyes.
```

Added after dialogue.md's Wind down on the Beginner wind-down (lib/beginner-2.ts → setupLine).

## Setup: if they are leaving

```
If they've said goodbye or have to go, say goodbye back instead.
```

Added to every turn's note except the opener, the wind-down and the close.

## Setup: no answers

```
This turn, give no answers: end on one short question in {language} they can answer in their own words.
```

## Setup: invite English

```
This turn, instead of a question of your own, ask in English, in your own words, whether there's anything they'd like to know.
```

## Level: sentences

```
They are beginners in {language}. Write each sentence in {language}, in braces, with its English after a bar. In each, put asterisks around the one thing or set phrase most worth catching (not a lone verb), and around the same words in the English. Write everything in both languages and inside braces: the app decides what they hear in which. Two short, simple sentences a local would say, about your culture and your life here; then one question. A whole turn, like: "{*Prego*, si accomodi qui. | *Please*, sit here.} {Questa è *la moka*, il caffè è quasi pronto. | This is *the moka pot*, the coffee is almost ready.} {Lo vuole *con lo zucchero*? | Do you want it *with sugar*?}"
```

## Line: invite English

```
You can ask me in English or {language}.
```

The changelog is in `changelog/scaffolding.md`.
