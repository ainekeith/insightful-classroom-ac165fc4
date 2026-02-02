import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { 
  Users, 
  UserCheck, 
  UserX, 
  Clock, 
  TrendingUp,
  Award
} from 'lucide-react';
import type { Attendance, Student, Session } from '@/types/database';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface AttendanceAnalyticsProps {
  attendance: (Attendance & { student?: Student })[];
  students: Student[];
  session?: Session;
  className?: string;
}

export function AttendanceAnalytics({
  attendance,
  students,
  session,
  className,
}: AttendanceAnalyticsProps) {
  const analytics = useMemo(() => {
    const totalStudents = students.length;
    const presentCount = attendance.length;
    const absentCount = totalStudents - presentCount;
    const attendanceRate = totalStudents > 0 ? (presentCount / totalStudents) * 100 : 0;

    // Calculate average confidence score
    const validConfidences = attendance.filter(a => a.confidence_score !== null);
    const avgConfidence = validConfidences.length > 0
      ? validConfidences.reduce((sum, a) => sum + (a.confidence_score || 0), 0) / validConfidences.length
      : 0;

    // Get first and last attendance times
    const sortedByTime = [...attendance].sort(
      (a, b) => new Date(a.marked_at).getTime() - new Date(b.marked_at).getTime()
    );
    const firstAttendance = sortedByTime[0];
    const lastAttendance = sortedByTime[sortedByTime.length - 1];

    // Calculate time span
    let timeSpanMinutes = 0;
    if (firstAttendance && lastAttendance) {
      timeSpanMinutes = Math.round(
        (new Date(lastAttendance.marked_at).getTime() - 
         new Date(firstAttendance.marked_at).getTime()) / 60000
      );
    }

    // Get absent students
    const presentIds = new Set(attendance.map(a => a.student_id));
    const absentStudents = students.filter(s => !presentIds.has(s.id));

    // Recognition method breakdown
    const faceRecognized = attendance.filter(a => a.confidence_score !== null && a.confidence_score > 0).length;
    const manuallyMarked = attendance.filter(a => a.confidence_score === null || a.confidence_score === 0).length;

    return {
      totalStudents,
      presentCount,
      absentCount,
      attendanceRate,
      avgConfidence,
      firstAttendance,
      lastAttendance,
      timeSpanMinutes,
      absentStudents,
      faceRecognized,
      manuallyMarked,
    };
  }, [attendance, students]);

  const getAttendanceColor = (rate: number) => {
    if (rate >= 90) return 'text-engagement';
    if (rate >= 70) return 'text-primary';
    if (rate >= 50) return 'text-confusion';
    return 'text-frustration';
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Main Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{analytics.totalStudents}</p>
                <p className="text-xs text-muted-foreground">Total Students</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-engagement/10">
                <UserCheck className="h-5 w-5 text-engagement" />
              </div>
              <div>
                <p className="text-2xl font-bold">{analytics.presentCount}</p>
                <p className="text-xs text-muted-foreground">Present</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-frustration/10">
                <UserX className="h-5 w-5 text-frustration" />
              </div>
              <div>
                <p className="text-2xl font-bold">{analytics.absentCount}</p>
                <p className="text-xs text-muted-foreground">Absent</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/50">
          <CardContent className="pt-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <TrendingUp className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className={cn("text-2xl font-bold", getAttendanceColor(analytics.attendanceRate))}>
                  {analytics.attendanceRate.toFixed(0)}%
                </p>
                <p className="text-xs text-muted-foreground">Attendance Rate</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Attendance Progress Bar */}
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center justify-between">
            <span>Attendance Progress</span>
            <span className={cn("text-lg font-bold", getAttendanceColor(analytics.attendanceRate))}>
              {analytics.presentCount} / {analytics.totalStudents}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Progress 
            value={analytics.attendanceRate} 
            className="h-3"
          />
          <div className="flex justify-between mt-2 text-xs text-muted-foreground">
            <span>0%</span>
            <span>50%</span>
            <span>100%</span>
          </div>
        </CardContent>
      </Card>

      {/* Recognition Method Breakdown */}
      <Card className="bg-card/50 border-border/50">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Recognition Method</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-muted-foreground">Face Recognition</span>
                <span className="text-sm font-medium">{analytics.faceRecognized}</span>
              </div>
              <Progress 
                value={analytics.presentCount > 0 ? (analytics.faceRecognized / analytics.presentCount) * 100 : 0} 
                className="h-2"
              />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-muted-foreground">Manual Entry</span>
                <span className="text-sm font-medium">{analytics.manuallyMarked}</span>
              </div>
              <Progress 
                value={analytics.presentCount > 0 ? (analytics.manuallyMarked / analytics.presentCount) * 100 : 0} 
                className="h-2"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Time Stats */}
      {analytics.firstAttendance && (
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Timing Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground text-xs">First Arrival</p>
                <p className="font-medium">
                  {format(new Date(analytics.firstAttendance.marked_at), 'h:mm a')}
                </p>
              </div>
              {analytics.lastAttendance && (
                <div>
                  <p className="text-muted-foreground text-xs">Last Arrival</p>
                  <p className="font-medium">
                    {format(new Date(analytics.lastAttendance.marked_at), 'h:mm a')}
                  </p>
                </div>
              )}
              <div>
                <p className="text-muted-foreground text-xs">Time Span</p>
                <p className="font-medium">{analytics.timeSpanMinutes} min</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Absent Students List */}
      {analytics.absentStudents.length > 0 && (
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center justify-between">
              <span className="flex items-center gap-2">
                <UserX className="h-4 w-4 text-frustration" />
                Absent Students
              </span>
              <Badge variant="secondary" className="text-xs">
                {analytics.absentStudents.length}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {analytics.absentStudents.slice(0, 10).map((student) => (
                <Badge 
                  key={student.id} 
                  variant="outline"
                  className="text-xs py-1"
                >
                  {student.first_name} {student.last_name}
                </Badge>
              ))}
              {analytics.absentStudents.length > 10 && (
                <Badge variant="secondary" className="text-xs py-1">
                  +{analytics.absentStudents.length - 10} more
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Confidence Score */}
      {analytics.avgConfidence > 0 && (
        <Card className="bg-card/50 border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Award className="h-4 w-4 text-engagement" />
              Recognition Accuracy
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="text-3xl font-bold text-engagement">
                {(analytics.avgConfidence * 100).toFixed(1)}%
              </div>
              <div className="text-sm text-muted-foreground">
                Average confidence score across {analytics.faceRecognized} face recognitions
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
