import type { TablesInsert } from '@/integrations/supabase/types';

interface Scope { institutionId?: string; userId?: string; role?: string }
export function buildSessionCreate(input: TablesInsert<'sessions'>, scope: Scope): TablesInsert<'sessions'> {
  if (!scope.userId) throw new Error('Your sign-in session has expired. Sign in again.');
  if (!scope.institutionId) throw new Error('Select an institution before creating a session.');
  if (!['admin','instructor'].includes(scope.role ?? '')) throw new Error('Only institution administrators and instructors can create sessions.');
  const name = input.session_name.trim();
  if (name.length < 2 || name.length > 200) throw new Error('Enter a session name between 2 and 200 characters.');
  return {
    ...input, session_name: name, institution_id: scope.institutionId, created_by: scope.userId,
    course_name: input.course_name?.trim() || null,
    instructor_name: input.instructor_name?.trim() || null,
    classroom_id: input.classroom_id || null,
  };
}

export function sessionCreationError(error: unknown): string {
  const failure = error && typeof error === 'object' ? error as { message?: unknown; code?: unknown } : {};
  const message = typeof failure.message === 'string' ? failure.message : '';
  const code = typeof failure.code === 'string' ? failure.code : '';
  if (/classroom must belong/i.test(message)) return 'Choose a classroom from the selected institution.';
  if (code === '42501') return 'The database denied this session request. Refresh your institution membership and sign in again. If it still fails, give the administrator error code 42501.';
  if (code === '23503') return 'The selected classroom or course no longer exists. Refresh the page and choose it again.';
  if (code === 'PGRST116') return 'The session could not be returned. Refresh the sessions list before retrying to avoid creating a duplicate.';
  return message || 'The session could not be created. Check your connection and try again.';
}
