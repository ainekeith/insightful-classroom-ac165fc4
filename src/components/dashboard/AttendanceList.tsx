import { CheckCircle2, User, UserCheck } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import type { Attendance, Student } from '@/types/database';
import { cn } from '@/lib/utils';
import { useState, useEffect } from 'react';

interface AttendanceListProps {
  attendance: (Attendance & { student?: Student })[];
  className?: string;
}

export function AttendanceList({ attendance, className }: AttendanceListProps) {
  // Track newly added items for animation
  const [newItems, setNewItems] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (attendance.length > 0) {
      const latestId = attendance[0]?.id;
      if (latestId && !newItems.has(latestId)) {
        setNewItems(prev => new Set([...prev, latestId]));
        // Remove highlight after 3 seconds
        setTimeout(() => {
          setNewItems(prev => {
            const next = new Set(prev);
            next.delete(latestId);
            return next;
          });
        }, 3000);
      }
    }
  }, [attendance]);

  if (attendance.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <User className="h-12 w-12 mb-3 opacity-50" />
        <p>No attendance records yet</p>
        <p className="text-xs mt-1">Students will appear here when recognized</p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      {attendance.map((record, index) => {
        const isNew = newItems.has(record.id);
        const isRecent = new Date(record.marked_at).getTime() > Date.now() - 60000; // Within last minute
        
        return (
          <div 
            key={record.id}
            className={cn(
              "flex items-center gap-3 p-3 rounded-lg transition-all duration-500 slide-up",
              isNew 
                ? "bg-engagement/20 border border-engagement/40 scale-[1.02]" 
                : "bg-secondary/30 hover:bg-secondary/50",
              isRecent && !isNew && "border-l-2 border-l-engagement/50"
            )}
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <div className={cn(
              "flex h-10 w-10 items-center justify-center rounded-full",
              isNew ? "bg-engagement/20" : "bg-primary/10"
            )}>
              {record.student?.face_image_url ? (
                <img 
                  src={record.student.face_image_url} 
                  alt={record.student.first_name}
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <User className={cn(
                  "h-5 w-5",
                  isNew ? "text-engagement" : "text-primary"
                )} />
              )}
            </div>
            
            <div className="flex-1 min-w-0">
              <p className={cn(
                "text-sm font-medium truncate",
                isNew ? "text-engagement" : "text-foreground"
              )}>
                {record.student 
                  ? `${record.student.first_name} ${record.student.last_name}`
                  : 'Unknown Student'
                }
              </p>
              <p className="text-xs text-muted-foreground">
                {record.student?.student_code}
              </p>
            </div>

            <div className="text-right">
              <div className={cn(
                "flex items-center gap-1.5",
                isNew ? "text-engagement" : "text-engagement/80"
              )}>
                {isNew ? (
                  <UserCheck className="h-4 w-4 animate-pulse" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <span className="text-xs font-medium">
                  {isNew ? "Just arrived!" : "Present"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isRecent 
                  ? formatDistanceToNow(new Date(record.marked_at), { addSuffix: true })
                  : format(new Date(record.marked_at), 'h:mm a')
                }
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
