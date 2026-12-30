// One saved Live visit through the real memory and record calls (2026-12-29), against a local test database. Reads, never edits, the visit file.
//   DATABASE_URL=postgres://localhost/fuori_test COUNTRY=es-mx npx tsx --env-file-if-exists=.env.local tests/experiments/live-memory-real.mts [visit index]
import fs from 'node:fs';
import { randomUUID } from 'crypto';
import { cities } from '@/content';
import { characterForPlace } from '@/lib/characters/for-place';
import { addConversationTurn, loadCharacterMemory, startConversation } from '@/lib/memory';
import { markConversationEnded } from '@/lib/recording';
import { rememberConversation } from '@/lib/remember';
import { recordConversation } from '@/lib/conversation-record';
import { liveSystemPrompt } from '@/lib/live-prompt';
import { query } from '@/lib/db';

async function main() {
  const visits = JSON.parse(fs.readFileSync('/private/tmp/claude-501/visits.json', 'utf8'));
  const v = visits[Number(process.argv[2] ?? 0)];
  const city = cities.find((c) => c.places.some((p) => p.id === v.placeId))!;
  const place = city.places.find((p) => p.id === v.placeId)!;
  const person = characterForPlace(city, place)!;
  const learnerId = randomUUID();
  await query('INSERT INTO learners (id) VALUES ($1)', [learnerId]);
  const id = await startConversation(learnerId, person.id, place.id, city.id, 'open-live-2026-12-28h');
  const at = new Date().toISOString();
  for (const l of v.lines) await addConversationTurn(id, learnerId, { who: l.who === 'character' ? 'npc' : 'learner', text: l.text, at });
  await markConversationEnded(id, learnerId);
  console.log('remember:', await rememberConversation(id, learnerId));
  console.log('record:', await recordConversation(id, learnerId));
  const m = await loadCharacterMemory(learnerId, person.id);
  console.log('NOTES:', JSON.stringify(m.notes, null, 1));
  const rec = await query('SELECT learner_turns, words, words_own, english FROM conversation_records WHERE conversation_id = $1', [id]);
  console.log('RECORD:', JSON.stringify(rec.rows[0]));
  console.log('PROMPT LINES:', liveSystemPrompt(person, 0, m).split('\n').filter((l) => /met them|You remember|Don't tell|first time/.test(l)).join('\n'));
  await query('DELETE FROM conversation_records WHERE learner_id = $1', [learnerId]);
  await query('DELETE FROM conversations WHERE learner_id = $1', [learnerId]);
  await query('DELETE FROM character_memories WHERE learner_id = $1', [learnerId]);
  await query('DELETE FROM learners WHERE id = $1', [learnerId]);
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
