import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Check, X, UserSearch, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface PendingRow {
  id: string;
  display_name: string;
  student_code: string | null;
  source: string;
  created_at: string;
}

interface Student {
  id: string;
  student_code: string;
  first_name: string;
  last_name: string;
}

/**
 * Instructor fallback: unknown / unmatched participants (guest joins or faces the
 * recognition model could not confidently identify) are queued here for manual review.
 */
export function PendingAttendanceReview({ sessionId }: { sessionId: string }) {
  const [rows, setRows] = useState<PendingRow[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [selection, setSelection] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [{ data: pending }, { data: studentRows }] = await Promise.all([
      (supabase as any)
        .from('pending_attendance')
        .select('id, display_name, student_code, source, created_at')
        .eq('session_id', sessionId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false }),
      supabase
        .from('students')
        .select('id, student_code, first_name, last_name')
        .order('last_name'),
    ]);
    setRows((pending as PendingRow[]) ?? []);
    setStudents((studentRows as Student[]) ?? []);
    setLoading(false);
  }, [sessionId]);

  useEffect(() => {
    load();
    const channel = supabase
      .channel(`pending-attendance-${sessionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pending_attendance', filter: `session_id=eq.${sessionId}` },
        () => load()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId, load]);

  const approve = async (row: PendingRow) => {
    const studentId = selection[row.id];
    if (!studentId) {
      toast.error('Pick the matching student first');
      return;
    }
    setBusyId(row.id);
    try {
      const { data: existing } = await supabase
        .from('attendance')
        .select('id')
        .eq('session_id', sessionId)
        .eq('student_id', studentId)
        .maybeSingle();

      if (!existing) {
        const { error } = await supabase.from('attendance').insert({
          session_id: sessionId,
          student_id: studentId,
          confidence_score: 1.0,
        });
        if (error) throw error;
      }

      const { data: auth } = await supabase.auth.getUser();
      const { error: updErr } = await (supabase as any)
        .from('pending_attendance')
        .update({
          status: 'approved',
          resolved_student_id: studentId,
          resolved_by: auth.user?.id ?? null,
          resolved_at: new Date().toISOString(),
        })
        .eq('id', row.id);
      if (updErr) throw updErr;

      toast.success('Attendance confirmed');
      load();
    } catch (err: any) {
      toast.error(err.message ?? 'Could not confirm attendance');
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (row: PendingRow) => {
    setBusyId(row.id);
    const { data: auth } = await supabase.auth.getUser();
    await (supabase as any)
      .from('pending_attendance')
      .update({
        status: 'rejected',
        resolved_by: auth.user?.id ?? null,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', row.id);
    setBusyId(null);
    load();
  };

  if (loading) {
    return null;
  }
  if (rows.length === 0) return null;

  return (
    <div className="glass-card p-4 space-y-3">
      <div className="flex items-center gap-2">
        <UserSearch className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold">
          Unidentified participants ({rows.length})
        </h3>
      </div>
      <p className="text-xs text-muted-foreground">
        These people joined the class but couldn't be matched to an enrolled student. Confirm who
        they are to mark their attendance.
      </p>
      <div className="space-y-2">
        {rows.map((row) => (
          <div
            key={row.id}
            className="flex flex-col sm:flex-row sm:items-center gap-2 p-2 rounded-lg bg-secondary/50"
          >
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{row.display_name}</p>
              <p className="text-xs text-muted-foreground">
                {row.student_code ? `ID: ${row.student_code} · ` : ''}
                {row.source === 'guest_join' ? 'guest link' : 'face detection'}
              </p>
            </div>
            <Select
              value={selection[row.id] ?? ''}
              onValueChange={(v) => setSelection((s) => ({ ...s, [row.id]: v }))}
            >
              <SelectTrigger className="w-full sm:w-56">
                <SelectValue placeholder="Match to student" />
              </SelectTrigger>
              <SelectContent>
                {students.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.first_name} {s.last_name} ({s.student_code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex gap-1">
              <Button
                size="icon"
                variant="outline"
                onClick={() => approve(row)}
                disabled={busyId === row.id}
              >
                {busyId === row.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => reject(row)}
                disabled={busyId === row.id}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
