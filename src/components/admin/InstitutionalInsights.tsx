import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, TrendingDown, TrendingUp } from 'lucide-react';

interface InstitutionalInsightsProps {
  courseStats: {
    courseName: string;
    sessionCount: number;
    avgAttendance: number;
    avgEngagement: number;
    avgConfusion: number;
    avgBoredom: number;
    avgFrustration: number;
  }[];
  attendanceConsistency: {
    studentId: string;
    studentName: string;
    consistencyRate: number;
    sessionsAttended: number;
    totalSessions: number;
  }[];
  onExport: () => void;
}

export function InstitutionalInsights({ courseStats, attendanceConsistency }: InstitutionalInsightsProps) {
  // Early warnings: courses with avg engagement below 40% or high frustration/confusion
  const warningCourses = courseStats.filter(
    c => c.avgEngagement < 40 || c.avgFrustration > 30 || c.avgConfusion > 40
  );

  // Disengaged students: consistency < 50%
  const disengagedStudents = attendanceConsistency.filter(s => s.consistencyRate < 50);

  return (
    <div className="space-y-6">
      {/* Early Warnings */}
      {warningCourses.length > 0 && (
        <div className="glass-card p-6 border-frustration/20">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="h-5 w-5 text-frustration" />
            <h3 className="text-lg font-semibold text-foreground">Early Warning Indicators</h3>
          </div>
          <div className="space-y-3">
            {warningCourses.map(course => (
              <div key={course.courseName} className="flex items-center justify-between p-3 rounded-lg bg-frustration/5 border border-frustration/10">
                <div>
                  <p className="font-medium text-foreground">{course.courseName}</p>
                  <p className="text-xs text-muted-foreground">{course.sessionCount} sessions</p>
                </div>
                <div className="flex items-center gap-3">
                  {course.avgEngagement < 40 && (
                    <Badge variant="outline" className="text-frustration border-frustration/30">
                      <TrendingDown className="h-3 w-3 mr-1" />
                      Low Engagement {course.avgEngagement}%
                    </Badge>
                  )}
                  {course.avgConfusion > 40 && (
                    <Badge variant="outline" className="text-confusion border-confusion/30">
                      High Confusion {course.avgConfusion}%
                    </Badge>
                  )}
                  {course.avgFrustration > 30 && (
                    <Badge variant="outline" className="text-frustration border-frustration/30">
                      High Frustration {course.avgFrustration}%
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Course Performance Table */}
      <div className="glass-card overflow-hidden">
        <div className="p-6 pb-0">
          <h3 className="text-lg font-semibold text-foreground mb-4">Course Performance Overview</h3>
        </div>
        {courseStats.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            No completed sessions to analyze
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Course</TableHead>
                <TableHead>Sessions</TableHead>
                <TableHead>Avg Attendance</TableHead>
                <TableHead>Engagement</TableHead>
                <TableHead>Confusion</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {courseStats.map(course => (
                <TableRow key={course.courseName}>
                  <TableCell className="font-medium">{course.courseName}</TableCell>
                  <TableCell>{course.sessionCount}</TableCell>
                  <TableCell>{course.avgAttendance} students</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {course.avgEngagement >= 50 ? (
                        <TrendingUp className="h-3 w-3 text-engagement" />
                      ) : (
                        <TrendingDown className="h-3 w-3 text-frustration" />
                      )}
                      {course.avgEngagement}%
                    </div>
                  </TableCell>
                  <TableCell>{course.avgConfusion}%</TableCell>
                  <TableCell>
                    <Badge variant={course.avgEngagement >= 50 ? 'default' : 'destructive'}>
                      {course.avgEngagement >= 50 ? 'Healthy' : 'Needs Attention'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {/* Disengaged Students Warning */}
      {disengagedStudents.length > 0 && (
        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold text-foreground mb-4">
            Students At Risk ({disengagedStudents.length})
          </h3>
          <p className="text-sm text-muted-foreground mb-4">
            Students with attendance consistency below 50%
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {disengagedStudents.slice(0, 10).map(s => (
              <div key={s.studentId} className="flex items-center justify-between p-3 rounded-lg bg-secondary/30">
                <span className="text-sm font-medium text-foreground">{s.studentName}</span>
                <span className="text-sm text-frustration font-semibold">{s.consistencyRate}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
