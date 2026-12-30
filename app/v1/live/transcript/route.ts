/**
 * POST /v1/live/transcript { visitId, cityId, placeId, endedBy, seconds, lines: [{ who, text }] } → { ok: true }
 *
 * Beginner 0 (Josh, 2026-12-28): the phone sends a Live visit's transcript when the visit ends, so it can be read: one `live-visit` JSON
 * line in the server log (`railway logs --service Afuera`), with the voice
 * the character had. The visit is also saved as a conversation and written into the character's memory, as after any visit (2026-12-29: Josh,
 * "should we save transcripts as we always have?"; memory and its follow-ups, Magda's study file and the score, run after the answer, with the
 * conversation record, as the end route does). When the character ended the visit (`end_visit`) and the learner said something, the Beginner card and the
 * review card are started on the transcript, under `visitId` (2026-12-29: "both review & beginner"); the app asks for them at
 * GET /v1/learn/card?conversation=<visitId>, with and without review=1, as it does after any visit.
 */
import { after } from 'next/server';
import { z } from 'zod';
import { liveVoiceFor } from '@/content';
import { apiError, apiJson, withLearner } from '@/lib/api';
import { characterForVisit } from '@/lib/characters/for-visit';
import { startLearnCard } from '@/lib/learn-card-writer';
import { addConversationTurn, startConversation } from '@/lib/memory';
import { readPromptFile } from '@/lib/prompts/template';
import { recordConversation } from '@/lib/conversation-record';
import { rememberConversation } from '@/lib/remember';
import { markConversationEnded } from '@/lib/recording';
import { startReview } from '@/lib/learn-review';
import { logServerError } from '@/lib/server-log';
import type { Turn } from '@/lib/types';

const Body = z.object({
  visitId: z.string().uuid(),
  cityId: z.string(),
  placeId: z.string(),
  endedBy: z.enum(['end_visit', 'left']),
  seconds: z.number().min(0).max(24 * 3600),
  lines: z.array(z.object({ who: z.enum(['character', 'learner']), text: z.string().max(4000) })).max(500),
});

export async function POST(request: Request) {
  return withLearner(request, 'v1 live transcript', async (learnerId) => {
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError('bad_request', 'cityId, placeId, endedBy, seconds and lines are required');
    const character = characterForVisit(body.data.cityId, body.data.placeId);
    console.log(
      JSON.stringify({
        level: 'info',
        kind: 'live-visit',
        learnerId,
        characterId: character?.id,
        character: character?.name,
        voice: character ? liveVoiceFor(character.id, character.gender, character.age, character.role) : undefined,
        placeId: body.data.placeId,
        endedBy: body.data.endedBy,
        seconds: Math.round(body.data.seconds),
        turns: body.data.lines.filter((l) => l.who === 'learner').length,
        lines: body.data.lines,
        at: new Date().toISOString(),
      })
    );
    const transcript: Turn[] = body.data.lines.map((l) => ({ who: l.who === 'character' ? 'npc' : 'learner', transcript: l.text }));
    if (character && body.data.endedBy === 'end_visit' && transcript.some((t) => t.who === 'learner')) {
      const common = { conversationId: body.data.visitId, learnerId, character, cityId: body.data.cityId, transcript, live: true, onError: (err: unknown) => logServerError(request, 'v1 live transcript card', err) };
      startLearnCard({ ...common, placeId: body.data.placeId });
      startReview({ ...common, done: true });
    }
    if (character && transcript.some((t) => t.who === 'learner')) {
      const at = new Date().toISOString();
      const conversationId = await startConversation(learnerId, character.id, body.data.placeId, body.data.cityId, `open-live-${readPromptFile('open-live.md').version}`);
      for (const t of transcript) await addConversationTurn(conversationId, learnerId, { who: t.who, text: t.transcript, at });
      await markConversationEnded(conversationId, learnerId);
      after(() => rememberConversation(conversationId, learnerId));
      after(() => recordConversation(conversationId, learnerId).catch((err) => logServerError(request, 'v1 live transcript record', err)));
    }
    return apiJson({ ok: true });
  });
}
