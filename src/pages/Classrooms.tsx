import { useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { useClassrooms } from '@/hooks/useClassrooms';
import { useSessions } from '@/hooks/useSessions';
import { useStudents } from '@/hooks/useStudents';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Building2, Plus, Users, CalendarDays, Trash2, Monitor } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export default function Classrooms() {
  const { classrooms, isLoading, createClassroom, deleteClassroom } = useClassrooms();
  const { sessions } = useSessions();
  const { students } = useStudents();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', department: '', building: '', room_number: '', capacity: '' });

  const handleCreate = () => {
    if (!form.name.trim()) return;
    createClassroom.mutate(
      {
        name: form.name,
        department: form.department || undefined,
        building: form.building || undefined,
        room_number: form.room_number || undefined,
        capacity: form.capacity ? parseInt(form.capacity) : undefined,
      },
      { onSuccess: () => { setOpen(false); setForm({ name: '', department: '', building: '', room_number: '', capacity: '' }); } }
    );
  };

  return (
    <MainLayout>
      <header className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Classrooms</h1>
            <p className="text-muted-foreground mt-1">Multi-classroom monitoring and management</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="glow" size="lg">
                <Plus className="h-5 w-5" /> Add Classroom
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Classroom</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div><Label>Name *</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Room 101" /></div>
                <div><Label>Department</Label><Input value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))} placeholder="Computer Science" /></div>
                <div className="grid grid-cols-2 gap-4">
                  <div><Label>Building</Label><Input value={form.building} onChange={e => setForm(f => ({ ...f, building: e.target.value }))} placeholder="Main Building" /></div>
                  <div><Label>Room Number</Label><Input value={form.room_number} onChange={e => setForm(f => ({ ...f, room_number: e.target.value }))} placeholder="101" /></div>
                </div>
                <div><Label>Capacity</Label><Input type="number" value={form.capacity} onChange={e => setForm(f => ({ ...f, capacity: e.target.value }))} placeholder="40" /></div>
                <Button onClick={handleCreate} className="w-full" disabled={!form.name.trim()}>Create Classroom</Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </header>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Card className="glass-card">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-primary/10"><Building2 className="h-6 w-6 text-primary" /></div>
              <div>
                <p className="text-2xl font-bold text-foreground">{classrooms.length}</p>
                <p className="text-sm text-muted-foreground">Total Classrooms</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-engagement/10"><Monitor className="h-6 w-6 text-engagement" /></div>
              <div>
                <p className="text-2xl font-bold text-foreground">
                  {sessions.filter(s => s.status === 'active').length}
                </p>
                <p className="text-sm text-muted-foreground">Active Sessions</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-secondary"><Users className="h-6 w-6 text-foreground" /></div>
              <div>
                <p className="text-2xl font-bold text-foreground">{students.length}</p>
                <p className="text-sm text-muted-foreground">Total Students</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Classroom Cards */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading classrooms...</div>
      ) : classrooms.length === 0 ? (
        <div className="text-center py-16">
          <Building2 className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
          <h3 className="text-lg font-medium text-foreground mb-2">No classrooms yet</h3>
          <p className="text-muted-foreground mb-4">Add your first classroom to start multi-room monitoring.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {classrooms.map(room => {
            const roomSessions = sessions.filter(s => (s as any).classroom_id === room.id);
            const activeSessions = roomSessions.filter(s => s.status === 'active');
            return (
              <Card key={room.id} className="glass-card hover:shadow-lg transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-base">{room.name}</CardTitle>
                    <div className="flex items-center gap-2">
                      {activeSessions.length > 0 && (
                        <Badge variant="default" className="bg-engagement text-white">
                          <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse mr-1" /> Live
                        </Badge>
                      )}
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => deleteClassroom.mutate(room.id)}>
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {room.department && (
                    <p className="text-sm text-muted-foreground">📚 {room.department}</p>
                  )}
                  {room.building && (
                    <p className="text-sm text-muted-foreground">🏢 {room.building}{room.room_number ? ` - ${room.room_number}` : ''}</p>
                  )}
                  {room.capacity && (
                    <p className="text-sm text-muted-foreground">👥 Capacity: {room.capacity}</p>
                  )}
                  <div className="flex items-center gap-4 pt-2 border-t border-border mt-3">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {roomSessions.length} sessions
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
