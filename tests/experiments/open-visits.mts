// Open Beginner dialogue (x-fuori-engine: open, content/es-mx/prompts/open-0.md): plays visits on it with a model as a learner who
// knows no Spanish, to read what the prompt does across the place families (selling, social, looking, getting around). A first look for
// reading, not a test with a verdict (Josh, 2026-12-28). Run: npx tsx --env-file=.env.local tests/experiments/open-visits.mts [perFamily] [turns] [level]
process.env.COUNTRY = 'es-mx';
import fs from 'node:fs';
const { visits } = await import('../../content/index');
const { characterForVisit } = await import('../../lib/characters/for-visit');
const { runTurn } = await import('../../lib/turn');
const { ask, pool } = await import('./common.mjs');
const per = Number(process.argv[2] || 2), turns = Number(process.argv[3] || 8), level = Number(process.argv[4] || 0);
const { openLevelText } = await import('../../lib/app-tree');
const levelLines = openLevelText(level);
const FAMILIES: Record<string, string[]> = {
  selling: ['market stall', 'bakery', 'street-food', 'taquería', 'fonda'],
  social: ['plaza', 'café', 'cantina', 'street'],
  looking: ['museum', 'landmark', 'church'],
  'getting around': ['bus-terminal'],
};
const all = visits as any[];
const picks: { family: string; v: any }[] = [];
for (const [family, kinds] of Object.entries(FAMILIES)) {
  const pool_ = all.filter((x) => kinds.includes(x.place?.kind) && characterForVisit(x.city.id, x.place.id));
  const step = Math.max(1, Math.floor(pool_.length / per));
  for (let i = 0; i < per && i * step < pool_.length; i++) picks.push({ family, v: pool_[i * step] });
}
const LEARNER = `You play an adult who speaks no Spanish and has stopped to talk with a person. Reply in English, one or two short sentences, as a real person would: react to what they said and say what you'd naturally say next. If the conversation has run its course, say goodbye. Reply with only what you say.`;
async function visit(p: { family: string; v: any }) {
  const character = characterForVisit(p.v.city.id, p.v.place.id)!;
  const transcript: any[] = [];
  let said: string | undefined;
  for (let i = 0; i < turns; i++) {
    const r: any = await runTurn({ character, transcript, learnerSaid: said, promptFile: 'open.md', levelText: levelLines.level, scaffoldingText: levelLines.scaffolding, glosses: true, withDone: true });
    if (said !== undefined) transcript.push({ who: 'learner', transcript: said });
    transcript.push({ who: 'npc', transcript: r.line, translation: r.en, glosses: r.glosses });
    if (r.done) break;
    said = (await ask(`Conversation so far:\n${transcript.map((t) => `${t.who === 'npc' ? 'Them' : 'You'}: ${t.transcript}`).join('\n')}\n\nWhat do you say next?`, { system: LEARNER, max: 2000 })).trim();
  }
  return { family: p.family, who: `${character.name}, ${character.role}, ${p.v.place.name} (${p.v.place.kind}), ${character.city}`, transcript };
}
const out = await pool(picks.map((p) => () => visit(p)), 4);
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const dir = new URL('./results/', import.meta.url).pathname;
fs.writeFileSync(`${dir}open-visits-L${level}-${stamp}.json`, JSON.stringify(out, null, 2));
const md = out.map((o: any) => `## ${o.family}: ${o.who}\n\n${o.transcript.map((t: any) => `**${t.who === 'npc' ? 'Character' : 'Learner'}:** ${t.transcript}${t.translation ? `\n*${t.translation}*` : ''}${t.glosses?.length ? `\n_glosses: ${t.glosses.map((g: any) => `${g.text} = ${g.en}`).join('; ')}_` : ''}`).join('\n\n')}`).join('\n\n---\n\n');
fs.writeFileSync(`${dir}open-visits-L${level}-${stamp}.md`, md);
console.log(`${out.length} visits → results/open-visits-L${level}-${stamp}.md`);
