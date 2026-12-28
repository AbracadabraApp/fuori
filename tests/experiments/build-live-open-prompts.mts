// The open Beginner prompts as Live gets them (2026-12-28): open-0.md at Level 0 for the same characters open-visits.mts plays, with the
// two parts a voice model can't use left out: the "Respond with JSON" block and the Glosses paragraph (it asks for a JSON list). Nothing
// else is changed. Builds the prompts only (no model call); saves live-open-prompts.json. Run: npx tsx --env-file=.env.local tests/experiments/build-live-open-prompts.mts
process.env.COUNTRY = 'es-mx';
import fs from 'node:fs';
const { visits } = await import('../../content/index');
const { characterForVisit } = await import('../../lib/characters/for-visit');
const { buildTurnPrompt } = await import('../../lib/prompts/build-turn-prompt');
const { openLevelText } = await import('../../lib/app-tree');
const FAMILIES: Record<string, string[]> = {
  selling: ['market stall', 'bakery', 'street-food', 'taquería', 'fonda'],
  social: ['plaza', 'café', 'cantina', 'street'],
  looking: ['museum', 'landmark', 'church'],
  'getting around': ['bus-terminal'],
};
const per = 2;
const all = visits as any[];
const out: any[] = [];
for (const [family, kinds] of Object.entries(FAMILIES)) {
  const pool_ = all.filter((x) => kinds.includes(x.place?.kind) && characterForVisit(x.city.id, x.place.id));
  const step = Math.max(1, Math.floor(pool_.length / per));
  for (let i = 0; i < per && i * step < pool_.length; i++) {
    const v = pool_[i * step];
    const character = characterForVisit(v.city.id, v.place.id)!;
    const b = buildTurnPrompt({ character, transcript: [], promptFile: 'open.md', levelText: openLevelText(0).level, scaffoldingText: openLevelText(0).scaffolding });
    const system = b.system
      .replace(/Your line is printed on their screen[^\n]*\n/, '')
      .replace(/Respond with JSON:\n\{[^\n]*\}\n\n?/, '');
    if (system === b.system || system.includes('Respond with JSON') || system.includes('"glosses"')) throw new Error('could not strip the format blocks for ' + character.id);
    out.push({ id: character.id, family, who: `${character.name}, ${character.role}, ${v.place.name} (${v.place.kind}), ${character.city}`, system, firstTurn: b.messages[0].content });
  }
}
fs.writeFileSync(new URL('live-open-prompts.json', import.meta.url).pathname, JSON.stringify(out, null, 2));
console.log(out.length + ' prompts saved');
console.log('\n--- first system prompt ---\n' + out[0].system + '\n\n--- first message ---\n' + out[0].firstTurn);
