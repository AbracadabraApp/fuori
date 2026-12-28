// Culture test prompts (2026-12-28): the live Intermediate 13 prompt (Tree 13's talk), header-only (no here line), three characters. Saved to culture-prompts.json.
process.env.COUNTRY = 'es-mx';
import fs from 'node:fs';
const { visits } = await import('../../../content/index');
const { characterForVisit } = await import('../../../lib/characters/for-visit');
const { buildTurnPrompt } = await import('../../../lib/prompts/build-turn-prompt');
const want = ['chela-chapulines', 'tere-fonda', 'efren-panadero'];
const out: any[] = [];
for (const id of want) {
  const v = (visits as any[]).find((x) => x.characterId === id);
  if (!v) { console.error('no visit for', id); continue; }
  const character = characterForVisit(v.city.id, v.place.id)!;
  const b = buildTurnPrompt({ character, transcript: [], learnerLevel: 'intermediate', promptFile: 'intermediate-13.md' });
  out.push({ id, who: `${character.name}, ${character.role}, ${character.city}`, setting: character.appearance?.setting, system: b.system, firstTurn: b.messages[0].content });
}
fs.writeFileSync(new URL('culture-prompts.json', import.meta.url).pathname, JSON.stringify(out, null, 2));
console.log(out.map((o) => `${o.id} | ${o.who}`).join('\n'));
console.log('\n--- system prompt of the first ---\n' + out[0].system);
