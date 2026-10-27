import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { backendConfigurationError } from '@/lib/backendConfig';

const App = lazy(() => import('./App'));
const ReleaseNotes = lazy(() => import('./pages/ReleaseNotes'));

/** Keep release review accessible when hosting environment variables are missing. */
export default function AppBootstrap() {
  const configurationError = backendConfigurationError(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
  const loading = <p className="p-10 text-center text-muted-foreground" role="status">Loading SCASED…</p>;
  if (!configurationError) return <Suspense fallback={loading}><App /></Suspense>;
  return <BrowserRouter><Suspense fallback={loading}><Routes>
    <Route path="/release-notes" element={<ReleaseNotes />} />
    <Route path="*" element={<main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
      <div className="max-w-xl rounded-xl border bg-card p-8 space-y-5">
        <p className="text-sm text-primary font-semibold">SCASED deployment setup</p>
        <h1 className="text-3xl font-semibold">The frontend is deployed. Backend setup is required.</h1>
        <p className="text-muted-foreground">{configurationError}</p>
        <p className="text-sm text-muted-foreground">The deployment administrator must configure the public backend variables in Vercel and redeploy. Student records cannot be loaded until this is complete.</p>
        <Link to="/release-notes" className="inline-block text-primary underline underline-offset-4">See what changed and what remains</Link>
      </div>
    </main>} />
  </Routes></Suspense></BrowserRouter>;
}
