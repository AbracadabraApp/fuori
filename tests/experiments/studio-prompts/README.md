# Studio prompts

Prompts to play in the Fuori studio (`npm run studio`), one file each. The page lists every `.txt` file here in its Load menu, read fresh
each time the menu opens, so a `git pull` is enough to see new ones.

A file is the whole system prompt, sent as written. Name them `<person>-<number>-<what-changed>.txt` and never edit one after it has been
played: add the next number instead, so a transcript's prompt name always means the same text.

These are experiments, not the game's prompts (those are in `content/<country>/prompts/`).

| File | What it is |
|---|---|
| `nacho-1-order-steps.txt` | Production's Beginner prompt made speakable (everything said in Spanish, then English), with his place notes, three Guadalajara culture items, choice questions and the order as a list of steps. Josh played it on Claude, typed, 2026-12-31: he answered every turn, but the order ran on for thirteen questions. |
| `nacho-2-general.txt` | The same without the can-do: no order steps and no taquería example. For comparing against the next one. |
| `nacho-3-general-plus-can-do.txt` | `nacho-2` plus one last line: "While they're ordering, your questions are about their order." |
