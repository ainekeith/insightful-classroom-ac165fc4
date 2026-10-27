import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, GitCompareArrows, GraduationCap } from 'lucide-react';
import { releaseChanges, releaseInfo } from '@/lib/releaseInfo';
import { useEffect, useState } from 'react';

export default function ReleaseNotes() {
  let configuredProject = 'Not configured';
  try { configuredProject = new URL(import.meta.env.VITE_SUPABASE_URL || '').hostname.split('.')[0]; } catch { /* No configuration. */ }
  const targetConfigured = configuredProject === releaseInfo.targetProject;
  const [readiness, setReadiness] = useState<{ databaseReady: boolean; livekitConfigured: boolean; emotionConfigured: boolean } | null>(null);
  useEffect(() => {
    if (!targetConfigured) return;
    const controller = new AbortController();
    void fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/deployment-status`, {
      headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '' }, signal: controller.signal,
    }).then(async response => {
      if (!response.ok) return;
      const data = await response.json();
      if (typeof data.databaseReady === 'boolean' && typeof data.livekitConfigured === 'boolean' && typeof data.emotionConfigured === 'boolean') setReadiness(data);
    }).catch(() => { /* Unavailable diagnostics are not a successful readiness check. */ });
    return () => controller.abort();
  }, [targetConfigured]);
  return <main className="min-h-screen bg-background text-foreground">
    <div className="mx-auto max-w-6xl px-5 py-10 md:py-16 space-y-10">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
        <Link to="/" className="inline-flex items-center gap-2 font-semibold"><GraduationCap className="text-primary" /> SCASED</Link>
        <a className="text-sm text-primary underline underline-offset-4" href={`${releaseInfo.repository}/compare/${releaseInfo.baseline}...${releaseInfo.branch}`} target="_blank" rel="noreferrer">Review the GitHub diff</a>
      </header>
      <section className="max-w-3xl space-y-5">
        <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm text-primary"><GitCompareArrows className="h-4 w-4" /> Release review</span>
        <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">What changed in SCASED</h1>
        <p className="text-lg text-muted-foreground leading-relaxed">A stronger foundation for institutional online learning, automatic attendance and expression classification. Compare the previous implementation with this release and see what still needs verification.</p>
        <p className="text-sm text-muted-foreground">Release: {releaseInfo.id}. This page describes the code included here; it does not certify backend migration, model accuracy or production readiness.</p>
      </section>
      <section className="rounded-xl border bg-card p-6 space-y-3" aria-labelledby="backend-heading">
        <h2 id="backend-heading" className="text-xl font-semibold">Backend connection for this deployment</h2>
        <p className="break-all">Configured project: <code>{configuredProject}</code></p>
        <p className="break-all">Your destination project: <code>{releaseInfo.targetProject}</code></p>
        <p className={targetConfigured ? 'text-primary' : 'text-muted-foreground'}>{targetConfigured
          ? 'The deployment points to your project. Migrations, functions, data transfer and live tests still need separate verification.'
          : 'This deployment is not configured for your destination yet. Its Vercel environment variables must be updated before testing the migrated backend.'}</p>
        {targetConfigured && <div className="border-t pt-3 text-sm space-y-1" aria-live="polite">
          {readiness ? <>
            <p>Database connection: {readiness.databaseReady ? 'reachable' : 'not ready'}</p>
            <p>Live classroom credentials: {readiness.livekitConfigured ? 'configured; call testing still required' : 'need configuration'}</p>
            <p>Emotion provider credentials: {readiness.emotionConfigured ? 'configured; model evaluation still required' : 'need configuration'}</p>
          </> : <p>Live readiness has not been verified. Deployment diagnostics may still be loading or unavailable.</p>}
        </div>}
      </section>
      <section className="space-y-5" aria-labelledby="comparison-heading">
        <h2 id="comparison-heading" className="text-2xl font-semibold">Before, now, and what to test</h2>
        <div className="grid gap-5 md:grid-cols-2">
          {releaseChanges.map(change => <article key={change.area} className="rounded-xl border bg-card p-6 space-y-4">
            <h3 className="text-lg font-semibold">{change.area}</h3>
            <div><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Previously</p><p className="text-sm leading-relaxed">{change.before}</p></div>
            <div><p className="mb-1 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-primary"><CheckCircle2 className="h-3 w-3" /> In this release</p><p className="text-sm leading-relaxed">{change.after}</p></div>
            <div className="border-t pt-4"><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Still required</p><p className="text-sm leading-relaxed text-muted-foreground">{change.verify}</p></div>
          </article>)}
        </div>
      </section>
      <section className="rounded-xl border p-6 space-y-4">
        <h2 className="text-xl font-semibold">Next delivery stages</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
          <li>Deploy and verify your Supabase backend; preserve existing accounts, records and files.</li>
          <li>Complete online face-verified attendance, anti-spoofing and server-derived duration rules.</li>
          <li>Validate emotion estimates and teacher usefulness on representative learners.</li>
          <li>Add institutional roster administration, teaching tools, recordings and LMS/SSO.</li>
          <li>Run multi-institution load tests and backup/restore drills before wider rollout.</li>
        </ol>
        <div className="flex flex-wrap gap-5 text-sm text-primary">
          <a href={`${releaseInfo.repository}/blob/${releaseInfo.branch}/docs/IMPLEMENTATION_ROADMAP.md`} target="_blank" rel="noreferrer">Full implementation roadmap</a>
          <Link to="/auth" className="inline-flex items-center gap-1">Open the app <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>
    </div>
  </main>;
}
