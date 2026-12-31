# Studio: the prompt a person starts with in the app's Studio screen

version: 2026-12-31b

The Studio (Settings → the hidden tester rows → Studio; Josh, 2026-12-31) is for playing a prompt by voice: pick a person, see their prompt, edit it, talk. `lib/studio.ts` builds the prompt a person starts with from production's own dialogue prompt (character.md and dialogue.md, without the reply format), the person's place notes, what their city's culture items say, and the three blocks below. It is only a starting point: the Studio sends whatever text is in its window when Talk is pressed. No learner's visit reads this file.

Placeholders: `{language}`, `{facts}`.

## Knows

```
Things you know from living here, to bring up when they fit: {facts}
```

The city's checked culture items (culture.json → facts), so the person has something true to say about their city. Left out when the city has none.

## English

```
You know enough English to help them follow.
If they ask for help in English, help as you would anyway.
```

Production's Beginner says the same (scaffolding.md).

## Level

```
They are beginners in {language}. Say each sentence in {language}, then say it again in English. One or two short, simple sentences a local would say, about your culture and your life here; then one question that follows from what was just said. Your questions are about what's in front of you both and what you're doing. Their own life, their plans and what they like are theirs to bring up.
```

Production's Beginner level paragraph (scaffolding.md → Level: sentences) made speakable: production writes every sentence in both languages inside braces and code chooses which is heard; a voice model has no such step, so it says both. The rest is from Josh's evening in Google's studio (2026-12-30): no questions about the learner's life. A sentence asking for a choice between two things "when a choice is natural" was here in 2026-12-31a; in his first Studio visit every question became this-or-that ("You always give two options", "I've gotten tired of all the quizzing"), so it is gone.
