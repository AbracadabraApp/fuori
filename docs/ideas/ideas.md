# Ideas

Ideas worth keeping that are **not part of the current plan**. Nothing here is scheduled or implemented. Move an idea into the numbered docs and the roadmap only once it's decided.

Ideas about how conversations go (when the learner speaks, characters stepping away, corrections, voices) are in [Dialogue ideas](dialogue-ideas.md).

**Adopted on 2026-10-09** and moved into the numbered docs: the open-ended world, Magda the tutor, dialect that grows with level, generated characters, and the Instagram-style interface (see [Game design](../02-game-design.md)). Real photos for places and food are in [Visuals](../07-visuals.md).

## Word chips for Beginner (Josh, 2026-12-07: "highlight words as spoken ... or feature glossed words"; "pop and fade")

From Josh's wish to make Beginner dialogue more educational by helping the learner catch the keywords of what they hear. Settled with Josh from a mock-up on the real conversation screen (https://claude.ai/artifact/Lod9wJSurXQsPn2RNP1f7P, with Benedetta's real ElevenLabs voice timed to the words):
- **What the learner sees and hears:** the character's sentences are heard, not printed (as now). As the voice reaches a keyword, a chip pops over the portrait with the word large and a small line beneath, holds about 1.5 s (2 s for a conjugated verb), and fades. Josh: "I was picturing pop and fade". The last question still prints with its English as now.
- **Which words:** nouns (with the article), verbs (as the infinitive), adjectives or adverbs (Josh: "Should be nouns or infinite verbs", then "Adjectives or adverbs would be fine. I just didn't want to make it too complicated"). A conjugated verb's chip shows the infinitive large and, beneath, the form said with its English in the line's person and tense ("preparare / preparo · I prepare"; Josh: "I don't mind showing the tense as use"). This is for Beginner chips only; Intermediate's inline glosses keep their own rule ("we rehearse is enough").
- **Who picks:** the model, in the same reply, up to two a turn, for someone at their level; no word list ("The model might be faster to mark words than code but wouldn't use word lists"). Code only keeps a chip whose word the line says, each word once. `content/it/syllabus-words.csv` can be a ruler for counting how often a chip lands too easy or too hard, never a gate.
- **Built 2026-12-07 behind the hidden switch** (Josh: "Let's build it to test - can you use a flag?"): Settings → touch and hold Version → Word chips (Beginner), sent as `x-fuori-chips: 1`; the reply gains `chips: [{ text, word, en }]` (`lib/beginner-2.ts` → `chipsIn`; scaffolding.md → Reply: chips). Not released; not yet played.
- **Open:** timing. The app's typewriter follows overall progress through the audio, not each word's real timing (`lib/speech/reveal.ts`), so a chip can land a word early or late; ElevenLabs' with-timestamps is the exact upgrade (the mock-up used it). Chips aren't saved on the turn, so the model sees earlier lines but not which words were chipped. Sizes: the mock-up used larger type than the app's bubble (25/19 against 18/15); the chip has its own tokens, the bubble is unchanged.

## Glossing new words in her bubble, Intermediate and Advanced (Josh, 2026-12-03: "The direction should be B inline gloss")

From B82 (Intermediate 13 too hard: new words introduced at once, verbs, some speed). Josh, 2026-12-03, on his Irene visit: "it's almost all vocab and verbs and some speed. The words in a theater are new and introduced at once"; then "A different idea could be to modify her box. Gloss / define text - not her speech". He first proposed a sheet open at the bottom with vocab, verbs or tips; mock-ups of both (https://claude.ai/artifact/EKcrjvzz1t1do35gCg37TF) and he chose the bubble: **B, inline gloss.**
What it is, as settled by Josh 2026-12-03 (his words in quotes): the reply carries the words it brings with their English; her voice says only the language; the gloss is shown **inline in her bubble**, right after the word, in small type of another colour. No box, no sheet and no tap ("I'm not sold on tappable vs. just inline"; then, on a basic form in a gloss, "we rehearse is enough": the meaning only, no basic form of a verb; his reason: "the phrase lets me guess the infinitive", so a verb's gloss mirrors its form in the line, same person and tense: "we rehearse" for proviamo, not "to rehearse"). What gets a gloss: "Need: manifesti. Don't need play, in your opinion": a word a learner couldn't get from English or from earlier in the conversation; cognates (commedia) and common phrases (secondo te) get none. A word glossed earlier in the visit isn't glossed again ("you don't need (but could) regloss"), unless it earns it (the learner asked about it, or the reply was flagged `hard`). The mock-ups' tap card, the meanings box and the Learn-book sheet are dropped.
Worked example, Irene's turn 3 (cc1beff7): "Ah, i manifesti! Bene. Io non scrivo i testi, sono la regista ‹director›: scelgo gli attori e dico dove stare sul palco. Questa settimana proviamo ‹we rehearse› una commedia di Natale. Secondo te, che cosa serve di più ‹is needed more› su un palco: la luce o la voce?" (manifesti and palco were already glossed in turns 2 and 1 under this design; attori left out as guessable, his to put back.)
Needs: the saved turns carry their gloss lists, so the next turn knows what's been glossed; the prompt says to skip a word glossed earlier and a cognate. Today the glosses sit inside her line in brackets ("un soffitto dipinto (painted ceiling)") and nothing strips them for the voice, and the voice reads the English aloud (Josh, 2026-12-03: "The character does read existing gloss aloud"). First test, when built: the reply's gloss list on Irene's turns, set beside the words he'd pick. **Timing settled (Josh, 2026-12-03: "A"):** a gloss types out with its word, as the voice reaches it, not all at the end. Mock-up: https://claude.ai/artifact/K8PYZfyGV7kqgEzH3xtrqw. First trial run read by Josh 2026-12-03 (docs/prompt-trials.md → Intermediate 13 with glosses): "The quality of the gloss is good"; of a turn with 5 glosses on 43 words, "That paragraph is fine". Not decided: whether Advanced gets glosses (its line is not printed today: the subtitles default is off at Advanced and the toggle is hidden), and whether Beginner keeps its inline glosses (by design), so this is Intermediate and Advanced only. Built 2026-12-03 (server and app, not released), not yet seen on a phone.


## Getting easier when it's hard (set aside 2026-11-24)

Josh, 2026-11-24, after the hard switch was counted (docs/bugs.md B13): "set it aside in a away we come back to the idea - but lets not fix anything for now". Nothing changed in the code: the switch is still live.

- **What exists:** one flag a visit. The reply is marked `hard` when the learner asks for help, didn't understand or says it's hard; the rest of the visit gets dialogue.md's Help asked note (short sentences, words they know, English for a new word). The voice's speed, the Beginner step and the next visit don't change, and nothing steps a learner down.
- **What the count showed (16 visits since 11-14):** it switches on for every "what does X mean?", and 3 times on a plain answer; Beginner lines barely shorten after it; Intermediate Elena 32→14 words a line, Nunzio 26→24; Josh by ear: not easier.
- **The two needs it mixes up:** a word question wants the word explained and the visit carried on as it was; "it's hard / slower" wants something that can be heard: a slower voice, more English, the same in the next visit, or a way down a level.
- **Claude's view (not decided):** take the switch out, since characters already help in role when asked (Kept in bugs.md), and answer "the intermediate is Hard" (Josh, 2026-11-14) with the voice's speed or a level between Beginner step 6 and Intermediate. See the entry below, A new Intermediate.

## A new Intermediate: Spanish-heavy, no bubbles, say it in English to learn how (Josh, 2026-11-14)

Josh: "maybe our intermediate is our advanced level - and a new intermediate is in spanish heavy mix - and no bubbles for the learner - you speak spanish if you can or you say what you want in English and get back how to say it - maybe there is more drilling on intermediate wwith learn sheets -- just a few ideas". Not decided.

Claude, building on it:
- **Three levels:** Beginner (steps 1–6, English with the language slotted in, two bubbles to say back, gone by step 6); a new Intermediate (a heavy mix in the language, an English aside where they'd be lost, no bubbles: the language if they can, English if they can't); Advanced (today's Intermediate: all in the language, English only when asked).
- **What exists:** Say it (SayItBubbles.swift: a reply in English comes back as how to say it, read out with hear it) would be the new Intermediate's main way in, not a fallback. Step 6 (2026-11-14, D10) is already close: no bubbles, mostly the language; the level up (D34) moves step 6 to Intermediate.
- **Drilling from their own visits:** every "how do I say…" asked becomes material for a Learn sheet afterwards (docs/learn.md, docs/after-conversation.md), so they practise what they actually wanted to say.
- Josh, the same day: "I don;'t know if the \"translator\" mode is a great way to learn - but the gap between our beginner and intermediate today is vast".
- Claude: the gap has two sides. Understanding her (step 5 mostly Spanish with asides, Intermediate all Spanish at full length) is a moderate step. Saying something themselves is the vast one: up to step 5 a whole answer is said back; at Intermediate every sentence is made from nothing. A ladder of fading bubbles could fill it: a whole answer, then a frame with a gap ("Quisiera … , por favor."), then only the opening words ("Yo creo que…"), then two key words (salsa · picante), then nothing. Translator mode only as a net for when they're stuck. (Close to bids.md → the steps hand the bidding over, and dialogue-plan.md D36.)
- Josh: "optimistic - 3 sentences of spanish and its your turn is not something the game has preparred you for. We might wish someone at the new intermediate would speak spanish - but they won't if they started as a beginner, because they haven't learned how".
- Claude: saying a bubble back is reading aloud, not retrieving, so Beginner leaves no phrases the learner can produce alone. What would: a small stock of useful phrases that recur across visits ("Quisiera…", "¿Qué es…?", "Me gusta… porque…", "¿Cuánto cuesta?", "Más despacio, por favor"); fading by phrase, not by step (the record already knows what was said back: after three, the bubble shows a hint, then nothing, and it's said from memory); Learn sheets drilling those phrases. The new Intermediate's turn then meets twenty or thirty phrases ready to choose and adapt.
- Josh: "wishful" (the recurring phrases, and fading by phrase). Why, Claude: every bubble is written fresh, so phrases don't recur unless a stored core-phrase list exists (CLAUDE.md allows only the idiom store as hand-written language content: his call on a rule); and the record counts whole answers said back, not phrases, so "said three times" has nothing to count. Buildable today: each visit's review already picks the 2–3 phrases most worth learning (lib/remember.ts → review items); drilling those out loud on a Learn sheet.
- **Another take** (Josh): "Another take at a new intermediate might look like lessons. Learn something - practice it with the character". Claude, building on it: a short lesson with Magda teaches one useful thing (asking what something is and reacting; ordering with "quisiera" and a reason); then a visit where the character's scene makes the moment come up, in role, never teaching (CLAUDE.md: explicit lessons are Magda's); no bubbles, since they've just learned what to say, and a recast in passing if it's a little off; the Learn sheet afterwards shows whether they used it. What exists: Magda's lessons and their practice step; the study file's "Try in town" line, which nothing in town reads today: given to the next character as a quiet note, it's most of the link. It answers the point above: they needn't have learned to speak in general, only today's one thing, a piece at a time.
- Josh, shaping it: "I think the game picks, I think you get a lesson with no person - and then cut to the character - it probably works qa fair amount like beginner but maybe with hints or translation - maybe some printed corrections". So: the game picks one thing to learn, suited to the place; a lesson card with no person (the phrase, its English, hear it, say it once); cut to the character; the visit plays much like Beginner, with hints (opening words, a frame with a gap) or the translation in place of whole answers; a short printed correction under the learner's bubble when it's a little off, beside the character's spoken recast. **A rule it bends:** CLAUDE.md, "Explicit lessons belong to Magda… she appears only in Learn's lessons": a lesson card with no person is a second kind; Josh's to change.
- Josh, on the hints: "i wass thinnking more like a word bank". So in place of whole answers, a handful of words on screen on the learner's turn ("quisiera · la cecina · picante · sin · por favor"), and they build the sentence: the lesson's phrase plus a few words from the scene, the pieces but not the sentence.
- Josh: "in some ways todays beginner is dora the explorer - mid-intermediate heads toward Spanish I in high school". Claude: Beginner is engagement and understanding (the character carries it, the learner joins in); the new Intermediate is learn, practise, be corrected, a piece at a time. Kept to fluency, not grammar (Josh, 2026-11-07), the units are things to do, each on a frame or two: ordering (Quisiera…, ¿Me da…?); asking what something is (¿Qué es…?, ¿Cómo se llama…?); liking and why (Me gusta…, porque…); prices and numbers (¿Cuánto cuesta?); where you're going (Voy a…, ¿Dónde está…?); yourself (Tengo…, Soy de…, only what they choose). Each a card with no person, then a visit where the scene calls for it, a word bank, a printed correction.
- What matters for early speech (Claude, from memory of the research, unchecked: Myles on classroom learners' chunks, Wray on formulaic language): chunks first; a few common verbs as frames with a slot (quiero/quisiera, ¿me da?, ¿puedo?, me gusta, hay, tengo, es/está); nouns fill the slots and are the easy part; question words, no, y/pero/porque hold it together. So the word bank gives one frame plus nouns from the scene.
- Josh: "the lessons basically have all the material - theey just change forms". Checked (content/es-mx/lessons.json, 5 units of several steps): each step has how_to (the card's goal), intro and examples with their English (the card: hear it, say it once), the examples' place (shop, plaza, market: which character comes next), notice (a plain line on the card), context (the culture note), practice ask/answer pairs (what a printed correction checks against); the examples' words make the word bank. The material stays; Magda's delivery becomes a card, her practice a visit at the matching place.

## Four poses per character (tested 2026-10-16)

Each character gets four stills of the same picture: the original plus three made from it with xAI image editing (listening, talking with a gesture, laughing). The portrait changes on each turn. No video, no lip sync.

- **Test:** the Italy onboarding guide. The background stayed identical across all four and every image had two hands; her face varied slightly (hair, smile). About 2 cents an image, so roughly $0.06 a character and $45 for the ~705 current portraits.
- **Transition (Josh):** a plain cut with no zoom is his favourite; a crossfade with a slight zoom second. The crossfade alone showed both pictures at once (two faces, an extra arm) halfway through.
- **Neutral faces for open conversation (Josh):** the conversation can go anywhere, so a laughing face can land on sad news. Fine for the onboarding guide, whose lines are known. For everyone else the four poses differ in body, not mood: listening, talking with a small gesture, talking with the other hand or a head turn, thinking (glancing aside). Mild, pleasant expression in all four.
- **Portrait study (2026-10-16):** neutral poses (talking, talking with a head turn, thinking) on two pencil portraits (Angela Rossi, Giuseppe Arena) and one Mexican folk painting (Chela). The drawing style held in all three; the folk painting held best, lettering included. Problems: edits sometimes reframe (Angela's head-turn pose zoomed out to show both arms), and the pencil portraits' watercolour wash shifts between images. Both show on a cut, so generation would need a framing check (reject edits whose face moves or changes size) before keeping a pose.
- Open: which pose to show when (simple rotation, or a one-word mood next to `{ line, en }`), and whether the drawn portrait styles hold up under editing as well as the photo did.

## Animated clips for the core cast

Short talking or moving clips of main characters, matching their portraits (a test clip of Enzo at his stall worked well).

- **Not for every reply:** characters improvise, so live video per line is too slow and costly.
- **Pre-made moments instead:** a greeting, a laugh, an idle loop per core character, played at key moments; still mood portraits plus voice for everything else.
- Later than M2; stills and voice come first.

## Groundhog Day loops

Stay in the same day until you succeed, or choose to move on.

**Why it's appealing**
- Repetition with a purpose: replay Giulia's bar until ordering feels easy.
- Low stakes: failing costs nothing, so you can try bolder sentences.
- The film's fun: you know what's coming and use it.
- Visible progress: loop 1 vs loop 3 of the same conversation.

**The tension**
- If the day resets, characters forget you, which works against "people remember you" (see [Vision](../01-vision.md)).
- Forced loops risk boredom and quitting.

**A possible shape**
- Characters reset; the learner and the diario don't. Corrections, words and "try tomorrow" goals carry from loop to loop.
- Each loop varies: same people and goals, unscripted conversations, small changes (Giulia is busy, Enzo is out of tomatoes), so lines can't be memorised.
- A clear success condition per day, e.g. all goals met and the main mistake from the previous loop not repeated. Success "breaks" the loop and characters remember you from then on.
- After each loop: "Rivivi la giornata" or "Vai avanti". Moving on is always allowed; unmet goals carry forward in the diario.
- After about three loops, suggest moving on.

**Open question:** should this be the core rule, or an opt-in "replay this day" mode on top of the normal journey?

## Interactive transcript

**Passed on 2026-10-14.** Tap a word in the reply for its meaning, translate the whole reply, save words to a list.

**Why it's appealing:**
- Instant help when stuck on a word
- Building a personal vocabulary list
- Reference for later study

**Why it was passed on:**
- Too much interface for an immersion-first app (deferred from M1, removed from M3)
- Tapping words interrupts the flow of spoken conversation
- English translations already available as a setting for learners who need them
- Magda's study file captures vocabulary from conversations without UI
- Focus stays on listening and speaking, not reading and tapping

**Alternative:** Vocabulary and learning moments appear in Magda's study file automatically, accessed outside of conversations. No tap-to-translate needed during immersion.

## Voice notes and messages from characters

**Passed on 2026-10-14.** Characters send you voice messages between visits; postcards from cities you've left.

**Why it's appealing:**
- Relationship continuity between visits
- Gentle immersion practice outside of conversations
- Characters feel alive beyond when you're talking to them
- Natural triggers (you mentioned visiting Firenze, Giulia sends a postcard from there)

**Research findings (2026-10-13):**
- Works best for relationship continuity, not conversation replacement
- Key patterns: waveform, speed control (0.5×-1.5× for learners), tap for transcript
- TTS with same character voices (ElevenLabs), generate on demand
- Target: 20-30 seconds, max 60 seconds
- Frequency: 3-5 messages/week total across all characters
- Must have in-world triggers only (no generic engagement)

**Why it was passed on:**
- Adds complexity (phone notifications, SMS/email delivery, async state)
- In-world triggers need careful design to feel natural not pushy
- "If can't make very immersive, better to keep it simple" (Josh, 2026-10-13)
- Voice messages on phone, photo uploads, offline materials = interesting sidetracks
- Focus on making in-game experience excellent first

**If reconsidered:** Start with character postcards (text + audio clip) accessible in-app only, no push notifications. Build from there if it works.

## Automatic per-reply checks

Deterministic checks on every character reply in `/api/turn`: too long for the level, words outside the vocabulary list, English slipping in, *tu*/*Lei* mismatching the character sheet. Parked because the simulated-learner judge covers most of this for a one-person prototype.

## Learning from play

Log friction moments (silence or abandoned scenes, "Come si dice?" presses, `confused: true`, repeated corrections) and analyse them by character and phrase to find where conversations stall. Only useful once there's real play from more than one person.

## Other languages

Use the same engine for Spanish, French and so on.

- **The code is the easy part.** Scenes, characters, memory, the diario, corrections and the simulated learner are language-neutral. The language-specific bits (Whisper code, voices, level rules, prompt examples, UI words) are kept in a per-language config from the start; see "Keeping other languages possible" in [Architecture](../05-architecture.md).
- **The content is the real cost.** Each language needs its own route, cast, customs, portraits and voices, roughly the work of building Roma again per city. Claude can draft much of it; someone who knows the culture should shape it.
- **Other AI models** are possible but not worth abstracting now, since the plan relies on Claude features like structured outputs and prompt caching. Keeping all model calls in `lib/claude.ts` keeps a swap to one file.

- **Mexico:** a costed estimate for a 5-city prototype is in [Mexico version](../mexico-version.md) (2026-10-11).

Revisit once the Italian version is fun to play.

## A scene generator for any language

The prototype was built by Claude in one pass, and very little of it is Italian: the four scene definitions (place, character, goal steps, opening line), the speech language code, a few prompt examples ("cornetta" → cornetto) and some UI words. Everything else (the conversation loop, forgiveness, in-character corrections, goals, the quaderno, voice controls) is language-neutral.

- **Quick win:** a Mexico or France version of the demo is mostly a data swap, minutes of work. Example settings: a taquería in Coyoacán, the Mercado Benito Juárez in Oaxaca, an ADO bus counter, Guanajuato's Jardín de la Unión; or a Paris café, a Lyon market, Marseille's Gare Saint-Charles, Bordeaux's Place de la Bourse.
- **Bigger step:** the learner picks language, country and level, and Claude generates the places, characters and goals, then plays them. Almost no extra cost on top of the demo.
- **What doesn't transfer automatically:** cultural accuracy (generated scenes drift toward cliché without hand-shaping), speech recognition (the English-dictation problem hits every language; Whisper fixes it), and quality per language (strongest in widely used languages; the simulated-learner test should check each one).
- **Product question:** this is a different product, "practise any language through scenes", versus Fuori's "a season in Italy with people who remember you". Keep Fuori focused on Italy; treat the generator as a cheap side experiment.

## Cultural places as reading practice

Museums, churches and landmarks you pass while travelling become reading moments, not just backdrops.

- **What you read:** short texts written to your level, like the things you'd really see: the plaque outside Santa Maria in Trastevere, a museum label, a church's information board, a menu, a page from a local paper, a train announcement board.
- **How it works:** Claude writes the text at A1–A2 from the level rules, with real facts about the place. A few questions follow, asked aloud by a character rather than as a quiz (a custode, a guide, a friend who came along).
- **Why:** it adds reading, which the game otherwise lacks, and the facts give conversations something to talk about ("Hai visto i mosaici?").
- **Risk:** facts must be right; keep to well-known places and check generated texts once before they ship.
- **Real photos:** cultural sites and dishes can use actual photographs instead of illustrations. People stay illustrated; real places and food are shown like photos you took or postcards you picked up, which also suits a travel journal.
  - (Adopted in [Visuals](../07-visuals.md).) Sources: Wikimedia Commons (huge coverage of Italian churches, museums and landmarks; mostly CC BY / CC BY-SA, so attribution is required), Unsplash and Pexels (free to use, attribution appreciated).
  - Download and store the images with the app rather than linking to the source sites, and record source URL, author and licence next to each one in the content files. Show a small credit line under each photo.

## Food culture conversations

Food as a topic, not only a transaction: talk with someone about why a dish is the way it is.

- Roma: *cacio e pepe* and *carbonara* with a trattoria owner who has strong opinions. Bologna: *tortellini* and why it's never "spaghetti alla bolognese". Firenze: *ribollita* and cucina povera. Napoli: what makes real pizza.
- Natural partners: market vendors, a nonna, a cook, the evening conversation slot.
- Real photos of the dishes (same sources and credit rules as cultural places) make the conversation concrete: "Questa è la vera carbonara. Niente panna!"
- Fits the persona: someone who loves Italy wants to understand the food, not just order it.

## Streaming voice mode (like Claude app)

**Current M1 approach:** Request/response cycle with explicit corrections and word tracking
- Record → transcribe → Claude generates response with structured output → speak it
- Each turn is discrete and processed
- Returns corrections, new words, memory notes as structured data
- Higher latency but full control over learning mechanics

**Alternative: Streaming conversation flow**
- Real-time STT as you speak
- Claude streams response as it generates
- TTS starts before response is complete
- Much lower latency, feels like natural conversation
- More like the Claude app's voice mode

**The open question (added 2026-10-09):**
Does explicit language learning scaffolding (corrections displayed, words tracked, goals checked) actually help? Or does **natural flowing dialogue** where you just talk and Claude stays in character work better?

**Tradeoffs:**
- Flowing dialogue: More immersive, less "gamey", builds confidence through success not feedback
- Structured feedback: Makes progress visible, catches fossilized errors, systematic vocabulary building

**Test in M1/M2:** Ship both and see which one you prefer. The structured approach is easier to build first, but streaming might be the better experience.

**If streaming wins:**
- M3+: Add streaming STT (Groq supports it), streaming Claude responses, streaming TTS
- Keep corrections/words subtle or optional (don't interrupt flow)
- Let immersion do the teaching

## People, Places, Things: Multiple entry paths

**Not M1.** Future exploration of expanding from place-based navigation to three distinct pathways into Italian conversation practice.

**Current structure:** Places (cities → neighborhoods → places → people)
**Expanded structure:** Three parallel paths with different organizing principles

**Places path** (current implementation)
- Geographic organization: cities → neighborhoods → places
- Context: cafés, markets, bakeries, restaurants
- Natural for travelers exploring a city

**People path**
- Conversation partners organized by type or interest
- Historical figures: Dante, Michelangelo, Garibaldi, Renaissance artists
- Literary characters from Italian novels and poetry
- Contemporary types: chef, fashion designer, architect, winemaker
- Cultural icons: filmmakers (Fellini, Rossellini), composers (Verdi, Puccini), writers
- Allows practice around specific topics and cultural depth without geographic constraint

**Things path**
- Object-centered conversations exploring Italian culture through material culture
- Art pieces: talk with a guide about a specific painting or sculpture
- Food culture: conversation with a tomato farmer, cheesemaker, olive oil producer about their craft
- Cultural objects: a Vespa, an espresso machine, a Renaissance fountain, traditional tools
- Each "thing" becomes a doorway to conversation about process, history, significance

**Cross-references and integration**
- A filmmaker character might recommend visiting certain places in their films' locations
- A place might introduce you to a local artisan (thing) or historical figure who lived there
- A dish (thing) connects to the chef who makes it (person) and the restaurant where you eat it (place)

**Architecture implications**
- Current `city → place → person` flow generalizes to `category → subcategory → character`
- Entry screen could show three sections or tabs instead of just city cards
- Same conversation engine and learning mechanics work across all three paths
- Character data structure already supports this (role, description, conversation style)

**Content generation**
- Places: already building this with city pantries
- People: Can generate character sheets for historical/cultural figures with appropriate personality and knowledge
- Things: Similar to places but organized around objects rather than locations

**Open questions**
- Should all three paths be available from M1, or introduce people/things later?
- How do we prevent the catalog from becoming overwhelming with too many entry points?
- Does this dilute the "season in Italy" narrative, or enrich it with more ways to engage?

## Learner-controlled difficulty through natural language (M1)

**Adopted for M1:** Instead of UI help buttons, learners control conversation difficulty by speaking naturally in Italian (or English when desperate).

**The principle:** Give learners agency through language itself, not meta-UI. This stays immersive while reducing anxiety.

**How learners naturally express needs:**

**For repetition:**
- "Ripeti per favore" / "Ancora una volta" / "Come?" / "Cosa?"
- Even imperfect: "non capito", "uh... again?"
- Claude recognizes intent across all variations

**For simplification:**
- "Più lentamente" / "Piano piano"
- "Non capisco" (repeated)
- Claude responds by simplifying language and speaking more clearly

**For English help (last resort):**
- "Scusi, parla inglese?" / "English?"
- Character responds based on who they are and where you are
- Hotel receptionist in Milan: probably yes
- Old market vendor in small town: probably no, but very patient
- After brief English help, character guides back to Italian

**Why this works:**

1. **Learner agency** - You're in control, not waiting to be rescued
2. **Stays immersive** - Using Italian to control the conversation IS practicing Italian
3. **Teaches useful phrases** - These are exactly what travelers need
4. **Culturally authentic** - Real Italians respond to these naturally
5. **Reduces anxiety** - You always have an escape hatch

**Implementation:**

Claude doesn't need explicit rules for every phrase - it naturally understands intent. Prompt guidance focuses on:
- **Character behavior:** Respond helpfully while staying in character
- **Character knowledge:** Does Rita speak English? (in character sheet)
- **Conversation flow:** Return to Italian after brief English help
- **System coordination:** Flag when TTS speed should adjust

**Test with simulated learner:** Various ways of expressing "I don't understand" should all get appropriate help without breaking character.

**M1 help system:**
- No UI buttons that break immersion
- No "Come si dice?" button
- Just natural conversational repair, the way real people help each other

**M2 additions:**
- Diario shows corrections after conversations
- Magda provides explicit teaching
- Structured reflection complements immersive practice

## Visit marks on place cards

*Raised 2026-10-10. Not built.*

As you visit a place, its Polaroid card gets a mark, and the mark darkens as you keep coming back. The feed becomes a quiet record of your time in Italy, with no points or game mechanics.

**What the mark could be** (it should feel like part of a sketchbook Polaroid):
- **Ink stamp** in a corner, like a passport stamp, getting darker and more saturated with each visit. Fits the travel theme and reads at a glance. *Preferred.*
- **Coffee ring** that deepens with repeat visits. Charming for bars and cafés, odd on a church.
- **Pencil tally marks** in the white caption area. Clear, but starts to feel like a scorecard.

**Keep it small and capped.** Three or four levels (first visit, a few visits, regular), then it stays put. The point is a sense of belonging, not a count.

**Related: names appear once you've met someone.** Before your first visit, the card shows only the place. Afterwards, the person's name appears handwritten on it, like "*Giulia*" penciled under "Bar in Trastevere." Strangers become people you know, which is the core of Fuori. It pairs with character memory: the card shows you know her, and she shows she knows you.

**Decisions to make:**
- **What counts as a visit:** a real exchange (say three or more back-and-forths), not just opening the card, so tapping around doesn't mark everything.
- **City cards:** a quieter roll-up, like "3 places" in small type, so you can see where you've spent time.
- **Where it's stored:** on the phone (localStorage) is fine at first, but it should move into learner data once memory is built. It's the same information: who you've met and how often.

## Messages: how characters get back to you

*Raised 2026-10-10. Not built. Depends on character memory.*

Characters (and Magda, in M2) reach out between conversations, so the world keeps going when the app is closed and gives you a reason to come back. The challenge is realism: a barista would never write you a letter. The answer is to use the channels Italians actually use.

### Realistic channels

- **Rita as the hub.** Your host would plausibly text you, and Italians love passing news along: "*Giulia mi ha chiesto di te, non ti vede da giorni!*" Characters who would never message you directly can still reach you secondhand, through her.
- **Invitations made in conversation.** Giulia says "*Torna venerdì, c'è la partita*" during a chat. Afterwards it becomes an entry in your own *agenda*: "Friday, Giulia's bar, the match." Nobody messaged you; you made a plan, the way a real person would.
- **A note left for you.** Next time you visit the bar: "*Giulia ti ha lasciato un biglietto.*" Old-fashioned but plausible for a regular, and it rewards going back.
- **Earned WhatsApp contacts.** Only people whose number you got in conversation can message you directly. Asking "*Mi dai il tuo numero?*" becomes a real friendship milestone. Pairs with "Visit marks on place cards": the card gets their name, your phone gets their number.

### Voice notes (the standout)

Italians send voice messages constantly. In a voice-first app, a 20-second voice note from Rita is natural listening practice, and you reply with a voice note of your own. Messaging becomes part of learning, not just a way to bring you back.

### Magda (M2)

The teacher at the school for foreigners in each city, with the learner profile behind her lessons. See [Game design → Magda](../02-game-design.md#magda-at-the-school). (Whether she also messages between visits is open.)

### Guardrails

- **Every message comes from something that happened in a conversation** ("Giulia asked about your trip to Naples"). Never generic ("We miss you!"), which is the nagging-app pattern people resent.
- **Sparing, opt-in notifications** with in-world reasons only.
- **Messages are in Italian**, at the learner's level, like the conversations.
- **Memory comes first.** Without memory, characters have nothing real to follow up on.

### Suggested order

1. Character memory
2. Invitations from conversations and the *agenda*
3. Rita's messages and earned contacts, with voice notes both ways
4. Magda's check-ins (M2)

## Other ideas from the conversation so far

- **Pronunciation scoring**: deliberately out of scope for now.
- **Characters who reappear in later cities** (Davide visits Bologna): partly in [The journey](../03-journey.md); worth expanding into a thread that runs through the whole season.

---

## Coda: notes from the first real phone use (2026-10-11)

*Working notes, not decisions. Captured while using the app on an iPhone: a long conversation with Rita, then Rosa at the Florence market. Items 1–5 were acted on the same day (see `progress.md`); the rest are open.*

### Interface

1. **Portrait:** keep the full portrait at the start of a conversation. *(Done: unchanged.)*
2. **Nav header too large:** "← Firenze" takes too much space. *(Done: smaller.)*
3. **Text area:** the reply text should sit at a fixed point, about 50% down the screen, overlaying the portrait, instead of pushing the page so the portrait scrolls away. Rosa's face scrolled off and only her apron showed. *(Done.)*
4. **Roles in English:** some generated characters had English roles ("Fruit vendor"). Should be Italian (*fruttivendola*). *(Done.)*
5. **Mic states:** the real uncertainty was whether your words were being captured, not which state the app was in. *(Done: compact pill; olive bars that move with your actual voice while recording; terracotta dots while the character prepares a reply, since red reads as an error; a warning if no sound arrives.)* Also: brand green changed to olive.

- **Name as a Polaroid caption (done 2026-10-12, Josh):** move "Name · role" from above the portrait to a strip attached below it, freeing space at the top and matching the place cards. Trade-off: the reply card (starting mid-screen) would cover a caption under a full portrait; cropping the portrait to a square with the name strip attached avoids that but loses the full-length drawing. Decide by looking at real screenshots after a few days of use, not by description, and after the cold-start/where-next work, which will change this screen anyway.

### Conversation

6. **Length:** replies run 4–6 sentences. Good quality, but long to follow by ear, slower, and fewer turns for the learner. Candidate prompt line: "This is a spoken conversation. Say one or two things, then let them answer, the way people do when they talk." No sentence limits.
7. **Cold start:** you tap into a place without having thought about what to say. In real life you always walk up for a reason. Ideas:
   - a short scene card before Start ("*Mercato di Sant'Ambrogio, mattina.* Rosa is calling out about her peaches")
   - two or three things you could do there, by place type ("buy fruit for breakfast", "ask what's in season"): a reason to walk up, not a script; from data, no extra Claude call; gone once the conversation starts
   - an opening line that is easy to answer ("*Cosa le serve?*"), not buried under three other sentences
8. **Where next:** ending a conversation is easy (say goodbye); knowing where to go next isn't. Rita got tired and suggested wrapping up, and there was no obvious next step. Ideas:
   - places a character mentions in conversation appear as a small card on their screen ("Rita mentioned: Mercato di San Cosimato →")
   - a quiet line of *wants* at the top of the places feed: *Un caffè? · Il mercato · Qualcosa da vedere*, each leading to a fitting place nearby. Framed as wants, not quests or missions.

### Scope and the world

9. **Fewer cities, generated on the fly:** *(Fewer cities done 2026-10-13: 8 Italy, 5 Mexico shown. Generation mechanics TBD: intent-driven "I want a barber" vs location-driven "generate Agrigento" vs hybrid character-suggestions. Deferred post-M2.)* 20 cities is a lot. Prefer 3–5 deep cities (e.g. Roma, Napoli, Firenze, Bologna) and put energy into generating places and people as you explore:
   - generate once, then keep (needs the database); shared across players so the world is consistent and paid for once
   - start the conversation immediately with a placeholder or a stock sketch of the place type; the portrait arrives when ready
   - run today's checks (gender, voice, portrait, prompt) on each new character at creation time
   - keep hand-tuned anchors (Rita, Giulia) and a few places per neighbourhood; generate the rest on "*vai dove vuoi*" or when you wander somewhere new
   - makes new languages cheaper still: a playable Mexico could take ~48 hours with mostly anchors, not a pre-built map
10. **Reasons to return (emergent, not scripted):** fewer places only works if they're interesting to revisit; the same market or bakery gets dull. What changes between visits should come from life moving on, *not* an authored season (which was dropped on 2026-10-09):
    - when you come back, one Claude call generates what's new in the character's life from their personality, past conversations and the time elapsed, and saves it to memory; nothing written in advance
    - real dates, not game days: Sunday at the bar means the match; a week away means they noticed
    - no arc you must follow: skip someone for a month and their life simply went on
    - new people appear at familiar places (a regular, a cousin helping at the stall)
    - relationships deepen, so conversations get richer
    - builds on memory (M1), messages and where-next. The pattern is closer to neighbours you check in on (Animal Crossing) than a story you play through.

## Recommendations, where next, words at the end (brainstorm 2026-10-11)

Josh, thinking aloud. Feedback in the session; notes here so they aren't lost.

- **Characters recommend real places in the game.** "Try my cousin's trattoria, Da Enzo" with a card to go there. The in-world version of where next (Coda #8). The character's prompt would carry a few nearby places they know, as background, not a script; a card appears only when they actually mention one. Keep it occasional and personal (a favourite, a cousin, a grudge), never every conversation, or it reads as an ad.
- **Hints for where to go next.** The fallback when nobody recommended anything: the quiet line of wants (Coda #8).
- **Words at the end of a conversation.** When a conversation ends, a small page of the 3–5 words or phrases most worth keeping from it, tap to hear each one. Natural, not didactic: no quiz, no score. It's the review log shown to the learner, so check the log's choices in debug mode first. End of conversation is the right moment (a pause), unlike mid-conversation.

## Level, speaking and review (discussion 2026-10-11)

The stance (immersion; characters above your level are fine; teaching in character is fine) is now in [Vision → Level](../01-vision.md#level). Saving conversations and the review log are in [Roadmap → M1](../06-roadmap.md#m1-navigate-cities-and-hold-a-conversation-thats-remembered); decisions waiting on Josh are in [Open design questions → 11](../archive/open-design-questions.md#11-level-and-speaking-2026-10-11). Parked here:

- **A learner level that travels with you.** Not for making every character speak to it. Starts from what the learner says, updates from how they speak; used by the review log to judge what was likely new, maybe lightly by characters. (M2 in the roadmap.)
- **Character-judged success.** Did the exchange work? Concrete questions, not a 1–10 score, because characters are generous. Success says you're getting by; review items are what stretch you. (M2.)
- **Scene pace.** What's happening at the place right now ("a few people waiting at the counter") shortens turns without a length rule. Ties into length and the cold-start scene card (Coda #6–7).
- **Interact with the transcript.** Tap a word for its meaning, translate the whole reply, save words. Deferred as too much interface for now. (M3.)


## Beginner help: school, children, street helper (Josh, 2026-10-12)

Prompted by "help more beginner level people". Rule behind all three: **everyone teaches, nobody lectures** (see Vision, principle 7).
- **A school for foreigners** in each city, where Magda teaches (Josh, 2026-10-13): one-on-one, what you ask for or what she suggests from the learner profile. A short class, then "go try it at the bar next door"; maybe classmates who are other learners (an AI German student, a Brazilian au pair) speaking simple, imperfect Italian. Class → street → class. (See [Game design → Magda](../02-game-design.md#magda-at-the-school).)
- **Children** speak in short, simple, repeated sentences and don't judge: good A1 practice. Always in family settings with a parent or grandparent in the scene (the baker's daughter doing homework behind the counter, a kid with his nonna at the park). Topics stay a child's: school, pets, football, gelato. Firm prompt guardrails and a judge check that every child conversation stays age-appropriate.
- **A street helper** (a neighbour on a bench): step aside, ask in English "how do I ask for the bill?", hear the line, go back and try it. The "help me say it" idea with a face. Likely first to build: fixes the freeze-and-quit moment, works in every city, needs no new place.
- Other beginner ideas from the same brainstorm: tap the subtitle to replay slower; tap a word for its meaning; English that fades with visits; characters who notice confusion (by silence and length, not phrases); 2–3 tappable reply hints at A1; beginner-friendly places first in the feed; a tiny goal per visit; short A1 visits; a 60-second recap; a warm-up of 3 likely phrases before entering.

## Study export, not study tools (Josh, 2026-10-13)

**Decided:** Fuori won't build Duolingo-style learning (drills, streaks, spaced repetition). It has the material no study app has (real conversations, people, places, voices) and exports it to a study platform.
- **Anki first:** open file format, works offline, does spaced repetition. A deck built from the review log: word or phrase, meaning, the line where it came up, who said it and where, and the character's voice as audio. Free on desktop and Android; AnkiMobile is a one-time purchase on iPhone.
- **Quizlet second, text only:** Quizlet has no public API, so the most Fuori can offer is a copyable list in the format Quizlet's import accepts (term, tab, meaning per line). No audio or context.
- **Gemini / NotebookLM** have flashcards but no API to push cards into.
- **First, the content:** the export is only as good as the review log's picks, which are still debug-only and unchecked. Make those trustworthy before building the export.
- **Demo planned for M2:** [study-export-demo.md](../study-export-demo.md).
- **Result (Josh, 2026-10-14):** a transcripts-only Markdown file in Gemini Notebook works; the Anki and Quizlet exports above are dropped. Don't build review features that repeat what the notebook does.
- **Low-priority idea: flashcards with Magda.** The only study feature Josh might include: a simple flashcard review of words the people the learner met actually said, at the school. Not planned.
- **Low-priority idea: point learners to Gemini Notebook (Josh, 2026-10-14).** Tell a learner who wants more review that they can use it, with a way to get their study export (today it's admin-only). Not planned.

## Music and singing (Josh, 2026-10-20)

- Characters who sing or play: a street musician who sings a verse and explains it if you ask; someone humming at work; the radio in a bar.
- Old songs locals really sing, public domain: *O sole mio*, *Santa Lucia* (Italy); *Cielito lindo*, *La cucaracha* (Mexico).
- A chorus that comes back across places, so the words stick; melody helps memory.
- A short a cappella line in the character's own voice may sound more natural than a produced track (ElevenLabs has a music model; untested).

## Generated city content as a small graph of checked steps

Claude's proposal (2026-11-04, from a Karpathy-inspired prompt template Josh shared). For a batch of generated content across many cities (here lines, culture items, a new city's places): draft, then the fact judge (`facts.md`), then a check that it's particular to the place, then a repeat test over several visits; a city's content goes in only when every step passes, with a checks file recording each verdict. `scripts/make-culture.mts` is already a two-step version. Worth it for a big batch (every city in both countries, or a new country), not for one city. Not a fit for scripted dialogue: scenes stay generated.


## Assessing level faster (Claude, 2026-11-05; Josh: "keep those notes")

For now everyone starts at Beginner and Settings changes the level (docs/dialogue-model.md). Ways the app could place a learner faster, all language-neutral, most trusted first:

1. **Turn by turn, not conversation by conversation.** The record already counts each reply (own words or a read-out answer, words, English or the language, help asked); two or three turns of real own words could move the stage up mid-conversation, instead of 4 easy conversations of 5.
2. **How they speak, from the mic:** time to the first word, how long they talk, how much they stall. Not thrown by speech-to-text mishearings.
3. **The level check already built** (lib/learner-level.ts, off; waits for 3 conversations): run it after the first.
4. **One open question in the welcome** for someone who says they can chat, answered in the language.

Also from the same talk: Intermediate is very different from Beginner (Josh), so a wrong placement there is costly (Sophia, placed Intermediate, left four conversations without a word); S4 is the bridge, and moving up from it could be quicker (2 easy in a row rather than 4 of 5).

## Learning videos and children's shows (Josh, 2026-11-09)

Josh: "We should think about Italian/mexican language learning videos or children's videos." Video the learner can mostly follow is the input conversations alone don't give. Not decided; nothing built.
- **Graded learner videos** (natives speaking slowly, sorted by level; maps onto Beginner and Intermediate). Italy: Easy Italian, Podcast Italiano, Italiano Automatico, Learn Italian with Lucrezia. Mexico: Dreaming Spanish (graded, with Mexican guides), Easy Spanish (partly filmed in Mexico City).
- **Children's shows** (real native TV, simple and repetitive, short episodes; can feel childish to an adult). Italy: Peppa Pig in Italian, La Pimpa, Masha e Orso, Rai Yoyo. Mexico: Plaza Sésamo (made in Mexico), El Chavo animado, Bluey in Latin American Spanish. Check that a dub is Mexican or Latin American Spanish, not Spain's.
- **Where:** a "Per imparare / Para aprender" shelf in the film reel, and in Learn, matched to the learner's level. The cinema scripts already find YouTube videos, check they embed and hear their language, so a list of about 30 per country is mostly data work.

## Ideas from play, 2026-11-13 (Josh)

Not decided; nothing built.
- **Characters who know the family.** Josh, to Vale at Libros Tecolote (ba340097): "It would be an interesting idea if people knew each other through the game. Like when Chema plays, you could say you spoke to his father-in-law." The family plays as separate learners (Josh, Sophia, Jenn; Chema is Sophia's husband). Claude's note: it would need learners to be linked and to agree to what a character may pass on.
- **Characters tell their own story.** Josh, to Don Chucho (499b9774): "Hableme de su vida. Por favor, next time." Today a character talks about its work and the place, and asks about the learner; a regular could tell their own life a piece at a time across visits. Close to the bids draft's "what makes the seventh visit worth having" (docs/bids.md).
- **Train noises on the map card.** Josh: "Train noises on map card." The station path (board → ticket sheet over the map → city), shipped 2026-11-11.
- **A timer on the map card.** Josh: "timer on map card." What it times: to ask.
- **Bug reports during play.** Josh: "The best time to get bug reports is during play - specifically during play - I've been leaving mentions in my replies - but it would be worth thinking about a bug report mode that records the error after the turn", then "bug reports aaway from the character and away from dialogue recording/transcript". So its own channel: a visible report control on the conversation screen (e.g. beside the settings icon) opens a sheet; the learner says or types what's wrong (speech-to-text, saved as a report, not a turn); it attaches the conversation, the last turns, what the screen showed (bubble, answers), the version and the time; it goes to a bug inbox, never to the transcript or the character's memory; closing it resumes the conversation. A new screen: a mockup for Josh first. Claude's suggestion: first of these two.
- **The transcript in real time, for the game and for analytics.** Josh: "the content of each turn is right there. I think we haven't thought enouggh about what we could do with the transcript in real time for the gamee or for analytics." Claude's sketch. For the game: the dial (noticing struggle, keeping help up; B13), recall of pieces met (the fixed shape marks every piece given), the learner's own words reused, the check of understanding. For analytics: the measures run by hand on 2026-11-13 (English share, Spanish with no English, empty answers, answers said back, mishearings, Notice count) computed as each turn is saved, on a small dashboard, so a release shows at once what got better or worse. Exists today: the Learn page written during play, memory and review after a visit, steps saved per turn. Josh, then: "lets push the turn report further. What did Magda do with it? What would feeding it back tto the model do - or do we do that now - what would feeding the finished conversation do." Today (from the code): after each visit remember.ts writes the character's memory (up to 10 notes, what it told) and a review (useful phrases, mistakes said/better/why, missed phrases, English used); study-file.ts folds the review into Magda's study file (Level, Recurring, Improving, Practised, Next, Try in town), which her lessons read. Each turn the character gets the whole conversation, the offered answers, the said-back note, the setup and shape notes, memory and beats, but no analysis of the turns. Not used: Magda's file never reaches town characters ("Try in town" is never seen in town). Could feed back: within a visit, the pieces given (from the fixed shape), signals (asked for help, switched to English, garbled), the learner's good phrases; after a visit, Magda's Try in town / Recurring as one fact for the next characters (the biggest gain: the record exists), missed phrases as spaced recall, the dial starting where the last visit ended, idioms spaced by the record; and the dashboard. Mostly connecting what's already written.
- **The website back.** Josh: "return of web." Switched off 2026-10-26 because the web `/api` routes had no sign-in: `proxy.ts` answers 404 to everything but `/v1`, `/api/admin` and `/healthz`, and the web code is still in the repo. Bringing it back means sign-in first, then deleting `proxy.ts`.

## Ideas from play, 2026-11-17 (Josh, in the debug panel)
- Carlo the gondolier (9ea5568e, step 2, the goodbye turn): "Maybe a way to introduce new words." and "Maybe echo senses should be in bubbles?" (the echoed sentences shown as bubbles).

- **The learner's own voice on the answer bubbles** (Josh, 2026-12-01: "An interesting longer term idea could be to clone users voice"). Hear an answer would say it in a clone of the learner's voice (ElevenLabs voice cloning from their recordings), so they hear themselves say it right. Today it plays a learner voice no character uses (B70, `learnerVoice` in content/<country>/voices.ts). Longer term; not started.

## Another model for the visit writer: Amazon Ergo (2026-12-02, parked; Josh)
Josh asked whether Amazon's Ergo could be tested for the tree writer. Ergo (Amazon, released 2026-12-01 at re:Invent) is an open-weight model, 1.1 trillion parameters with 55 billion active, text only, 1-million-token context, on Bedrock at $1 / $3 per million tokens in and out and about 400 output tokens a second (Amazon's figures, from press coverage; not checked against AWS). Built for coding and agents; Amazon's own card says it trails the top closed models.
- **Why parked (Claude's read, Josh agreed):** what the learner would hear differently is nothing at best and thinner culture at worst. Speed isn't what they feel: the first trunk line is written in about 1.8 s and the first fork in 2.7 s because the visit streams; the whole tree takes 10 s behind them. Culture and natural Italian and Spanish are what the prompt work is after, and a coding model is likeliest weak there. Risks: no schema-enforced JSON known on Bedrock (B71 shows how a broken visit sounds); every rule in the trees was tuned on Claude's habits; a second provider and key, and a break in "all model calls go through `lib/claude.ts`".
- **When to revisit:** if Claude's cost or latency becomes a problem. Then one experiment: a Bedrock variant of `tests/experiments/fair-cast.mts`, the same seeded cast, about 20 visits read side by side, the JSON failure rate counted first; an hour on the laptop.
- **Blocked today:** the AWS keys in the cloud container are rejected (invalid token); a test needs real Bedrock access with Ergo enabled.

## A scripted level 0: key phrases by example, not question and answer (Josh, 2026-12-07; just an idea)
Josh: "One thought is to script 0 levels with pure examples/instruction- not Q/A"; "I'd focus learning on key phrases.
My name is. Nice to meet you. Good morning. How much. What is that. How do you say. Say it in English. Excuse me.";
"Let's just keep in mind 0 level iss just an idea." Earlier the same day: "some simpler 0-1, 0-5 levels that could be
more scripted". Prompted by the Tree 13 level grades (`docs/levels.md` → Measured 2026-12-07).
- **Claude's sketch, not agreed:** the character shows and names, the learner says the phrase back and is answered as
  a person would; two or three phrases a visit; one hand-written phrase list per language and one frame, nothing per
  place. The help phrases ("How do you say", "Say it in English") are the learner's handles on the help characters
  already give.
- **Open if it goes further:** who instructs (a character in role, or Magda in Learn); formal or informal, since
  "Excuse me" and "Say it in English" change with it.

## Characters give the lesson before a place (Josh, 2026-12-07; just an idea)

Josh: "I think one area we may need. To change is characters don't teach." Then: "I'm still unsure of the character in the place explaining - but characters in the game could do quick intros"; "I was more thinking the shoeshine guy tells you how to order tequila or a waiter explains asking about a church."

Two versions, his names:

- **The short integrated version.** Someone else in town gives a quick tip about the place you tapped, before it opens: a local's advice, in role. The character in the place stays as now.
- **The simpler clumsy one.** Josh: "you click on the cafe and the pensioner delivers Magda's lesson on ordering." The existing lesson, a city character in Magda's seat.

Claude's notes, not decisions: in the integrated version the visit's writer would need to know the tip so the visit uses it; the tipster should rotate across the city's cast.

**Where the lesson comes from (Josh, same day):** "The best would be something like the tree is written and the model writes the lesson. 2nd might be the lessons are pre written and general/mapped to the place. 3rd idea could be that places with lessons get pre written lessons/trees - only available in first visits." And of Magda's lessons as the source: "The lessons would definitely need a rewrite."

Claude's notes, not decisions: for the first, the tip could be the first field of the tree's own call, so the visit uses what the tip taught and the tip plays while the rest is written; trees run above Beginner level today (docs/levels.md → Measured 2026-12-07), which a tip would inherit. The third is close to the scripted level 0 above.

**No Q&A at level zero, and "how to" cards (Josh, same day, brainstorming):** "One thing I'd think about is making level zero 0 QA." "Just brainstorming - lesson chips could become 'how to' cards. Level 0 could have you pick the card. Not a great idea but you could give every city a 'how to' card or two."

Claude's note: Magda's lesson steps already carry a `how_to` line each ("How to order one or two of a drink or a snack."; content/<country>/lessons.json), 14 in Italy.

**A possible first task (Josh, same day):** "Maybe a first task is rewriting lessons into a size smaller than production beginner. Also a chance to try and define a level." Not started; no go given.

The threads of the day's brainstorm, Claude's summaries (not decisions):
- Topic areas for level zero, by what a person needs to do: hello and goodbye, me, rescue (how do you say, say it in English, slower, again), pointing (what is that, this one), wanting, how much, polite glue, liking.
- Interstitial pieces around ordinary visits: before a place, after a visit, the country in small bites, sounds, chunks that grow.
- The scene format: overhear the exchange in two or three places, say it after them, use it once. Not optional at level zero (Claude first proposed optional; withdrawn: the people who need it would skip it).
- Praktika (from its listing and reviews, not used): avatar tutors, a lesson track beside free talk, the learner's language fading out; reviewers miss vocabulary taught before it's needed, and say it teaches once and moves on.
- Performance of "the model writes the lesson" (Josh: "I'd worry about performance for 1"): unmeasured; the tip as the first field of the tree's call should start the voice as early as today.
- How-to as the unit: a chip is a word, a tip a phrase, a how-to card the phrases for one situation; city cards for what is particular to the city (vaporetto, cantina).

**What "0 QA" means (Josh, same day, correcting Claude's "Nobody asks them a question"):** "questions seem fine but not in a dialogue role". So level zero has no conversation in which a character asks and the learner must answer; a question as part of the teaching ("You want a bus ticket. What do you ask?") is fine.

**A shape for a level-zero card (Josh, same day):** "I'm not sure what the dialogue shap would be but it doesn't have to be roleplay. When you want something you say Vorrrei. Can you repeat it. If you wanted gelato, you'd say vorrie un gelato. Ask for gelato." Claude's reading: say what it's for and the word; repeat it; the word in a phrase; produce the phrase.

**Level zero kept very short (Josh, same day):** "One thing could be to have level 0 very short. 3 quick cards gets you the step up person."

**The three ideas, as Josh named them at the end of the day:** "We have 3 ideas here. Level 0. Interstial local lessons. And city lesson cards."
1. **Level 0:** a very short on-ramp for a new learner, about three quick cards in his tell / repeat / phrase / produce shape, no dialogue role, then the step up to Beginner.
2. **Interstitial local lessons:** before a place opens, someone else in town gives a quick lesson for it (the short integrated version, or the simpler clumsy one with rewritten lessons; three sources for the lesson, above).
3. **City lesson cards:** a "how to" card or two per city, for what is particular to it.

**How people learn, and cognates (Josh, same day):** On Claude's repeated claim that what's taught is lost unless the next visit reinforces it: "How often do you get exposed to something and not immediately have it reinforced. If you are correct the whole game fails."; "I don't think that's how humans learn a language or I'd know how to conjugate essere and have a much smaller vocabulary due to rarely practicing Italian"; "Vocabulary lacked exposure. It stuck because of cognates and memory." Still: "It's still likely better if the tree writes the lesson." So a lesson, tip or card is worth having on its own; tying it to the visit after is a plus, not a condition.

On cognates heard against read (Claude had said they're easier read): "I think it sounds more than reads. True of most cognates"; "STAZ-I-won"; "I just know Italian is much more phonetic than English so a reader thinking -one is -won is less helped than the listener." For a level definition: cognates could count as known when heard (Claude's suggestion, not decided), which would let low levels carry more of the language.
