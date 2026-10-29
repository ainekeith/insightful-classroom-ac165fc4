# Complete owner setup

The new backend and historical application data are deployed. The production
site still uses the old backend while the release is tested in Vercel Preview.

## 1. Confirm email redirects before signup

1. Open the owner's [Supabase project](https://supabase.com/dashboard/project/bloeocknznzuqzbaocdd).
2. Open **Authentication**, then **URL Configuration**.
3. Add the release preview's origin to the permitted redirect URLs. Add the exact
   origin and, if needed, its `/**` paths for the preview used during testing.
4. Set the Site URL to the intended frontend for this backend. Before production
   cutover, use the verified production domain and preserve the preview redirect
   entry needed for release testing.
5. Keep email confirmation enabled. Ownership is assigned only to the reserved,
   verified email identity; disabling confirmation would weaken that guarantee.

The currently verified production domain for the main-named Vercel project is
`https://insightful-classroom-ac165fc4.vercel.app`. Its production build has not
been switched to the new backend. Use the preview link in PR #1 for this setup.

## 2. Create the owner account in the preview

1. Open the Vercel release preview. The classroom project's Vercel account gate
   has been removed so guests can reach invite pages without a Vercel account.
2. Use the release preview configured for `bloeocknznzuqzbaocdd`; administrators can check service readiness in Settings.
3. Open `/auth`, choose **Don't have an account? Sign up**, and use the owner email
   supplied privately for the ownership claim. Choose your password yourself.
4. Open the confirmation email and complete verification.
5. Return to the preview and sign in. The verified account automatically receives
   institutional admin membership for the imported history. It does not receive
   platform-wide administrator privileges.
6. Check the students, sessions and attendance. The imported institution currently
   carries its migration label; the ownership claim determines actual access.

The old Auth password/account has not been transferred. Do not expect the old
password to work unless you independently choose the same password for this new account.

## 3. Configure LiveKit and AI credentials

Open **Edge Functions → Secrets** in the Supabase project. Add real values for:

| Secret | Source |
| --- | --- |
| `LIVEKIT_URL` | Your LiveKit project's WebSocket server URL |
| `LIVEKIT_API_KEY` | That LiveKit project's API key |
| `LIVEKIT_API_SECRET` | Its server API secret |
| `EMOTION_API_URL` | Your chosen provider's compatible chat-completions endpoint |
| `EMOTION_API_KEY` | Your own provider API key |
| `EMOTION_MODEL` | The exact vision-capable model identifier supported by that endpoint |

Keep these server-side. Never put them in Git, chat or Vercel `VITE_*` variables.
The Settings page reports whether the credential groups are configured;
that flag does not replace a real call/model test.

In LiveKit, configure signed webhooks to:

`https://bloeocknznzuqzbaocdd.supabase.co/functions/v1/livekit-webhook`

Disable automatic room creation, because the authorized token functions create
rooms explicitly. Then test two devices, reconnecting and ending the class.

Verified on 2026-10-28: the owner account is registered, email-confirmed and has
one institution membership. LiveKit credentials are detected and accepted for
test-room creation and two guest tokens. Expression-provider credentials remain
missing. Settings displays these checks and refreshes them every 30 seconds.
The authenticated classroom connection check additionally probes the provider;
it does not replace real-device acceptance or model validation.

## 4. Production cutover

Preserve/export legacy Auth accounts and any restricted source records still
needed, reconcile source writes since the snapshot, complete institutional/device
tests, and configure the verified production Vercel project. Only then promote
the release and switch its production backend variables. Keep source backups.

## Expression provider choices

Save either `GEMINI_API_KEY` (optionally `GEMINI_MODEL`) or the existing project's
`LOVABLE_API_KEY` (optionally `LOVABLE_EMOTION_MODEL`) in this Supabase project's
Edge Function secrets. Fully configured `EMOTION_API_URL`, `EMOTION_API_KEY`,
`EMOTION_MODEL` take precedence. A Gemini key saved as `EMOTION_API_KEY` is also
recognized by its provider prefix. Models default to Gemini 3.8 Flash; select
a supported model explicitly when your provider account requires another model.
Secrets do not transfer automatically from the legacy Lovable-managed backend.

Institution administrators invite verified-email members from Administration,
assign courses, and schedule classes. New accounts have no staff authority.
Institution invitations (`/institution/join/...`) assign membership; meeting
invitations (`/join/...`) open one class and support guest attendance review.
Roster imports create links for administrators to distribute; no email is sent.
Learners opt into biometrics in Settings before staff enrollment. Withdrawal
clears descriptors and deletes private enrollment images through a retryable job.
Retention is administrator-enabled and applied manually; automatic scheduling
and deletion of complete learner accounts remain separate work.
