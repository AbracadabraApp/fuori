// A Live visit saved as a conversation and written into memory (2026-12-29): the same calls the transcript route makes, with a fake Claude.
// Needs DATABASE_URL (a local test database); skips without it. COUNTRY=es-mx.
import { randomUUID } from 'crypto';
import { cities } from '@/content';
import { characterForPlace } from '@/lib/characters/for-place';
import { addConversationTurn, loadCharacterMemory, startConversation } from '@/lib/memory';
import { markConversationEnded } from '@/lib/recording';
import { rememberConversation } from '@/lib/remember';
import { liveSystemPrompt } from '@/lib/live-prompt';
import { query } from '@/lib/db';
import type { Judge } from '@/lib/quality';

const fakeJudge: Judge = async () => ({ pronunciationCorrections: 0, correctionsAsked: 0, correctionsUnprompted: 0, garbled: 0, garbledMissed: 0, lost: [], englishUnasked: 0, note: 'None' });

async function main() {
  if (!process.env.DATABASE_URL) { console.log('(database part SKIPPED: set DATABASE_URL to a local test database)'); return; }
  const problems: string[] = [];
  const city = cities.find((c) => c.places.some((p) => characterForPlace(c, p)))!;
  const place = city.places.find((p) => characterForPlace(city, p))!;
  const person = characterForPlace(city, place)!;
  const learnerId = randomUUID();
  await query('INSERT INTO learners (id) VALUES ($1)', [learnerId]);
  const id = await startConversation(learnerId, person.id, place.id, city.id, 'open-live-test');
  const at = new Date().toISOString();
  for (const [who, text] of [['npc', 'Buenos días. What can I get you?'], ['learner', 'A taco please'], ['npc', 'Here you go.'], ['learner', 'Thank you, bye']] as const) await addConversationTurn(id, learnerId, { who, text, at });
  await markConversationEnded(id, learnerId);
  const result = await rememberConversation(id, learnerId, async () => ({ notes: ['ordered a taco'], review: { items: [], mistakes: [] } }) as never, fakeJudge, async () => [], undefined, async () => ({ beginnerKnows: [] }) as never, async () => []);
  if (result !== 'saved') problems.push(`remember returned ${result}`);
  const memory = await loadCharacterMemory(learnerId, person.id);
  if (memory.visits !== 1 || !memory.notes.includes('ordered a taco')) problems.push(`memory not saved: ${JSON.stringify(memory)}`);
  const prompt = liveSystemPrompt(person, 0, memory);
  if (!prompt.includes('You remember: ordered a taco')) problems.push('the saved note did not reach the Live prompt');
  await query('DELETE FROM conversations WHERE learner_id = $1', [learnerId]);
  await query('DELETE FROM character_memories WHERE learner_id = $1', [learnerId]);
  await query('DELETE FROM learners WHERE id = $1', [learnerId]);
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log('live visit saved, remembered and read back into the prompt');
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
