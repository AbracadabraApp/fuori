// The named causes a reading uses (docs/reading-visits.md). A retell or a wince on a reading sheet carries one of these,
// so a run can say what made a visit worth retelling or where a player winced, not only how often. Gathered from the
// 2026-12-02 readings and Josh's play of Tree 11; add a cause here when a reading meets one that fits none of them
// (reading-tally.mts refuses a tag that isn't listed).

/** Why a visit is worth retelling: what the player carries out of it */
export const RETELL: Record<string, string> = {
  named: 'a particular thing of the place, with its name (a dish, a saint\'s day, a street, a person)',
  arrives: 'the thread builds and ends somewhere it didn\'t start',
  did: 'something the player chose or asked changed what the character then did or showed',
  sense: 'a moment the player could see, smell, taste or hear',
  person: 'the character as a person: a story of their own, warmth, a joke',
  said: 'a line the player said that they would want to say again',
};

/** Where a player winces: the turn it happens at and what kind of thing it is */
export const WINCE: Record<string, string> = {
  quiz: 'a question with a right answer to guess, or a reply that grades the answer',
  handover: 'the turn ends on "ask me anything" or "your turn" instead of something to ask about',
  'no-cue': 'the turn ends on a statement that leaves nothing in front of the player to ask about',
  options: 'the answers are listed inside the question, so the player reads half of it back',
  'yes-no': 'a question yes or no answers',
  'see-ask': 'asked what they see, smell, hear or feel in a place they are not looking at: the answer is a guess at the scene',
  'your-life': 'a question about the player\'s own life, or an answer that states a fact about it',
  teacher: 'the character steps out of role to teach ("how do you say…")',
  announced: 'the header said aloud: the weekday, the hour, the month as a fact nobody would state',
  world: 'the world contradicts itself (a market open at night, weather against the hour, a seller who doesn\'t know)',
  lost: 'the turn leans on a reply the player didn\'t hear, or the reply doesn\'t answer what they said',
  broken: 'the visit broke: filler turns, a missing answer or reply',
  'job-talk': 'above step 1, the visit is about how the job is done or the order taken',
  scattered: 'the turn jumps to something unrelated to the one before',
  'too-much': 'more heard in one turn than this step can follow',
  mouthful: 'an answer too long to say at this step',
  same: 'the same thing twice in the visit (a reply, a fact, a question shape six times running)',
  language: 'the language itself is off (the wrong form of address, a wrong word, no English where the step needs it)',
};
