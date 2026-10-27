# Project working agreement

- This is SCASED, an institutional online-learning platform. Its primary
  objectives are model-based attendance and learning-state classification.
- The owner requires completed changes to be committed and pushed to GitHub.
  Verify the change first; report the commit, branch, checks and deployment state.
- For coordinated database/frontend releases, push to a review branch and open
  a pull request. Keep production working until migrations, environment variables,
  functions and existing-data migration are ready. Never force-push or bypass checks.
- Backend destination: the owner's Supabase project `bloeocknznzuqzbaocdd`.
  Do not assume a dashboard link or GitHub integration grants database access.
- Preserve existing accounts, records and uploaded files unless the owner explicitly
  authorizes otherwise. Database migrations alone do not move those assets.
- Vercel hosts the frontend. Verify which connected project is the production site
  before changing its environment or promoting a deployment.
- Keep passwords, service-role keys, access tokens, environment files and backups
  out of Git and chat. Public configuration examples may be committed.
- Keep `docs/IMPLEMENTATION_ROADMAP.md`, the release comparison and deployment
  runbook accurate. Distinguish implemented code from verified live functionality.
- Active migrations start with the owner-managed baseline. Legacy incremental
  SQL is archived in `supabase/migration-archive`; never replay both streams.
- Keep migration status explicit: application records/images have been copied,
  but old Auth accounts/passwords and provider credentials remain separate work.
