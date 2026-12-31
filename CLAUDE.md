# Fuori

The Fuori and Afuera apps: a native SwiftUI iPhone app in `ios/` (iOS 26, bundle `com.joshp100.fuori`) and the Next.js 16 server in `app/v1/*` and `lib/` that backs it, with Postgres through `pg`. One codebase runs as two Railway services: **Fuori** (`COUNTRY=it`) and **Afuera** (`COUNTRY=es-mx`).

## What decides
- The code, prompts and tests on `main`, and what Josh says in this session, are the design. Everything else written down is history: `docs/`, `progress.md`, changelogs, old test reports, memory notes, and any comment or note that quotes Josh with a date.
- Never use history to argue against what he asks for, to call something decided or ruled out, or to walk back what production does. If an old note seems to conflict with a request, do what he asks; you may mention the note once, as a question.
- `docs/archive/`, `docs/ideas/` and `docs/research/` are blocked from reading here (`.claude/settings.json`). Don't get round that with shell commands; if you think you need something from them, ask Josh.

## Commands
- Install: `npm ci`. Dev: `npm run dev`; Mexico: `COUNTRY=es-mx npm run dev`. Check `curl http://localhost:3000/healthz` (the web UI returns 404). Build: `npm run build`; serve the build: `npm run start`.
- Type check: `npx next typegen && npx tsc --noEmit`. A fresh clone needs `typegen` first for generated types such as `LayoutProps`.
- Lint: `npm run lint`; specific files: `npm run lint -- lib/rate-limit.ts`. There are existing errors, mostly in `tests/`; fix only those in files you change.
- Tests: the `test:*` scripts in `package.json`, each a standalone script; no single runner. Run one with `npm run test:language`; check Mexico with `COUNTRY=es-mx npm run test:language`. Some already run both countries automatically.
  - By name: repo-wide and content (`test:language`, `test:prompt`, `test:models`, `test:names`, `test:pack`), turns and dialogue (`test:dialogue`, `test:live-prompt`, `test:live-session`, `test:beginner-2`, `test:scaffold`), levels (`test:level-*`, `test:level-up`), memory, records and learning (`test:live-memory`, `test:memory`, `test:learn-*`, `test:magda`), voice (`test:transcribe`, `test:recording`, `test:voices`). `package.json` has the full list.
  - Can call paid APIs (see Gotchas): `test:conversations`, `test:replay`, `test:app-tree`, `test:level`, `test:learner-level`, `test:onboarding`
- Local database: `createdb fuori_test && DATABASE_URL=postgresql://localhost/fuori_test node scripts/db-migrate.mjs`, then prefix DB tests the same way, e.g. `DATABASE_URL=postgresql://localhost/fuori_test npm run test:memory`. Without `DATABASE_URL`, several tests skip their database part.
- iOS (macOS; needs XcodeGen and xcbeautify): `cd ios && make build`, `cd ios && make test` (FuoriKit plus Xcode scheme tests). Package only: `cd ios/FuoriKit && swift test`; one Swift test suite: `cd ios/FuoriKit && swift test --filter ContentTests`. `make project` regenerates the git-ignored Xcode project from `ios/project.yml`; edit `project.yml`, never the project. CI: `.github/workflows/ios.yml`.
- iOS simulator server (only when Josh asks for the simulator): `npm run dev:sim -- it beginner` (or `es-mx`; port 3100, local test DB), then launch with `-FuoriServer http://localhost:3100`. It kills any existing server on that port. `make archive`, `make export`, and `make upload` (TestFlight) are release actions.
- Smoke (paid, uses the live servers by default): `npm run smoke:live` and `COUNTRY=es-mx npm run smoke:live`. Local server: `npm run smoke:live -- --url=http://localhost:3000 --keep`. After dialogue releases: `node scripts/walk-live.mjs`, also with `COUNTRY=es-mx`. `npm run measure:turn` and `npm run bench` also play conversations against the live servers.
- Deploy: `main` does not deploy. `npm run release` (from the Railway-linked `~/fuori`) moves `live` to `main`, waits for both services, and runs the smoke test in both countries. It releases everything on `main`. Manual wait: `npm run deploy:wait`. Railway skips `ios/`, `docs/`, `design/`, `sketches/`, `tests/`, `.github/`, and top-level `.md`. Logs: `railway logs --service Fuori` or `railway logs --service Afuera`.

## Code map
- Country switch: `COUNTRY` (`it` or `es-mx`) is read in `content/index.ts` and baked into `NEXT_PUBLIC_COUNTRY` at build time, so changing country requires a rebuild. Code imports `@/content`, never `content/it/…` or `content/es-mx/…`.
- `proxy.ts` returns 404 for the old website: only `/v1`, `/api/admin`, `/healthz`, `/privacy` and `/support` answer. The old web UI in `app/` is unused.
- After a visit: memory (`lib/remember.ts`), a numbers-only record (`lib/conversation-record.ts`), a Learn card or review (`lib/learn-card-writer.ts`, `lib/learn-review.ts`) and the level-up check (`lib/level-up.ts`). The end route and `app/v1/live/transcript/route.ts` run the same steps.
- A Live visit's Gemini token locks the prompt, voice and `end_visit` at mint time (`/v1/live`); changing any of them needs a new token.
- Docs: `docs/state-machines.md` before and when changing a state machine. `README.md`, `tests/README.md`, and some of `docs/` are partly stale; `docs/archive/` and `progress.md` are history.

## Conventions
- Nothing language- or country-specific in `app/`, `lib/` or prompt templates: language and country names, locale codes and bare `'it'`/`'es'`/`'es-mx'` strings fail `test:language`. Language names, speech codes, voices, UI words and prompt examples live in `content/<country>/language.ts`; prompts use `{language}`. Swift is scanned too, and every screen is checked in both countries.
- Use `cities` or `visits` from `@/content`, not `allCities`, which includes hidden content.
- Prompts are markdown in `content/<country>/prompts/`. When changing one, bump its `version` and add an entry to `content/<country>/prompts/changelog/`; check the other country's equivalent. `test:prompt` enforces this.
- All Claude calls go through `lib/claude.ts`; model IDs live only there (`test:models`); every call must log usage (`test:claude-usage-log`).
- API routes use `withLearner`, `apiJson`, and `apiError` from `lib/api.ts`. Shipped error codes are permanent: add new ones, never rename. Keep helpers framework-neutral (standard `Request`/`Response`).
- Don't hide failures in fire-and-forget `.catch()`; call server code directly, not over HTTP to this app. No placeholder TODOs, demo IDs, or localhost URLs in shipped code.
- iOS: follow `docs/13-ios-conventions.md`. Colors and sizes come only from `design/tokens.json` (`npm run tokens` to regenerate, `npm run test:tokens` to check); use Dynamic Type text styles; every way of leaving a screen saves through the single leave function; text contrast is at least 4.5:1; words in the learned language come from `/v1/content`, never from Swift. Show Josh a mockup or one screenshot before building out a changed screen. Don't use the simulator routinely; every Swift change must build.
- Before using Next APIs, read `node_modules/next/dist/docs/`; `AGENTS.md` is generated by `next dev` and should be kept.

## Gotchas
- Which engine plays a turn is `DEFAULT_ENGINE` in `lib/app-tree.ts` or the `x-fuori-engine` header (`tree`, `tree:<name>`, `open`, `open:<level>`, `production`), read in `app/v1/turn/route.ts`; a Live visit goes through `/v1/live` instead. Check before debugging a turn. `runBeginnerTurn` in `lib/beginner.ts` plays only the welcome and lessons, not an ordinary Beginner visit.
- Paid APIs: Anthropic, Groq, ElevenLabs, Gemini, and xAI (image generation scripts). Ordinary tests should use fakes instead of calling them. `npm run test:conversations`, `npm run test:replay`, and `npm run test:app-tree -- --live` call real models; `test:level`, `test:learner-level`, and `test:onboarding` also call Claude whenever a key is available. Ask before running paid tests; use `--dry` where supported. For free runs of those level/onboarding checks, pass an empty key, e.g. `ANTHROPIC_API_KEY= npm run test:level`.
- Secrets and config, local `.env.local` and Railway variables: `DATABASE_URL`, `COUNTRY`, `ANTHROPIC_API_KEY`, `GROQ_API_KEY`, `ELEVENLABS_API_KEY`, `GEMINI_API_KEY`, `XAI_API_KEY`, `TMDB_API_KEY`, `ADMIN_KEY`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL`, `MIN_APP_VERSION`, `STUDIO_LEARNERS` (learner ids allowed to use the app's Studio; unset means nobody). Keys stay on the server; the iPhone app never holds them.
- Both Railway services share one Postgres database. Schema changes affect both countries. Schema lives in `scripts/db-migrate.mjs`, `migrations/`, and lazy `CREATE TABLE IF NOT EXISTS` in some `lib/` files; apply migrations before releasing code that needs them.
- Anonymous device identity: `POST /v1/auth/device` issues a bearer token kept in the iPhone Keychain; the database stores only its SHA-256 hash (`lib/auth.ts`). Never store or log raw tokens.
- `lib/rate-limit.ts` is an in-memory fixed-window limiter, per process; `lib/app-tree.ts` also keeps visits in memory. This assumes one Railway instance per service; scaling up needs shared state. Daily spending limits are separate (`lib/budget.ts`).
- The default smoke test creates a production learner and deletes it afterward through `railway ssh`.
- Starting the server with `DATABASE_URL` set runs the idle-conversation sweep against that database. Never point local dev or tests at production.
- Image masters live in Cloudflare R2, not git (`scripts/image-masters.mjs`). `npm run images` generates paid images; `npm run images:upload` writes to R2.
- `next-env.d.ts` and `*.tsbuildinfo` change on their own; leave them out of feature commits. This repo is public: never commit the git-ignored replay data or experiment output, which contains Josh's real conversations.

## Working preferences
- Start a session with `git pull --rebase origin main`. Other sessions work in this repo concurrently: use a separate worktree (`git worktree add ../fuori-<topic> -b <topic>`), and never stash, clean, reset, or overwrite files you didn't create.
- Remove your worktree when the topic ends, after committing and pushing. Its git-ignored files (images, test outputs) are deleted with it, so copy anything you need first and check the copied count before deleting.
- Josh's todo list is at the top of `progress.md`; keep it current and show it when he asks.
- Ask Josh before removing any existing functionality, including tests and recorded data.
- Ask Josh before any production or deploy action: `npm run release`, pushing to `live`, production migrations, Railway changes, TestFlight uploads, or installing on his iPhone (a yes each time). Running `smoke:live` before calling work done is part of done (below), not a release. Releases happen only alongside a new phone or TestFlight build, or when Josh says "release".
- Run the relevant tests, in both countries where applicable, and the type check before calling work done. Add a test for each bug fix, and don't weaken existing tests to pass. Say what was actually run; if it wasn't run end to end, mark it "not verified".
- Done means used: run it end to end the way a learner would, and test the connection, not just the parts (the place finds its character, ending a conversation stores what it should, the screen calls a route that exists). Before reusing a column, field, id or file, search for what already uses it.
- End a session by committing and pushing to `main` (from a worktree: `git push origin <branch>:main`, then `git pull --rebase origin main` in `~/fuori`) and update `progress.md`. Never leave work unpushed overnight. Before changing a shared file (`docs/prompt-trials.md`, `progress.md`, a prompt file), tell the other laptop session (ListAgents, SendMessage). Don't wait on a deploy you didn't release.
- Write commit messages that say what changed, why, and what prompted it. Never commit secrets, `.env*` files, or tokens.
- Bugs go in `docs/bugs.md` (reference the B-number in the fix). Update `progress.md` at the end of each session: done, open issues, next steps.
