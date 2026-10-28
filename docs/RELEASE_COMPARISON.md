# Institutional foundation release

Baseline: `14317c5213d46977fd3aa03169beb30c7665d9c0` on `main`.
Review branch: `release/institutional-foundation`.
Owner's destination Supabase project: `bloeocknznzuqzbaocdd`.

The comparison is maintained here and in the GitHub pull request. The product's
release-notes page and navigation link have been removed at the owner's request.

| Area | Baseline behavior | This release | Remaining acceptance |
| --- | --- | --- | --- |
| Access | Public demo policies; signup assigned instructor | Institutional/session access controls and private enrollment bucket | Real hosted RLS/Storage tests; roster administration |
| Attendance | Guest student code could mark presence | Review queue; atomic resolution and audit log; signed connection evidence | Online face verification, liveness and duration decisions |
| Emotion pipeline | Whole online camera frame; automatic analysis; weak uncertainty | Opt-in face crops, low-confidence rejection, uncertainty, timeouts/backoff/limits | Dataset evaluation, temporal smoothing and retention |
| Instructor display | Remote overlay hook unused | Instructor-only overlays read persisted server results | Multi-device and Realtime verification |
| Media | Missing audio playback; subscription/reconnect gaps | Audio attachment/autoplay recovery and media lifecycle fixes | Real call and network tests |
| Meeting end | Database status change only | Close access and delete LiveKit room; signed webhook rejects ended classes | Disable automatic room creation, test cached tokens |
| Ownership | Lovable AI gateway and preview auth broker | Configurable independent AI provider and standard browser auth | Provision destination, transfer accounts/data/files, configure secrets |
| Scaling | Full feeds and per-event refetches | Bounded feeds, server summaries, indexed access, lazy routes | Full-history reports, queues, quotas, load tests |
| Delivery | No coordinated review/check pipeline | GitHub checks, release comparison page and Vercel deep-link support | Authenticated backend deployment and production promotion |

## How to review

1. Open the GitHub pull request's **Files changed** tab for exact diffs.
2. Open the Vercel preview and test the role-specific dashboards, Administration,
   Settings privacy controls and direct class invitation links.
3. Follow the [deployment checklist](DEPLOYMENT.md) to activate the backend.
4. Use the [complete roadmap](IMPLEMENTATION_ROADMAP.md) for all unfinished work.

No claim is made that SCASED already matches all Zoom, Meet or BigBlueButton features.

## Guest access follow-up

- Removed the classroom project's Vercel account gate; anonymous production and
  preview invite-path HTTP checks now reach the app.
- Invite holders can join as guests even if another account is signed in.
- Server access/setup errors are read from Supabase error responses rather than
  replaced by a generic connection failure. Regression tests cover 403/410/503.
- Inactive or unconfigured classes show an availability check instead of an
  enabled join action that cannot succeed. Settings displays service readiness.
- Video and expression providers still require real server credentials and live
  acceptance tests. Production promotion remains gated by the migration runbook.

## LiveKit follow-up (2026-10-28)

LiveKit credentials now work for test-room creation and shared-room guest tokens.
Added local camera preview/device choices, devices off initially, independent
permissions, safer media controls, host leave-without-ending, participant names,
responsive panels and authenticated server connectivity diagnostics. Fixed the
Settings readiness HTTP method and cached guest-token confusion on host routes.
Four Chromium guest/permission/preview-cleanup regressions and a live two-browser
LiveKit video/audio/departure test pass. Signed webhook delivery, real-device
acceptance and expression-provider setup remain required.
Compatible dependency updates removed the critical advisory; targeted remaining
dependency upgrades and the complete delivery sequence are in the session plan.

## Institutional role and privacy release

Public signup now leads to a pending-membership screen. Institution administrators
assign roles through verified-email, hashed-token invitations; instructors and
learners have distinct routes/navigation. Added roster CSV preview/atomic import,
audited membership changes/revocation, course enrollment, scheduled classes,
per-account institution selection, learner records, explicit biometric opt-in,
private signed image reads, withdrawal/deletion retries and manual retention.
The last administrator is protected; role changes invalidate older pending invites.
Active member removal attempts to disconnect media; provider failures are reported
as pending, and signed webhooks reject revoked credentials when configured.

Meeting links are deployment-bound, validate the exact class, and support guests
without signup. Session cards open their own classroom. Removed the public changes
page and fake processing-setting controls. Gemini, Lovable and compatible provider
adapters share structured response validation, timeouts and bounded retry behavior.
Live classification still requires a usable provider key and evaluation.
