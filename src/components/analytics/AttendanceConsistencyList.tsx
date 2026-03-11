import { Progress } from '@/components/ui/progress';

interface AttendanceConsistencyListProps {
  data: { studentId: string; studentName: string; sessionsAttended: number; totalSessions: number; consistencyRate: number }[];
}

export function AttendanceConsistencyList({ data }: AttendanceConsistencyListProps) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-[200px] text-muted-foreground">
        No attendance data available
      </div>
    );
  }

  const getStatusColor = (rate: number) => {
    if (rate >= 80) return 'text-engagement';
    if (rate >= 50) return 'text-confusion';
    return 'text-frustration';
  };

  return (
    <div className="space-y-3 max-h-[400px] overflow-y-auto scrollbar-thin">
      {data.map((student) => (
        <div key={student.studentId} className="flex items-center gap-4 p-3 rounded-lg bg-secondary/30">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{student.studentName}</p>
            <p className="text-xs text-muted-foreground">
              {student.sessionsAttended}/{student.totalSessions} sessions
            </p>
          </div>
          <div className="flex items-center gap-3 w-48">
            <Progress value={student.consistencyRate} className="h-2 flex-1" />
            <span className={`text-sm font-semibold w-12 text-right ${getStatusColor(student.consistencyRate)}`}>
              {student.consistencyRate}%
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
