/**
 * JSON schema for Claude's structured output in /api/turn.
 * M1 uses a radically simple output: what the character says (`line`, in the
 * language being learned) and its English translation.
 * Everything else (corrections, help, mood) happens naturally in conversation.
 */
export const turnOutputJsonSchema = {
  additionalProperties: false,
  type: 'object',
  properties: {
    line: {
      type: 'string',
      description: "What the character says, in the language the person is learning",
    },
    en: {
      type: 'string',
      description: 'English translation of the reply',
    },
  },
  required: ['line', 'en'],
};

/** What ends a conversation: their goodbye, said back (docs/beginner-scaffolding.md 11b; Josh, 2026-11-06, Beto) */
export const doneField = {
  type: 'boolean',
  // Leaving in any words counts (Josh's Isidro visit, 2026-11-13: "I must see the dentist", "we must stop", "I must insist
  // we stop" got done: false three times of three on replay; docs/bugs.md B3). The character judges it: any language, no phrase list
  description: 'True only when this reply ends the conversation: they are leaving (they said goodbye, or that they have to go or want to stop, in any words) and you say goodbye back',
};

/** They asked for help or said it's hard (docs/dialogue-plan.md D12; bugs.md B13): saved with the reply, and every later
 *  turn of the visit carries dialogue.md's "Help asked" note. The character judges it: any language, no phrase list */
export const hardField = {
  type: 'boolean',
  description: "True when their last line asked for help, said they didn't understand, or said it's hard, in any words or language",
};

/** An ordinary conversation's reply: the line, its English, and whether it ends here */
export const turnOutputWithDoneJsonSchema = {
  ...turnOutputJsonSchema,
  properties: { ...turnOutputJsonSchema.properties, done: doneField, hard: hardField },
  required: ['line', 'en', 'done', 'hard'],
};

/** The answers the learner can say back, shown as bubbles on their turn (Beginner 2 on the one-line reply, 2026-11-11) */
// At least one: this schema is used only when the turn asks for answers. "Empty when none were asked for" let the
// character send none about 1 reply in 8 (tests/experiments/empty-answers.mts, 2026-11-13), on the goodbye turn too,
// so the learner had nothing to say back and the visit ran on (docs/bugs.md B1, B3)
export const answersField = {
  type: 'array',
  minItems: 1,
  description: 'What they can say back, each in the language they are learning with its English',
  items: {
    additionalProperties: false,
    type: 'object',
    properties: {
      text: { type: 'string', description: 'What they can say, in the language they are learning' },
      en: { type: 'string', description: 'Its English' },
    },
    required: ['text', 'en'],
  },
};

/** Beginner 2, cluster 1: the one-line reply with the answers to say back after it (line first, so the voice starts early as usual) */
export const turnOutputWithAnswersJsonSchema = {
  ...turnOutputJsonSchema,
  properties: { ...turnOutputJsonSchema.properties, answers: answersField, done: doneField, hard: hardField },
  required: ['line', 'en', 'answers', 'done', 'hard'],
};

/** The words and phrases a printed line brings that the learner couldn't get from English or from earlier in the visit,
 *  each as written in the line with a short English that follows its form (docs/ideas/ideas.md → Glossing new words in her bubble;
 *  Josh, 2026-12-03: inline, meaning only). Empty is fine. Used for Intermediate 13's reply, behind the App Tree switch. */
export const glossesField = {
  type: 'array',
  description: 'Words or phrases in the line they could not understand from English or from earlier in the conversation, as written in the line, with a short English',
  items: {
    additionalProperties: false,
    type: 'object',
    properties: {
      text: { type: 'string', description: 'The word or phrase exactly as written in the line' },
      en: { type: 'string', description: 'Its English, in the same person and tense as it is used in the line' },
    },
    required: ['text', 'en'],
  },
};

/** Beginner word chips (hidden switch; docs/ideas/ideas.md → Word chips): up to two words of the line worth catching, each as
 *  written in the line, in its dictionary form, with a short English following the line's person and tense. Empty is fine. */
export const chipsField = {
  type: 'array',
  // No maxItems: structured output refuses it. Two is asked for in the description and kept by chipsIn
  description: 'Up to two words of your line worth catching at their level: a noun, verb, adjective or adverb they likely do not know yet. Empty if none',
  items: {
    additionalProperties: false,
    type: 'object',
    properties: {
      text: { type: 'string', description: 'The word exactly as written in your line, in the language they are learning' },
      word: { type: 'string', description: 'Its dictionary form: a noun with its article, a verb in the infinitive' },
      en: { type: 'string', description: 'Its English, in the same person and tense as it is used in the line' },
    },
    required: ['text', 'word', 'en'],
  },
};

/** A reply schema with the chips added (and required) */
export function withChips<S extends { properties: Record<string, unknown>; required: string[] }>(schema: S): S {
  return { ...schema, properties: { ...schema.properties, chips: chipsField }, required: [...schema.required, 'chips'] };
}

/** An ordinary conversation's reply with glosses (Intermediate 13): the line, its English, its glosses, and the usual done and hard */
export const turnOutputWithGlossesJsonSchema = {
  ...turnOutputJsonSchema,
  properties: { ...turnOutputJsonSchema.properties, glosses: glossesField, done: doneField, hard: hardField },
  required: ['line', 'en', 'glosses', 'done', 'hard'],
};
