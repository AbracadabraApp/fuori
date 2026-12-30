# Tour of the code

For an agent new to Fuori. Read this first, then `CLAUDE.md` (the rules) and the docs it points to. This page says where things are and what to trust; it doesn't repeat the rules or the design.

Written 2026-12-22 against `main` at 38fca0f9. Every path below was checked to exist then. If one has moved, fix this page in the same commit.

## What it is

A voice-first game for learning Italy or Mexico, its language and culture. The learner talks out loud to characters Claude plays; the game is a native iPhone app (`ios/`) over one server (`app/`, `lib/`). One codebase, two deployments: **Fuori** (Italy, `COUNTRY=it`) and **Afuera** (Mexico, `COUNTRY=es-mx`). The website is switched off; `proxy.ts` answers only `/v1` (the app), `/api/admin` and `/healthz`.

Judge a change by what the learner hears and learns. Teaching outranks speed and liveliness (`CLAUDE.md`).

## One turn, end to end

Follow this once and most of the repo falls into place.

1. **The phone records** the learner (`ios/FuoriKit/Sources/FuoriAudio/Recorder.swift`); silence of about 2.5 s sends the turn.
2. **`POST /v1/transcribe`** (`app/v1/transcribe/route.ts`) runs Whisper on Groq (`lib/speech/`, providers in `lib/speech/providers/`). The app never holds keys.
3. **`POST /v1/turn`** (`app/v1/turn/route.ts`, the thin route): checks the learner and the budget (`lib/api.ts`, `lib/budget.ts`), reads the `x-fuori-*` headers, picks the engine, and streams the reply.
4. **`takeTurn`** (`lib/conversation/take-turn.ts`) loads what the character remembers (`lib/memory.ts`) and the learner's level, then picks the kind of conversation: Beginner, Intermediate/Advanced, welcome, lesson.
5. **Claude writes the line.** Which code does that depends on the engine:
   - **Tree 13 is the default for Beginners** (`DEFAULT_ENGINE = 'tree:13'` in `lib/app-tree.ts`, Josh 2026-12-10). One streamed call writes a whole visit ahead as a trunk with forks (`writeWholeTree`), and `treeTurn` serves each turn from it. The prompts are `content/<country>/prompts/app-tree-*.md`; `app-tree-13.md` is the default.
   - **Intermediate/Advanced under Tree 13** play `intermediate-13.md` through `runTurn` (`lib/turn.ts`).
   - **Production** is the older engine (`x-fuori-engine: production`): `runTurn` for the line, with the Beginner scaffolding in `lib/beginner-2.ts` and `lib/dialogue/pieces.ts`. The parts engine (`lib/beginner.ts`) plays only the welcome and lessons.
   - Every Claude call goes through `lib/claude.ts`, which also logs usage. Model IDs live only there.
6. **Around the reply:** reply buttons (`lib/replies.ts`, `app/v1/replies`), replies drafted while the learner is silent (`lib/draft-turns.ts`), endings (`lib/dialogue/ending.ts`), the learner's step (`lib/level-up.ts`).
7. **Speech out:** `POST /v1/speak` calls ElevenLabs (`lib/voice/`, early start in `lib/voice/early-voice.ts`). The phone's own voice is the fallback.
8. **The exchange is saved** (`lib/recording.ts`). When a conversation ends, `lib/remember.ts` writes the character's notes and the learning notes, which feed Learn.

## Directory map

| Path | What's there |
|---|---|
| `app/v1/*` | The app's API. Routes are thin: auth, parse, call `lib/`, shape errors (`apiError`). |
| `lib/` | The work. Grouped below. |
| `content/<country>/` | Country packs: `language.ts` (language name, speech codes, UI words), `cities/`, `characters/`, `prompts/`, `levels/`, idioms, lessons, voices. Code imports through `content/index.ts`, never from a country folder. |
| `ios/` | SwiftUI app. Logic in the `FuoriKit` package (`FuoriCore`, `FuoriAudio`, `FuoriNetworking`, `FuoriDesign`, `FuoriFeatures`); `ios/Fuori/` is the thin app target; `project.yml` generates the Xcode project. |
| `migrations/`, `scripts/db-migrate.mjs` | Postgres schema (see Database). |
| `tests/` | One `check-<name>.ts` per `npm run test:<name>`. `tests/experiments/` holds prompt trials. |
| `scripts/` | Smoke, release, benchmarks, image and voice generation, `profile-turns.ts`. |
| `design/` | `tokens.json` (colours, sizes) and design sources. |
| `docs/` | Design and decisions (below). |
| `prototype/index.html` | The original claude.ai demo. Keep it working; don't build on it. |

`lib/` by job:

- **Turn:** `turn.ts`, `app-tree.ts`, `beginner-2.ts`, `beginner.ts`, `shapes.ts`, `idioms.ts`, `dialogue/` (`pieces.ts`, `ending.ts`, `rules.ts`, `heard.ts`, `share.ts`), `prompts/` (prompt builders and output schemas), `characters/`.
- **Memory and records:** `memory.ts`, `remember.ts`, `recording.ts`, `conversation-record.ts`, `visits.ts`.
- **Level and quality:** `level-up.ts`, `level.ts`, `learner-level.ts`, `quality.ts`, `grade.ts`.
- **Learn and Magda:** `learn*.ts`, `tutor.ts`, `lesson*.ts`, `flashcards.ts`, `culture.ts`, `study-file.ts`.
- **Speech:** `speech/` (in), `voice/` (out).
- **Plumbing:** `db.ts`, `api.ts`, `auth.ts`, `budget.ts`, `rate-limit.ts`, `server-log.ts`, `app-log.ts`, `timing.ts`.

## Where do I change X?

| To change… | Open | Also |
|---|---|---|
| What a character says (Intermediate/Advanced) | `content/<country>/prompts/character.md` (production), `intermediate-13.md` (Tree 13) | Bump the file's `version`; add a changelog entry in `prompts/changelog/`; `npm run test:prompt`. Read `docs/prompt-trials.md` first. |
| What a Beginner hears | `app-tree-13.md`, `scaffolding.md`, `lib/dialogue/pieces.ts` (the step settings) | `docs/dialogue-now.md`, `docs/state-machines.md` |
| When a visit ends | `lib/dialogue/ending.ts`, `dialogue.md` (Wind down, Close) | |
| When the learner moves up | `lib/level-up.ts` | `docs/state-machines.md` §1; update it in the same commit |
| Reply buttons | `lib/replies.ts`, `prompts/replies.md` | |
| What characters remember | `lib/remember.ts`, `lib/memory.ts`, `prompts/memory.md` | |
| Magda and lessons | `lib/tutor.ts`, `lib/lesson.ts`, `content/<country>/lessons*.json` | `docs/learn.md`; Magda appears only inside lessons |
| A city, place or character | `content/<country>/cities/<city>.ts` | Never hand-write scenes; `docs/03-journey.md` |
| Language words, voices, speech code | `content/<country>/language.ts`, `voices.ts` | `npm run test:language` fails if code names a language |
| A phone screen | `ios/FuoriKit/Sources/FuoriFeatures/` | `docs/13-ios-conventions.md`; colours and sizes only from `design/tokens.json` |
| The conversation screen | `FuoriFeatures/Conversation/`, model in `ConversationModel.swift` | `docs/bottom-bar.md` |
| A new API route | `app/v1/<name>/route.ts`, helpers in `lib/api.ts` | Error codes are stable once shipped: add, never rename |
| A table or column | `scripts/db-migrate.mjs` or `migrations/` | The migration runs before the code that uses it ships |

## Database

Postgres, through `lib/db.ts` (`DATABASE_URL`). The schema has three sources: the base tables in `scripts/db-migrate.mjs`, numbered files in `migrations/` (only `004-add-review-column.sql` exists), and several tables that create themselves with `CREATE TABLE IF NOT EXISTS` in their own `lib/` file (`app-errors.ts`, `budget.ts`, `conversation-record.ts`, `learn-card-writer.ts`, `say-it-log.ts`). To find a table, grep for its name; there is no single schema file. Locally use `DATABASE_URL=postgresql://localhost/fuori_test`.

## Which documents to trust

- **Source of truth for design:** `README.md` and the numbered `docs/01`–`13` files. `docs/glossary.md` has the terms (Learn, scaffolding, step).
- **How dialogue works:** `docs/dialogue-now.md` says it is checked against the code, **but it is partly behind**: it was last rechecked 2026-11-17 and describes production as the main engine and App Tree as a hidden switch. Since 2026-12-10 Tree 13 is the default. Read it for the Beginner steps, endings and idioms (still accurate as far as I checked), and read `lib/app-tree.ts` and `docs/app-tree-plan.md` for what plays now. Decisions are in `dialogue-model.md`.
- **State machines:** `docs/state-machines.md`. Read before changing a level, step, conversation lifecycle or screen state; update it in the same commit.
- **Newest handoff:** `docs/handoff-2026-12-11.md` (what was done, what's unreleased, what to check). Newer work is in `git log` and the end of `progress.md`.
- **Bugs:** `docs/bugs.md` (B-numbers). Ideas: `docs/ideas/ideas.md`, `docs/ideas/dialogue-ideas.md`.
- **History, not truth:** `docs/archive/`, and `progress.md` (a 3,000-line session log; read the tail, search the rest). "Live" means `git log origin/live` and `/healthz`, not `progress.md`.
- **Prompts:** `docs/prompt-trials.md` lists what has been tried. Check it before writing a new prompt.

## Traps

- **Two engines, one route.** A turn bug may be in the production path or in Tree 13. Check the `engine` field in the reply and the `x-fuori-engine` header before you read code.
- **Three Beginner-looking files.** `lib/beginner.ts` is the parts engine (welcome and lessons only); `lib/beginner-2.ts` is the production Beginner's steps and setups; `lib/app-tree.ts` is the default. The old Beginner was removed on 2026-11-15; `lib/path.ts` is what's left (onboarding's placement).
- **Documented but not built:** Diario (`docs/diario.md`) is only a spec. Check `ios/` before building on a documented feature.
- **Hidden and hidden-by-default.** Settings → touch and hold Version opens the Debug panel (engine picker, ratings). The "hidden" cities and places in `content/it` are not shown to learners; `content/index.ts` warns against listing from them.
- **`next-env.d.ts` and the tsbuildinfo files** change on their own; don't commit them as part of a feature.
- **Next.js here differs from what you know.** `AGENTS.md`: read `node_modules/next/dist/docs/` before touching Next APIs.

## Running and checking

```
npx tsc --noEmit                   # after any TypeScript or content change
npm run lint
npm run test:<name>                # one script per check; package.json lists them
COUNTRY=es-mx npm run test:<name>  # country-aware checks run twice
npm run test:language              # nothing language-specific in code
npm run test:prompt                # prompt versions and changelogs
npm run dev                        # server (web UI off)
npm run smoke:live                 # a scripted learner on the live servers
cd ios && make build | test        # iPhone
npm run profile:turns              # per-turn timing from the logs
railway logs --service Fuori       # or Afuera
```

There is no single test runner. Checks that call Claude load `.env.local`.

## Working here

- `git pull --rebase origin main` first. Work on `main`; run `git worktree add ../fuori-<topic> -b <topic>` when another session is active. Never stash, clean or reset files you didn't create.
- Pushing to `main` deploys nothing. `npm run release` moves `live` to `main`, only for a new phone build or when Josh says "release".
- Never install on Josh's iPhone without his yes each time. Don't use the simulator unless asked.
- "Done" means run end to end the way a learner would, and the commit says what was run. Otherwise it says "not verified".
- Commit messages say what changed, why, and what prompted it.
- Update `progress.md` at the end of a session.

## If you're lost

Start from the route that matches what the learner did (`app/v1/<name>/route.ts`), find the `lib/` function it calls, and grep that function's name in `docs/` for the decision behind it. Ask Josh when the docs disagree with the code; the code is what plays.
