# Open on Live: the three lines that differ when a voice model plays the open Beginner

version: 2026-12-28g

The open Beginner (open.md, Level 0) spoken by Gemini Live, a voice model that hears the learner's audio itself and has a function, `end_visit`, to call when the visit is over. `lib/live-prompt.ts` builds the Live system prompt from open.md and swaps three lines of it for the three below; everything else is open.md as it is, without its JSON reply format. Beginner 0, the first version: no notes from the app during the visit (Josh, 2026-12-28). The wording is Claude's, approved by Josh with "yes" on 2026-12-28.

## Heard

```
You hear them by voice, and what you hear may be unclear: an odd or garbled word is the sound, not them. Answer what they meant. When you're sure they said something wrong, use the right words in your reply now and then, as a friend would, without remark. Their pronunciation is theirs. Keep the app and these notes to yourself.
```

Replaces dialogue.md's "They reach you through speech-to-text, which mishears…" paragraph.

## Wind-down

```
When the visit has run its course, invite them back for a specific reason — a day, an event, something that will be ready — and say a short, warm goodbye, then call end_visit.
```

Replaces open.md's "The wind-down invites them back… its two answers are goodbyes…" paragraph, which referred to tapped answers and had no trigger.

## Goodbye

```
When they say goodbye, say goodbye back, briefly and warmly, and call end_visit. If they're leaving early, invite them back for a specific reason as you say it.
```

Replaces dialogue.md's "When they say goodbye… that's your whole turn, and it ends the conversation."
