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
- LiveKit credentials were absent on 2026-10-27; the 2026-10-28 check below supersedes
  that status. Independent expression-provider credentials remain absent.
- Existing source invites/chat/participant records requiring authenticated access
  were not exported through the public application snapshot.
- Owner signup, email verification and institution membership are now verified.
- Supabase Auth Site URL/allowed redirect URLs must match the deployment before
  the owner completes signup. The MCP tools available here do not configure those settings.
- Real device calls, webhooks, model evaluation and institutional load testing remain.

## Frontend release

The main-named Vercel project's release-branch Preview environment is configured
for the destination URL/public key. Production variables remain unchanged while
legacy Auth migration and provider setup are outstanding. Administrators see
classroom service readiness in Settings; the release-notes product page was removed.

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

## Live classroom follow-up (2026-10-28)

- Backend readiness now detects all three LiveKit credentials; expression-provider
  credentials are still missing.
- An isolated synthetic class successfully issued two guest tokens for the same
  LiveKit room. The provider accepted the room-creation credentials. Both guests
  remained pending review and no automatic attendance row was written.
- Added an authenticated, session-scoped, rate-limited `classroom-diagnostics`
  function. It probes only the requested class, returns capability/evidence flags,
  and denies anonymous requests (401); it never returns credentials or other rooms.
- Added pre-join device selection and local camera preview, devices off by default,
  independent camera/microphone permission handling, bounded connection waits,
  accessible media controls and host leave-without-ending.
- Guest credentials now apply only to guest routes; a cached guest token cannot
  silently replace an instructor's authenticated join.
- Fixed Settings diagnostics using POST against the GET-only deployment endpoint.
- Four Chromium permission/preview/cleanup tests passed. A separate live test
  passed with two isolated guests exchanging remote video/audio tracks through
  LiveKit and observing departure. These use synthetic media, not real devices.
  The isolated class/institution were closed/deleted afterward (zero remaining
  matching records), and private temporary guest token files were removed.
- No signed connection events arrived for the test joins. Configure/check the
  LiveKit webhook before using server connection duration as attendance evidence.
- Compatible dependency updates reduced audit findings from 30 (including one
  critical) to 10 (no critical). Remaining upgrades are tracked in the delivery plan.

The production application/backend remain unchanged. See
[NEXT_SESSION_PLAN.md](NEXT_SESSION_PLAN.md) for the complete ordered follow-up.

## Institutional administration release (2026-10-28)

- Applied `20261028064202_institution_administration` and
  `20261028072935_course_and_revocation_guards`; local migration versions match.
- Added scoped role/invitation/roster/course/enrollment/timetable/audit workflows
  and administrator/instructor/learner route guards. New signup has no staff role.
- Consent is required for new biometric writes and private image uploads/reads.
  Withdrawal clears descriptors and queues/removes images with retry support.
  Existing images/data are preserved; retention defaults off and is manual opt-in.
- Added native Gemini and Lovable gateway support to classification/teaching
  suggestions. The live readiness check still reports no usable provider key.
- Hosted verification: all eight new tables have RLS; anonymous SECURITY DEFINER
  execute grants remain zero. Existing eight students and the current 53 sessions
  are preserved; membership count remains one (the owner).
- Local PostgreSQL acceptance covers two institutions/three roles, verified-email
  invitations, escalation denial, last-admin protection, course/record boundaries,
  revocation of old invites, atomic CSV import rollback, consent/storage rules,
  withdrawal and tenant-scoped retention. Browser tests cover role pages,
  institution switching and the exact-session guest join path.
- Privacy deletion and membership-management Edge Functions are deployed and
  authenticate users. Real-provider inference, live media revocation during an
  outage, webhook delivery and institutional load tests are not claimed complete.
- Production remains on the prior backend/application pending legacy Auth/source
  reconciliation. Review and use the updated owner-backend release preview.

## Authentication and main-site publication follow-up (2026-10-29)

The prior production site was confirmed on baseline `14317c5`, explaining why
preview changes did not appear there. Main-site publication is now part of this
release; its final deployment must be verified separately from branch previews.
Production variables are being aligned with the owner-managed backend while the
previous deployment/source backend remain available for rollback.

Added a shared AuthProvider, verified-email route checks, confirmation resend and
callback handling, invitation-preserving redirects, password recovery/update,
neutral recovery messages and 12–128-character new-password UI validation. Hosted
password policy and Auth redirect allowlists still require dashboard verification.
The changes page is removed and its old URL redirects home. Compiled-bundle scan
found zero service-role JWTs and zero Gemini/server-secret key patterns; the public
Supabase publishable key is expected client configuration, not an admin credential.

Current account audit: three verified destination accounts, one institution admin,
no linked learner records. The admin UI now explains and disables the last-admin
demotion/removal and unlinked learner-role choices. Valid role changes continue
through the audited server endpoint, with explicit bearer-session verification.
Architecture and the Gemini key location are documented in BACKEND_ARCHITECTURE.md.

## Verified production publication (2026-10-29)

This entry supersedes earlier statements that production was unchanged.
PR #1 was merged to `main` as `8d4686644ccc026a95498b74aad03af88548c01b`.
Both connected Vercel production projects deployed successfully using the owner's
Supabase project. Main-branch application/browser, database and function checks pass.

Live Chromium/HTTP checks on `https://insightful-classroom-ac165fc4.vercel.app`:

- Application and new sign-in page load successfully; password recovery is visible.
- The compiled application points at `bloeocknznzuqzbaocdd`.
- `/release-notes` returns HTTP 308 to `/`; the changes-page component is absent.
- Browser bundle scan found zero service-role JWTs and no provider/server-key patterns.

Current backend readiness: database and LiveKit configured; expression provider
not configured. The owner must save `GEMINI_API_KEY` (or a usable gateway key) in
Supabase Edge Function secrets. Hosted email callback/reset redirect allowlists
still require dashboard verification as documented in BACKEND_ARCHITECTURE.md.

The Supabase MCP management login currently fails OAuth refresh. This blocked only
the latest optional role-endpoint diagnostic change (explicit token argument and
clearer expired-session text); the existing deployed endpoint still verifies its
custom Authorization header through Supabase Auth. Current frontend role constraints
and database protections are deployed. Renew MCP access before further backend
deployments. Legacy Auth/password export remains separate; the old source backend
and recorded rollback deployment were preserved, not deleted.

## Session-creation investigation (2026-10-30)

Existing local migration/isolation/administration tests still pass, including
session inserts. Live management inspection was blocked by expired MCP OAuth;
the reconnection callback timed out. No database policy or data was changed.

Frontend hardening now explicitly sends the current account's `created_by` and
selected `institution_id`, validates name/scope, retains form values on failure,
renders database errors inside the dialog and catches rejected mutation promises.
The regression covers a denied insert followed by a successful retry with correct
ownership and no unhandled browser error. Seventeen unit tests, the focused
Chromium regression, TypeScript, lint (zero errors) and the production build pass.
This is not a claim that the user's live database root cause was reproduced.
Renew management access and inspect the exact returned error if creation still fails.

Gemini free-tier instructions and institutional data/age limitations are recorded
in GEMINI_FREE_TIER_SETUP.md; do not use unpaid inference for identifiable learners.

See [OWNER_SETUP.md](OWNER_SETUP.md) for the remaining owner signup and provider setup.
