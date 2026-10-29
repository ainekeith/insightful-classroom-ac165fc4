# Move SCASED to your own Supabase project

Destination confirmed by the owner: `bloeocknznzuqzbaocdd`.
API origin: `https://bloeocknznzuqzbaocdd.supabase.co`.
Dashboard: https://supabase.com/dashboard/project/bloeocknznzuqzbaocdd/settings/general

Status: schema and application functions are deployed. Historical application
records and 13 private images have been copied; legacy Auth accounts/passwords
have not been migrated. See [the verified status](MIGRATION_STATUS.md).
Connecting a repository alone does not migrate data or configure Vercel.

The owner-managed migration stream now starts with the fresh-project institutional
baseline. Original incremental SQL is retained in `supabase/migration-archive`.
Do not apply the baseline or restore the legacy DDL over an existing source schema.
Further source imports must be planned against the destination's current schema.

Owning the Supabase project gives you control over database access, migrations,
secrets, backups and plan selection. Supabase/LiveKit/AI provider quotas and costs
still apply; ownership does not remove service limits.

## Required information and access

- Destination project reference and URL: confirmed above.
- Source database/export access, including Auth users if accounts must survive.
- Decide whether existing records and face images must be retained (default: preserve).
- Supabase CLI login locally; database connection credentials in a secure local
  environment, not chat, Git, Vite variables or screenshots.
- Your LiveKit credentials and your own AI endpoint/model credentials.
- Production website address and access to its deployment environment.

## Rehearse before switching

1. Freeze a source snapshot and inventory row counts, policies, functions,
   extensions, Auth providers, redirects and Storage objects. Run
   `scripts/migration-preflight.sql` read-only against the source.
2. Follow the official backup/restore guide below. Preserve Auth UUIDs and
   foreign keys. Schema-only migration files do **not** transfer existing users
   or application data. Export private backups outside Git (`backups/` is ignored).
3. Transfer Storage file bytes separately. A database backup contains metadata,
   not the actual photos/recordings. Verify object counts and checksums. Do not
   publish biometric buckets in the destination.
4. Reconcile migration history and dashboard-only schema changes. Do not apply
   all historical migrations on top of an already-restored schema. Preserve or
   repair migration history using the CLI's documented workflow, then dry-run
   only pending changes. For a deliberately empty project, apply all migrations.
5. Resolve duplicate `live_rooms.session_id` records before the new unique
   constraint. Do not discard participant/chat/recording references implicitly.
6. Apply the institutional migration in staging. It preserves unscoped legacy
   rows but removes their public access. Create the verified institution and
   provision its administrators through trusted operator access. Assign legacy
   students, sessions and classrooms to it; map student `user_id` explicitly and
   populate `session_members`. Do not infer authority from old global roles:
   historical signup assigned everyone instructor automatically.
7. Existing face embeddings were normalized only during enrollment. The new
   enrollment path preserves face-api's descriptor representation. Re-enroll
   students or validate/rebuild their reference descriptors before accepting
   biometric attendance; do not assume old thresholds remain calibrated.
8. Deploy all functions, configure function secrets, Auth URLs/providers/SMTP,
   and LiveKit connectivity. New functions validate authorization themselves;
   preserve the checked-in `verify_jwt` settings when deploying.
9. Set the frontend's public variables from `.env.example` to the destination.
   The service-role key belongs only in server secrets. Configure the published
   app address so invitations never point to a private preview.
   Configure signed LiveKit webhooks to the destination project's
   `/functions/v1/livekit-webhook` endpoint. Disable automatic room creation in
   LiveKit (the token handlers now create authorized rooms explicitly). Otherwise
   old unexpired tokens can recreate a deleted room; the webhook removes those
   participants after admission, which is a fallback rather than a pre-join gate.
10. Regenerate Supabase TypeScript types from the target schema after migration.
    The checked-in types include only the RPC additions used by this increment.

## CLI outline (after authenticated target access exists)

Use the Supabase CLI version approved for the environment and its official
backup/restore procedure for source data. These are target deployment steps,
not a substitute for the data and Storage transfer above:

```powershell
supabase login
supabase link --project-ref bloeocknznzuqzbaocdd
supabase migration list
supabase db push --dry-run
# After staging review, apply pending migrations:
supabase db push
supabase secrets set --env-file supabase/.env.local
supabase functions deploy
supabase gen types typescript --linked
```

Capture generated types into a reviewed file, then replace the checked-in types.
Never use `--include-all` or migration-history repair to bypass unexplained drift.
The local `project_id = "scased"` is a development label, not a remote project link.

## Cutover acceptance

- Row counts and representative historical records match source.
- Existing users can authenticate; UUIDs and institution relationships match.
- Two institutions cannot read/write each other's records or files.
- Students cannot mint host tokens, read biometric records, or write attendance.
- Published invite links work on another device, reject expired/revoked/ended classes.
- Real multi-device audio/video, reconnect and end-for-all work.
- Consented expression analysis uses your provider, attributes samples and fails visibly.
- Enrolled references and attendance review are verified; full online biometric
  attendance remains a separately tracked implementation item.
- Restore a backup into an isolated test project successfully.

Freeze source writes for final synchronization, repeat reconciliation, switch
deployment variables, and monitor. Keep the source snapshot and rollback route
until acceptance. Do not delete the old project during migration.

## Sources

- https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
- https://supabase.com/docs/guides/platform/migrating-within-supabase
- https://supabase.com/docs/guides/platform/backups
- https://docs.livekit.io/frontends/reference/tokens-grants/
- https://docs.livekit.io/intro/basics/rooms-participants-tracks/webhooks-events/

Database tests in `scripts/test-db-*` use a minimal PostgreSQL scaffold. They
verify SQL/RLS behavior, not hosted Supabase Auth/Storage/Realtime integration.
