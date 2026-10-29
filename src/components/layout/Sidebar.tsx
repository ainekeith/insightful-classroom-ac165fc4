import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Users, 
  CalendarDays, 
  BarChart3, 
  Settings,
  Camera,
  ChevronLeft,
  ChevronRight,
  Brain,
  LogOut,
  Shield,
  Baby,
  Building2,
  Monitor,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from './ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { useSidebar } from '@/contexts/SidebarContext';
import { useInstitution } from '@/contexts/InstitutionContext';

const navItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/' },
  { icon: CalendarDays, label: 'Sessions', path: '/sessions' },
  { icon: Building2, label: 'Courses and timetable', path: '/courses' },
  { icon: Users, label: 'Students', path: '/students' },
  { icon: Camera, label: 'Capture', path: '/capture' },
  { icon: BarChart3, label: 'Analytics', path: '/analytics' },
  { icon: Building2, label: 'Classrooms', path: '/classrooms' },
  { icon: Monitor, label: 'Monitoring', path: '/monitoring' },
  { icon: Baby, label: 'Early Childhood', path: '/early-childhood' },
  { icon: Settings, label: 'Settings', path: '/settings' },
  { icon: Shield, label: 'Admin', path: '/admin' },
];

export function Sidebar() {
  const { collapsed, toggle } = useSidebar();
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, user } = useAuth();
  const { active, institutions, select, isStaff, isAdmin } = useInstitution();
  const visibleItems = navItems.filter(item => item.path === '/admin' ? isAdmin : ['/', '/sessions', '/courses', '/settings'].includes(item.path) || isStaff);

  return (
    <aside 
      className={cn(
        "fixed left-0 top-0 z-40 h-screen bg-sidebar border-r border-sidebar-border transition-all duration-300",
        collapsed ? "w-20" : "w-64"
      )}
    >
      {/* Logo */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <Brain className="h-6 w-6 text-primary" />
          </div>
          {!collapsed && (
            <div className="fade-in">
              <h1 className="text-lg font-semibold text-foreground">SCASED</h1>
              <p className="text-xs text-muted-foreground">Smart Classroom System</p>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex flex-col gap-1 p-3 mt-4">
        {!collapsed && <div className="mb-3 space-y-1">
          <label htmlFor="active-institution" className="text-xs text-muted-foreground">Institution</label>
          <select id="active-institution" className="w-full rounded border bg-background p-2 text-sm" value={active?.id ?? ''} onChange={event => select(event.target.value)}>
            {!institutions.length && <option value="">Awaiting invitation</option>}
            {institutions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <p className="text-xs capitalize text-muted-foreground">{active?.role === 'admin' ? 'Institution administrator' : active?.role ?? 'Pending membership'}</p>
        </div>}
        {visibleItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                isActive 
                  ? "bg-primary/10 text-primary" 
                  : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground",
                collapsed && "justify-center px-0"
              )}
            >
              <item.icon className={cn("h-5 w-5 shrink-0", isActive && "text-primary")} />
              {!collapsed && <span className="fade-in">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Collapse Button */}
      <Button
        variant="ghost"
        size="icon"
        className="absolute -right-3 top-20 h-6 w-6 rounded-full border border-border bg-background shadow-sm"
        onClick={toggle}
      >
        {collapsed ? (
          <ChevronRight className="h-3 w-3" />
        ) : (
          <ChevronLeft className="h-3 w-3" />
        )}
      </Button>

      {/* Footer */}
      <div className="absolute bottom-4 left-4 right-4 fade-in">
        <div className="flex items-center justify-center gap-2 mb-3">
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            onClick={async () => {
              await signOut();
              navigate('/auth');
            }}
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
        {!collapsed && (
          <div className="rounded-lg bg-secondary/50 p-3 text-center">
            <p className="text-xs text-muted-foreground truncate">
              {user?.email ?? 'SCASED'}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              v1.0.0
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
