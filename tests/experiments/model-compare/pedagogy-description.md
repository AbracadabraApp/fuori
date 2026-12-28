# Pedagogy for a Level 0 dialogue (draft, 2026-12-28)

## Direction: less control (Josh, 2026-12-28)
Fuori was built on older models and is heavily patched with code and rules; models give better or equal results with less control, and enforcing a language level as the source narrowed the dialogue before. So this draft starts from the model, not from code.
- **The model drives the dialogue.** It is told the situation, not how to talk: who he is (no Spanish, wants to learn about the place and the people), where they are, who she is and the world she lives in. It decides what to say, what to gloss, when a phrase fits, and when to step aside to teach.
- **Culture and language are learned through the dialogue** (turns and bids), not delivered as a payload.
- **The syllabus is reference at most.** Nothing picks, orders or gates.
- **Code is infrastructure only:** end the visit, keep the transcript, show the English and the phrase on screen, group conversations into sessions.
- **Quality is read** across many visits. Bid take-up is watched passively. When a fault shows up, remove its cause before adding a control.
- Everything below that steers (phrase picker, record, rungs, advance rules, per-turn notes, carried facts) is **held in reserve** for a fault play shows the model cannot fix.

## Held in reserve (the controls drafted earlier)

Status: a proposal for Josh to change. Nothing here is built. The model talks in role; code decides what teaching happens and records what happened.

## The minimal version (what the spec asks for)
Retention across places is not a goal (Josh, 2026-12-28), so the ladder below is optional, to add only if play shows a need.
- Each conversation carries **0–1 phrase**, from the place's family and its syllabus unit, given once with its English at a moment he could use it. He is never required to say it.
- Code **records which phrases were given**, so the same one is not taught again blindly, and so a character can bring it back naturally in a later visit if it fits.
- Everything else (rungs, advancing on what he says, carrying a fact across visits, dropping a phrase) is the optional ladder in the sections below.

## What code keeps (per learner)
- **Phrase record.** For each phrase met: the phrase and its English, the syllabus unit it came from, its **rung** (1 heard with English, 2 words on screen with an answer he can say, 3 a hint he can tap, 4 free), the visits and places where he heard it, the count of times he said it **unprompted**, the last visit it appeared.
- **Active set.** At most 2–3 phrases at once.
- **Conversation record.** Which phrases were heard and which he said, per conversation. Sessions are derived from timestamps (new session after an idle gap).

## What code decides
1. **Which phrases a conversation carries (0–2).** From the place's family (selling, social, looking, getting around) and the earliest syllabus unit not yet covered that fits it. Candidates are the unit's `say` frames; the character's own `understand` frames come up naturally when she speaks. A phrase he asks for himself counts as one of the conversation's phrases.
2. **The note on each turn.** One line to the model, in the product's own turn-note style, for the phrase's current rung: introduce it with its English once; hold back; offer the answer if he pauses; ask for it and wait, with the answer given on the next turn only if he needs it; carry it as a fact ("they're working on X") with no instruction. "Don't teach this turn" on all other turns.
3. **What the screen shows,** matching the rung: the phrase with its English, a say-back answer, a tappable hint chip (visible as a hint), or nothing.
4. **When a phrase moves.** Up a rung after he says it unprompted twice (a loose match on his transcript; a miss never counts against him, because speech recognition on beginners is rough). Down one rung only if he asks for help or says he didn't understand. Dropped from the active set after a few unprompted uses at rung 4, and its fact carried for a few more visits so other characters can use it naturally.
5. **When the conversation ends.** His goodbye, or her wind-down when it has run its course, with a count as a backstop only. The ending names a reason to come back and a place or person to go to next.

## What code never does
- Score, rank, time his speed, or show him a number.
- Ask a quiz question or make a character stop to teach.
- Force repetition inside a conversation. Spacing comes from other places and later conversations.
- Block a place or a conversation because of the record. The order biases choices and never gates.

## What the model does
Talks in role from the header and the "particular things" paragraph, follows the note for the turn, helps in English when he asks. It does not decide what is taught, how often, or whether it counts.

## Level 0
Mostly English spoken by her. One phrase heard at rung 1 per conversation, never required of him. The ladder (rungs 2–4) begins at Level 1.

## Open
- Which families carry which syllabus units, and the first minute for someone who knows nothing.
- How help is asked by voice, and whether hint chips are discoverable enough.
- Whether the record's phrase advances need a lighter signal than the transcript.

## The frame (2026-12-28; Josh: "the fundamental of fuori is that you are in dialogue - and through the turns/bids learn culture and practice language")
**Dialogue is the fundamental.** He is in dialogue with people at places. Turns and bids are how a dialogue works. Culture and language are both learned *through* taking part: culture in what is said and done, language in what he says back. Neither is a payload the dialogue delivers.
Sources: docs/bids.md (the bids model is Josh's); spec principles 1–4 (language is culture; culture is arguably more important than language; culture drives interest; a place holds a person).
1. **A dialogue is alternating bids and take-ups.** Each of her turns: take up what he offered, make a bid that leaves him something to answer, supply something to bid with (the place, the day, her work, what he has said). Culture is the supply, from the character's own world; the header and the "particular things" paragraph steer it.
2. **Measures.** First, *participation*: does he take up her bids and does she take up his (code where there is a signal: an offered answer said back, a help request, a long silence or "I didn't understand" as a miss, reply length, time to reply; a judge for open bids with every flagged case shown), and does the dialogue chain into a longer session. Second, as indicators only, whether something particular landed (a retell, read from the visit and the card) and whether he said something in the language. All reported, not deciding; reading decides.
3. **A level is how much of the bidding he is handed.** Level 0: he only has to continue, in English or by trying a phrase. Later: answers to say back, questions to ask, a sentence to finish, his own bids.
4. **A session is a chain of dialogues linked by the closing bid.** The ending names a reason to return and a next place or person; its take-up is what lengthens the session.
5. **Language supports, in bid terms.** A gloss helps him take up her bid. An aside teaches him how. A chip or an offered answer is a ready bid. Rules about asking him things are rules about bad bids: not presumptuous, answerable, not repeated, not buried.
Bid kinds to compare by take-up: question, comment, hand-over, invitation, a phrase to try, a first-then-ask about himself.
