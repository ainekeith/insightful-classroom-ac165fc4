# GitHub → Supabase → Vercel release

## Confirmed topology

- Repository: `ainekeith/insightful-classroom-ac165fc4` (private).
- Current production branch: `main`; baseline `14317c5`.
- Release/review branch: `release/institutional-foundation`.
- Destination backend: `bloeocknznzuqzbaocdd`.
- Vercel currently reports two projects: `insightful-classroom-ac165fc4` and
  `insightful-classroom-ac165fc4-pvyp`. Confirm the canonical production project
  before changing deployment environment settings. Preview each project independently.

## What a push does

GitHub stores code and runs the checked-in quality workflow. Vercel's existing
Git integration can build branch previews and production releases. Supabase's
GitHub integration can create branches and apply migrations/functions when its
branching/deployment options are enabled. It does not transfer records from the
old Lovable-managed backend, and it does not automatically guarantee that Vercel
uses the same Supabase environment.

## Release order

1. Commit and push the review branch; open a PR to `main`. Inspect GitHub checks,
   Vercel preview statuses and any Supabase migration checks before merging.
2. Inspect source and destination. Preserve existing data by default. Follow
   [SUPABASE_MIGRATION.md](SUPABASE_MIGRATION.md) for export/restore, files, migration
   history, tenant mapping and existing biometric-reference validation.
3. In Supabase integration settings, verify working directory `.` and the exact
   production branch. Inspect automatic branching and **Deploy to production**;
   do not assume these are enabled merely because the repository is connected.
4. Deploy pending schema changes and Edge Functions to the intended backend.
   Configure LiveKit and independent AI secrets on Supabase only.
5. Configure signed LiveKit webhooks and disable automatic room creation.
6. Configure the frontend variables below for the correct Vercel environment.
   Use the Supabase preview branch URL/key for isolated preview testing if one
   exists; use the owner's production project for the final production build.
7. Redeploy after environment changes; Vite embeds public variables at build time.
8. Confirm role-specific dashboards, direct navigation to `/join/...`, and Auth redirects.
   Complete real classroom, access-isolation, attendance-review and AI checks.
9. Merge/promote only when the destination is ready. Verify the new production
   commit, project URL and smoke tests. Retain source backups and rollback access.

## Vercel variables

| Variable | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://bloeocknznzuqzbaocdd.supabase.co` for production |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | That project's **publishable/anon** key |
| `VITE_PUBLIC_APP_URL` | Canonical public website origin used in invitations |

Never put service-role keys, database passwords, LiveKit secrets or AI keys in
`VITE_*` variables. A committed `.env` is removed from tracking in this release;
the local file is preserved. Configure Vercel variables explicitly before app testing.

If variables are absent, the deployment shows a setup notice. The product's
release comparison page is removed and its old path redirects home. A successful
frontend build is not a working-backend test.

## Current release status

- Local application build, frontend types, Edge Function types, unit checks and
  isolated PostgreSQL migration/isolation checks passed during development.
- The destination schema/functions and historical application snapshot are now
  deployed; see [MIGRATION_STATUS.md](MIGRATION_STATUS.md) for verified counts,
  remaining Auth/provider setup, and production limitations.
- The main-named project's release-branch Preview variables point at the new
  backend. Production is unchanged while account migration/provider setup is pending.
- Real classroom tests and production promotion are not verified merely by a push.
- CI and deployment URLs must be checked for the actual pushed commit.

Sources:
- https://supabase.com/docs/guides/deployment/branching/github-integration
- https://vercel.com/docs/git
- https://vercel.com/docs/environment-variables
- https://vercel.com/docs/frameworks/frontend/vite

## Main-site publication (2026-10-29)

The previous review-only workflow caused the main website to keep serving commit
`14317c5`. The current release is intended for `main` and both connected production
projects, with public frontend variables pointing at the owner's Supabase project.
Verify the actual merge SHA and main-site bundle after publishing; preview success
alone does not establish production success. Rollback deployment recorded before
cutover: `dpl_5wfmeYLVmiJheYxQFeYGz4SZ7gUg` (its original immutable URL is retained
in the private deployment receipt). The legacy backend is not deleted or modified.

See [BACKEND_ARCHITECTURE.md](BACKEND_ARCHITECTURE.md) for authentication,
authorization boundaries and required hosted Auth redirect configuration. The
three verified accounts already in the destination remain there. Earlier source
Auth accounts/passwords still have not been copied; do not claim password migration.

Publication verified: PR #1 merged as `8d46866`; both production projects are READY.
The canonical main website now serves the owner-managed backend and new auth UI.
`/release-notes` redirects home. See the latest production receipt in
[MIGRATION_STATUS.md](MIGRATION_STATUS.md) for remaining provider/Auth setup.
