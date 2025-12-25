import { CheckCircle2, User } from 'lucide-react';
import { format } from 'date-fns';
import type { Attendance, Student } from '@/types/database';
import { cn } from '@/lib/utils';

interface AttendanceListProps {
  attendance: (Attendance & { student?: Student })[];
  className?: string;
}

export function AttendanceList({ attendance, className }: AttendanceListProps) {
  if (attendance.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <User className="h-12 w-12 mb-3 opacity-50" />
        <p>No attendance records yet</p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      {attendance.map((record, index) => (
        <div 
          key={record.id}
          className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors slide-up"
          style={{ animationDelay: `${index * 50}ms` }}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
            {record.student?.face_image_url ? (
              <img 
                src={record.student.face_image_url} 
                alt={record.student.first_name}
                className="h-10 w-10 rounded-full object-cover"
              />
            ) : (
              <User className="h-5 w-5 text-primary" />
            )}
          </div>
          
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">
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
            <div className="flex items-center gap-1.5 text-engagement">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-xs font-medium">Present</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {format(new Date(record.marked_at), 'h:mm a')}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
