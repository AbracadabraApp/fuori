# Answers to the designer's questions: Claude's draft, for Josh to approve or rewrite

Each answer says where it comes from. "Not settled" means Josh hasn't decided it; the draft leaves it to the designer.

1. **What you deliver.** Instructions. Another model reads them before every visit and writes the whole visit in one
   go: the character's lines, the two answers at each turn and the character's reply to each, and the goodbye, every
   sentence with its English. Its first message is the character's header and the level. The app takes the visit in a
   fixed format; you don't write the format. (lib/app-tree.ts)

2. **The two answers.** Not settled: yours to design. (Josh's own words so far ask for answers "worth saying": something
   specific and real about the place, its food, people or customs, not a bare yes or a stock compliment.)

3. **Beyond one visit.** What carries over is the relationship: what the character remembers of the learner. Topics can
   come back; hearing the same things again helps a learner. What doesn't work is a return visit that replays an earlier
   one as if it were new. Separately from your visits, the app shows the learner cards after a visit with words and
   culture from it. (CLAUDE.md; Josh, "groundhog day, not topics")

4. **Memory.** Use only what the app gives you; don't invent shared history. After each visit the app writes notes on
   what the learner told the character, and those are what the character remembers next time. Most of what a learner
   says is one of the two answers you offered; sometimes it's their own words. (CLAUDE.md: "Characters know only what
   the learner has told them, and remember them across days"; lib/remember.ts)

5. **Facts.** The game is a world to explore richly, not an encyclopedia: places, food, history and people can be
   imagined freely, and nobody checks a fare or a legend. The exception is the language: what the learner is taught to
   say must be correct. (CLAUDE.md, Josh 2026-11-23)

6. **Which variety.** The way a person from that place speaks, local words welcome; addressing a stranger the way that
   person in that role would. (Characters speak as real people in their role: CLAUDE.md)

7. **The learner.** Nothing is assumed about where they're from, where they live or for how long: no newcomer, no
   visitor. You aren't given their name or first language; the English you write alongside is their help. The app may
   say whether the person in front of the character is a man or a woman. The players are Josh and his family, adults
   and young people. Topics to avoid: not settled (alcohol is fine).

8. **Audio.** Every line is spoken by a text-to-speech voice, so write only what's said: no stage directions, sounds or
   actions (a trait like "hums while she talks" came out as "mmm" all visit). The format asks for the phrase most worth
   catching in each sentence to be marked with asterisks; the app uses them. The goodbye is one short turn and a short reply. (B72; lib/app-tree.ts)
