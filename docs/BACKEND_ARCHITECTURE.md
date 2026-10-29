# Institutional authentication and authorization

SCASED separates account identity from institutional authority. Supabase Auth
owns email verification, passwords, recovery tokens and refresh sessions. A single
frontend AuthProvider manages that lifecycle; it never assigns institutional roles.

```mermaid
flowchart LR
  User[Account or meeting guest] --> UI[React application]
  UI --> Auth[Supabase Auth: identity and verified email]
  UI --> RPC[Scoped database RPCs]
  UI --> Edge[Authenticated Edge Functions]
  RPC --> RLS[Institution and session RLS]
  Edge --> RLS
  Edge --> Media[LiveKit: room and participant permissions]
  Edge --> AI[Gemini or Lovable: opt-in face crops]
  RLS --> Data[Courses, memberships, attendance, privacy and audit]
```

## Authority hierarchy

Platform provisioning is operator-controlled. Institution administrators invite
other administrators, instructors and learners within their own institution.
Public signup produces a verified account awaiting membership, never a staff role.
Legacy global `user_roles` do not grant institution-wide authority.

Institution invitations use hashed, expiring, email-bound tokens. Acceptance
requires the matching verified account. Institution administrators manage course
enrollments; assigned instructors schedule classes. Learners see assigned classes
and their own records. Membership changes are serialized/audited, protect the
last administrator and revoke old invitations and assignments. Browser guards
improve the interface; database policies and authenticated server functions are
the actual access boundary.

Meeting invitations are separate capabilities: they open one active class as a
guest and queue attendance for review. They do not grant institutional staff access.
Media removal attempts to disconnect revoked members; configured signed webhooks
check current memberships/course assignments on rejoin. Provider outages require
explicit handling and follow-up rather than a false success claim.

## Account lifecycle

1. Sign up with a passphrase and confirm email. New UI passwords require 12–128
   characters; configure matching server-side password policy in Supabase Auth.
2. Confirmation callbacks preserve a validated local invitation destination.
3. Accept the email-bound institution invitation and receive the assigned role.
4. One account can select different institutions with independent roles/cache scope.
5. Recovery emails open an authenticated password-update page. Responses do not
   disclose whether a supplied email exists. Expired links have a sign-in/retry path.
6. Signing out clears the local session; privileged API requests verify the actual
   bearer token and current database membership, not editable user metadata.

For the main website, Supabase Authentication → URL Configuration must allow:

- Site URL: `https://insightful-classroom-ac165fc4.vercel.app`
- Redirect: `https://insightful-classroom-ac165fc4.vercel.app/auth/callback**`
- Redirect: `https://insightful-classroom-ac165fc4.vercel.app/auth/reset-password**`

Keep explicitly needed preview redirects for testing. Hosted Auth URL/password
configuration is not managed by the available project-scoped MCP tools; verify it
in the dashboard. SSO, MFA enforcement, institutional password policies and
automatic privacy-job scheduling remain future delivery work.

## Secrets and data boundaries

Browser configuration contains only the Supabase URL and publishable/anon key.
These identify the public API; they are not administrative credentials. Service
role, LiveKit and AI keys stay in Supabase Edge Function secrets. `GEMINI_API_KEY`
activates the native provider; `LOVABLE_API_KEY` activates the gateway. The changes
page is removed, and `/release-notes` redirects to the application root.

Private enrollment images require consent and short-lived signed reads. Withdrawal
clears descriptors and requests storage deletion. RLS, audit logs and scoped RPCs
separate institutions. Source-backend Auth/password migration remains distinct
from copied application records; preserve the previous deployment for rollback.
