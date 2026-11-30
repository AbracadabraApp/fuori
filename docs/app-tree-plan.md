# App Tree: plan (B67)

Draft, 2026-11-30, for Josh to read before anything is built. Josh: "Run the show"; "You might also think about loops to get the design fully implementable- parts in production that the evil genius should incorporate". The looks and loops so far: `docs/prompt-trials.md` → App Tree, Genius loop. Known problems and production's fixes: `docs/dialogue-catalogue.md` (DC ids).

## What the learner hears differently

- **The same screen, voice and mic.** Nothing on screen changes: one bubble per speaker, the question and its English, two answers to say. Only what the character says changes.
- **Better questions.** On three of Josh's played visits, App Tree asked 3 yes/no questions of 19 where production asked 11 of 17; no offers repeated, no candles. After the genius loop: no questions about the learner's own life, level 1 clearly simpler than level 6, goodbyes that invite them back for a reason.
- **Each answer gets its own reply.** Whichever answer the learner says, the character answers that one, then the conversation goes on.
- **Faster turns after the first.** The next fork is written before it's needed, so a turn waits only on speech-to-text and the voice (about half a second, production about 2 s). The first line streams in a median 1.8 s (production's first words: 1.2–1.7 s).

## What could go wrong in play

- **A new stock habit.** The first loop's prompt made every level 1 question "¿Qué prefieres: X o Y?" and many answers "Creo que…". The second loop counts both as faults; Josh's ear is the real check.
- **Learners off the tree.** About one in ten says something of their own, mishears, asks for help or leaves. Then a live call rewrites the rest of the tree from there (below). If that call is weak, those are the turns that go wrong.
- **The mix.** The steps rely on every sentence arriving in the language and in English, in braces (`lib/dialogue/pieces.ts`). If the tree's format slips, a step loses its English or says a sentence twice. The third loop checks the format by code.
- **Two prompts to keep up.** Production stays for Intermediate and Advanced, lessons and the welcome; App Tree is Beginner only at first.

## How it would work

1. **Opening.** With App Tree on (a hidden switch in the Version panel, below), the opener's `/v1/turn` starts one streamed call: the App Tree prompt, the header, the level (the learner's step), and production's relationship line ("You're meeting them for the first time." or "You've met them… You remember: …"). The first trunk line goes out as the opener; the first fork's two answers go with it as today's answers.
2. **The tree is kept** for the visit on the server, keyed by the conversation, the way drafted turns are (`lib/draft-turns.ts`).
3. **Each turn.** The learner's words are matched against the two answers offered, with `readHeard` (`lib/dialogue/heard.ts`), which already tells "said back" from "other". Said back: the reply to that answer and the next trunk line go out as the character's turn, with the next fork's answers. Nothing to wait for but the voice.
4. **Off the tree** ("other", a question, help asked, a goodbye): one call writes the rest of the tree from that point, with the conversation so far and what they said. Its first piece goes out; the rest replaces the old tree.
5. **Said at the step.** Every line goes through the step's setting (`saySentences`), as production's do, so the steps keep working unchanged.
6. **Ending.** The tree's last turn is the goodbye (`done`); the wind-down's invitation is in the tree. Leaving early goes through step 4.
7. **After the visit.** The transcript is saved as now, so memory, Learn cards and level up work unchanged.

What changes in code: a tree engine beside `lib/conversation/take-turn.ts` (server), the App Tree prompt in `content/<country>/prompts/`, a header the app sends when the switch is on, and one row in the hidden panel. Nothing else in the app.

## The loops that make it implementable

- **Loop 2 (running 2026-11-30):** the first loop's prompt with Josh's two sentences back; choice questions and answers built the same way count as faults; the genius told not to prescribe a kind of question per level.
- **Loop 3, the tree in production's shape:** the tree written in the mix's format (`{language | English}`, the phrase worth catching in `*…*`), so code can say it at steps 1, 3 and 6 and the page shows what a learner hears; some visits as return visits with production's relationship line and memory notes; the goodbye. Faults by code: sentences without English, more or fewer than one marked phrase, answers without English, a reintroduction on a return visit, the visit not ending on a goodbye.
- **Loop 4, off the tree:** a second prompt that continues a tree from where the learner left it. Fed what goes wrong in play: a garbled line (DC1–3), "can you say that in English?" (DC19–20), a question of their own (DC41), "I have to go" (DC13). Faults: coaching the mishearing, staying in the language after help was asked, skipping their question, not saying goodbye.

## Order

1. Loops 2–4 (scripts only; nothing shipped).
2. Josh reads the pages; his word on the prompt.
3. Build the engine and the hidden switch, both countries; the suites, `test:language`, `smoke:live`; the walk.
4. Josh plays App Tree beside production on his phone (his yes to install), and his ear decides.
