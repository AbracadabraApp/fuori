// The scientist writes the prompt (2026-11-29, B67). A model outside the jar gets the app, the goal and what went wrong, and writes the prompt; 3 drafts, one call each, nothing else in front of it.
import { writeFileSync } from 'node:fs';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
const out = process.env.OUT!;
const BRIEF = `You're designing the prompt for a language-learning app. Learners are learning about Mexico: its language, and its culture, food, traditions, history and the way people really live. They aren't tourists. Each learner talks with a character in a place, such as a plaza or a church. Each turn the character says a line and ends on a question, and the learner is shown two answers to choose from and say out loud. Beginners climb six levels.

Here is what we've seen. The current prompt keeps characters on the place but asks nearly only closed questions ("Do you like the band music?", "Do you want to hear a song?") and repeats the same offer: "Do you want to hear a song?", then "Do you want to hear that song?", then "Do you want to hear another song?". A prompt that lets the model write the learner's answers too gave open questions, but the talk drifted into invented facts about the learner and away from the place: the learner's answers became "My special food is my grandmother's lasagna", and in the next turn the character treated the A and B answers as the learner's own words ("You copied my question again").

Write the prompt. It's read by the model every turn. Each call it's given the character (name, age, role, the place), the learner's level and the conversation so far, and it replies with the character's next line, then the learner's two answers labeled A and B, in plain text. Keep it short, in plain sentences, and don't rely on lists of words or phrases to ban or require. The model reading it must know it's powering the dialogue in an app. Don't put the examples above into the prompt. Return only the prompt.`;
console.log(`BRIEF:\n${BRIEF}\n`);
await Promise.all([1, 2, 3].map(async (n) => {
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 2000, messages: [{ role: 'user', content: BRIEF }] });
  logUsage('scientist-prompts', res);
  writeFileSync(`${out}-${n}.txt`, replyText(res).trim());
}));
