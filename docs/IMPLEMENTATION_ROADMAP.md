# SCASED institutional platform roadmap

This file tracks the complete scope agreed in the project review. An unchecked
item is unfinished; adding a schema or a button does not complete its workflow.
Changes are local until reviewed, deployed and verified against real services.
See [MIGRATION_STATUS.md](MIGRATION_STATUS.md) for the backend operations now
deployed and tested; local implementation alone is not the deployment status.

## 1. Ownership and institutional foundation
- [ ] Transfer to the owner's Supabase project; preserve required Auth users, data and files.
- [ ] Reconcile source database drift and migration history before applying new migrations.
- [ ] Institutional onboarding, departments, courses, offerings, enrollments and timetables.
- [ ] Multi-institution selection and persistent instructor processing preferences.
- [x] Per-account institution selection with role-specific routes and cache isolation.
- [ ] Enforce tenant and course boundaries in RLS, functions, storage and reports.
- [x] Scoped administrators/instructors/students; remove automatic instructor assignment and prevent signup self-provisioning.
- [ ] Private biometrics, signed image access, consent, retention and deletion workflows.
- [ ] Auditable membership changes and attendance corrections.
- [x] Verified-email membership invitations, atomic CSV roster import and audited role changes/revocation.
- [x] Courses, scoped enrollments and individual class timetable entries.
- [x] Biometric opt-in, consent-enforced enrollment/private storage, withdrawal and retryable image deletion.
- [x] Explicitly enabled, manually applied observation retention; automated scheduling remains pending.

## 2. Reliable live classroom
- [ ] Verify remote microphone/screen audio, camera and screen video on real devices.
- [ ] Device selection, pre-join preview, speaker/grid views and mobile accessibility.
- [ ] Stable participant IDs, reconnect UI, cancellation and resource cleanup.
- [ ] Session-scoped tokens, revocable invites, email restrictions and admission rules.
- [ ] Waiting room, co-hosts, mute/remove, room locking and ending for everyone.
- [ ] Guest participation and guest chat under explicit institutional policy.
- [ ] Raise hands, reactions, polls, quizzes and Q&A.
- [ ] Whiteboard, presentation upload/annotations, shared notes and breakout rooms.
- [ ] Actual recording/egress, private playback, permissions and retention.
- [ ] Captions, keyboard access, accessible controls and lesson materials.

## 3. Model-based attendance (primary objective)
- [ ] Bind authenticated student to a course enrollment before recognition.
- [ ] Store multiple reference descriptors using the same representation as recognition.
- [ ] Quality checks: one face, sufficient size/light, pose and usable frames.
- [ ] Repeated matches, calibrated thresholds and evaluated anti-spoofing/liveness.
- [ ] Online camera verification with server-controlled acceptance of evidence.
- [ ] Signed LiveKit join/leave/reconnect events; idempotent event ingestion.
- [ ] Duration calculation and institution-specific present/late/partial rules.
- [ ] Separate connection evidence, identity evidence and final attendance decision.
- [ ] Instructor review, manual alternative and auditable corrections.
- [ ] Evaluate false acceptance/rejection, look-alikes, shared devices and impersonation.

## 4. Expression/learning-state classification (primary objective)
- [ ] Explicit opt-in, separate from attendance and camera permission.
- [ ] Link samples to the correct student and exclude instructor samples.
- [ ] Usable face crop; uncertain/no-face/multiple-face and low-confidence handling.
- [ ] Temporal smoothing and measured sampling policy; no fabricated default labels.
- [ ] Private instructor-facing results, stale-state expiry and coverage reporting.
- [ ] Independent AI credentials/provider configuration, timeouts and bounded backoff.
- [ ] Persist accepted samples on the server, with request IDs and model versions.
- [ ] Server rate limits, per-institution quotas and cost monitoring.
- [ ] Evaluate current vision model against a representative labeled dataset and alternatives.
- [ ] Report per-class precision/recall, confusion matrix and performance across conditions.
- [ ] Evaluate teacher usefulness; never use predicted emotion to determine grades/attendance.

## 5. Analytics and scaling
- [ ] Paginate operational records; use server aggregates for full-history reports.
- [ ] Incremental realtime updates and bounded client caches.
- [ ] Learner/time-weighted summaries with confidence and observation coverage.
- [ ] Enrollment-specific denominators; isolate instructor and unknown observations.
- [ ] Database indexes aligned with tenant/session/time queries and retention jobs.
- [ ] Load tests for simultaneous joins, concurrent institutions and long classes.
- [ ] TURN/network checks, capacity planning and region placement for LiveKit.
- [ ] Queue expensive jobs, retry safely, deduplicate writes and apply backpressure.
- [ ] Metrics: connection success, reconnects, AI latency/errors, dropped samples, query latency and cost.
- [ ] Backups with restore drills, incident procedures and staged deployments.

## 6. Institutional integrations and evidence
- [ ] LMS integration (e.g. LTI), institutional SSO and roster import/synchronization.
- [ ] Authorized institutional reporting/export and learner record access.
- [ ] End-to-end tests: enrollment → invite → class → recognition → review → report.
- [ ] Test camera denial, poor lighting, weak networks, expired links and service outages.
- [ ] Publish measured comparison with Zoom/Meet/BigBlueButton; avoid unproven superiority claims.

## Delivery gates
1. **Foundation:** migration rehearsed, tenant isolation tests pass, no public biometrics.
2. **Classroom:** multi-device call/reconnect/end-for-all tests pass.
3. **Attendance:** evaluated identity verification plus server duration evidence.
4. **Classification:** validated predictions with uncertainty, consent and coverage.
5. **Institutional pilot:** representative concurrent classes, observed costs, restore drill.
6. **Feature expansion:** collaboration/recording/LMS/SSO, each with end-to-end acceptance.

Scaling starts with tenant-scoped data and bounded work. It is demonstrated by
load-test results, not by the choice of React, Supabase or LiveKit alone.

## First increment: implemented locally

These implementation items do not imply all delivery gates above have passed.

- Institutional creation/membership schema and Settings onboarding; unassigned
  legacy data is quarantined for trusted migration mapping.
- Tenant-scoped policies, immutable tenant relationships, private enrollment
  bucket, session membership and removal of signup instructor grants.
- Authorized session tokens, stable account identities, shared-room uniqueness,
  active-session checks, invite revocation support, and pending guest review.
- End-class function closes database access and deletes the actual LiveKit room.
- Signed LiveKit webhook ingestion stores deduplicated connection evidence and
  removes participants attempting to rejoin ended classes. Webhook delivery and
  disabling room auto-creation must be configured/tested in the deployment.
- Remote audio attachment/autoplay recovery, video track lifecycle fixes,
  reconnect display, cancellation cleanup, and listener cleanup.
- Online opt-in, face crops, confidence validation, uncertainty, stale-result
  expiry, instructor-only database-backed overlays and teacher sample exclusion.
- Configurable independent AI provider, request deadlines, bounded client
  backoff, shared database rate limits, server attribution/persistence and
  unique sample request IDs. Temporal smoothing and evaluation remain unfinished.
- Atomic instructor attendance review with one audit entry per resolution.
- Bounded recent emotion/chat feeds, server full-session emotion aggregates,
  and clearing cached data when the authenticated account changes.
- Route-level lazy loading keeps enrollment/recognition and reporting modules
  out of the initial dashboard bundle until those pages are opened.
- Fixed enrollment descriptor representation for new enrollments; old references
  require validation/re-enrollment.
- Migration preflight/runbook, environment examples, build/type/lint checks,
  unit tests, migration replay/isolation assertions, and GitHub CI workflow.
- Fresh owner-managed backend schema/functions, preserved application history
  and checksum-verified private images; legacy Auth/password migration remains.
- Hosted-default function-grant hardening and verified-email ownership claims.
- Guest access repair: removed the classroom project's Vercel login gate;
  invite holders can choose guest access while signed in; non-2xx join errors
  remain visible; inactive/unconfigured classes offer an availability recheck.
- Settings reports backend/video/expression service readiness. The verified owner
  now has institution membership. LiveKit credentials/token creation are verified;
  expression-provider configuration and full real-device acceptance remain pending.
- Pre-join device selection/local preview with devices off by default, independent
  permission handling and preview cleanup; four Chromium regression checks pass.
- Session-scoped LiveKit diagnostics, guest-route credential isolation, accessible
  media controls, host leave-without-ending and responsive participant/chat panels.
- Compatible dependency security fixes; remaining dependency migrations are listed
  in [NEXT_SESSION_PLAN.md](NEXT_SESSION_PLAN.md), alongside every delivery stage.

Still required before production: hosted Supabase integration, real multi-device
calls, complete online biometric attendance/liveness and connection evidence,
membership administration, model evaluation, retention/deletion, and load tests.
The full-history analytics pages still need pagination/server reporting beyond
the session emotion summary implemented here.
