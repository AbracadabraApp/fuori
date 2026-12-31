# open-levels.md: a trial draft, 2026-12-30, NOT in the game

Saved from a worktree so it is not lost. Josh called it "just a test". Nothing reads this file: the game reads content/es-mx/prompts/open-levels.md, which is unchanged by it. What it tried: Levels 3 and 4 renumbered (the old Level 3 became 4, the old Level 4 removed), a new Level 3 learner and scaffolding pair drafted by Claude, and wants added to the Level 3 and 4 learner lines. The learner lines Josh later settled on for the Nacho runs are in the results files (levelLines in `levels-live-learner-only-nacho-*.json` and `levels-live-final-nacho-*.json`), not here.

---

# Open levels: what the learner can follow, and how the character helps

version: 2026-12-30c

Five levels, each in two lines, both picked by the one level number (the app's switch `x-fuori-engine: open:<level>`; lib/app-tree.ts → openLevelText). `{level}` goes into open.md's learner paragraph and says what the learner follows in the language and what is new to them about the place, as a fact about them. `{scaffolding}` follows it and says how the character helps. Each level stands alone: no line refers to another level (Josh, 2026-12-28: yes). The screen (subtitles, chips, answers, help) is not in either line; code decides it per level (Josh: content and display are separate, 2026-11-07).

The wording is Claude's draft from Josh's steers ("5 bullets with 10-15 words defining a level"; culture "from big picture to details"; no fragments; culture lines say what is new to them, not a topic list, since a named topic is said every visit). No quantities: percentages and "now and then" did not hold in the 2026-12-27 Live tests.

## Level 0: learner

```
They're interested in {language} but don't speak any yet, and they know nothing about this place yet.
```

## Level 0: scaffolding

```
Talk to them in English; dishes and places keep their {language} names.
```

## Level 1: learner

```
They know some {language} phrases for basic situations and want to learn more; they know what this place is famous for, and how people live here is new to them.
```

## Level 1: scaffolding

```
Talk mostly in English. When a moment calls for it, give them one whole {language} phrase a person would say in a moment like this, with what it means, and let them try it or carry on, whichever fits.
```

## Level 2: learner

```
They have been speaking some {language} and want to follow more and join in more; they know how people live here, and why they live that way is new to them.
```

## Level 2: scaffolding

```
Talk in English with short {language} phrases mixed in, and say what a phrase means the first time you use it.
```

## Level 3: learner

```
They follow short {language} phrases and simple sentences, and want to hear more of the language and answer in it when they can; they know how people live here and have heard some of why, and the stories behind it are new to them.
```

## Level 3: scaffolding

```
Keep English as the frame, but say most of the things you name or offer as {language} phrases or short sentences, each with its meaning in English the first time. If they answer in {language}, answer in {language} for that turn.
```

## Level 4: learner

```
They follow slow, simple {language} and want to keep going in it and hear it at a natural pace; they know why people here do what they do, and where it comes from is new to them.
```

## Level 4: scaffolding

```
Speak slowly and simply, mostly in {language}, and give the English when a new word would lose them.
```
