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
import { useSessions } from '@/hooks/useSessions';
import { Plus, Search, CalendarDays, Video } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { InviteDialog } from '@/components/sessions/InviteDialog';

export default function Sessions() {
  const navigate = useNavigate();
  const { sessions, isLoading, createSession, startSession, endSession, deleteSession } = useSessions();
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState({
    session_name: '',
    course_name: '',
    instructor_name: '',
  });

  const filteredSessions = sessions.filter(
    (session) =>
      session.session_name.toLowerCase().includes(search.toLowerCase()) ||
      session.course_name?.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await createSession.mutateAsync(formData);
    setFormData({ session_name: '', course_name: '', instructor_name: '' });
    setIsOpen(false);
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
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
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
                <div className="flex justify-end gap-3 pt-4">
                  <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createSession.isPending}>
                    {createSession.isPending ? 'Creating...' : 'Create Session'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </header>

      {/* Search */}
      <div className="mb-6">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search sessions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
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
            {search ? 'Try a different search term' : 'Create your first session to get started'}
          </p>
          {!search && (
            <Button variant="glow" onClick={() => setIsOpen(true)}>
              <Plus className="h-4 w-4" />
              Create Session
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {/* Active Sessions */}
          {activeSessions.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-engagement animate-pulse" />
                Active Sessions ({activeSessions.length})
              </h2>
              <div className="grid gap-4">
                {activeSessions.map((session) => (
                  <div key={session.id} className="space-y-2">
                    <SessionCard
                      session={session}
                      onEnd={() => endSession.mutate(session.id)}
                      onClick={() => navigate(`/capture`)}
                    />
                    <div className="flex gap-2 ml-auto">
                      <InviteDialog sessionId={session.id} sessionName={session.session_name} />
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={() => navigate(`/live/${session.id}`)}
                      >
                        <Video className="h-4 w-4" />
                        Go Live
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Pending Sessions */}
          {pendingSessions.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold text-foreground mb-4">
                Pending Sessions ({pendingSessions.length})
              </h2>
              <div className="grid gap-4">
                {pendingSessions.map((session) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    onStart={() => startSession.mutate(session.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Completed Sessions */}
          {completedSessions.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold text-foreground mb-4">
                Completed Sessions ({completedSessions.length})
              </h2>
              <div className="grid gap-4">
                {completedSessions.map((session) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    onClick={() => navigate(`/analytics?session=${session.id}`)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </MainLayout>
  );
}
