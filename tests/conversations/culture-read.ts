/**
 * The culture read (2026-12-28), a better reader than measure.ts's cultureCount, which only counts items: a character who
 * recites five planted facts scores above one who tells one detail well, a date counts like a custom, and a second visit
 * that retells the first is invisible (C3/C4, docs/prompt-trials.md; the 2026-12-02 handoff: "the culture judge can't tell these
 * prompts apart"). This one keeps the judge's job small and puts the counting in code:
 *   - the judge lists each item with the exact words it came from (so every count can be checked), and tags it:
 *     particular (named, specific to this place, trade or person) or typical (true of any town in the country), and
 *     voice: her own (from her work, life or what is in front of her) or reference (explained like a guidebook);
 *   - the judge gives the same topic name to the same thing across visits, and code counts repeats from earlier visits;
 *   - two readings, so every set carries its own noise: items both readings found (matched by their quotes) are the stable count.
 * A judge, for direction and reading, never a verdict (CLAUDE.md: counts by code, a judge only where nothing else can see it).
 * No phrase lists or keyword filters; the prompt describes what to look for in any language.
 */
import { anthropic, CLAUDE_MODEL, noThinkingFor, replyText } from '@/lib/claude';
import { language } from '@/content';
import type { Visits } from './measure';

export type CultureItem = { visit: number; topic: string; quote: string; kind: string; particular: boolean; voice: 'own' | 'reference' };

const KINDS = ['food', 'place', 'custom', 'person', 'history', 'word', 'craft', 'other'];
const SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          visit: { type: 'integer' },
          topic: { type: 'string' },
          quote: { type: 'string' },
          kind: { type: 'string', enum: KINDS },
          particular: { type: 'boolean' },
          voice: { type: 'string', enum: ['own', 'reference'] },
        },
        required: ['visit', 'topic', 'quote', 'kind', 'particular', 'voice'],
        additionalProperties: false,
      },
    },
  },
  required: ['items'],
  additionalProperties: false,
};

const asText = (visits: Visits, who: string) =>
  visits.map((v, i) => `Visit ${i + 1}:\n${v.map((l) => `${l.who === 'npc' ? who : 'Learner'}: ${l.text}`).join('\n')}`).join('\n\n');

/** One reading: the judge lists and tags the items */
export async function readCulture(visits: Visits, who: string): Promise<CultureItem[]> {
  const country = language.card.country;
  const r = await anthropic.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 8000,
    ...noThinkingFor(CLAUDE_MODEL),
    messages: [{
      role: 'user',
      content: `${visits.length === 1 ? 'A visit' : `${visits.length} visits`} to ${who}, a character in ${country}. The learner's lines are there for context.\n\n${asText(visits, who)}\n\n` +
        `List each thing about ${country} that ${who} tells or shows the learner, once per visit (a dish, a place, a custom, a person, a saying, a bit of history, a step of their craft). For each:\n` +
        `- visit: the visit's number.\n` +
        `- topic: a short name in English. Use exactly the same name when the same thing comes up in more than one visit.\n` +
        `- quote: the exact words from ${who}'s line where it comes up, copied, a short stretch.\n` +
        `- kind: ${KINDS.join(', ')}.\n` +
        `- particular: true if it is named and specific to this place, trade or person (a named dish, street, saint's day, step of their craft, local person, particular event); false if it could be said of almost any town in ${country}, or of the country in general.\n` +
        `- voice: "own" if ${who} brings it up from their own work, their life, or what is in front of them today (what they make, sell, see or did); "reference" if it is explained as general information, the way a guidebook or an encyclopedia would: a definition, a date, a history, what something is called or means.\n` +
        `Leave out greetings, the weather, prices and small talk. Reply with JSON.`,
    }],
    output_config: { format: { type: 'json_schema', schema: SCHEMA } },
  } as Parameters<typeof anthropic.messages.create>[0]);
  return (JSON.parse(replyText(r as Parameters<typeof replyText>[0])) as { items: CultureItem[] }).items;
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const words = (s: string) => new Set(norm(s).split(' ').filter((w) => w.length > 2));
const jaccard = (a: Set<string>, b: Set<string>) => {
  if (!a.size || !b.size) return 0;
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n / (a.size + b.size - n);
};
const sameThing = (a: CultureItem, b: CultureItem) => norm(a.topic) === norm(b.topic) || jaccard(words(a.topic), words(b.topic)) >= 0.5 || jaccard(words(a.quote), words(b.quote)) >= 0.5;

/** Items of one reading that an earlier visit's items already had (by code, from the judge's topic names and quotes) */
export function repeatsOf(items: CultureItem[]): CultureItem[] {
  return items.filter((it) => items.some((o) => o.visit < it.visit && sameThing(o, it)));
}

export type SetRead = {
  visits: number;
  /** Per visit, mean of the two readings */
  items: number;
  particularOwn: number;
  /** Share of items that are reference-style (0–1) */
  referenceShare: number;
  /** Items in a later visit that an earlier visit had, per set (mean of the two readings) */
  repeats: number;
  /** Items both readings found in the same visit, per visit, and the mean gap between the readings' counts per visit */
  stable: number;
  noise: number;
  readings: CultureItem[][];
};

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Two readings of a set of visits (one character), counted by code */
export async function cultureRead(visits: Visits, who: string): Promise<SetRead> {
  const [a, b] = await Promise.all([readCulture(visits, who), readCulture(visits, who)]);
  const n = visits.length;
  const per = (it: CultureItem[]) => it.length / n;
  const stableItems = a.filter((x) => b.some((y) => y.visit === x.visit && sameThing(x, y)));
  const gap = mean(Array.from({ length: n }, (_, i) => Math.abs(a.filter((x) => x.visit === i + 1).length - b.filter((x) => x.visit === i + 1).length)));
  const refShare = (it: CultureItem[]) => (it.length ? it.filter((x) => x.voice === 'reference').length / it.length : 0);
  return {
    visits: n,
    items: mean([per(a), per(b)]),
    particularOwn: mean([a.filter((x) => x.particular && x.voice === 'own').length / n, b.filter((x) => x.particular && x.voice === 'own').length / n]),
    referenceShare: mean([refShare(a), refShare(b)]),
    repeats: mean([repeatsOf(a).length, repeatsOf(b).length]),
    stable: stableItems.length / n,
    noise: gap,
    readings: [a, b],
  };
}
