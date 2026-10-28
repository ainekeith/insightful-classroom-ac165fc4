# SCASED delivery plan

Updated 2026-10-28. This is the execution order for the remaining work, including
the next session. The complete feature inventory remains in
[IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md); nothing there is retired
by this plan. Commit verified changes to the release branch and push to GitHub.

## Current state

- Owner-managed Supabase schema, functions, historical application data and
  private image copies are deployed. Owner verification/membership is confirmed.
- Vercel no longer requires a Vercel account to open the main classroom project.
- LiveKit credentials are now detected. Credential presence alone is not proof
  of a successful lesson. Shared-room guest tokens and two-browser synthetic
  video/audio/departure tests passed; signed webhooks and real-device acceptance
  remain pending.
- Expression-provider credentials remain absent. Video can run independently.
- Production still runs the previous application/backend. Do not promote while
  account migration, reconciliation and the acceptance gates remain incomplete.

## 1. Finish a reliable lesson

Verify shared-room guest tokens, two separate browser participants, remote
audio/video, denied permissions, device selection, camera preview cleanup,
screen sharing, reconnecting, guest/member role separation, leaving and host
end-for-everyone. Configure the signed LiveKit webhook and check stored events.
Use isolated test records and clean up only those exact records afterward.

Acceptance: an instructor and a learner can complete a lesson on real devices;
an ended/revoked class cannot be rejoined; signed join/leave evidence is present.
Automated fake-media tests supplement this check, not replace real devices or
weak-network testing. Compare deployment health with the authenticated classroom
connection check; never expose keys or other rooms in diagnostics.

## 2. Deliver model-based online attendance

Bind each learner account to institution/course enrollment and a student record.
Implement multiple reference samples, quality checks, repeated recognition and
evaluated liveness. Calculate connection duration from signed, deduplicated
events. Keep connection evidence, identity evidence and the attendance decision
separate. Add present/late/partial rules, manual alternatives and audited review.

Acceptance: enrollment → verified identity → class duration → review → report
works with uncertainty, disconnections and impersonation attempts. Evaluate
false acceptance/rejection before making automatic attendance authoritative.

## 3. Validate expression classification

Configure the owner's compatible vision provider without putting secrets in
Git/browser variables. Verify consent, face crops, correct attribution,
uncertainty, temporal smoothing, model/version recording, cost limits and stale
results. Evaluate with representative labeled data and report per-class metrics
and coverage. Predictions must not determine grades or attendance.

Acceptance: real inference persists once, appears only to authorized instructors,
handles provider outages, and has documented quality/limitations.

## 4. Institutional administration and privacy

Add roster imports/invitations, scoped membership management, courses,
enrollments, timetables, multi-institution selection and audited role changes.
Complete biometric consent, retention/deletion and private record access.

Acceptance: test two institutions and all three roles, including revocation,
cross-tenant denial and learner alternatives to biometric processing.

Implemented in the institutional release: verified-email roster invitations,
CSV preview/atomic import, administrator-only membership management, audited role
changes, course assignments/scheduled classes, institution selection and role
screens, private learner records, biometric consent/withdrawal and image deletion
retries, and explicitly enabled/manual observation retention. Acceptance tests
cover two institutions/three roles, revocation and cross-tenant denial. Still
required: departments, recurring timetables, automatic retention/job scheduling,
complete account deletion/export workflows, and real institutional pilot tests.
The product changes page was removed. Provider adapters now accept Gemini or
Lovable keys; a usable key is still required in the owner-managed backend.

## 5. Production migration

Resolve legacy Auth accounts and restricted records, reconcile source changes,
validate counts/files, verify Auth redirects and restore a backup in a rehearsal.
Only then switch the verified Vercel production environment and promote the
tested release. Preserve a rollback path and report exact deployed commit.

## 6. Teaching and integration features

Deliver guest chat policy, moderation/waiting room/co-hosts/locking, hand raising,
reactions, polls/quizzes/Q&A, whiteboard/presentations/notes, breakout rooms,
recording/private playback, captions/accessibility, LMS and institutional SSO.
Each needs real permissions, persistence and acceptance tests; placeholder
controls do not count as finished. Review provider cost before enabling paid
recording or additional infrastructure.

## 7. Scaling and operations

Paginate operational/history queries, use server aggregates, measure observation
coverage, queue expensive work, enforce quotas and bound retries/caches. Add
monitoring for joins/reconnects, inference, database latency and cost. Test TURN,
regions, multiple institutions, long lessons and simultaneous classes. Run
restore drills and publish measured capacity before institutional rollout.

## 8. Dependency maintenance

Compatible security fixes are included in this increment. Remaining advisories
need targeted upgrades of the router/build/validation dependencies and a review
of the aging face-api.js/TensorFlow dependency chain. Preserve calibrated face
descriptor compatibility when replacing recognition libraries. Rerun browser,
recognition, PDF export, build and database checks for affected workflows.

## Start the next session

1. Read this plan and MIGRATION_STATUS.md; inspect Git status and deployed commit.
2. Check actual backend/provider readiness and any two-device test feedback.
3. Continue the earliest unmet acceptance gate above; record measured evidence.
4. Run relevant checks, push verified changes, inspect CI/Vercel and update docs.
