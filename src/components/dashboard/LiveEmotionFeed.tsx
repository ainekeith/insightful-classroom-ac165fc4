import { useEffect, useState } from 'react';
import { Activity, User } from 'lucide-react';
import { format } from 'date-fns';
import { EmotionBadge } from './EmotionBadge';
import type { EmotionLog, Student } from '@/types/database';
import { cn } from '@/lib/utils';

interface LiveEmotionFeedProps {
  logs: (EmotionLog & { student?: Student })[];
  maxItems?: number;
  className?: string;
}

export function LiveEmotionFeed({ logs, maxItems = 10, className }: LiveEmotionFeedProps) {
  const [displayLogs, setDisplayLogs] = useState(logs.slice(0, maxItems));

  useEffect(() => {
    setDisplayLogs(logs.slice(0, maxItems));
  }, [logs, maxItems]);

  if (displayLogs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
        <Activity className="h-12 w-12 mb-3 opacity-50" />
        <p>No emotion data captured yet</p>
        <p className="text-sm mt-1">Start a session to begin tracking</p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-2 overflow-y-auto scrollbar-thin", className)}>
      {displayLogs.map((log, index) => (
        <div 
          key={log.id}
          className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors fade-in"
          style={{ animationDelay: `${index * 30}ms` }}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
            {log.student?.face_image_url ? (
              <img 
                src={log.student.face_image_url} 
                alt={log.student.first_name}
                className="h-10 w-10 rounded-full object-cover"
              />
            ) : (
              <User className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
          
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">
              {log.student 
                ? `${log.student.first_name} ${log.student.last_name}`
                : 'Unidentified'
              }
            </p>
            <p className="text-xs text-muted-foreground">
              {format(new Date(log.timestamp), 'h:mm:ss a')}
            </p>
          </div>

          <EmotionBadge 
            emotion={log.emotion} 
            confidence={log.confidence}
            size="sm"
          />
        </div>
      ))}
    </div>
  );
}
