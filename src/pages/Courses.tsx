import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MainLayout } from '@/components/layout/MainLayout';
import { useInstitution } from '@/contexts/InstitutionContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

export default function Courses(){
 const {active,isStaff}=useInstitution();const cache=useQueryClient();const [busy,setBusy]=useState(false);
 const courses=useQuery({queryKey:['my-courses',active?.id],enabled:!!active,queryFn:async()=>{const {data,error}=await supabase.from('courses').select('*').eq('institution_id',active!.id).order('code');if(error)throw error;return data;}});
 const timetable=useQuery({queryKey:['my-timetable',active?.id],enabled:!!active,queryFn:async()=>{const {data,error}=await supabase.from('timetable_entries').select('*,courses!inner(institution_id,title)').eq('courses.institution_id',active!.id).order('starts_at').limit(200);if(error)throw error;return data;}});
 return <MainLayout><h1 className="mb-5 text-3xl font-semibold">Courses and timetable</h1>
  {(courses.error||timetable.error)&&<p role="alert">Course information could not be loaded.</p>}
  <section className="glass-card mb-5 space-y-3 p-5"><h2 className="text-xl font-semibold">My courses</h2>{courses.data?.map(course=><p key={course.id}>{course.code} · {course.title}</p>)}{!courses.data?.length&&<p>No courses assigned yet.</p>}</section>
  <section className="glass-card mb-5 space-y-3 p-5"><h2 className="text-xl font-semibold">Scheduled classes</h2>{timetable.data?.map(row=><p key={row.id}>{row.courses.title} · {new Date(row.starts_at).toLocaleString()} – {new Date(row.ends_at).toLocaleString()} · {row.time_zone}</p>)}{!timetable.data?.length&&<p>No scheduled classes.</p>}</section>
  {isStaff&&<form className="glass-card space-y-3 p-5" onSubmit={async event=>{event.preventDefault();const form=new FormData(event.currentTarget);setBusy(true);try{const {error}=await supabase.rpc('schedule_course_class',{target:String(form.get('course')),title:String(form.get('title')),starts:new Date(String(form.get('starts'))).toISOString(),ends:new Date(String(form.get('ends'))).toISOString(),zone:Intl.DateTimeFormat().resolvedOptions().timeZone});if(error)throw error;await cache.invalidateQueries();toast.success('Class scheduled');}catch(error){toast.error(error instanceof Error?error.message:'Could not schedule class');}finally{setBusy(false);}}}>
   <h2 className="text-xl font-semibold">Schedule an assigned course</h2><p>Only institution administrators and assigned instructors can schedule. Times use {Intl.DateTimeFormat().resolvedOptions().timeZone}.</p>
   <label className="block">Course<select name="course" required className="ml-2 rounded border bg-background p-2"><option value="">Choose course</option>{courses.data?.map(course=><option key={course.id} value={course.id}>{course.code} · {course.title}</option>)}</select></label>
   <label className="block">Class title<Input name="title" required/></label><label className="block">Starts<Input name="starts" type="datetime-local" required/></label><label className="block">Ends<Input name="ends" type="datetime-local" required/></label><Button disabled={busy}>Schedule class</Button>
  </form>}
 </MainLayout>;
}
