export function backendConfigurationError(url: string | undefined, key: string | undefined): string | null {
  if (!url?.trim() || !key?.trim()) return 'The Supabase URL and public key are not configured for this deployment.';
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname))) {
      return 'The backend URL must use HTTPS, or HTTP on localhost for development.';
    }
  } catch { return 'The configured backend URL is invalid.'; }
  if (key.startsWith('sb_secret_')) return 'A server-only key was supplied to the browser configuration. Replace it with a publishable key and rotate the exposed key.';
  try {
    const part = key.split('.')[1];
    if (part && JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role') {
      return 'A server-only key was supplied to the browser configuration. Replace it with a public key and rotate the exposed key.';
    }
  } catch { /* Publishable keys need not be JWTs. */ }
  return null;
}
