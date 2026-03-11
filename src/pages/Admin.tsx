import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { InstitutionalInsights } from '@/components/admin/InstitutionalInsights';
import { useAnalyticsData } from '@/hooks/useAnalyticsData';
import { toast } from 'sonner';
import { Shield, UserCog, Building2, Download } from 'lucide-react';

interface UserWithRole {
  user_id: string;
  display_name: string | null;
  email: string;
  role: string | null;
}

export default function Admin() {
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [loading, setLoading] = useState(true);
  const { courseStats, attendanceConsistency, loading: analyticsLoading } = useAnalyticsData();

  const fetchUsers = async () => {
    setLoading(true);
    const { data: profiles, error } = await supabase.from('profiles').select('user_id, display_name');
    if (error) { toast.error('Failed to load users'); setLoading(false); return; }
    const { data: roles } = await supabase.from('user_roles').select('user_id, role');
    const roleMap = new Map(roles?.map(r => [r.user_id, r.role]) ?? []);
    const combined: UserWithRole[] = (profiles ?? []).map(p => ({
      user_id: p.user_id,
      display_name: p.display_name,
      email: p.display_name ?? p.user_id,
      role: roleMap.get(p.user_id) ?? null,
    }));
    setUsers(combined);
    setLoading(false);
  };

  useEffect(() => { fetchUsers(); }, []);

  const updateRole = async (userId: string, newRole: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { toast.error('You must be logged in'); return; }
    const response = await supabase.functions.invoke('manage-roles', { body: { user_id: userId, role: newRole } });
    if (response.error) { toast.error(`Failed to update role: ${response.error.message}`); return; }
    if (response.data?.error) { toast.error(`Failed to update role: ${response.data.error}`); return; }
    toast.success('Role updated');
    fetchUsers();
  };

  const roleBadgeVariant = (role: string | null) => {
    switch (role) {
      case 'admin': return 'destructive';
      case 'instructor': return 'default';
      case 'student': return 'secondary';
      default: return 'outline';
    }
  };

  const exportInsightsReport = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      coursePerformance: courseStats,
      attendanceConsistency: attendanceConsistency.map(s => ({
        student: s.studentName,
        attended: s.sessionsAttended,
        total: s.totalSessions,
        rate: s.consistencyRate,
      })),
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `institutional-insights-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <MainLayout>
      <header className="mb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Shield className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-foreground">Administration</h1>
              <p className="text-muted-foreground mt-1">Manage roles and view institutional insights</p>
            </div>
          </div>
        </div>
      </header>

      <Tabs defaultValue="roles" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="roles" className="flex items-center gap-2">
            <UserCog className="h-4 w-4" />
            Role Management
          </TabsTrigger>
          <TabsTrigger value="insights" className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            Institutional Insights
          </TabsTrigger>
        </TabsList>

        <TabsContent value="roles">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : users.length === 0 ? (
            <div className="glass-card p-12 text-center">
              <UserCog className="h-16 w-16 mx-auto mb-4 text-muted-foreground/50" />
              <h3 className="text-lg font-semibold text-foreground mb-2">No users found</h3>
              <p className="text-muted-foreground">Users will appear here after signing up.</p>
            </div>
          ) : (
            <div className="glass-card overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Current Role</TableHead>
                    <TableHead>Change Role</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.user_id}>
                      <TableCell className="font-medium">{user.display_name ?? user.user_id.slice(0, 8)}</TableCell>
                      <TableCell><Badge variant={roleBadgeVariant(user.role)}>{user.role ?? 'none'}</Badge></TableCell>
                      <TableCell>
                        <Select value={user.role ?? ''} onValueChange={(val) => updateRole(user.user_id, val)}>
                          <SelectTrigger className="w-40"><SelectValue placeholder="Select role" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="instructor">Instructor</SelectItem>
                            <SelectItem value="student">Student</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="insights">
          <div className="flex justify-end mb-4">
            <Button variant="outline" onClick={exportInsightsReport}>
              <Download className="h-4 w-4" />
              Export Report
            </Button>
          </div>
          {analyticsLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>
          ) : (
            <InstitutionalInsights
              courseStats={courseStats}
              attendanceConsistency={attendanceConsistency}
              onExport={exportInsightsReport}
            />
          )}
        </TabsContent>
      </Tabs>
    </MainLayout>
  );
}
