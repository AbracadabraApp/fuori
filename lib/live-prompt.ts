// The system prompt for the open Beginner spoken by Gemini Live (Beginner 0): open.md as the text turns read it, without the JSON reply
// format, with three lines swapped for open-live.md's (how the character hears, the wind-down, the goodbye). Built here so the server's
// Live session and any check read the same text.
import type { CharacterSheet } from '@/lib/types';
import { buildTurnPrompt, type RememberedLearner } from '@/lib/prompts/build-turn-prompt';
import { readPromptFile } from '@/lib/prompts/template';
import { openLevelText } from '@/lib/app-tree';

const SWAPS: { block: string; find: RegExp }[] = [
  { block: 'Length', find: /Speak briefly and take turns\./ },
  { block: 'Heard', find: /They reach you through speech-to-text[^\n]*/ },
  { block: 'Wind-down', find: /The wind-down invites them back[^\n]*/ },
  { block: 'Goodbye', find: /When they say goodbye[^\n]*/ },
];

/** `memory`: what this character remembers of the learner, for open.md's {relationship} line (absent or no visits: a first meeting) */
export function liveSystemPrompt(character: CharacterSheet, level = 0, memory?: RememberedLearner): string {
  const text = openLevelText(level);
  const built = buildTurnPrompt({ character, transcript: [], memory, promptFile: 'open.md', levelText: text.level, scaffoldingText: text.scaffolding });
  let system = built.system.replace(/Respond with JSON:\n\{[^\n]*\}\n\n?/, '');
  const live = readPromptFile('open-live.md');
  for (const s of SWAPS) {
    if (!s.find.test(system)) throw new Error(`live prompt: no line to replace for "${s.block}"`);
    const replacement = live.block(s.block);
    system = system.replace(s.find, () => replacement);
  }
  if (system.includes('Respond with JSON')) throw new Error('live prompt: the JSON reply format is still in it');
  return system;
}
