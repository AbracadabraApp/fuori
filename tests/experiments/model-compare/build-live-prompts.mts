// Builds the real production system prompts (character.md + dialogue.md, level text) for a few Mexican visits and saves them to
// live-prompts.json, for live-prompt-test.mjs. Run: npx tsx tests/experiments/model-compare/build-live-prompts.mts
process.env.COUNTRY = 'es-mx';
import fs from 'node:fs';
const { visits } = await import('../../../content/index');
const { characterForVisit } = await import('../../../lib/characters/for-visit');
const { buildTurnPrompt } = await import('../../../lib/prompts/build-turn-prompt');

// Food sellers at their stalls and shops, one per city where possible: the scripted learner buys something.
const WANT = /quesad|taquer|tamal|panader|churrer|fond|cocinera|dulce|nevera|tortiller/i;
const picked: { cityId: string; placeId: string }[] = [];
const seenCity = new Set<string>();
for (const v of visits as any[]) {
  const sheet = characterForVisit(v.city.id, v.place.id);
  if (!sheet || !WANT.test(sheet.role) || seenCity.has(v.city.id)) continue;
  seenCity.add(v.city.id); picked.push({ cityId: v.city.id, placeId: v.place.id });
  if (picked.length === 4) break;
}
const out: any[] = [];
for (const p of picked) {
  const character = characterForVisit(p.cityId, p.placeId)!;
  for (const level of ['intermediate', 'beginner']) {
    const built = buildTurnPrompt({
      character, transcript: [], learnerLevel: level === 'intermediate' ? 'intermediate' : undefined,
      ...(level === 'beginner' ? { level: 'Beginner: situation, still you' } : {}),
    });
    out.push({ id: `${character.id}-${level}`, who: `${character.name}, ${character.role}, ${character.city}`, level, system: built.system, firstTurn: built.messages[0].content, version: built.version });
  }
}
fs.writeFileSync(new URL('live-prompts.json', import.meta.url).pathname, JSON.stringify(out, null, 2));
console.log(out.map((o) => `${o.id}  (${o.who})`).join('\n'));
console.log('\n--- one system prompt, as sent ---\n' + out[0].system + '\n--- first turn: ' + out[0].firstTurn);
