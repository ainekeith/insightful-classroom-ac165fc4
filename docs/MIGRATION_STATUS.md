# Owner-managed backend deployment status

Destination: `bloeocknznzuqzbaocdd`. Source: `qtarjyzfbsnlonyjgyxh`.
Recorded on 2026-10-27. The source was read only and remains unchanged.

## Deployed and verified

- Fresh institutional baseline: migration `20261027120640`.
- Explicit hosted function privileges: migration `20261027121533`.
- Verified-email institution ownership: migration `20261027122941`.
- Application Edge Functions, plus a public capability-only deployment-status endpoint.
- 18 initial application tables had RLS enabled; the ownership-claims table added
  afterward also has RLS and service-only access.
- Private `face-images` bucket; a public object request is denied.
- Anonymous browser access sees zero students despite imported records existing.
- Anonymous and authenticated browser roles cannot execute server-only class-close
  and analysis-budget routines. Anonymous SECURITY DEFINER execute grants are zero.
- Email autoconfirm is disabled, as required for the ownership-claim workflow.

## Historical application snapshot

| Dataset | Copied records |
| --- | ---: |
| Students | 8 |
| Classrooms | 3 |
| Sessions | 52 |
| Attendance | 95 |
| Emotion observations | 1,713 |
| Face-image objects | 13 |

Original UUIDs, timestamps and application fields are preserved. Images were
downloaded from destination storage and checksum-verified against the backup.
Every original application field was compared in 13 batches; all reported zero mismatches.
Backups, source exports, transfer credentials and receipts are excluded from Git.
This is an application-API snapshot, not a transactionally frozen source database
backup. Reconcile any source writes again before production cutover.

Imported rows belong to a private institution without browser memberships until
the designated owner signs up and verifies the reserved email. The ownership
claim is server-provisioned; ordinary users cannot create or edit claims, and
claiming an institution does not assign a global platform-admin role.

## Not completed

- Legacy Auth users/password hashes were not accessible through the public app
  configuration and have not been exported or restored. The existing source
  login continues to work on the unchanged source. Do not claim password migration.
- LiveKit credentials and the independent AI provider credentials are absent.
- Existing source invites/chat/participant records requiring authenticated access
  were not exported through the public application snapshot.
- Owner signup, email verification and institution membership are now verified.
- Supabase Auth Site URL/allowed redirect URLs must match the deployment before
  the owner completes signup. The MCP tools available here do not configure those settings.
- Real device calls, webhooks, model evaluation and institutional load testing remain.

## Frontend release

The main-named Vercel project's release-branch Preview environment is configured
for the destination URL/public key. Production variables remain unchanged while
legacy Auth migration and provider setup are outstanding. The `/release-notes`
page reports the actual deployment's backend and capability flags.

The one-time storage importer was replaced with an HTTP 410 tombstone immediately
after successful verification. Its deployed code no longer has import operations.

## Guest join repair (2026-10-27)

The main-named Vercel project had Vercel Authentication enabled for all domains
except custom domains, including its `vercel.app` addresses. Removed that hosting
gate for this classroom project. Anonymous HTTP checks now return the application
shell (200) on both production and the release-preview `/join/:code` path, without
a Vercel login page. This makes this project's preview deployments public too;
application authentication, invite validation and Supabase RLS still apply.

The release allows invited visitors to choose guest access even when signed in,
displays backend non-2xx errors, and prevents repeated join attempts when the
class is inactive or video configuration is missing. Availability can be checked
again without reopening the link. Settings shows the actual service readiness.
No real video call or expression inference is claimed: provider secrets remain
absent, and production still runs the older application release.

See [OWNER_SETUP.md](OWNER_SETUP.md) for the remaining owner signup and provider setup.
