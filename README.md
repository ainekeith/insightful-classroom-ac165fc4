# SCASED

Institutional online learning with model-based attendance and visible-expression
classification as its primary research objectives. React/Vite is the frontend,
LiveKit carries classroom media, and Supabase provides Auth, PostgreSQL, Storage,
Realtime and Edge Functions.

This repository is under development. Online biometric verification, liveness,
server-derived attendance duration and full teaching-platform feature parity are
not complete. See [the complete roadmap](docs/IMPLEMENTATION_ROADMAP.md).

## Development

```powershell
npm ci
Copy-Item .env.example .env.local
# Fill in your own Supabase public values and the published website address.
npm run dev
```

The new frontend and functions must be deployed together with the new database
migrations. Existing unscoped records are preserved but hidden by institutional
policies until a trusted operator maps them to the correct institution.

## Own your backend

Follow [the Supabase migration runbook](docs/SUPABASE_MIGRATION.md). Schema migrations
alone do not move accounts, historical records or uploaded files. Configure your
own LiveKit and AI-provider secrets using `supabase/.env.example`; server secrets
must never appear in Vite variables or Git.

Create an institution in Settings after the migrations are applied. Existing
institution membership and student-account mappings currently require trusted
operator provisioning. A newly signed-up account is not an instructor.
For the imported history, the designated owner's verified email has a server-side
ownership claim; it is consumed after successful email verification. Historical
Auth passwords have not been transferred. See [migration status](docs/MIGRATION_STATUS.md).

## Verification

```powershell
npm run lint
npx tsc --noEmit -p tsconfig.app.json
node --test scripts/emotion-validation.test.mjs
node --test scripts/backend-config.test.mjs
npm run build
```

Edge Functions: use Deno to check the changed functions, as listed in
`.github/workflows/quality.yml`. Database tests replay all migrations against an
isolated PostgreSQL 17 test database using a minimal Supabase scaffold. With a
local test server on port 55439, run `scripts/Test-Database.ps1`. Never run the
bootstrap script against a real Supabase project.

SQL assertions cover cross-institution access, anonymous access, learner
privileges, membership revocation, rate limits, aggregate completeness and
idempotent attendance review. They do not test hosted Supabase Auth, Storage
file delivery, Realtime transport, LiveKit connectivity or AI model accuracy.

## Release review and deployment

The product no longer includes a release-notes page. Review changes in GitHub and
check classroom service readiness under Settings as an institution administrator. See
[the release comparison](docs/RELEASE_COMPARISON.md) and
[the GitHub/Supabase/Vercel deployment checklist](docs/DEPLOYMENT.md).

Continue with [the next-session delivery plan](docs/NEXT_SESSION_PLAN.md), which
orders the remaining classroom, attendance, classification and scaling work.
For isolated camera/guest browser checks, run `npx playwright install chromium`
once, then `npm run test:browser`. These use synthetic media and stubbed backend
requests. The existing `playwright.config.ts` remains for opt-in live invite tests.

See [backend authentication and authorization architecture](docs/BACKEND_ARCHITECTURE.md)
for account verification, recovery, institutional roles, privacy and secret boundaries.

[Gemini free-tier setup](docs/GEMINI_FREE_TIER_SETUP.md) covers key creation,
Supabase secret names and the limitations on institutional learner data.
