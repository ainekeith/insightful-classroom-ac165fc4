import { useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useStudents } from '@/hooks/useStudents';
import { FaceEnrollment } from '@/components/enrollment/FaceEnrollment';
import { PrivateFaceImage } from '@/components/enrollment/PrivateFaceImage';
import { BulkEnrollment } from '@/components/enrollment/BulkEnrollment';
import { Plus, Search, User, Trash2, Camera, CheckCircle, AlertCircle, Users } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

type EnrollmentStep = 'form' | 'enrollment' | 'complete' | 'bulk';

export default function Students() {
  const { students, isLoading, createStudent, updateStudent, deleteStudent } = useStudents();
  const [search, setSearch] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [enrollmentStep, setEnrollmentStep] = useState<EnrollmentStep>('form');
  const [enrollingStudentId, setEnrollingStudentId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    student_code: '',
    first_name: '',
    last_name: '',
    email: '',
  });

  const filteredStudents = students.filter(
    (student) =>
      student.first_name.toLowerCase().includes(search.toLowerCase()) ||
      student.last_name.toLowerCase().includes(search.toLowerCase()) ||
      student.student_code.toLowerCase().includes(search.toLowerCase()) ||
      student.email?.toLowerCase().includes(search.toLowerCase())
  );

  const enrolledStudents = students.filter(s => s.face_embedding !== null);
  const unenrolledStudents = students.filter(s => s.face_embedding === null);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const result = await createStudent.mutateAsync({
        student_code: formData.student_code,
        first_name: formData.first_name,
        last_name: formData.last_name,
        email: formData.email || null,
        face_image_url: null,
        face_embedding: null,
      });
      
      if (result) {
        setEnrollingStudentId(result.id);
        setEnrollmentStep('enrollment');
      }
    } catch (error) {
      console.error('Failed to create student:', error);
    }
  };

  const handleEnrollmentComplete = async (embedding: number[], imagePath?: string) => {
    if (!enrollingStudentId) return;
    
    try {
      await updateStudent.mutateAsync({
        id: enrollingStudentId,
        face_embedding: embedding,
        face_image_url: imagePath,
      });
      
      setEnrollmentStep('complete');
      toast.success('Student enrolled successfully with face data!');
      
      // Reset after a short delay
      setTimeout(() => {
        resetDialog();
      }, 1500);
    } catch (error) {
      toast.error('Failed to save face embedding');
    }
  };

  const handleEnrollExisting = (studentId: string) => {
    setEnrollingStudentId(studentId);
    setEnrollmentStep('enrollment');
    setIsOpen(true);
  };

  const resetDialog = () => {
    setIsOpen(false);
    setEnrollmentStep('form');
    setEnrollingStudentId(null);
    setFormData({ student_code: '', first_name: '', last_name: '', email: '' });
  };

  const handleDelete = async (id: string, name: string) => {
    if (confirm(`Are you sure you want to remove ${name}?`)) {
      await deleteStudent.mutateAsync(id);
    }
  };

  const getEnrollingStudent = () => {
    if (!enrollingStudentId) return null;
    return students.find(s => s.id === enrollingStudentId);
  };

  const handleBulkEnroll = async (
    studentsToEnroll: { student_code: string; first_name: string; last_name: string; email: string }[]
  ): Promise<{ success: number; failed: number }> => {
    let success = 0;
    let failed = 0;

    for (const student of studentsToEnroll) {
      try {
        await createStudent.mutateAsync({
          student_code: student.student_code,
          first_name: student.first_name,
          last_name: student.last_name,
          email: student.email || null,
          face_image_url: null,
          face_embedding: null,
        });
        success++;
      } catch (error) {
        failed++;
      }
    }

    return { success, failed };
  };

  return (
    <MainLayout>
      <header className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Students</h1>
            <p className="text-muted-foreground mt-1">
              Manage registered students and face enrollment
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" size="lg" onClick={() => { setEnrollmentStep('bulk'); setIsOpen(true); }}>
              <Users className="h-5 w-5" />
              Bulk Import
            </Button>
            <Dialog open={isOpen} onOpenChange={(open) => {
              if (!open) resetDialog();
              else setIsOpen(true);
            }}>
              <DialogTrigger asChild>
                <Button variant="glow" size="lg">
                  <Plus className="h-5 w-5" />
                  Add Student
                </Button>
              </DialogTrigger>
              <DialogContent className={`glass-card border-border ${enrollmentStep === 'bulk' ? 'max-w-3xl' : 'max-w-lg'}`}>
                {enrollmentStep === 'form' && (
                  <>
                    <DialogHeader>
                      <DialogTitle>Register New Student</DialogTitle>
                      <DialogDescription>
                        Enter student details, then capture face images for enrollment.
                      </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleFormSubmit} className="space-y-4 mt-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="first_name">First Name *</Label>
                          <Input
                            id="first_name"
                            placeholder="John"
                            value={formData.first_name}
                            onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="last_name">Last Name *</Label>
                          <Input
                            id="last_name"
                            placeholder="Doe"
                            value={formData.last_name}
                            onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                            required
                          />
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="student_code">Student ID *</Label>
                        <Input
                          id="student_code"
                          placeholder="e.g., STU001"
                          value={formData.student_code}
                          onChange={(e) => setFormData({ ...formData, student_code: e.target.value })}
                          required
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                          id="email"
                          type="email"
                          placeholder="john.doe@university.edu"
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        />
                      </div>
                      
                      <div className="flex justify-end gap-3 pt-4">
                        <Button type="button" variant="outline" onClick={resetDialog}>
                          Cancel
                        </Button>
                        <Button type="submit" disabled={createStudent.isPending}>
                          {createStudent.isPending ? 'Creating...' : 'Continue to Face Capture'}
                        </Button>
                      </div>
                    </form>
                  </>
                )}

                {enrollmentStep === 'enrollment' && (
                  <>
                    <DialogHeader>
                      <DialogTitle>Face Enrollment</DialogTitle>
                      <DialogDescription>
                        Capture {5} face images for {getEnrollingStudent()?.first_name || formData.first_name} to enable automatic recognition.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="mt-4">
                      <FaceEnrollment
                        studentId={enrollingStudentId || 'temp'}
                        studentName={`${getEnrollingStudent()?.first_name || formData.first_name} ${getEnrollingStudent()?.last_name || formData.last_name}`}
                        onComplete={handleEnrollmentComplete}
                        onCancel={resetDialog}
                        requiredCaptures={5}
                      />
                    </div>
                  </>
                )}

                {enrollmentStep === 'complete' && (
                  <div className="py-8 text-center">
                    <CheckCircle className="h-16 w-16 text-engagement mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-foreground mb-2">
                      Enrollment Complete!
                    </h3>
                    <p className="text-muted-foreground">
                      Face data has been saved. The student can now be automatically recognized.
                    </p>
                  </div>
                )}

                {enrollmentStep === 'bulk' && (
                  <>
                    <DialogHeader>
                      <DialogTitle>Bulk Student Import</DialogTitle>
                      <DialogDescription>
                        Import multiple students at once via CSV or add them manually. Face enrollment can be done later.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="mt-4">
                      <BulkEnrollment
                        onEnroll={handleBulkEnroll}
                        onClose={resetDialog}
                      />
                    </div>
                  </>
                )}
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="glass-card p-4">
          <p className="text-sm text-muted-foreground">Total Students</p>
          <p className="text-2xl font-bold text-foreground">{students.length}</p>
        </div>
        <div className="glass-card p-4">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-engagement" />
            <p className="text-sm text-muted-foreground">Face Enrolled</p>
          </div>
          <p className="text-2xl font-bold text-engagement">{enrolledStudents.length}</p>
        </div>
        <div className="glass-card p-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-frustration" />
            <p className="text-sm text-muted-foreground">Pending Enrollment</p>
          </div>
          <p className="text-2xl font-bold text-frustration">{unenrolledStudents.length}</p>
        </div>
      </div>

      {/* Search */}
      <div className="mb-6">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search students..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Students Table */}
      <div className="glass-card overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-12 text-center">
            <User className="h-16 w-16 mx-auto mb-4 text-muted-foreground/50" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No students found</h3>
            <p className="text-muted-foreground mb-4">
              {search ? 'Try a different search term' : 'Register your first student to get started'}
            </p>
            {!search && (
              <Button variant="glow" onClick={() => setIsOpen(true)}>
                <Plus className="h-4 w-4" />
                Add Student
              </Button>
            )}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="text-muted-foreground">Student</TableHead>
                <TableHead className="text-muted-foreground">ID</TableHead>
                <TableHead className="text-muted-foreground">Email</TableHead>
                <TableHead className="text-muted-foreground">Enrollment Status</TableHead>
                <TableHead className="text-muted-foreground">Registered</TableHead>
                <TableHead className="text-muted-foreground text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredStudents.map((student) => (
                <TableRow key={student.id} className="border-border">
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center overflow-hidden">
                        {student.face_image_url ? (
                          <PrivateFaceImage path={student.face_image_url} studentId={student.id} name={student.first_name}/>
                        ) : (
                          <User className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-foreground">
                          {student.first_name} {student.last_name}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-sm text-muted-foreground">
                    {student.student_code}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {student.email || '-'}
                  </TableCell>
                  <TableCell>
                    {student.face_embedding ? (
                      <Badge variant="default" className="bg-engagement/20 text-engagement border-engagement/30">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Enrolled
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-frustration/50 text-frustration">
                        <AlertCircle className="h-3 w-3 mr-1" />
                        Not Enrolled
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(student.created_at), 'MMM d, yyyy')}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      {!student.face_embedding && (
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => handleEnrollExisting(student.id)}
                        >
                          <Camera className="h-4 w-4 mr-1" />
                          Enroll Face
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(student.id, `${student.first_name} ${student.last_name}`)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </MainLayout>
  );
}
