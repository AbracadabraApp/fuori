/**
 * POST /v1/live/transcript { visitId, cityId, placeId, endedBy, seconds, lines: [{ who, text, at? }], during? } → { ok: true }
 *
 * A Live visit's transcript (Beginner 0, 2026-12-28). It comes two ways. After each of her turns the phone posts what's been said so far
 * with `during: true`, and the server does what /v1/turn does after every turn: offers it to the card writers, which decide for themselves
 * whether this is their moment (startLearnCard the turn before the wind-down, startReview at the learner's 7th line), so the cards are
 * ready at the goodbye as in production (2026-12-29: Josh, "the goal is post dialogue using live is same as production"). Nothing else
 * happens on those posts. When the visit ends the phone posts once without `during`: one `live-visit` JSON line in the server log
 * (`railway logs --service Afuera`) so it can be read, the visit saved as a conversation under the visit's id (the cards, the level up and
 * the row share it) and, after the answer, memory and its follow-ups (Magda's study file, the score) and the conversation record, as the
 * end route does; the card writers are offered the whole transcript once more (a shorter visit's moment is its end). The app asks for the
 * cards at GET /v1/learn/card?conversation=<visitId> and for a level up at /v1/level-up, as after any visit.
 */
import { after } from 'next/server';
import { z } from 'zod';
import { liveVoiceFor } from '@/content';
import { lineTimes } from '@/lib/live-session';
import { apiError, apiJson, withLearner } from '@/lib/api';
import { characterForVisit } from '@/lib/characters/for-visit';
import { startLearnCard } from '@/lib/learn-card-writer';
import { addConversationTurn, getConversation, startConversation } from '@/lib/memory';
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
  lines: z.array(z.object({ who: z.enum(['character', 'learner']), text: z.string().max(4000), at: z.string().datetime({ offset: true }).optional() })).max(500),
  during: z.boolean().optional(),
});

export async function POST(request: Request) {
  return withLearner(request, 'v1 live transcript', async (learnerId) => {
    const body = Body.safeParse(await request.json().catch(() => null));
    if (!body.success) return apiError('bad_request', 'cityId, placeId, endedBy, seconds and lines are required');
    const character = characterForVisit(body.data.cityId, body.data.placeId);
    const transcript: Turn[] = body.data.lines.map((l) => ({ who: l.who === 'character' ? 'npc' : 'learner', transcript: l.text }));
    const said = transcript.some((t) => t.who === 'learner');
    // What /v1/turn does after every turn: the card writers see the transcript and decide whether it's their moment
    const offerCards = (done: boolean) => {
      if (!character || !said) return;
      const common = { conversationId: body.data.visitId, learnerId, character, cityId: body.data.cityId, transcript, onError: (err: unknown) => logServerError(request, 'v1 live transcript card', err) };
      startLearnCard({ ...common, placeId: body.data.placeId });
      startReview({ ...common, done });
    };
    if (body.data.during) {
      offerCards(false);
      return apiJson({ ok: true });
    }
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
        turns: transcript.filter((t) => t.who === 'learner').length,
        lines: body.data.lines,
        at: new Date().toISOString(),
      })
    );
    if (character && said) {
      const conversationId = body.data.visitId;
      // A resend finds its row and doesn't save twice
      if (!(await getConversation(conversationId))) {
        const times = lineTimes(body.data.lines, new Date(), body.data.seconds);
        await startConversation(learnerId, character.id, body.data.placeId, body.data.cityId, `open-live-${readPromptFile('open-live.md').version}`, undefined, conversationId);
        for (const [i, t] of transcript.entries()) await addConversationTurn(conversationId, learnerId, { who: t.who, text: t.transcript, at: times[i] });
        await markConversationEnded(conversationId, learnerId);
        after(() => rememberConversation(conversationId, learnerId));
        after(() => recordConversation(conversationId, learnerId).catch((err) => logServerError(request, 'v1 live transcript record', err)));
      }
      offerCards(body.data.endedBy === 'end_visit');
    }
    return apiJson({ ok: true });
  });
}
