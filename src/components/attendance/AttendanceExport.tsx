import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';
import { format } from 'date-fns';
import type { Attendance, Student, Session } from '@/types/database';
import { toast } from 'sonner';

interface AttendanceExportProps {
  attendance: (Attendance & { student?: Student })[];
  session: Session;
  totalStudents?: number;
}

export function AttendanceExport({ attendance, session, totalStudents }: AttendanceExportProps) {
  const exportToCSV = () => {
    // Filter only records with valid student data
    const validRecords = attendance.filter(record => record.student != null);
    
    if (validRecords.length === 0) {
      toast.error('No attendance data to export');
      return;
    }

    // CSV headers
    const headers = [
      'No.',
      'Student Code',
      'First Name',
      'Last Name',
      'Email',
      'Marked At',
      'Confidence Score',
      'Session Name',
      'Course Name',
      'Instructor',
    ];

    // CSV rows with numbering
    const rows = validRecords.map((record, index) => [
      (index + 1).toString(),
      record.student!.student_code,
      record.student!.first_name,
      record.student!.last_name,
      record.student!.email || '',
      format(new Date(record.marked_at), 'yyyy-MM-dd HH:mm:ss'),
      record.confidence_score?.toFixed(2) || '',
      session.session_name,
      session.course_name || '',
      session.instructor_name || '',
    ]);

    // Build CSV content
    const csvContent = [
      headers.join(','),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
    ].join('\n');

    // Add summary at the end
    const summary = [
      '',
      `"Session Summary"`,
      `"Total Present",${validRecords.length}`,
      `"Total Students",${totalStudents || 'N/A'}`,
      `"Attendance Rate",${totalStudents ? ((validRecords.length / totalStudents) * 100).toFixed(1) + '%' : 'N/A'}`,
      `"Session Start",${session.started_at ? format(new Date(session.started_at), 'yyyy-MM-dd HH:mm:ss') : 'N/A'}`,
      `"Session End",${session.ended_at ? format(new Date(session.ended_at), 'yyyy-MM-dd HH:mm:ss') : 'Ongoing'}`,
    ].join('\n');

    const fullContent = csvContent + '\n' + summary;

    // Download
    const blob = new Blob([fullContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `attendance_${session.session_name.replace(/\s+/g, '_')}_${format(new Date(), 'yyyy-MM-dd')}.csv`
    );
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    toast.success(`Exported ${validRecords.length} attendance records`);
  };

  return (
    <Button variant="outline" size="sm" onClick={exportToCSV} className="gap-2">
      <Download className="h-4 w-4" />
      Export CSV
    </Button>
  );
}
