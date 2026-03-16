import { cn } from '@/lib/utils';
import type { EmotionLog, Student } from '@/types/database';

interface ClassroomOverviewProps {
  logs: (EmotionLog & { student?: Student | null })[];
  studentCount: number;
  presentCount: number;
}

function getStudentAttention(logs: (EmotionLog & { student?: Student | null })[], studentId: string) {
  const studentLogs = logs.filter(l => l.student_id === studentId);
  if (studentLogs.length === 0) return 50;
  const engaged = studentLogs.filter(l => l.emotion === 'engagement').length;
  return Math.round((engaged / studentLogs.length) * 100);
}

function getAttentionEmoji(level: number) {
  if (level >= 70) return '🌟';
  if (level >= 40) return '😐';
  return '😴';
}

export function ClassroomOverview({ logs, studentCount, presentCount }: ClassroomOverviewProps) {
  // Get unique students from logs
  const studentMap = new Map<string, { name: string; attention: number }>();
  
  logs.forEach(log => {
    if (log.student_id && log.student && !studentMap.has(log.student_id)) {
      studentMap.set(log.student_id, {
        name: `${log.student.first_name} ${log.student.last_name}`,
        attention: getStudentAttention(logs, log.student_id),
      });
    }
  });

  const students = Array.from(studentMap.entries()).map(([id, data]) => ({
    id,
    ...data,
  }));

  // Sort: lowest attention first (needs help)
  students.sort((a, b) => a.attention - b.attention);

  return (
    <div className="space-y-3">
      {/* Summary */}
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">
          {presentCount} of {studentCount} learners present
        </span>
        <span className="text-muted-foreground">
          {students.filter(s => s.attention < 40).length} need attention
        </span>
      </div>

      {/* Student list */}
      {students.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <span className="text-3xl block mb-2">👶</span>
          <p className="text-sm">No learner data yet</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[350px] overflow-y-auto scrollbar-thin">
          {students.map(student => (
            <div
              key={student.id}
              className={cn(
                "flex items-center gap-3 p-3 rounded-lg transition-colors",
                student.attention >= 70 && "bg-engagement/10",
                student.attention >= 40 && student.attention < 70 && "bg-confusion/10",
                student.attention < 40 && "bg-frustration/10 border border-frustration/20",
              )}
            >
              <span className="text-2xl">{getAttentionEmoji(student.attention)}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{student.name}</p>
                <div className="flex items-center gap-2 mt-1">
                  <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        student.attention >= 70 && "bg-engagement",
                        student.attention >= 40 && student.attention < 70 && "bg-confusion",
                        student.attention < 40 && "bg-frustration",
                      )}
                      style={{ width: `${student.attention}%` }}
                    />
                  </div>
                  <span className="text-xs text-muted-foreground w-8 text-right">
                    {student.attention}%
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
