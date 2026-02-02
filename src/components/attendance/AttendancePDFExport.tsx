import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FileText, Loader2 } from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import type { Attendance, Student, Session } from '@/types/database';
import { toast } from 'sonner';

interface AttendancePDFExportProps {
  attendance: (Attendance & { student?: Student })[];
  students: Student[];
  session: Session;
}

export function AttendancePDFExport({
  attendance,
  students,
  session,
}: AttendancePDFExportProps) {
  const [isGenerating, setIsGenerating] = useState(false);

  const generatePDF = async () => {
    setIsGenerating(true);
    
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      
      // Calculate analytics
      const totalStudents = students.length;
      const presentCount = attendance.length;
      const absentCount = totalStudents - presentCount;
      const attendanceRate = totalStudents > 0 ? (presentCount / totalStudents) * 100 : 0;
      
      const validConfidences = attendance.filter(a => a.confidence_score !== null && a.confidence_score > 0);
      const avgConfidence = validConfidences.length > 0
        ? validConfidences.reduce((sum, a) => sum + (a.confidence_score || 0), 0) / validConfidences.length
        : 0;
      
      const faceRecognized = attendance.filter(a => a.confidence_score !== null && a.confidence_score > 0).length;
      const manuallyMarked = attendance.filter(a => a.confidence_score === null || a.confidence_score === 0).length;
      
      const presentIds = new Set(attendance.map(a => a.student_id));
      const absentStudents = students.filter(s => !presentIds.has(s.id));
      
      // Sort attendance by time
      const sortedAttendance = [...attendance].sort(
        (a, b) => new Date(a.marked_at).getTime() - new Date(b.marked_at).getTime()
      );
      
      // Header
      doc.setFillColor(30, 41, 59); // slate-800
      doc.rect(0, 0, pageWidth, 40, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(24);
      doc.setFont('helvetica', 'bold');
      doc.text('Attendance Report', 14, 22);
      
      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      doc.text(session.session_name, 14, 32);
      
      // Session info
      let yPos = 50;
      doc.setTextColor(100, 116, 139); // slate-500
      doc.setFontSize(10);
      doc.text(`Generated: ${format(new Date(), 'PPpp')}`, 14, yPos);
      
      yPos += 8;
      if (session.course_name) {
        doc.text(`Course: ${session.course_name}`, 14, yPos);
        yPos += 6;
      }
      if (session.instructor_name) {
        doc.text(`Instructor: ${session.instructor_name}`, 14, yPos);
        yPos += 6;
      }
      if (session.started_at) {
        doc.text(`Session Date: ${format(new Date(session.started_at), 'PPP')}`, 14, yPos);
        yPos += 6;
      }
      
      // Statistics Section
      yPos += 10;
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Summary Statistics', 14, yPos);
      
      yPos += 8;
      
      // Stats boxes
      const boxWidth = (pageWidth - 42) / 4;
      const boxHeight = 25;
      const startX = 14;
      
      // Box 1: Total Students
      doc.setFillColor(241, 245, 249); // slate-100
      doc.roundedRect(startX, yPos, boxWidth, boxHeight, 3, 3, 'F');
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 41, 59);
      doc.text(String(totalStudents), startX + boxWidth/2, yPos + 10, { align: 'center' });
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('Total Students', startX + boxWidth/2, yPos + 18, { align: 'center' });
      
      // Box 2: Present
      doc.setFillColor(220, 252, 231); // green-100
      doc.roundedRect(startX + boxWidth + 4, yPos, boxWidth, boxHeight, 3, 3, 'F');
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(22, 163, 74); // green-600
      doc.text(String(presentCount), startX + boxWidth + 4 + boxWidth/2, yPos + 10, { align: 'center' });
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('Present', startX + boxWidth + 4 + boxWidth/2, yPos + 18, { align: 'center' });
      
      // Box 3: Absent
      doc.setFillColor(254, 226, 226); // red-100
      doc.roundedRect(startX + (boxWidth + 4) * 2, yPos, boxWidth, boxHeight, 3, 3, 'F');
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(220, 38, 38); // red-600
      doc.text(String(absentCount), startX + (boxWidth + 4) * 2 + boxWidth/2, yPos + 10, { align: 'center' });
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('Absent', startX + (boxWidth + 4) * 2 + boxWidth/2, yPos + 18, { align: 'center' });
      
      // Box 4: Attendance Rate
      doc.setFillColor(219, 234, 254); // blue-100
      doc.roundedRect(startX + (boxWidth + 4) * 3, yPos, boxWidth, boxHeight, 3, 3, 'F');
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(37, 99, 235); // blue-600
      doc.text(`${attendanceRate.toFixed(0)}%`, startX + (boxWidth + 4) * 3 + boxWidth/2, yPos + 10, { align: 'center' });
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('Attendance Rate', startX + (boxWidth + 4) * 3 + boxWidth/2, yPos + 18, { align: 'center' });
      
      yPos += boxHeight + 15;
      
      // Recognition breakdown
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 41, 59);
      doc.text('Recognition Method Breakdown', 14, yPos);
      
      yPos += 10;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      
      // Face Recognition bar
      const barWidth = 100;
      const facePercent = presentCount > 0 ? (faceRecognized / presentCount) * 100 : 0;
      doc.setTextColor(100, 116, 139);
      doc.text(`Face Recognition: ${faceRecognized} (${facePercent.toFixed(0)}%)`, 14, yPos);
      yPos += 4;
      doc.setFillColor(226, 232, 240); // slate-200
      doc.roundedRect(14, yPos, barWidth, 6, 2, 2, 'F');
      doc.setFillColor(34, 197, 94); // green-500
      doc.roundedRect(14, yPos, (facePercent / 100) * barWidth, 6, 2, 2, 'F');
      
      yPos += 12;
      const manualPercent = presentCount > 0 ? (manuallyMarked / presentCount) * 100 : 0;
      doc.text(`Manual Entry: ${manuallyMarked} (${manualPercent.toFixed(0)}%)`, 14, yPos);
      yPos += 4;
      doc.setFillColor(226, 232, 240);
      doc.roundedRect(14, yPos, barWidth, 6, 2, 2, 'F');
      doc.setFillColor(59, 130, 246); // blue-500
      doc.roundedRect(14, yPos, (manualPercent / 100) * barWidth, 6, 2, 2, 'F');
      
      yPos += 15;
      
      // Average confidence
      if (avgConfidence > 0) {
        doc.setTextColor(100, 116, 139);
        doc.text(`Average Recognition Confidence: ${(avgConfidence * 100).toFixed(1)}%`, 14, yPos);
        yPos += 10;
      }
      
      // Present Students Table
      yPos += 5;
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 41, 59);
      doc.text('Present Students', 14, yPos);
      yPos += 5;
      
      const presentTableData = sortedAttendance.map((record, index) => [
        String(index + 1),
        record.student ? `${record.student.first_name} ${record.student.last_name}` : 'Unknown',
        record.student?.student_code || '-',
        format(new Date(record.marked_at), 'h:mm a'),
        record.confidence_score && record.confidence_score > 0 
          ? `${(record.confidence_score * 100).toFixed(0)}%` 
          : 'Manual',
      ]);
      
      autoTable(doc, {
        startY: yPos,
        head: [['#', 'Name', 'Student Code', 'Time', 'Method/Confidence']],
        body: presentTableData,
        theme: 'striped',
        headStyles: { 
          fillColor: [30, 41, 59],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 9,
        },
        bodyStyles: {
          fontSize: 9,
          textColor: [51, 65, 85],
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        margin: { left: 14, right: 14 },
      });
      
      // Absent Students Table (if any)
      if (absentStudents.length > 0) {
        // @ts-ignore - autoTable adds finalY to doc
        let newY = (doc as any).lastAutoTable.finalY + 15;
        
        // Check if we need a new page
        if (newY > doc.internal.pageSize.getHeight() - 40) {
          doc.addPage();
          newY = 20;
        }
        
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 41, 59);
        doc.text('Absent Students', 14, newY);
        newY += 5;
        
        const absentTableData = absentStudents.map((student, index) => [
          String(index + 1),
          `${student.first_name} ${student.last_name}`,
          student.student_code,
          student.email || '-',
        ]);
        
        autoTable(doc, {
          startY: newY,
          head: [['#', 'Name', 'Student Code', 'Email']],
          body: absentTableData,
          theme: 'striped',
          headStyles: { 
            fillColor: [220, 38, 38], // red-600
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 9,
          },
          bodyStyles: {
            fontSize: 9,
            textColor: [51, 65, 85],
          },
          alternateRowStyles: {
            fillColor: [254, 242, 242], // red-50
          },
          margin: { left: 14, right: 14 },
        });
      }
      
      // Footer on all pages
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `Page ${i} of ${totalPages}`,
          pageWidth / 2,
          doc.internal.pageSize.getHeight() - 10,
          { align: 'center' }
        );
      }
      
      // Save the PDF
      const fileName = `attendance-report-${session.session_name.replace(/\s+/g, '-').toLowerCase()}-${format(new Date(), 'yyyy-MM-dd')}.pdf`;
      doc.save(fileName);
      
      toast.success('PDF report generated successfully');
    } catch (error) {
      console.error('Error generating PDF:', error);
      toast.error('Failed to generate PDF report');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={generatePDF}
      disabled={isGenerating}
      className="gap-2"
    >
      {isGenerating ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <FileText className="h-4 w-4" />
      )}
      {isGenerating ? 'Generating...' : 'PDF Report'}
    </Button>
  );
}
