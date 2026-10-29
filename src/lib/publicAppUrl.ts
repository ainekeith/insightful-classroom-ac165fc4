const STORAGE_KEY = 'scased_public_app_url';

const envUrl = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.trim();

export function isPrivateOrigin(origin: string) {
  return /id-preview|localhost|127\.0\.0\.1|\.lovableproject\.com/.test(origin);
}

function normalize(url: string) {
  const trimmed = url.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return /^https?:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function getStoredPublicAppUrl(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setStoredPublicAppUrl(url: string) {
  const normalized = normalize(url);
  try {
    if (normalized) localStorage.setItem(STORAGE_KEY, normalized);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
  return normalized;
}

/**
 * Base URL used when generating shareable links. Prefers an explicit public
 * deployment URL (Vercel env var or instructor-provided override) so links
 * generated from a private preview still point at the live site.
 */
export function getPublicBaseUrl(): string {
  // A device-local override can point a valid invite at a different backend.
  // Use the deployment's canonical origin, shared by all users.
  if (envUrl) return normalize(envUrl);
  return window.location.origin;
}
