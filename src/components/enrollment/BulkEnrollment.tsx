import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Upload, FileText, CheckCircle, AlertCircle, X, Download, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

interface StudentEntry {
  id: string;
  student_code: string;
  first_name: string;
  last_name: string;
  email: string;
  status: 'pending' | 'success' | 'error';
  error?: string;
}

interface BulkEnrollmentProps {
  onEnroll: (students: Omit<StudentEntry, 'id' | 'status'>[]) => Promise<{ success: number; failed: number }>;
  onClose: () => void;
}

export function BulkEnrollment({ onEnroll, onClose }: BulkEnrollmentProps) {
  const [students, setStudents] = useState<StudentEntry[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Add empty row for manual entry
  const addManualRow = () => {
    setStudents(prev => [
      ...prev,
      {
        id: crypto.randomUUID(),
        student_code: '',
        first_name: '',
        last_name: '',
        email: '',
        status: 'pending',
      }
    ]);
  };

  // Update a student entry
  const updateStudent = (id: string, field: keyof StudentEntry, value: string) => {
    setStudents(prev => 
      prev.map(s => s.id === id ? { ...s, [field]: value } : s)
    );
  };

  // Remove a student entry
  const removeStudent = (id: string) => {
    setStudents(prev => prev.filter(s => s.id !== id));
  };

  // Parse CSV file
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split('\n').filter(line => line.trim());
      
      // Skip header if present
      const startIndex = lines[0]?.toLowerCase().includes('student') || 
                          lines[0]?.toLowerCase().includes('code') ||
                          lines[0]?.toLowerCase().includes('first') ? 1 : 0;
      
      const parsed: StudentEntry[] = [];
      
      for (let i = startIndex; i < lines.length; i++) {
        const cols = lines[i].split(',').map(c => c.trim().replace(/^["']|["']$/g, ''));
        
        if (cols.length >= 3) {
          parsed.push({
            id: crypto.randomUUID(),
            student_code: cols[0] || `STU${String(i).padStart(3, '0')}`,
            first_name: cols[1] || '',
            last_name: cols[2] || '',
            email: cols[3] || '',
            status: 'pending',
          });
        }
      }
      
      if (parsed.length === 0) {
        toast.error('No valid student data found in CSV');
        return;
      }
      
      setStudents(prev => [...prev, ...parsed]);
      toast.success(`Imported ${parsed.length} students from CSV`);
    };
    
    reader.readAsText(file);
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Download sample CSV
  const downloadSample = () => {
    const csv = `student_code,first_name,last_name,email
STU001,John,Doe,john.doe@university.edu
STU002,Jane,Smith,jane.smith@university.edu
STU003,Bob,Johnson,bob.johnson@university.edu`;
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'students_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Validate entries
  const validateEntries = (): boolean => {
    let isValid = true;
    const codes = new Set<string>();
    
    const updated = students.map(s => {
      if (!s.first_name || !s.last_name || !s.student_code) {
        isValid = false;
        return { ...s, status: 'error' as const, error: 'Missing required fields' };
      }
      if (codes.has(s.student_code)) {
        isValid = false;
        return { ...s, status: 'error' as const, error: 'Duplicate student code' };
      }
      codes.add(s.student_code);
      return { ...s, status: 'pending' as const, error: undefined };
    });
    
    setStudents(updated);
    return isValid;
  };

  // Process enrollment
  const handleEnroll = async () => {
    if (!validateEntries()) {
      toast.error('Please fix validation errors before enrolling');
      return;
    }

    if (students.length === 0) {
      toast.error('Add at least one student to enroll');
      return;
    }

    setIsProcessing(true);
    setProgress(0);

    try {
      const result = await onEnroll(
        students.map(({ student_code, first_name, last_name, email }) => ({
          student_code,
          first_name,
          last_name,
          email,
        }))
      );

      setProgress(100);
      
      if (result.success > 0) {
        toast.success(`Successfully enrolled ${result.success} students`);
      }
      if (result.failed > 0) {
        toast.error(`Failed to enroll ${result.failed} students`);
      }

      // Mark successful entries
      setStudents(prev => prev.map(s => ({ ...s, status: 'success' as const })));
      
      // Close after delay
      setTimeout(onClose, 1500);
    } catch (error) {
      toast.error('Bulk enrollment failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const validCount = students.filter(s => s.first_name && s.last_name && s.student_code).length;

  return (
    <div className="space-y-6">
      {/* Import Options */}
      <div className="flex gap-3">
        <div className="flex-1">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Button
            variant="outline"
            className="w-full"
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessing}
          >
            <Upload className="h-4 w-4" />
            Import CSV
          </Button>
        </div>
        <Button variant="ghost" onClick={downloadSample} disabled={isProcessing}>
          <Download className="h-4 w-4" />
          Sample
        </Button>
        <Button variant="outline" onClick={addManualRow} disabled={isProcessing}>
          <Plus className="h-4 w-4" />
          Add Row
        </Button>
      </div>

      {/* Students Table */}
      {students.length > 0 ? (
        <div className="border border-border rounded-lg overflow-hidden max-h-[400px] overflow-y-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-background">
              <TableRow className="border-border">
                <TableHead className="text-muted-foreground w-[140px]">Student ID *</TableHead>
                <TableHead className="text-muted-foreground w-[120px]">First Name *</TableHead>
                <TableHead className="text-muted-foreground w-[120px]">Last Name *</TableHead>
                <TableHead className="text-muted-foreground">Email</TableHead>
                <TableHead className="text-muted-foreground w-[100px]">Status</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((student) => (
                <TableRow key={student.id} className="border-border">
                  <TableCell>
                    <Input
                      value={student.student_code}
                      onChange={(e) => updateStudent(student.id, 'student_code', e.target.value)}
                      placeholder="STU001"
                      className="h-8 text-sm"
                      disabled={isProcessing}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      value={student.first_name}
                      onChange={(e) => updateStudent(student.id, 'first_name', e.target.value)}
                      placeholder="First"
                      className="h-8 text-sm"
                      disabled={isProcessing}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      value={student.last_name}
                      onChange={(e) => updateStudent(student.id, 'last_name', e.target.value)}
                      placeholder="Last"
                      className="h-8 text-sm"
                      disabled={isProcessing}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      value={student.email}
                      onChange={(e) => updateStudent(student.id, 'email', e.target.value)}
                      placeholder="email@example.com"
                      className="h-8 text-sm"
                      disabled={isProcessing}
                    />
                  </TableCell>
                  <TableCell>
                    {student.status === 'pending' && (
                      <Badge variant="outline" className="text-xs">Pending</Badge>
                    )}
                    {student.status === 'success' && (
                      <Badge className="bg-engagement/20 text-engagement border-engagement/30 text-xs">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Done
                      </Badge>
                    )}
                    {student.status === 'error' && (
                      <Badge variant="destructive" className="text-xs">
                        <AlertCircle className="h-3 w-3 mr-1" />
                        Error
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => removeStudent(student.id)}
                      disabled={isProcessing}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="border border-dashed border-border rounded-lg p-8 text-center">
          <FileText className="h-12 w-12 mx-auto mb-3 text-muted-foreground/50" />
          <p className="text-muted-foreground mb-2">No students added yet</p>
          <p className="text-sm text-muted-foreground/70">
            Import a CSV file or add students manually
          </p>
        </div>
      )}

      {/* Progress */}
      {isProcessing && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Enrolling students...</span>
            <span className="font-medium">{progress}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between pt-4 border-t border-border">
        <div className="text-sm text-muted-foreground">
          {validCount} of {students.length} students ready to enroll
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={onClose} disabled={isProcessing}>
            Cancel
          </Button>
          <Button 
            onClick={handleEnroll} 
            disabled={isProcessing || validCount === 0}
          >
            {isProcessing ? 'Enrolling...' : `Enroll ${validCount} Students`}
          </Button>
        </div>
      </div>
    </div>
  );
}
