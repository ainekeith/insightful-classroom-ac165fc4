import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { UserPlus, Search, Check, Users } from 'lucide-react';
import type { Student, Attendance } from '@/types/database';
import { cn } from '@/lib/utils';

interface ManualAttendanceProps {
  students: Student[];
  attendance: Attendance[];
  sessionId: string;
  onMarkAttendance: (studentId: string) => Promise<void>;
  isMarking?: boolean;
}

export function ManualAttendance({
  students,
  attendance,
  sessionId,
  onMarkAttendance,
  isMarking = false,
}: ManualAttendanceProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [markingInProgress, setMarkingInProgress] = useState(false);

  // Get list of already marked student IDs
  const markedStudentIds = new Set(attendance.map(a => a.student_id));

  // Filter students based on search
  const filteredStudents = students.filter(student => {
    const fullName = `${student.first_name} ${student.last_name}`.toLowerCase();
    const code = student.student_code.toLowerCase();
    const searchLower = search.toLowerCase();
    return fullName.includes(searchLower) || code.includes(searchLower);
  });

  // Separate into present and absent
  const presentStudents = filteredStudents.filter(s => markedStudentIds.has(s.id));
  const absentStudents = filteredStudents.filter(s => !markedStudentIds.has(s.id));

  const toggleStudent = (studentId: string) => {
    setSelectedStudents(prev =>
      prev.includes(studentId)
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleMarkSelected = async () => {
    if (selectedStudents.length === 0) return;
    
    setMarkingInProgress(true);
    try {
      for (const studentId of selectedStudents) {
        await onMarkAttendance(studentId);
      }
      setSelectedStudents([]);
    } finally {
      setMarkingInProgress(false);
    }
  };

  const handleMarkAll = async () => {
    const unmarkedIds = absentStudents.map(s => s.id);
    if (unmarkedIds.length === 0) return;
    
    setMarkingInProgress(true);
    try {
      for (const studentId of unmarkedIds) {
        await onMarkAttendance(studentId);
      }
    } finally {
      setMarkingInProgress(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <UserPlus className="h-4 w-4" />
          Manual Entry
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Manual Attendance
          </DialogTitle>
          <DialogDescription>
            Mark students present without face recognition
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or student code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Stats */}
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-4">
              <span className="text-muted-foreground">
                <span className="text-engagement font-medium">{presentStudents.length}</span> present
              </span>
              <span className="text-muted-foreground">
                <span className="text-frustration font-medium">{absentStudents.length}</span> absent
              </span>
            </div>
            {selectedStudents.length > 0 && (
              <Badge variant="secondary">
                {selectedStudents.length} selected
              </Badge>
            )}
          </div>

          {/* Student List */}
          <ScrollArea className="h-[300px] border rounded-lg p-2">
            {absentStudents.length > 0 && (
              <div className="mb-4">
                <div className="flex items-center justify-between mb-2 px-2">
                  <Label className="text-xs uppercase text-muted-foreground font-semibold">
                    Absent Students
                  </Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-xs"
                    onClick={() => setSelectedStudents(absentStudents.map(s => s.id))}
                  >
                    Select All
                  </Button>
                </div>
                <div className="space-y-1">
                  {absentStudents.map((student) => (
                    <div
                      key={student.id}
                      className={cn(
                        "flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors",
                        selectedStudents.includes(student.id)
                          ? "bg-primary/10 border border-primary/30"
                          : "hover:bg-muted"
                      )}
                      onClick={() => toggleStudent(student.id)}
                    >
                      <Checkbox
                        checked={selectedStudents.includes(student.id)}
                        onCheckedChange={() => toggleStudent(student.id)}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">
                          {student.first_name} {student.last_name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {student.student_code}
                        </p>
                      </div>
                      {student.face_embedding && (
                        <Badge variant="outline" className="text-[10px]">
                          Enrolled
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {presentStudents.length > 0 && (
              <div>
                <Label className="text-xs uppercase text-muted-foreground font-semibold px-2 block mb-2">
                  Already Present
                </Label>
                <div className="space-y-1 opacity-60">
                  {presentStudents.map((student) => (
                    <div
                      key={student.id}
                      className="flex items-center gap-3 p-2 rounded-lg"
                    >
                      <Check className="h-4 w-4 text-engagement" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">
                          {student.first_name} {student.last_name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {student.student_code}
                        </p>
                      </div>
                      <Badge className="bg-engagement/10 text-engagement border-0 text-[10px]">
                        Present
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {filteredStudents.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <Users className="h-8 w-8 mb-2 opacity-50" />
                <p className="text-sm">No students found</p>
              </div>
            )}
          </ScrollArea>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={handleMarkAll}
              disabled={absentStudents.length === 0 || markingInProgress}
            >
              Mark All Present ({absentStudents.length})
            </Button>
            <Button
              variant="glow"
              className="flex-1"
              onClick={handleMarkSelected}
              disabled={selectedStudents.length === 0 || markingInProgress}
            >
              {markingInProgress ? (
                "Marking..."
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  Mark Selected ({selectedStudents.length})
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
