export const releaseInfo = {
  name: 'Institutional foundation',
  id: '2026-10-institutional-foundation',
  targetProject: 'bloeocknznzuqzbaocdd',
  repository: 'https://github.com/ainekeith/insightful-classroom-ac165fc4',
  baseline: '14317c5213d46977fd3aa03169beb30c7665d9c0',
  branch: 'release/institutional-foundation',
};

export const releaseChanges = [
  { area: 'Institution access', before: 'Broad public policies and automatic instructor roles on signup.', after: 'Institution memberships, session permissions and private enrollment images.', verify: 'Apply migrations; provision verified administrators and roster mappings.' },
  { area: 'Attendance', before: 'Guest student codes could directly mark attendance.', after: 'Guests go to instructor review; reviews are atomic and audited. Signed connection events are stored separately.', verify: 'Configure LiveKit webhooks. Full online face verification, liveness and duration rules remain in development.' },
  { area: 'Classroom media', before: 'Remote microphone playback and video subscription handling were incomplete.', after: 'Remote audio attachment, autoplay recovery, screen/video lifecycle handling and reconnect display.', verify: 'Test two real devices, microphone permissions, screen sharing and weak-network reconnection.' },
  { area: 'Emotion estimates', before: 'Automatic whole-frame uploads, weak uncertainty handling and disconnected overlays.', after: 'Opt-in face crops, confidence checks, uncertainty, stale-result expiry and instructor-only backend results.', verify: 'Configure your AI provider and validate prediction quality; estimates never determine grades or attendance.' },
  { area: 'Meeting closure', before: 'Ending a meeting updated database rows without disconnecting the LiveKit room.', after: 'Server closes class access, revokes invites and deletes the media room.', verify: 'Disable LiveKit automatic room creation and test old-token re-entry.' },
  { area: 'Scale and delivery', before: 'Growing full-feed downloads, per-insert refetches and a large initial bundle.', after: 'Bounded feeds, database emotion summaries, rate limits, retry backoff, lazy routes and GitHub checks.', verify: 'Concurrent-class load testing, full-history reporting and capacity measurement remain outstanding.' },
  { area: 'Backend ownership', before: 'AI calls and preview authentication depended on Lovable services.', after: 'Independent Supabase configuration, standard browser auth storage and configurable AI credentials.', verify: 'Move Auth accounts, historical data and Storage files; set Vercel environment variables and redeploy.' },
];
