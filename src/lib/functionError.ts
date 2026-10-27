/** Supabase returns non-2xx function bodies on the error's Response context. */
export async function functionErrorMessage(error: unknown, fallback: string): Promise<string> {
  if (error && typeof error === 'object' && 'context' in error && error.context instanceof Response) {
    try {
      const body = await error.context.clone().json();
      if (typeof body.error === 'string' && body.error.trim()) return body.error;
    } catch { /* A gateway or network response may not contain JSON. */ }
  }
  return error instanceof Error ? error.message : fallback;
}
