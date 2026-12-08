# Benchmarks: each service call per turn

What a learner waits for on a turn, split by service, so a change to any one of them can be compared (Josh, 2026-11-08: "I would like bench marks for each service call per turn"; "we should track per service times if we think time is off"). **When a turn feels slow, or after a change to a service: `npm run bench`.** It runs both countries against the live server and adds a row each to the table below (`scripts/measure-turn.ts --stream --turns=6 --log`; about 2 minutes, a test learner made and deleted each time): a fresh learner plays the way the app does, recording → `/v1/transcribe` (Whisper on Groq) → `/v1/turn` (Claude, streamed) → `/v1/speak` (ElevenLabs). Medians; the network part is the laptop's, not a phone's.

| Date | Build | Country | Speech to text (Groq) | Claude: first words | Claude: whole reply | Voice (ElevenLabs) | Total wait, done → her voice |
|---|---|---|---|---|---|---|---|
| 2026-11-08 | bb0b6e6 | Italy | 338 ms | 1,449 ms | 2,327 ms | 123 ms | **1,946 ms** |
| 2026-11-08 | bb0b6e6 | Mexico | 427 ms | 1,684 ms | 2,697 ms | 166 ms | **2,306 ms** |
| 2026-11-09 | bb0b6e6 | Italy | 415 ms | 1,190 ms | 2,231 ms | 133 ms | **1,702 ms** |
| 2026-11-09 | bb0b6e6 | Mexico | 332 ms | 1,201 ms | 2,415 ms | 126 ms | **1,646 ms** |
| 2026-12-08 | add1a93c | Italy | 539 ms | 1,803 ms | 3,084 ms | 151 ms | **2,719 ms** |
| 2026-12-08 | add1a93c | Mexico | 400 ms | 1,685 ms | 3,108 ms | 137 ms | **2,261 ms** |
<!-- rows above -->

The total is speech to text + Claude's first sentence + the voice for it: the app starts speaking the first sentence while the rest is written. Claude is three quarters of the wait.

Outliers in this run (single turns, not in the medians): Mexico turn 1 voice 2,624 ms, turn 6 speech to text 1,582 ms. Openings (no speech to text): Italy 3,167 ms.

Not yet measured here: a Beginner answer said back with the replies written ahead (1c87680, not released; locally ~0.1 s for Claude's part).

## Beginner engines (the hidden switches)

Added 2026-12-08 after Josh's Tree 13 visit had no-draft turns of 6.3 s and 7.2 s that production's rows above never show (Josh: "The times are blockers... we can't build on slow turns"). The same run as above with the hidden panel's switches sent as the app sends them: `npm run measure:turn -- --stream --turns=8 --log --engine=tree:13 --step=1 --chips`. The slowest turn and the p90 are here because a median hides the stalls a learner feels. The test learner says lines unrelated to the answers offered, so no reply is written ahead: this is the wait when there is no draft.

| Date | Build | Country | Setup | Turns | First words | Whole reply | Total wait (median) | p90 | Slowest |
|---|---|---|---|---|---|---|---|---|---|
| 2026-12-08 | add1a93c | Mexico | production, step 1 | 8 | 1,836 ms | 3,057 ms | **2,362 ms** | 2,504 ms | 2,504 ms |
| 2026-12-08 | add1a93c | Italy | production, step 1 | 8 | 1,861 ms | 3,061 ms | **3,394 ms** | 4,981 ms | 4,981 ms |
| 2026-12-08 | add1a93c | Mexico | tree:13, step 1, chips | 8 | 5,895 ms | 7,838 ms | **7,070 ms** | 15,681 ms | 15,681 ms |
| 2026-12-08 | add1a93c | Italy | tree:13, step 1, chips | 8 | 4,464 ms | 5,551 ms | **6,777 ms** | 8,846 ms | 8,846 ms |
<!-- engine rows above -->
