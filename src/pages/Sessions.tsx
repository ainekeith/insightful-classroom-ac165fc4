import { useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { SessionCard } from '@/components/dashboard/SessionCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSessions } from '@/hooks/useSessions';
import { useClassrooms } from '@/hooks/useClassrooms';
import { Plus, Search, CalendarDays, Video, Filter } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { InviteDialog } from '@/components/sessions/InviteDialog';
import { PendingAttendanceReview } from '@/components/attendance/PendingAttendanceReview';
import type { TablesInsert } from '@/integrations/supabase/types';
import type { Session } from '@/types/database';
import { useInstitution } from '@/contexts/InstitutionContext';
import { sessionCreationError } from '@/lib/sessionCreate';

export default function Sessions() {
  const navigate = useNavigate();
  const { isStaff } = useInstitution();
  const { sessions, isLoading, createSession, startSession, endSession, deleteSession } = useSessions();
  const { classrooms } = useClassrooms();
  const [search, setSearch] = useState('');
  const [filterClassroom, setFilterClassroom] = useState<string>('all');
  const [isOpen, setIsOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    session_name: '',
    course_name: '',
    instructor_name: '',
    classroom_id: '',
  });

  const filteredSessions = sessions.filter((session) => {
    const matchesSearch =
      session.session_name.toLowerCase().includes(search.toLowerCase()) ||
      session.course_name?.toLowerCase().includes(search.toLowerCase());
    const matchesClassroom =
      filterClassroom === 'all' || session.classroom_id === filterClassroom;
    return matchesSearch && matchesClassroom;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createSession.isPending) return;
    setCreateError(null);
    const payload: TablesInsert<'sessions'> = {
      session_name: formData.session_name,
      course_name: formData.course_name || undefined,
      instructor_name: formData.instructor_name || undefined,
    };
    if (formData.classroom_id) payload.classroom_id = formData.classroom_id;
    try {
      await createSession.mutateAsync(payload);
      setFormData({ session_name: '', course_name: '', instructor_name: '', classroom_id: '' });
      setIsOpen(false);
    } catch (error) { setCreateError(sessionCreationError(error)); }
  };

  const getClassroomName = (id: string | null) => {
    if (!id) return null;
    return classrooms.find(c => c.id === id)?.name ?? null;
  };

  const activeSessions = filteredSessions.filter(s => s.status === 'active');
  const pendingSessions = filteredSessions.filter(s => s.status === 'pending');
  const completedSessions = filteredSessions.filter(s => s.status === 'completed');

  return (
    <MainLayout>
      <header className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Sessions</h1>
            <p className="text-muted-foreground mt-1">
              Manage and monitor classroom sessions
            </p>
          </div>
          {isStaff && <Dialog open={isOpen} onOpenChange={open => { if (createSession.isPending) return; setCreateError(null); setIsOpen(open); }}>
            <DialogTrigger asChild>
              <Button variant="glow" size="lg">
                <Plus className="h-5 w-5" />
                New Session
              </Button>
            </DialogTrigger>
            <DialogContent className="glass-card border-border">
              <DialogHeader>
                <DialogTitle>Create New Session</DialogTitle>
                <DialogDescription>
                  Set up a new classroom session for attendance and emotion tracking.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="session_name">Session Name *</Label>
                  <Input
                    id="session_name"
                    placeholder="e.g., Lecture 12 - Introduction to ML"
                    value={formData.session_name}
                    onChange={(e) => setFormData({ ...formData, session_name: e.target.value })}
                    required
                    minLength={2}
                    maxLength={200}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="course_name">Course Name</Label>
                  <Input
                    id="course_name"
                    placeholder="e.g., CS 101 - Computer Science Fundamentals"
                    value={formData.course_name}
                    onChange={(e) => setFormData({ ...formData, course_name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="instructor_name">Instructor Name</Label>
                  <Input
                    id="instructor_name"
                    placeholder="e.g., Dr. John Smith"
                    value={formData.instructor_name}
                    onChange={(e) => setFormData({ ...formData, instructor_name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Classroom</Label>
                  <Select
                    value={formData.classroom_id}
                    onValueChange={(v) => setFormData({ ...formData, classroom_id: v === 'none' ? '' : v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a classroom (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No classroom</SelectItem>
                      {classrooms.map(c => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}{c.building ? ` — ${c.building}` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {createError && <p role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">{createError}</p>}
                <div className="flex justify-end gap-3 pt-4">
                  <Button type="button" variant="outline" disabled={createSession.isPending} onClick={() => setIsOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createSession.isPending}>
                    {createSession.isPending ? 'Creating...' : 'Create Session'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>}
        </div>
      </header>

      {/* Search & Filter */}
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <div className="relative max-w-md flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search sessions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select value={filterClassroom} onValueChange={setFilterClassroom}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="All classrooms" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All classrooms</SelectItem>
              {classrooms.map(c => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <CalendarDays className="h-16 w-16 mx-auto mb-4 text-muted-foreground/50" />
          <h3 className="text-lg font-semibold text-foreground mb-2">No sessions found</h3>
          <p className="text-muted-foreground mb-4">
            {search || filterClassroom !== 'all' ? 'Try different filters' : 'Create your first session to get started'}
          </p>
          {isStaff && !search && filterClassroom === 'all' && (
            <Button variant="glow" onClick={() => setIsOpen(true)}>
              <Plus className="h-4 w-4" />
              Create Session
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {activeSessions.length > 0 && (
            <SessionGroup
              title="Active Sessions"
              sessions={activeSessions}
              variant="active"
              onEnd={isStaff ? (id) => endSession.mutate(id) : undefined}
              navigate={navigate}
              getClassroomName={getClassroomName}
            />
          )}
          {pendingSessions.length > 0 && (
            <SessionGroup
              title="Pending Sessions"
              sessions={pendingSessions}
              variant="pending"
              onStart={isStaff ? (id) => startSession.mutate(id) : undefined}
              navigate={navigate}
              getClassroomName={getClassroomName}
            />
          )}
          {completedSessions.length > 0 && (
            <SessionGroup
              title="Completed Sessions"
              sessions={completedSessions}
              variant="completed"
              navigate={navigate}
              getClassroomName={getClassroomName}
            />
          )}
        </div>
      )}
    </MainLayout>
  );
}

function SessionGroup({
  title,
  sessions,
  variant,
  onStart,
  onEnd,
  navigate,
  getClassroomName,
}: {
  title: string;
  sessions: Session[];
  variant: 'active' | 'pending' | 'completed';
  onStart?: (id: string) => void;
  onEnd?: (id: string) => void;
  navigate: (path: string) => void;
  getClassroomName: (id: string | null) => string | null;
}) {
  const { isStaff } = useInstitution();
  return (
    <section>
      <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
        {variant === 'active' && <span className="h-2 w-2 rounded-full bg-engagement animate-pulse" />}
        {title} ({sessions.length})
      </h2>
      <div className="grid gap-4">
        {sessions.map((session) => {
          const classroomName = getClassroomName(session.classroom_id);
          return (
            <div key={session.id} className="space-y-2">
              <SessionCard
                session={session}
                onStart={onStart ? () => onStart(session.id) : undefined}
                onEnd={onEnd ? () => onEnd(session.id) : undefined}
                onClick={
                  variant === 'active'
                    ? () => navigate(`/live/${session.id}`)
                    : variant === 'completed'
                    ? () => navigate(`/analytics?session=${session.id}`)
                    : undefined
                }
              />
              <div className="flex items-center gap-2 ml-1">
                {classroomName && (
                  <span className="text-xs text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">
                    📍 {classroomName}
                  </span>
                )}
                {variant === 'active' && (
                  <div className="flex gap-2 ml-auto">
                    {isStaff && <InviteDialog sessionId={session.id} sessionName={session.session_name} />}
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      onClick={() => navigate(`/live/${session.id}`)}
                    >
                      <Video className="h-4 w-4" />
                      Join classroom
                    </Button>
                  </div>
                )}
              </div>
              {isStaff && variant === 'active' && <PendingAttendanceReview sessionId={session.id} />}
            </div>
          );
        })}
      </div>
    </section>
  );
}
