import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { useInstitution } from '@/contexts/InstitutionContext';
import { supabase } from '@/integrations/supabase/client';
import { useSessions } from '@/hooks/useSessions';

export function LearnerHome() {
  const { active } = useInstitution();
  const { sessions } = useSessions();
  const record = useQuery({
    queryKey: ['my-learning-record', active?.id], enabled: !!active,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_learning_record', { target: active!.id });
      if (error) throw error;
      return data as { student_code: string; name: string; biometric_allowed: boolean; attendance: { session_id: string; session_name: string; marked_at: string }[] } | null;
    },
  });
  return <MainLayout>
    <h1 className="mb-3 text-3xl font-semibold">{active ? 'My learning' : 'Welcome to SCASED'}</h1>
    {!active ? <div className="glass-card space-y-3 p-6">
      <p>Your account is ready. Ask your institution administrator for an invitation to receive your role and course access.</p>
      <p>A meeting invitation can be opened directly without joining an institution or becoming an instructor.</p>
    </div> : <div className="space-y-6">
      <p>{active.name} · Learner{record.data ? ` · ${record.data.student_code}` : ''}</p>
      <section className="glass-card space-y-3 p-5"><h2 className="text-xl font-semibold">My classes</h2>
        {!sessions.length && <p>No classes assigned yet. Your institution will enroll you in a course.</p>}
        {sessions.map(session => <div key={session.id} className="flex items-center justify-between gap-3 border-b py-3">
          <span>{session.session_name} · {session.status}</span>
          {session.status === 'active' && <Button asChild><Link to={`/live/${session.id}`}>Join class</Link></Button>}
        </div>)}
      </section>
      <section className="glass-card space-y-3 p-5"><h2 className="text-xl font-semibold">My attendance</h2>
        {record.isLoading && <p>Loading your record...</p>}{record.error && <p role="alert">Your record could not be loaded.</p>}
        {record.data?.attendance.map(row => <p key={row.session_id}>{row.session_name} · {new Date(row.marked_at).toLocaleString()}</p>)}
        {!record.data?.attendance.length && <p>No attendance recorded yet.</p>}
        <p>You can use instructor-reviewed attendance without biometric processing. Manage consent in Settings.</p>
      </section>
    </div>}
  </MainLayout>;
}
