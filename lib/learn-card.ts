/**
 * Learn 2.0's cards (docs/learn-sheet-2-design.md, docs/learn-sheet-2-plan.md): one card on the sheet
 * after a visit. Every kind has this one shape, so the app draws them all with one view and a new kind
 * is new data, not new screen work. `kind` is a free string: the ten drawn kinds are models
 * (content/<country>/prompts/learn-card-models.md), not a list the code knows.
 *
 * Every card shown is made from the visit (lib/learn-card-writer.ts; docs/learn-sheet-2-design.md → The source,
 * redesigned). The bank, content/<country>/learn-cards.json, cut by scripts/learn-cards.mts, is no longer shown
 * (Josh, 2026-11-24: "I think the \"card bank\" idea took it in a wrong direction"); it stays in the repo until
 * Josh says what becomes of it.
 *
 * Server-side only.
 */

export const CARD_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const;
export type CardLevel = (typeof CARD_LEVELS)[number];

export interface LearnCardRow {
  /** A line in the learned language; empty for a plain English line (a saying's meaning, why a word matters),
   *  so a plain line can sit anywhere among the lines, in the order the card reads */
  text: string;
  /** Its English, shown under it; for a plain line, the line itself */
  en: string;
}

/** Where a card came from: for building and checking, never sent to the app (Josh, 2026-11-23) */
export interface LearnCardSource {
  /** lesson, idioms, culture, city, here, visit… */
  from: string;
  /** The exact place: "it/lessons.json#meeting-people-2/examples[0,1]", "conversation:<id>#turns[5,7]" */
  ref: string;
  /** True when the wording isn't the source's own */
  redrafted: boolean;
  /** What wrote it: "learn-cards.mts@<prompt version>" */
  by: string;
}

/** The top of the Beginner card (lib/learn-card-writer.ts → writeSaid): one line the learner said */
export interface LearnCardSaid {
  /** The sheet's headline, English: "Your talk with Carmela" */
  talk: string;
  /** What the line is for, English, as a title: "Asking where something is" */
  need: string;
  /** The title as one sentence naming the words that do it, English */
  rule: string;
  /** The line, in the learned language, in correct form */
  text: string;
  en: string;
}

export interface LearnCard {
  /** Stable: the same source gives the same id on every run */
  id: string;
  kind: string;
  /** English: "When you order", "A small word" */
  headline: string;
  /** A word in the learned language that finishes the headline ("A small word: allora"), carried
   *  apart so the app can tag its language */
  term?: string;
  rows: LearnCardRow[];
  /** One plain English line or two: a fact, a saying's meaning */
  note?: string;
  /** Beginners: the line the learner said, drawn over the card's block; a card without one is drawn as before */
  said?: LearnCardSaid;
  level: CardLevel;
  /** What it's about: "lesson:a1-03-2", "unit:a1-03", "city:palermo", "place:palermo/ballaro", "idiom:<text>" */
  keys: string[];
  source: LearnCardSource;
}

export interface LearnCardBank {
  version: string;
  /** The cutting prompt's and the models' versions the cards were made with */
  prompt: string;
  models: string;
  cards: LearnCard[];
}

/** The longest a card gets: six lines (five words, or a saying's four), a note of two or three sentences */
export const MAX_ROWS = 6;
export const MAX_NOTE = 360;
/** Word limits (Josh, 2026-11-23: "you may need word limits"): the models' notes run up to about 30 words (three sentences, rule 8) */
export const MAX_NOTE_WORDS = 40;
export const MAX_LINE_WORDS = 12;
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
/** The line the learner said: a title of a few words, one sentence, a line and its English that fit the card */
export const MAX_NEED_WORDS = 6;
export const MAX_RULE_WORDS = 20;
export const MAX_SAID_WORDS = 16;

/** What's wrong with a line-you-said item by the rules code can see, or [] */
export function saidProblems(said: Omit<LearnCardSaid, 'talk'>): string[] {
  const problems: string[] = [];
  for (const k of ['need', 'rule', 'text', 'en'] as const) if (!said[k].trim()) problems.push(`no ${k}`);
  if (words(said.need) > MAX_NEED_WORDS) problems.push(`need is ${words(said.need)} words`);
  if (words(said.rule) > MAX_RULE_WORDS) problems.push(`rule is ${words(said.rule)} words`);
  if (words(said.text) > MAX_SAID_WORDS) problems.push(`line is ${words(said.text)} words`);
  if (words(said.en) > MAX_SAID_WORDS) problems.push(`English is ${words(said.en)} words`);
  return problems;
}

/**
 * What's wrong with a card by the rules code can see (the design's Rules), or [] when nothing is.
 * Blanks are a gap of underscores or dots standing in for a word; the rest (one topic, plain, spoken
 * order) is for the models and Josh's eye.
 */
export function cardProblems(card: LearnCard): string[] {
  const problems: string[] = [];
  const blank = /_{2,}|\.{3,}|…/;
  if (!card.id.trim()) problems.push('no id');
  if (!card.kind.trim()) problems.push('no kind');
  if (!card.headline.trim()) problems.push('no headline');
  if (card.headline.trim().endsWith(':')) problems.push('headline ends in a colon');
  if (card.term && card.headline.toLowerCase().includes(card.term.toLowerCase())) problems.push('headline repeats the term');
  if (!CARD_LEVELS.includes(card.level)) problems.push(`level ${card.level}`);
  if (!card.rows.length && !card.note?.trim()) problems.push('nothing on it');
  if (card.rows.length > MAX_ROWS) problems.push(`${card.rows.length} rows`);
  card.rows.forEach((r, i) => {
    if (!r.en.trim()) problems.push(`row ${i}: no English`);
    // A plain English line: held to the note's length
    if (!r.text.trim()) {
      if (words(r.en) > MAX_NOTE_WORDS) problems.push(`row ${i}: plain line ${words(r.en)} words`);
      return;
    }
    if (blank.test(r.text)) problems.push(`row ${i}: a blank`);
    if (words(r.text) > MAX_LINE_WORDS) problems.push(`row ${i}: ${words(r.text)} words`);
    if (words(r.en) > MAX_LINE_WORDS) problems.push(`row ${i}: English ${words(r.en)} words`);
  });
  if (card.note && card.note.length > MAX_NOTE) problems.push(`note is ${card.note.length} characters`);
  if (card.note && words(card.note) > MAX_NOTE_WORDS) problems.push(`note is ${words(card.note)} words`);
  if (!card.source.ref.trim()) problems.push('no source');
  return problems;
}
