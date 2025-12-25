import { Clock, Users, Play, Square, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Session } from '@/types/database';
import { format, formatDistanceToNow } from 'date-fns';

interface SessionCardProps {
  session: Session;
  attendanceCount?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onClick?: () => void;
}

const statusConfig = {
  pending: {
    label: 'Pending',
    className: 'bg-muted text-muted-foreground',
    icon: Clock,
  },
  active: {
    label: 'Live',
    className: 'bg-engagement/20 text-engagement',
    icon: Play,
  },
  completed: {
    label: 'Completed',
    className: 'bg-primary/20 text-primary',
    icon: CheckCircle2,
  },
};

export function SessionCard({ 
  session, 
  attendanceCount = 0, 
  onStart, 
  onEnd,
  onClick 
}: SessionCardProps) {
  const status = statusConfig[session.status];
  const StatusIcon = status.icon;

  return (
    <div 
      className={cn(
        "glass-card p-5 transition-all duration-200 cursor-pointer hover:border-primary/30",
        session.status === 'active' && "border-engagement/30 glow-effect"
      )}
      onClick={onClick}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium", status.className)}>
              <StatusIcon className="h-3 w-3" />
              {status.label}
              {session.status === 'active' && (
                <span className="h-1.5 w-1.5 rounded-full bg-engagement animate-pulse" />
              )}
            </span>
          </div>
          
          <h3 className="text-lg font-semibold text-foreground">{session.session_name}</h3>
          
          {session.course_name && (
            <p className="text-sm text-muted-foreground mt-1">{session.course_name}</p>
          )}
          
          <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <Users className="h-4 w-4" />
              <span>{attendanceCount} students</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="h-4 w-4" />
              <span>
                {session.started_at 
                  ? formatDistanceToNow(new Date(session.started_at), { addSuffix: true })
                  : format(new Date(session.created_at), 'MMM d, h:mm a')
                }
              </span>
            </div>
          </div>
        </div>

        <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
          {session.status === 'pending' && onStart && (
            <Button size="sm" variant="glow" onClick={onStart}>
              <Play className="h-4 w-4" />
              Start
            </Button>
          )}
          {session.status === 'active' && onEnd && (
            <Button size="sm" variant="destructive" onClick={onEnd}>
              <Square className="h-4 w-4" />
              End
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
