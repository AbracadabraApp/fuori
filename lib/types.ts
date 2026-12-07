// Core type definitions for Fuori
// Based on docs/09-data-model.md
// Simplified for M1 - moods removed, will add in M2/M3 with illustrated portraits

/** Formal or informal address; each language's words for them are in its language.ts (Lei / tu, usted / tú) */
export type Formality = 'formal' | 'informal';
export type Pace = 'slow' | 'normal' | 'quick';
export type Familiarity = 'sconosciuto' | 'cliente' | 'habitue' | 'amico';
export type Level = 'A1' | 'A1+' | 'A2' | 'A2+' | 'B1';

// Character Sheet
export interface CharacterSheet {
  id: string;
  name: string;
  age: number;
  role: string;
  city: string;
  origin: 'generated' | 'tutor';
  placeId?: string;

  personality: {
    traits: string[];
    caresAbout: string[];
    secret?: string;
  };

  speech: {
    formality: Formality;
    pace: Pace;
    regionalisms: string[];
    description: string;
  };

  englishAbility?: 'fluent' | 'basic' | 'none';

  /** From the city file (CityCharacter.parish): App Tree's church line */
  parish?: boolean;

  gender?: Gender; // picks a male or female voice

  appearance: {
    description: string;
    setting: string;
  };

  portrait: {
    kind: 'illustrated' | 'svg' | 'placeholder';
    prompt?: string;
    avatarSeed?: string;
  };
}

// City Pantry
export interface Place {
  id: string;
  name: string;
  kind: string;
  neighbourhood: string;
  real: boolean;
  characterId?: string;
  imagePrompt?: string;
  /** Not shown in the feed (kept in the data, tests and memory). See content/it/showcase.ts */
  hidden?: boolean;
  /** A food place's menu, in the language, shown as text over its picture
   *  (Josh, 2026-11-05: Rome's osteria first; progress.md → Thickening place) */
  menu?: string[];
  /** Where the place picture's blank board is, as fractions of the square
   *  feed picture: the app writes the menu on it (Osteria da Nino) */
  menuBoard?: { x: number; y: number; width: number; height: number };
  /** Pictures the conversation can cut away to while the person talks about
   *  them (a dish, the room); one per dish on the menu. Made ahead, Josh
   *  approves each prompt and each picture */
  pictures?: { id: string; shows: string; imagePrompt: string }[];
}

export type Gender = 'f' | 'm';

export interface CityCharacter {
  id: string;
  name: string;
  gender: Gender;
  age: number;
  role: string;
  placeId: string;
  personality: string[];
  portraitPrompt: string;
  /** Why they're at the place and what they do there, one line to them
   *  ("You work the counter here between lectures"). Without it a person who
   *  doesn't serve anyone gets an invented job (Josh, 2026-10-27: a student
   *  sold him pizza, a woman in a square made him coffee) */
  here?: string;
  /** Their ElevenLabs voice, assigned once per city so neighbours differ and
   *  stored so it never moves (scripts/assign-voices.mts; Josh, 2026-11-07).
   *  Without it the voice is picked from content/<country>/voices.ts */
  voice?: string;
  /** Clergy and sacristans: App Tree tells them their church is a living parish (its Place: church line; Josh,
   *  2026-12-01: churches for these, not for "restorers, etc"; B67's candles) */
  parish?: boolean;
}

export interface CityPantry {
  id: string;
  name: string;
  /** Region or state, shown under the city name in the feed */
  region?: string;
  neighbourhoods: string[];
  places: Place[];
  characters?: CityCharacter[];
  food: string[];
  customs: string[];
  localTouches: string[];
  seedCharacters?: string[];
  dayTrips?: string[];
  /** Not shown anywhere (kept in the data, tests and memory) */
  hidden?: boolean;
  /** Not on the first screen of the city list: shown after "Mostra altro", and at the station */
  more?: boolean;
}

// Suggestion
export interface Suggestion {
  id: string;
  kind: 'everyday' | 'evening' | 'cambia-aria' | 'lesson';
  placeId: string;
  characterId?: string;
  newCharacterBrief?: string;
  goal?: string[];
  why: string;
  caption: string;
}

// Scene
export interface Scene {
  id: string;
  suggestionId?: string;
  characterId: string;
  setting: {
    place: string;
    timeOfDay: string;
    description: string;
  };
  goal?: string[];
  opening: {
    guide: string;
    fallback: { it: string; en: string };
  };
  recycleWords?: string[];
  agenda?: {
    topic: string;
    wantsToKnow: string[];
    arcLength: number;
  };
}

// Learner Data
export interface LearnerProfile {
  id: string;
  name: string;
  homeTown: string;
  whyHere: string;
  level: Level;
  levelEvidence: string[];
  createdAt: Date;

  settings: {
    showEnglish: boolean;
    slowSpeech: boolean;
    dailyBudget?: number;
  };
}

export interface JourneyState {
  learnerId: string;
  day: number;
  currentCity: string;
  neighbourhood: string;
  daysInCity: number;
  citiesVisited: string[];
  todaySuggestions: Suggestion[];
  completedSceneIds: string[];
}

export interface Relationship {
  learnerId: string;
  characterId: string;
  familiarity: Familiarity;
  lastSeen: Date;

  memory: {
    facts: string[];
    promises: string[];
    topics: string[];
  };
}

export interface Turn {
  who: 'npc' | 'learner';
  transcript: string;
  understood?: string;
  translation?: string;
  /** A character's turn: the answers to say back she offered, as shown (Beginner parts; lib/dialogue/heard.ts) */
  offered?: string[];
  /** A character's turn that answered a learner asking for help (D12): the rest of the visit carries the Help asked note */
  hard?: boolean;
  /** A character's turn that used an idiom from the store (D13): the next turn says what it means */
  idiom?: string;
  /** A character's turn: the words it glossed (Intermediate 13), so a later turn doesn't gloss them again */
  glosses?: { text: string; en: string }[];
}

export interface SceneRun {
  id: string;
  learnerId: string;
  sceneId: string;
  characterId: string;
  day: number;
  startedAt: Date;
  completedAt?: Date;

  transcript: Turn[];
  stepsDone: number[];

  corrections: Array<{
    said: string;
    better: string;
    why: string;
  }>;

  wordsIntroduced: Array<{
    it: string;
    en: string;
  }>;
}

export interface Word {
  learnerId: string;
  it: string;
  en: string;
  firstSeen: Date;
  lastUsed: Date;
  timesUsed: number;
  sceneIds: string[];
}

export interface MagdaMessage {
  id: string;
  learnerId: string;
  reason: 'mistakes' | 'next-level' | 'before-hard-situation' | 'weekly';
  text: { it: string; en: string };
  lessonFocus: string;
  createdAt: Date;
  opened: boolean;
}

export interface Mistake {
  learnerId: string;
  pattern: string;
  category: string;
  examples: Array<{
    said: string;
    better: string;
    sceneId: string;
    day: number;
  }>;
  count: number;
  lastSeen: Date;
  resolved: boolean;
}

export interface DiarioEntry {
  learnerId: string;
  day: number;
  date: Date;

  summary: {
    it: string;
    en: string;
  };

  topCorrections: Array<{
    said: string;
    better: string;
    why: string;
    practice: string;
  }>;

  newWords: Array<{
    it: string;
    en: string;
  }>;

  tryTomorrow: string[];

  characterNote?: {
    characterId: string;
    name: string;
    note: string;
  };
}

// API Response Schemas
// M1 uses radically simple output - just Italian and English
export interface TurnOutput {
  /** What the character says, in the language being learned */
  line: string;
  en: string;
  /** Beginner level dialogue (lib/beginner.ts): the turn in parts; `line` is them all, in order */
  parts?: import('@/lib/beginner').Part[];
  /** A one-line Beginner 2 reply (cluster 1): the question that ends it, with its English; the app prints only this of the turn */
  question?: { text: string; en: string };
  /** The last turn: the welcome's (the app shows the button in place of the mic), a lesson's, or an
   *  ordinary conversation's after their goodbye (the app closes the screen after it's said) */
  done?: boolean;
  /** Their last line asked for help or said it's hard (docs/dialogue-plan.md D12): saved on the character's turn */
  hard?: boolean;
  /** The idiom this reply used (D13; lib/idioms.ts): saved on the character's turn */
  idiom?: string;
  /** Intermediate 13: the words of the line the learner couldn't get from English or earlier in the visit, with a short English; the app draws each after its word */
  glosses?: { text: string; en: string }[];
  /** Beginner word chips (hidden switch): up to two words of the line, each as written in it, with its dictionary form and English; the app pops each as the voice reaches it */
  chips?: { text: string; word: string; en: string }[];
  /** The welcome's opening: the answers are buttons to tap, and the mic stays closed */
  tapAnswers?: boolean;
  /** The welcome after the tap: the end button shows beside the mic, so they can go any time */
  canEnd?: boolean;
}
