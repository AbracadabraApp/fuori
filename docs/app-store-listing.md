# App Store submission: text to paste

Drafted 2026-12-03 for build 0.1.0 (20), bundle `com.joshp100.fuori`, display name Fuori (Afuera in Mexico). Josh approves each text before it's pasted. Where to click: App Store Connect → My Apps → Fuori → iOS App (+ Version).

## Not ready yet (found in the repo)

1. **Done 2026-12-03: privacy and support pages are live (below).** Was: no public page existed. The website is switched off (`proxy.ts` answers 404 to everything but `/v1`, `/api/admin`, `/healthz`). Both pages need an address. Options: (a) serve `/privacy` and `/support` from the server (one allowlist change in `proxy.ts`, two static pages, and a release), (b) a GitHub Pages page, (c) a page on a site Josh already owns. The policy text is below.
2. **"Report this line" button: not built.** `docs/12-native-app.md` lists it as insurance for App Review, because the characters' lines are AI-generated. No code for it exists in `ios/`.
3. **Screenshots: none made.** 6.9" iPhone (1320 × 2868) is required. They come from Josh's phone, or one simulator when he asks.
4. **Settled 2026-12-04: recordings are not kept from users, only from testers (Josh).** Policy and label say so. Was: in-app privacy text vs. the plan. Settings → Privacy says "Recordings are not kept." The roadmap says approved recordings (the family's) are kept. The policy below follows the app's text; if recordings are kept, the app text and the policy both change before submission.
5. **Version number is 0.1.0.** Fine for App Store; Josh may want 1.0 (`MARKETING_VERSION` in `ios/project.yml`; needs a new build).
6. **Two countries in one app.** The reviewer needs to know the country is chosen on first launch (in the review notes below).

## 1. App information

- **Name:** Fuori (Apple says on save whether it's free). 30 characters max.
- **Subtitle (30):** Learn Italy and Mexico by talking
- **Category:** Education. Secondary: Travel.
- **Price:** Free.
- **Copyright:** 2026 Josh Petersen

## 2. Version page

**Promotional text (170):**
Talk your way through Italy or Mexico. Walk into a bakery, a market or a funicular, and have a real conversation with someone who remembers you.

**Description:**
Fuori teaches you a country by letting you talk in it.

Pick Italy or Mexico, then walk into places: a bakery in Bologna, a funicular station in Rome, a market stall in Oaxaca. Someone is there, and they speak to you in their language. You answer out loud. They listen, answer back, and help the way a real person would: slowing down, repeating, offering a word and its English, and gently saying it the right way when you slip.

No lessons to sit through and no scripts to memorize. Every place and person is new, and the people you meet remember you, what you told them and what you talked about, the next time you walk in.

HOW IT WORKS
- Speak, don't type. The mic opens when it's your turn and sends when you stop talking.
- Start where you are. Beginners hear mostly English with the language slotted in as whole phrases, and the English fades step by step as you grow. Intermediate and Advanced speak the language, with new words glossed right in the line.
- Learn the country, not just the words: food, traditions, history, geography, the things real people talk about.
- Two countries in one app. Switch any time; your progress is kept separately for each.
- Learn: short lessons with Magda for when you want to practice a specific thing.
- No account, no sign-in. Your progress stays with your phone.

Fuori uses AI to write what the characters say and to speak it. The characters are fictional.

**Keywords (100 chars):**
`italian,spanish,mexico,italy,speaking,conversation,language,travel,learn,culture,speak,practice,voice`

**What's new:** First release.

**Support URL:** https://fuori-production.up.railway.app/support (live 2026-12-03, e697f885)
**Marketing URL:** leave empty.
**Privacy Policy URL:** https://fuori-production.up.railway.app/privacy

## 3. Age rating questionnaire

App Store Connect → App Information → Age Rating. Answers from how the app plays:
- Violence, sexual content, profanity, horror, gambling, medical, contests: None.
- Alcohol, tobacco or drug references: Infrequent/Mild (food and drink scenes include wine and bars).
- Unrestricted web access: No. User-generated content shared with others: No. Messaging between users: No.
- AI-generated content: Yes (the characters' lines; no open chat other users see).
- Expected result: 4+ or 9+. Not the Kids category.

## 4. App Privacy label (App Privacy → Get Started)

Tracking: **No.** No ads, no analytics SDKs.

Collected data, all **linked to the learner's device ID** (no name or email), **not used for tracking**, purpose **App Functionality**:
- **Audio Data → Other audio data:** what the learner says. Sent to Groq to transcribe. Not kept for the public; kept only for testers who agreed (Josh, 2026-12-04). Still declare Audio Data as collected.
- **User Content → Other user content:** the text of conversations, saved so characters remember the learner.
- **Identifiers → Device ID:** the app's silent per-install token.
- **Usage Data → Product Interaction:** progress (levels, steps, visits).
- **Diagnostics → Other diagnostic data:** the app's saved error reports, if they're kept on the server (I believe they are; confirm).

Not collected: contact info, name, email, location, health, financial, contacts, photos, browsing or search history, purchases.

## 5. Privacy policy (text for the page)

**Fuori privacy policy**, updated 2026-12-03.

Fuori is a language-learning app. This is what it does with your information.

*What we collect.* When it's your turn in a conversation, the microphone is on and what you say is sent to our server. The server turns it into text and writes the reply of the person you're talking with. We keep the text of your conversations, your progress, and a random identifier for your phone, so the people you meet remember you. We don't ask for your name, email or any account, and we don't collect your location, contacts or photos. We don't keep recordings of your voice, except from testers who have agreed to help us improve the app.

*Who processes it.* The server uses three outside services: Groq (speech to text), Anthropic (writing the characters' replies) and ElevenLabs (the characters' voices). Your speech or text goes to them only to produce the result. We don't sell your data, share it for advertising, or track you across other apps or websites.

*Your progress is tied to your phone.* There's no account. Deleting the app removes it from your phone. To have your saved conversations deleted from our server, email the address below.

*Children.* Fuori isn't directed to children under 13.

*Changes.* If this changes, we'll update this page.

*Contact:* (Josh's support email)

## 6. Microphone text (already in Info.plist)

"Fuori listens while it's your turn, so the person you're talking with can hear and answer you. What you say is sent to Fuori's server and AI services to understand it."

Specific enough for App Review; no change needed.

## 7. Build

Version page → Build → (+) → pick **0.1.0 (20)** once it shows without a warning (Apple finishes processing first). Export compliance: the app uses HTTPS only, so answer "standard encryption, exempt". (Check `ITSAppUsesNonExemptEncryption` in `ios/Fuori/Info.plist`; setting it to `false` in a later build skips the question.)

## 8. App Review information

- **Sign-in required:** No. No demo account.
- **Contact:** Josh's name, phone and email.
- **Notes:**
  > Fuori has no accounts or sign-in; nothing is needed to review it. On first launch you choose a country (Italy or Mexico) and go through a few onboarding screens. The app is voice-first: it asks for the microphone (a permission prompt appears) and speaks aloud, so please test with sound on. Tap a place and a character speaks to you in the country's language; speak back when the mic opens, or tap the circle at the bottom. The characters' lines are written by AI (Anthropic) and spoken by AI voices (ElevenLabs); speech is transcribed by Groq. This is described in Settings → Privacy (Settings is the icon at top right). The server is on Railway; if a conversation is slow to start, give it a few seconds.

## 9. Submit

Version page → **Add for Review** → **Submit to App Review**. Release: "Manually release" is safer for the first one. Review usually takes a day or two.
