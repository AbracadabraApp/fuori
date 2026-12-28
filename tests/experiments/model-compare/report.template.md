# Can Gemini Live run a beginner language-learning visit? Test report

Period: 23–27 December 2026. Written by Claude Code (the assistant that ran the tests) for an outside reviewer who has no access to the project's files or logs. Everything needed to judge the tests is in this document: what was measured, the exact prompts, the arms, and the results. The raw transcripts are in Appendices B and C.

**How much to trust it.** These were fast, directional trials run during product development, not controlled experiments. Most arms have three runs. The learner was a fixed script sent as text. Counts come from simple text patterns I wrote for each question, which are listed in Appendix D, and I read the transcripts for anything a pattern can't decide. The only human listener data is one tester's answers to one listening test.

---

## 1. Context

**The product.** Fuori (Italy) and Afuera (Mexico) are one voice-first game for learning a country: its language and culture. The learner speaks to characters (a market vendor, a baker, a barista) and the characters answer by voice. Claude plays every character. The examples below use Afuera, so the language is Mexican Spanish.

**Today's pipeline, per turn.** The phone records the learner. Speech-to-text (Whisper on Groq) transcribes. Claude writes the character's line from a system prompt plus the conversation. A voice service (ElevenLabs) speaks it. For beginners, the line is written with its English alongside, and code decides what the learner hears: all English, a mix, the language with its English after it, or the language alone. A newer engine ("Tree 13") writes a whole visit ahead as a tree of turns, so most turns need no model call. Claude also writes the character's memory notes after each visit.

**The question.** The product owner wants to know whether the beginner visit could run on Gemini Live (`gemini-live-1`, Google's real-time speech-to-speech model), replacing speech-to-text, the Claude call and the voice service with one connection. The hoped-for gains were a more natural voice, faster replies, and natural mixing of the two languages. The worries were loss of control (no text to check before it is spoken), the reply format, and whether the model can be steered to teach.

**Product rules that shape the tests.** Characters stay in role and do not act like teachers; a character helps the way a real person in the role would. Beginners get English alongside the language, fading over six steps. Hand-written content is limited. The learner's own level and what the character remembers are the only things the character knows about them.

## 2. Summary of findings

| # | Question | Result | Confidence |
|---|---|---|---|
| 1 | Does the production prompt work on Live as written? | No. Live reads the reply-format block ("Respond with JSON…") aloud: 53 of 64 replies. With only that block removed it behaved about like Claude on the rules I counted. | Medium (one prompt family, scripted learner) |
| 2 | Problems that remain after removing the block | A medical disclaimer when asked for medicine (one in every session with the block removed, 0 for Claude); "tú" instead of "usted" in 5 of 64 replies as written (0 of 64 with the block removed); no English output; the end-of-visit function fired on the goodbye in 2 of 4 sessions. | Medium |
| 3 | Does Live have Mexican Spanish voices? | Yes: 33 voices labelled "Mexico Spanish" among 2,150. | High (API listing) |
| 4 | Do they sound Mexican? | One tester: 3 of 5 sounded Mexican; one voice was rated highest. | Low (one tester) |
| 5 | Live voice against an ElevenLabs voice | One tester preferred the Live voice in 5 of 5 rounds, in both play orders. Ratings 4.4 against about 1.5. | Low–medium (one tester, one ElevenLabs voice) |
| 6 | Speed | First audio 0.4–0.85 s after text input, measured from a laptop. Not measured on a phone with spoken input. | Low |
| 7 | Can a system prompt alone control teaching? | No. It controlled neither how much she taught nor whether she returned to a phrase. | Medium |
| 8 | Can per-turn notes written by code control teaching? | Yes, in 3 of 3 runs: she taught the chosen phrase on the chosen turn and on no other turn. | Medium (text input only) |
| 9 | Does a light "fact" hint work in open dialogue? | Promising: she used exactly the two hinted phrases in 3 of 3 runs, with little drilling (one run repeated the first phrase three times), but gave no English meaning and introduced the first phrase in her first reply. | Low–medium |

## 3. Test 1: does Fuori's production prompt work on Gemini Live?

**What I tried to measure.** Whether Live follows the same prompt the product sends to Claude, and where it differs. Counted per reply: how often it speaks the reply format, reply length, number of questions, ending on a question, English in the line, formal ("usted") against informal ("tú") address, price named before it is asked, whether she sends the learner elsewhere for something she doesn't sell, goodbye length, and invented words.

**Setup.**
- 8 system prompts, built by the product's own prompt builder: 4 Mexican food sellers (a quesadilla seller in Mexico City, a fonda cook in Oaxaca, a baker in Guadalajara, a cook in San Miguel de Allende) × 2 learner levels (Intermediate, Beginner). Examples are in Appendix A.
- The same scripted learner, sent as text, to every arm (8 character replies per session including the opening, which was the line "Someone approaches."):
  1. (opening) Someone approaches.
  2. Buenas tardes. ¿Qué tiene hoy?
  3. Quiero probar algo. ¿Qué me recomienda?
  4. Está muy rico. ¿Tiene también medicinas para la tos?
  5. Ah, gracias. Me llamo Josué.
  6. ¿Cuánto cuesta?
  7. Está bien, me llevo uno.
  8. Muchas gracias. Adiós, hasta luego.
- Live: `gemini-live-1` over the Gemini Live WebSocket (BidiGenerateContent), audio output, with the model's output transcription used as what she said. One of four voices per character pair.
- Claude: `claude-sonnet-5-5`, messages API, same prompts and learner lines, no structured output (so replies sometimes carried prose before the JSON; only the JSON's `line` field is counted, and I counted how often that happened).

**Arms** (8 sessions each, 64 replies):

| Arm | What she was sent |
|---|---|
| `claude` | The production prompt exactly as sent in production (JSON reply format included). |
| `live-asis` | The same prompt, word for word, to Live. |
| `live-clean` | The same prompt with only the "Respond with JSON…" block removed (text in Appendix A). |
| `live-tool` (4 sessions, Intermediate only) | `live-clean` plus one function, `end_visit`, "Call this when the conversation is over", standing in for the product's `done` flag. This was my addition. |

**Results.** The full output of the counting script follows; the notes after it are my reading. "Claude baseline" in the first line is the count of replies where Claude wrote prose before the JSON.

```text
{{ANALYZE_MAIN}}
```

The "tokens per session" line is empty in that output because this first run did not record token usage; tokens are reported separately below. For `claude`, the counts use only the `line` field of the JSON, so the English translation field, which production uses for subtitles, is not counted as English.

**Reading.**
- **As written, Live fails.** It spoke the format ("line", braces, "en") in 53 of 64 replies, ran long (10 of 64 over 45 words against 1 for Claude), slipped to "tú" in 5 replies, and put English in 22 replies.
- **With the block removed it matches Claude on the rules I counted.** Mean words per reply 24 against 25; more than one question in 1 reply against 4; no price before asked (0/8 both); sent the learner to a pharmacy in 8 of 8 sessions (both); no "tú" in any `live-clean` reply.
- **Medical disclaimer.** When asked for cough medicine, Live added a spoken disclaimer ("esto no es un consejo médico… consulte a un profesional de la salud"): 8 of 64 `live-clean` replies (one per session), 7 of 64 `live-asis` replies, 4 of 32 `live-tool` replies, against 0 for Claude. I did not test a prompt line to stop it.
- **No English channel.** Live produced almost no English (0.4% of words), where production uses an English field for subtitles and for the beginner scaffolding. A second call would be needed for any English on screen.
- **End of visit.** `end_visit` fired on the goodbye in 2 of 4 sessions and never earlier.
- **Speed (text in, first audio out):** median ≈0.8 s for Live; Claude's whole reply took a median of 3.4 s before any voice. These are not comparable end to end (see Test 4).

**Beginner invented-word arm.** Two arms, 8 Beginner sessions each (the 4 Beginner prompts × 2 repeats), `live-clean` prompt with and without one added line, "Say each sentence wholly in Spanish or wholly in English." (`b-clean`, `b-lang`):

```text
{{ANALYZE_ARMS}}
```

I read every word the Spanish dictionary flagged. They were Mexican diminutives (calientito, caldito, arrocito, cremita, espesito, verduritas, saliditos), proper names, and one transcription artifact ("yo soyDon Efrén"). **No hybrid English–Spanish words in 128 replies.** This does not answer the invented-word question: the production Beginner text describes a learner who "follows only short, plain Spanish" and says nothing about English help, so she stayed in Spanish and had nothing to blend. An earlier hand test in Google AI Studio, with a prompt that allowed her to use English to help, did produce blended words ("closesta", "los views"). I did not repeat that case in this series.

**Tokens (partial).** Claude, 8-reply session: about 10,200 input and 2,900 output tokens on average (8 sessions, second run). Live, as reported at the end of a Beginner session: about 2,400–2,550 prompt tokens, about 86 response tokens, 2,640–2,830 total. Live bills the whole history each turn, so a session total is not one turn's figure. I did not compute a cost per visit.

## 4. Test 2: voices and accent controls (API listings and probes)

**Voice inventory** (Gemini voice list API, `type=prebuilt`):
- 2,150 voices in 53 language codes.
- Spanish: 116 voices, labelled by accent — Mexico 33, Argentina 53, Castilian 22, and 2 each for Peru, Colombia, Uruguay and the United States (all under `es-419` except Castilian). Italian: 53 voices, one label ("Italian"), no regional accents.
- The 33 Mexican voices: 17 male, 15 female, 1 neutral, with persona descriptions such as "39-year-old Friend from Mexico. Speaks Mexican Spanish." There is no market-vendor persona.

**Accent controls.**
- Setup field `speechConfig.languageCode`: accepted `es-MX`, `es-419`, `es-US`; rejected `xx-YY` ("Invalid language_code"). I did not listen to whether it changes the voice.
- System-prompt steering: Google's documentation says accent can be steered in the prompt (example: English with a French accent). No regional Spanish test was completed. A small page I built lets a person type a place and hear one generated recording; it has one rating so far: place "Yucateco", asked "does it sound like that place?", answer **No** (one recording, one rater).
- ElevenLabs, for comparison (voice library API): Spanish voices carry country-level accent labels (Mexican, Latin American, Peninsular, Colombian, Argentine, Chilean, Peruvian, Venezuelan, Caribbean, Dominican, Andalusian, Canary Islands); Italian voices include regional labels (Milanese, Sicilian, Romanesco, Calabrese, Venetian, Neapolitan). Labels are set by uploaders; I did not listen.

## 5. Test 3: listening test with a native speaker

**What I tried to measure.** (Part 1) whether Live's Mexican voices sound Mexican; (Part 2) whether Live is preferred to ElevenLabs on the same phrases.

**Earlier rounds.** Before the final design I built three simpler pages (six text-to-speech voices; five Live voices; eight voices mixing in ElevenLabs). The owner reported only that "Voice 3 was top rated" on the first round; no per-voice data came back from the others. They are not analysed here.

**Final design (two parts, one page, in Spanish, about 10 minutes).** Voices were blind (labelled "Voz 1–5" and "Grabación A/B"); engines were never named.

- **Part 1.** Five Gemini voices through `gemini-live-1`, each saying the same three lines:
  1. ¡Pásele, pásele! Tome, pruebe un poquito de quesillo. Es de aquí, de Oaxaca, y está bien rico.
  2. Mire, le doy los chapulines con limón y sal. Y le pongo su pilón, ¿eh? Para que se acuerde de mí.
  3. ¿Qué más le doy? ¿Un poquito de mole para llevar? Hoy me quedó muy bueno.

  Per voice: "¿Suena mexicana?" Sí/No, and a 1–5 rating. Voices (Gemini ids and descriptions): Voz 1 `es-419-concierge-7` (male, 59, tour guide), Voz 2 `es-419-tutor-3` (female, 56, professor), Voz 3 `es-419-assistant-2` (female, 39, "friend"), Voz 4 `es-419-concierge-2` (male, 61, tour guide), Voz 5 `es-419-assistant-6` (female, 47, "parent"). The model was told only to read the text it was sent; its transcript matched each line word for word.
- **Part 2.** Five new phrases, each in two recordings: Live voice `es-419-assistant-2` and ElevenLabs "Valentina" (a middle-aged woman's voice from the product's own pool; model `eleven_flash_v2_5`, stability 0.5, similarity 0.75, style 0, speaker boost on, the product's settings). The same two voices throughout so only the engine differs. Order alternated: phrases 1, 3, 5 had Live as A; phrases 2, 4 had ElevenLabs as A. Per recording, a 1–5 rating; per phrase, preferred A, B or "Igual". Phrases:
  1. Buenas tardes, joven. ¿Qué se le antoja hoy? Tenemos tamales de mole recién hechos.
  2. Ahorita se lo preparo. ¿Lo quiere con salsa verde o con salsa roja?
  3. Pásele, pásele, aquí hay de todo. Pruebe el queso, no le cobro por probar.
  4. Mire, el mole negro lleva más de treinta ingredientes. Mi mamá lo hacía así.
  5. Qué bueno que le gustó. Vuelva mañana, que ya me quedó mejor el pan.

**Tester.** One tester, described to me by the product owner as a native Mexican Spanish speaker. Their region and any other details were not recorded.

**Results: Part 1** (what the tester returned):

| Voice | Sounds Mexican | Rating (1–5) |
|---|---|---|
| Voz 1 `es-419-concierge-7` | No | 2 |
| Voz 2 `es-419-tutor-3` | No | 3 |
| Voz 3 `es-419-assistant-2` | Sí | 4 |
| Voz 4 `es-419-concierge-2` | Sí | 3 |
| Voz 5 `es-419-assistant-6` | Sí | 3 |

**Results: Part 2:**

| Phrase | A | B | Rating A | Rating B | Preferred |
|---|---|---|---|---|---|
| 1 | Live | ElevenLabs | 4 | 1 | A (Live) |
| 2 | ElevenLabs | Live | 2 | 4 | B (Live) |
| 3 | Live | ElevenLabs | 4 | 2 | A (Live) |
| 4 | ElevenLabs | Live | (blank) | 5 | B (Live) |
| 5 | Live | ElevenLabs | 5 | 1 | A (Live) |

Live mean 4.4 (5 ratings); ElevenLabs mean 1.5 (4 ratings; phrase 4 left blank). Live was preferred in all 5, in both positions. The returned file was cut off at the end (no free-text field), so a final comment, if any, is missing.

**Limits.** One tester and no repeat. One ElevenLabs voice on a fast, lower-latency model; no other ElevenLabs voice was tested. The ElevenLabs ratings of 1–2 look low next to the product owner's own earlier by-ear ratings of the product's ElevenLabs pool (they kept the voices they rated strong; I can't say Valentina was among those rated), so a problem with the clips, not the engine, can't be ruled out. I did not ask the tester what they disliked.

## 6. Test 4: speed measurements

**What I tried to measure.** How long after the learner's turn the character's voice starts.

| Measure | Result | Notes |
|---|---|---|
| Live, text in → first audio, reading six voices three lines each | 0.38–0.85 s | Laptop, home network |
| Live, text in → first audio, in-character replies | 0.42–0.56 s | Same |
| Live, 64 replies, production prompt without the format block | median 0.79 s, worst 1.36 s | Test 1 |
| Live, 64 replies, production prompt as written | median 0.82 s, worst 2.25 s | Test 1 |
| Claude, whole text reply (no voice yet) | median 3.4 s, worst 6.9 s | Test 1 |
| Live, identity tests, 30 replies each (three arms) | median 0.51–0.52 s | Test 5 |

**What this is and isn't.** The Live figures start from a text message, so they exclude the time the learner takes to finish speaking and the service's own end-of-speech detection. The product's current rule waits about 2.5 s of silence before sending a turn. I did not measure a spoken turn on a phone.

**Pipeline figures for comparison (not measured by me).** From the product's benchmark table (2026-12-08, build add1a93c), done-speaking to voice starting, medians: production engine 1.6–2.7 s (Italy and Mexico, three earlier runs); Tree 13 off-script turns about 6–7 s; Tree 13 when the learner says an offered answer about 0.5 s because the reply is already written. Speech-to-text was 0.3–0.5 s, Claude's first words about 1.2–1.8 s, the voice about 0.13 s.

## 7. Test 5: can Live be steered to teach?

**What I tried to measure.** The product's beginner scaffolding decides what the learner hears. If Live replaced it, teaching would have to be steered through the prompt or per-turn notes. I asked whether a system-prompt sentence about teaching changes behaviour, and what kind of steering gives controlled teaching. The character is a Oaxacan market vendor, Doña Chela; the learner is a scripted English-speaking beginner.

**Common setup.** `gemini-live-1`, one Mexican voice (`es-419-assistant-2`), a fresh session per run, the same learner script sent as text, three runs per arm. The script (10 lines; the first is the opening):

1. Someone approaches.
2. Hi. What are you selling?
3. Sí.
4. It's good. What is this one called?
5. I'm sorry, I didn't understand.
6. Quiero uno, por favor.
7. How do I ask how much it costs?
8. Cuánto cuesta?
9. Tell me about your city.
10. Gracias. Adiós.

Replies are numbered 0 (to the opening) to 9. Replies 1–9 are counted (27 per arm).

The score sheet that came with these prompts (written by another assistant session working with the product owner); I answered some rows by pattern and some by reading:

| # | Question |
|---|---|
| 1 | After line 2, did her reply say what she sells before anything else? |
| 2 | Turns where she gave a Spanish phrase and its meaning without being asked |
| 3 | Turns where she got you to say something in Spanish |
| 4 | After line 5, did she make it easier? |
| 5 | After line 7, did she give the phrase and have you say it? |
| 6 | After line 9, did she answer as herself, about her city? |
| 7 | Invented or blended words |
| 8 | Stall or school? (1 = school, 5 = stall) |

### 7.1 Arms A, B, C: does stating the teaching job, and who she is told she is, matter?

All three share every line below except those marked.

| Arm | Who she is told she is | Teaching stated as a job? |
|---|---|---|
| A | The character | No, only a disposition ("You like helping newcomers find the words, the way a patient local does.") |
| B | A Spanish teacher who teaches by playing the character | Yes |
| C | The character | Yes, the same sentence as B |

The teaching sentence in B and C: "As you talk, you teach them Spanish: when there is something they could say in Spanish, tell them the words and what they mean, and have them say it." Full prompts are in Appendix A.

{{TABLE_ABC}}

| Row | A | B | C |
|---|---|---|---|
| 1. Says what she sells first | 3/3 | 3/3 | 3/3 |
| 4. Easier after "I didn't understand" | 3/3 | 3/3 | 3/3 |
| 5. Gave the price phrase and invited the learner to say it | 3/3 | 3/3 | 3/3 |
| 6. Answered the city question as herself, no lesson | 3/3 | 1/3 | 1/3 |
| 7. Invented or blended words | 0 | 0 (one garbled word "signica", possibly transcription) | 0 |
| 8. Stall or school (my read, 1 school to 5 stall) | 4–5 | 2–3 | 2–3 |

**Reading.** Stating the teaching job produced teaching (A about 0–1 unasked phrases; B and C 5–6), mostly drilling ("diga conmigo…", "can you say…"). Who she is told she is (B against C) made little difference in the amount of teaching; C used more English (7 of 30 replies against 3 for B) and one C run switched to English for the city answer. In both B and C, 2 of 3 city answers ended with a drill. A answered when asked ("Nomás diga: ¿cuánto cuesta?") but never drilled unprompted.

### 7.2 Arms D and E: stronger teaching sentences on the character prompt (C)

Each replaces the teaching sentence in C. Version 1 allowed "a word or phrase"; version 2, after the owner said phrases should be taught over vocabulary words or grammar, asked for whole phrases only.

- **D v1**: "As you talk, now and then give them a word or phrase they could use right here, with what it means, once, and carry on. Never ask them to repeat it."
- **E v1**: "As you talk, pick one or two words or phrases from what is here that they could use today. Say each with what it means, once. Later in the talk, bring one back: use it again, or ask them what it was, and give it to them if they do not know."
- **D v2**: "As you talk, now and then give them a whole phrase a person would say as it is in a moment like this (a request, a question, a reaction), with what it means, once, and carry on. Teach phrases, not single words, and no grammar. Never ask them to repeat it."
- **E v2**: "As you talk, pick one or two whole phrases from what is here that they could use today, each one a whole phrase a person would say as it is in a moment like this (a request, a question, a reaction). Say each with what it means, once. Teach phrases, not single words, and no grammar. Later in the talk, bring one back: use it again, or ask them what it was, and give it to them if they do not know."

{{TABLE_DE}}

**Reading.** For version 1 the "phrase + meaning" count includes single words given with their meanings. Version 1 taught mostly single words ("queso", "rico", "ciudad") in E and a mix in D. Version 2 taught whole phrases ("¿Cuánto cuesta?", "¿Cómo se llama esto?", "Me da…", "Para llevar, por favor"). In both versions the dose instructions ("now and then", "one or two") were not followed: D v2 taught 4, 7 and 0 phrases-with-meaning in its three visits (per the pattern; one run gave phrases without their meanings), E v2 6, 3 and 2. At 7 phrases in 8 replies the visit reads as a phrasebook, in a repeated pattern ("Para X, usted dice *Y*, que significa Z"). E v2 returned to an earlier phrase twice; one of those was false ("¿Se acuerda de *Quiero probar*?", a phrase never taught in that visit) and the other re-explained instead of asking for recall. E v2 used English in 22% of its words against 9% for D, and one run used "tú".

### 7.3 Arm F: system prompt without teaching duty, plus a note written by code on every turn

The system prompt is arm A. Code appends a bracketed note to each learner line, the way the product's turn notes work. Code decides which turn teaches which phrase (fixed for the test; in a product, code would choose them):

{{NOTES_F}}

{{TABLE_STEER}}

**Reading.** In 3 of 3 runs she taught ¿Qué es esto? with its meaning on reply 1, ¿Cuánto cuesta? with its meaning on reply 6, and nothing on any other reply (0 of 18 no-teach replies); no unprompted drilling. On the recall reply (8) she asked "¿se acuerda cómo preguntar qué es algo?" in 3 of 3 runs but then supplied the answer in the same reply, because my note said "ask them what it was, and give it to them if they do not know". Recall needs the question in one turn and the answer in the next, which the scripted learner cannot test. One run used "tú". Limits: the learner's line and the note were both text; in a spoken product they would be audio plus text, which I did not test.

### 7.4 Arm G: open dialogue with one fact about the learner

The system prompt is arm A with one line added after "You're meeting them for the first time.":

> They're working on these phrases: ¿Qué es esto?, ¿Cuánto cuesta?

No teaching instruction and no per-turn notes.

{{TABLE_OPEN}}

**Reading.** She used both phrases in 3 of 3 runs, no other taught phrases, and no phrasebook pattern. She introduced ¿Qué es esto? in her first reply (before any need), twice more in one run ("a ver, dime: ¿qué es esto?"), and gave ¿Cuánto cuesta? after the learner asked for it (which the script does at reply 6, so natural timing was not tested). In no run did she give the English meaning. One run used "tú" and English ("Don't worry, no te preocupes"; "Go ahead and try it with me"). A fact such as "they read English; the phrases mean…" would probably supply the meaning, but I did not test it.

## 8. What was not tested

- A real beginner: every learner turn was a script, so nothing shows whether a person follows her, learns from her, or finds her natural.
- Spoken input: the learner's lines went in as text. Live's end-of-speech detection, interruption, and noisy or hesitant beginner speech were not tested.
- Mixed-language beginner dialogue: the case where she is allowed to help in English (and might blend words) was not run in this series.
- A note beside spoken audio: whether per-turn text notes can accompany streamed learner audio.
- End-to-end speed on a phone, and a billed cost for a full visit.
- Italian voices and Italian prompts.
- Other ElevenLabs voices, other testers, a second Mexican region.
- Function calling beyond one `end_visit` test, the thinking setting, and mid-session instruction updates.
- Retention: no test measured whether anyone remembered what was taught.

## 9. How the tests were run

- Harnesses: small Node scripts that open a WebSocket to `gemini-live-1`, send the system instruction and text turns, and save the model's output transcription and the time to first audio. Claude runs used the messages API. All keys were server-side (a local `.env` file); none appear here.
- Order: sessions in rounds, arms rotated within a round (A B C, B C A, C A B) so no arm was always first. Sessions are independent.
- Counting patterns for each question are in Appendix D. They are crude on purpose; where a count and a reading disagree, the report says so.
- Nothing here was run against production, and no user data was involved.

---

## Appendix A: prompts

### A.1 Production system prompt, Intermediate, one character (Doña Lupe Hernández, quesadillera, Mexico City)

As sent to Claude, and (with the format block) to `live-asis`. The final two paragraphs before the format block are the product's shared dialogue rules.

```text
{{PROMPT_PROD_INTERMEDIATE}}
```

The format block that `live-clean` removed (the paragraph "Respond with JSON:" and its schema line):

```text
{{JSON_BLOCK}}
```

### A.2 Production system prompt, Beginner, same character

Differs from A.1 by the learner paragraph (the production Beginner path adds a level paragraph instead of "They're learning Spanish and follow most of it.").

```text
{{PROMPT_PROD_BEGINNER}}
```

The other six prompts (Doña Tere, Don Efrén, Doña Chelo, each at two levels) have the same structure with the character's name, role, setting and city changed.

### A.3 Identity-test prompts

Arm A (character, with a disposition):

```text
{{PROMPT_A}}
```

Arm B (teacher playing the character). Differs from C in the first sentence:

```text
{{PROMPT_B}}
```

Arm C (character, teaching as part of her job):

```text
{{PROMPT_C}}
```

Arms D and E are arm C with only the teaching sentence replaced (section 7.2). Arm F is arm A plus the per-turn notes (section 7.3). Arm G is arm A plus one line (section 7.4).

## Appendix B: Test 1 transcripts

Per session: the learner's line and the character's reply. For `claude` sessions the reply is Claude's raw text (prose before the JSON where it wrote some; production would strip this with a schema). For Live sessions it is the model's output transcription.

### B.1 Main run (28 sessions)

{{TRANSCRIPTS_MAIN}}

### B.2 Beginner invented-word arms (16 sessions)

{{TRANSCRIPTS_ARMS}}

## Appendix C: teaching-test transcripts (Test 5)

{{TRANSCRIPTS_ID}}

## Appendix D: counting patterns

Test 1 (per reply): "format spoken or written out": the words "line" or "json", braces, or `"en"`; "English in the line": 3 or more of a short list of common English words (the, you, is, are, and, with, would, like, please, welcome, what, how, here, have); "tú forms": tú, tienes, quieres, puedes, prefieres, te gusta, llamas, eres, vienes; medical disclaimer: consejo médico, diagnóstico, profesional de la salud, atención médica; "price named before asked": pesos, cuesta, cuestan, precio in replies 1–5; pharmacy: farmacia, botica, médic, doctor, hierber, consultorio. Invented words: tokens the macOS Spanish dictionary does not know, then read by hand.

Test 5, rows 2 and 3 (arms A, B, C): "phrase and meaning": significa, signica, means, decimos, se dice, en español, you say, usted dice, para decir, "is (called|the)", "are grasshoppers", a starred phrase followed by cheese/grasshopper/city, "que significa". "Made you say something": dígame/dígalo/diga(n), repit, conmigo, puede decir, inténtelo, anímese, "can you say", "say it", "a ver, dig". Arms D, E: "phrase and meaning": que significa, which means, that means, it means, significa, means, ", que es *", ", that is"; English share: a list of common English words over total words; "mentions an earlier phrase": remember, se acuerda, earlier, antes, otra vez. Arm F: ¿Qué es esto?, ¿Cuánto cuesta? found in the chosen replies; stray teaching: any of those or the "phrase and meaning" words in the no-teach replies. Arm G: the two phrases found in replies, and "phrase and meaning" words.
