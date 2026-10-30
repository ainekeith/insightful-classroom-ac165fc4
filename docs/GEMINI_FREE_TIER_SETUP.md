# Gemini free-tier setup for synthetic testing

1. Open https://aistudio.google.com/api-keys and sign in to your Google account.
2. Accept the terms and choose/create a project, then create or select its API key.
3. Check the project's free quota before enabling billing; a key is not an unlimited quota.
4. In the owner's Supabase project, open Edge Functions → Secrets.
5. Save the key as `GEMINI_API_KEY`.
6. For a currently listed free-tier image-input option, set `GEMINI_MODEL` to
   `gemini-3.1-flash-lite`, subject to your project's availability and quota.
7. Keep the key out of chat, Git and browser/VITE variables.

Use synthetic inputs for unpaid testing. Google's unpaid-service terms exclude
personal-information submissions, and its Gemini API age restrictions affect
apps directed at or likely accessed by under-18s. A free key is therefore not a
production plan for identifiable learner photographs or SCASED's childhood module.
Choose a suitable local model/provider and deployment arrangement for those uses.
Model output remains an unvalidated expression estimate, not proof of emotion.

Official references:
- [Key setup](https://ai.google.dev/gemini-api/docs/api-key)
- [Current free tiers and pricing](https://ai.google.dev/gemini-api/docs/pricing)
- [Data-use and age terms](https://ai.google.dev/gemini-api/terms)
