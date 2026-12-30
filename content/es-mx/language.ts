/**
 * Language data for Mexican Spanish. Code reads language-specific words from
 * here (CLAUDE.md → Conventions: nothing language- or country-specific in code).
 */
export const language = {
  code: 'es',
  name: 'Spanish',
  speechLang: 'es-MX',
  /** The country's clock, for the day of the week and the month characters know (lib/today.ts) */
  timeZone: 'America/Mexico_City',

  /** The app's name in this country (lead candidate, docs/mexico-version.md) */
  appName: 'Afuera',

  /** The country's card in the app's country choice and Settings: name and
   *  line in English (app chrome). Picture: public/images/es-mx/country/es-mx.jpg
   *  (from design/country-cards/) */
  card: { country: 'Mexico', learn: 'Learn Mexican Spanish' },

  /** How people address each other: the words for formal and informal */
  formality: { formal: 'usted', informal: 'tú' },

  /** Interface words */
  /** A Beginner step's mix where this country's differs from the shared settings (lib/dialogue/pieces.ts → SETTINGS), by step number. none: Mexico's ladder rises on the shared settings */
  stepSettings: {},
  ui: {
    showMore: 'Ver más', // under the city and place feeds
    /** The ticket at the bus terminal (app/components/Ticket.tsx) */
    ticket: {
      vehicle: 'bus' as const,
      carrier: 'Autobuses', // generic word, not a company name
      service: 'Primera clase',
      platform: 'Andén',
      seat: 'Asiento',
      fareLabel: 'Boleto',
      fare: 'Sencillo',
      board: 'Súbete', // tú, like Italy's "Sali" and "¿A dónde quieres ir?" (2026-11-05)
      destination: 'Destino', // departures board: the column of city names
    },
    whereTo: '¿A dónde quieres ir?', // departures board title
    letsDoIt: '¡Sí, va!', // Learn home: the Lessons card's button (canvas "Learn area", D3)
    howToSay: 'Cómo se dice:', // say it in English: the label on what the learner said
    /** Flashcards (docs/flashcards.md → The banner and help): each stage's instruction, shown, not spoken */
    cards: { repeat: "Repite", howDoYouSay: "¿Cómo se dice?", whatIsIt: "¿Qué es?" },
    /** Visit stamps on place and city cards (docs/visited-badge.md): the stamp's words, then the English label under it */
    stamp: { visited: 'ya fuiste', regular: 'de casa', visitedLabel: 'Visited', regularLabel: 'Regular' },
    /** A lesson's buttons (lib/lesson.ts): after Magda teaches, between practice scenes, back to her review, at the end; the English for VoiceOver's hint */
    lesson: { go: '¡Vámonos!', next: 'Siguiente', back: 'Con Magda', done: '¡Listo!', goLabel: "Let's go", nextLabel: 'Next', backLabel: 'Back to Magda', doneLabel: 'Done' },
    youAreHere: 'Estás aquí', // departures board: the current city
    /** Level up (sketches/level-up/; lib/level-up.ts): the offer after N conversations; {name} is the character's */
    levelUp: { theme: 'pennants' as const, kicker: "You're doing great with {name}", headline: 'Ready for more?', how: 'How {name} talks to you', now: 'Now', next: 'Next step', play: 'Play', answers: 'Your answers: still two to choose from, and now you can say your own.', yes: '¡Sí, más español!', yesLabel: 'Yes, more Spanish', notYet: 'Not yet',
      /** The page from 2026-11-16 (docs/bugs.md B42; Josh's words throughout): the welcome's character asks, in the
       *  game's own speech bubble, under a paper band; a bar of the steps; two buttons side by side in the bar's
       *  colours. The words above stay for app builds that still draw the earlier page */
      band: 'Checking in!',
      line: 'Every few conversations we check to see if things are too easy.',
      question: 'Do you want to increase the amount of Spanish you hear or are you comfortable now?',
      barFrom: 'More English',
      barTo: 'More Spanish',
      barNow: 'Now',
      barNext: 'Next',
      barLabel: 'Step {now} of {total} now. Step {next} is next.',
      stay: 'Stay for now',
      go: 'More Spanish',
      /** The line under the cards, by the step being offered: what changes there (lib/dialogue/pieces.ts → SETTINGS). `answers` above is the fallback */
      steps: {
        2: 'Next: each sentence in Spanish, then in English.',
        3: 'Next: more of each sentence in Spanish, with the key words in English.',
        4: 'Next: some sentences in Spanish only. The question still comes with its English.',
        5: 'Next: Spanish only, except the question.',
        6: 'Next: all in Spanish, and no answers to choose from. English is there whenever you ask.',
      },
      /** The offer that moves the level (D34, D35; lib/level-up.ts → moveFrom): the next card's label and the line under the cards */
      to: {
        intermediate: { next: 'Intermediate', answers: 'Intermediate: no answers to choose from. You say it your own way, in Spanish, and English is there whenever you ask.' },
        advanced: { next: 'Advanced', answers: 'Advanced: everyone talks to you as someone who speaks Spanish well.' },
      } },
  },
};
