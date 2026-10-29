import { MainLayout } from '@/components/layout/MainLayout';
import { useSessions } from '@/hooks/useSessions';
import { useClassrooms } from '@/hooks/useClassrooms';
import { useStudents } from '@/hooks/useStudents';
import { useAttendance } from '@/hooks/useAttendance';
import { useEmotionLogs } from '@/hooks/useEmotionLogs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Building2, Users, Activity, Monitor, CalendarDays, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export default function Monitoring() {
  const { sessions } = useSessions();
  const { classrooms } = useClassrooms();
  const { students } = useStudents();

  const activeSessions = sessions.filter(s => s.status === 'active');
  const totalCompleted = sessions.filter(s => s.status === 'completed').length;

  return (
    <MainLayout>
      <header className="mb-8">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Centralized Monitoring</h1>
          <p className="text-muted-foreground mt-1">
            Real-time overview of all classrooms and active sessions
          </p>
        </div>
      </header>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card className="glass-card">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-primary/10">
                <Building2 className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{classrooms.length}</p>
                <p className="text-sm text-muted-foreground">Classrooms</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-engagement/10">
                <Activity className="h-6 w-6 text-engagement" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{activeSessions.length}</p>
                <p className="text-sm text-muted-foreground">Active Sessions</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-secondary">
                <Users className="h-6 w-6 text-foreground" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{students.length}</p>
                <p className="text-sm text-muted-foreground">Total Students</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-primary/10">
                <CalendarDays className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold text-foreground">{totalCompleted}</p>
                <p className="text-sm text-muted-foreground">Completed Sessions</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active Sessions Grid */}
      <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-engagement animate-pulse" />
        Live Sessions
      </h2>

      {activeSessions.length === 0 ? (
        <Card className="glass-card">
          <CardContent className="py-12 text-center">
            <Monitor className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
            <p className="text-muted-foreground">No active sessions right now</p>
            <Link to="/sessions">
              <Button variant="link" className="mt-2">Go to Sessions</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {activeSessions.map(session => (
            <ActiveSessionCard key={session.id} session={session} classrooms={classrooms} />
          ))}
        </div>
      )}

      {/* Classroom Status Grid */}
      <h2 className="text-lg font-semibold text-foreground mb-4 mt-8">Classroom Status</h2>
      {classrooms.length === 0 ? (
        <Card className="glass-card">
          <CardContent className="py-12 text-center">
            <Building2 className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
            <p className="text-muted-foreground">No classrooms configured</p>
            <Link to="/classrooms">
              <Button variant="link" className="mt-2">Add Classrooms</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {classrooms.map(room => {
            const roomSessions = sessions.filter(s => s.classroom_id === room.id);
            const activeCount = roomSessions.filter(s => s.status === 'active').length;
            const completedCount = roomSessions.filter(s => s.status === 'completed').length;
            return (
              <Card key={room.id} className="glass-card">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-medium">{room.name}</CardTitle>
                    {activeCount > 0 ? (
                      <Badge className="bg-engagement text-white text-xs">
                        <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse mr-1" />
                        Live
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-xs">Idle</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-xs text-muted-foreground">
                    {room.department && <p>📚 {room.department}</p>}
                    {room.building && <p>🏢 {room.building}{room.room_number ? ` — ${room.room_number}` : ''}</p>}
                    <div className="flex gap-4 pt-2 border-t border-border">
                      <span>{activeCount} active</span>
                      <span>{completedCount} completed</span>
                      <span>{roomSessions.length} total</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </MainLayout>
  );
}

function ActiveSessionCard({ session, classrooms }: { session: import('@/types/database').Session; classrooms: import('@/hooks/useClassrooms').Classroom[] }) {
  const { attendance } = useAttendance(session.id);
  const { emotionDistribution } = useEmotionLogs(session.id);
  const classroom = classrooms.find(c => c.id === session.classroom_id);

  const totalEmotions = Object.values(emotionDistribution).reduce((a, b) => a + b, 0);
  const engagementRate = totalEmotions > 0
    ? Math.round(((emotionDistribution.engagement as number) / totalEmotions) * 100)
    : 0;

  return (
    <Card className="glass-card border-engagement/20 hover:shadow-lg transition-shadow">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-sm font-medium">{session.session_name}</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              {session.course_name || 'No course'}
            </p>
          </div>
          <Badge className="bg-engagement text-white text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse mr-1" />
            Live
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {classroom && (
          <p className="text-xs text-muted-foreground">📍 {classroom.name}</p>
        )}
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Attendance</span>
          <span className="font-medium text-foreground">{attendance.length} present</span>
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Engagement</span>
            <span className="font-medium text-foreground">{engagementRate}%</span>
          </div>
          <Progress value={engagementRate} className="h-1.5" />
        </div>
        <Link to={`/live/${session.id}`}>
          <Button size="sm" variant="outline" className="w-full mt-2 text-xs">
            <Monitor className="h-3.5 w-3.5 mr-1" /> View Live
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
