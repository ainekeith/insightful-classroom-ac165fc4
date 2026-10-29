import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MainLayout } from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useInstitution } from '@/contexts/InstitutionContext';
import { supabase } from '@/integrations/supabase/client';
import { parseRosterCsv, type RosterRow } from '@/lib/rosterCsv';
import { getPublicBaseUrl } from '@/lib/publicAppUrl';
import { toast } from 'sonner';
import { functionErrorMessage } from '@/lib/functionError';
import type { Json } from '@/integrations/supabase/types';

interface Invite { id: string; email: string; role: string; token: string }
const panel = 'glass-card space-y-4 p-5';
const selectClass = 'rounded border bg-background p-2';
export default function Admin() {
  const { active, isAdmin } = useInstitution();
  const target = active?.id ?? '';
  const cache = useQueryClient();
  const [tab, setTab] = useState('members');
  const [busy, setBusy] = useState(false);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [created, setCreated] = useState<Invite[]>([]);
  const [courseId, setCourseId] = useState('');
  const [memberId, setMemberId] = useState('');
  const members = useQuery({ queryKey: ['institution-members',target], enabled: !!target && isAdmin,
    queryFn: async () => { const {data,error}=await supabase.rpc('institution_members',{target}); if(error)throw error;return data; } });
  const invitations = useQuery({ queryKey: ['institution-invitations',target], enabled: !!target && isAdmin,
    queryFn: async () => { const {data,error}=await supabase.rpc('list_institution_invitations',{target}); if(error)throw error;return data; } });
  const courses = useQuery({ queryKey: ['institution-courses',target], enabled: !!target && isAdmin,
    queryFn: async () => { const {data,error}=await supabase.from('courses').select('*').eq('institution_id',target).order('code');if(error)throw error;return data; } });
  const audit = useQuery({ queryKey: ['institution-audit',target], enabled: !!target && isAdmin,
    queryFn: async () => { const {data,error}=await supabase.from('institution_audit').select('id,action,created_at,details').eq('institution_id',target).order('created_at',{ascending:false}).limit(100);if(error)throw error;return data; } });
  const policy = useQuery({ queryKey: ['institution-policy',target], enabled: !!target && isAdmin,
    queryFn: async () => { const {data,error}=await supabase.from('institution_privacy_policy').select('*').eq('institution_id',target).maybeSingle();if(error)throw error;return data; } });
  const run = async (operation: () => Promise<void>) => {
    setBusy(true);
    try { await operation(); await cache.invalidateQueries();toast.success('Institution updated'); }
    catch(error){toast.error(error instanceof Error?error.message:'Update failed');}
    finally{setBusy(false);}
  };
  const submit = (event: React.FormEvent<HTMLFormElement>, operation: (form: FormData) => Promise<void>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget);void run(()=>operation(form));
  };
  const value = (form: FormData,key: string) => String(form.get(key)??'');
  const changeRole = (member: string, newRole?: string) => run(async()=>{const {data,error}=await supabase.functions.invoke('institution-member',{body:{institution_id:target,member_id:member,new_role:newRole??null}});if(error||data?.error)throw new Error(data?.error||await functionErrorMessage(error,'Could not change membership'));if(data.media_removal_pending)toast.warning('Role saved. Media removal needs retry; end the affected class if necessary.');});
  return <MainLayout>
    <h1 className="text-3xl font-semibold">Institution administration</h1>
    <p className="my-3">{active?.name} · Administrator → Instructor → Learner. Public signup grants no institutional role.</p>
    <div className="mb-5 flex flex-wrap gap-2">{['members','invitations','courses','privacy','audit'].map(item=><Button key={item} variant={tab===item?'default':'outline'} onClick={()=>setTab(item)}>{item}</Button>)}</div>
    {[members.error,invitations.error,courses.error,audit.error,policy.error].some(Boolean)&&<p role="alert">Institution data could not be loaded. Check administrator access and refresh.</p>}
    {tab==='members'&&<section className={panel}><h2 className="text-xl font-semibold">Scoped memberships</h2>
      <p>Only accepted institution members appear here. Invite colleagues first; public signup alone does not enroll them. Role changes are audited and clear course/class assignments.</p>
      {(members.data?.filter(member=>member.role==='admin').length??0)===1&&<p className="rounded border p-3">This institution has one administrator. Invite and confirm a second administrator before demoting or removing the current administrator.</p>}
      {members.isLoading&&<p>Loading members...</p>}
      {members.data?.map(member=><div key={member.user_id} className="flex flex-wrap items-center gap-3 border-b py-3">
        <span className="flex-1">{member.display_name||member.email}<span className="block text-xs">{member.email}</span></span>
        <select className={selectClass} aria-label={`Role for ${member.email}`} value={member.role} disabled={busy||(member.role==='admin'&&members.data?.filter(row=>row.role==='admin').length===1)} onChange={e=>changeRole(member.user_id,e.target.value)}><option value="admin">Institution administrator</option><option value="instructor">Instructor</option><option value="student" disabled={!member.student_id}>Learner{!member.student_id?' (linked learner record required)':''}</option></select>
        <Button variant="destructive" disabled={busy||(member.role==='admin'&&members.data?.filter(row=>row.role==='admin').length===1)} onClick={()=>changeRole(member.user_id)}>Remove</Button>
      </div>)}
    </section>}
    {tab==='invitations'&&<div className="space-y-5">
      <form className={panel} onSubmit={event=>submit(event,async form=>{const {data,error}=await supabase.rpc('invite_institution_member',{target,member_email:value(form,'email'),member_role:value(form,'role'),member_name:value(form,'name'),student_code:value(form,'student_code')||undefined});if(error)throw error;setCreated([data as unknown as Invite]);})}>
        <h2 className="text-xl font-semibold">Invite a member</h2><p>Verified email required. Links expire in seven days. Copy and send them yourself; no email is sent automatically.</p>
        <label className="block">Email<Input name="email" type="email" required/></label>
        <label className="block">Role<select name="role" className={selectClass}><option value="student">Learner</option><option value="instructor">Instructor</option><option value="admin">Institution administrator</option></select></label>
        <label className="block">Learner full name<Input name="name"/></label><label className="block">Student code (required for learners)<Input name="student_code"/></label>
        <Button disabled={busy}>Create institution invitation</Button>
      </form>
      <section className={panel}><h2 className="text-xl font-semibold">Roster CSV import</h2><p>Headers: email,name,student_code,role. Role can be student or instructor. Preview up to 200 rows; an invalid row cancels the whole batch.</p>
        <Input aria-label="Roster CSV" type="file" accept=".csv,text/csv" onChange={async event=>{try{const file=event.target.files?.[0];if(file)setRoster(parseRosterCsv(await file.text()));}catch(error){setRoster([]);toast.error(error instanceof Error?error.message:'Invalid CSV');}}}/>
        {!!roster.length&&<><p>{roster.length} invitations ready</p><div className="max-h-48 overflow-y-auto">{roster.map(row=><p key={row.email}>{row.name} · {row.email} · {row.role}</p>)}</div><Button disabled={busy} onClick={()=>run(async()=>{const {data,error}=await supabase.rpc('import_institution_roster',{target,rows:roster as unknown as Json});if(error)throw error;setCreated(data as unknown as Invite[]);setRoster([]);})}>Import roster and create links</Button></>}
      </section>
      {!!created.length&&<section className={panel}><h2 className="text-xl font-semibold">New invitation links</h2><p>Copy these now; tokens are shown only at creation.</p>{created.map(invite=><div key={invite.id}><p>{invite.email} · {invite.role}</p><Input readOnly aria-label={`Invitation for ${invite.email}`} value={`${getPublicBaseUrl()}/institution/join/${invite.token}`}/></div>)}</section>}
      <section className={panel}><h2 className="text-xl font-semibold">Invitation history</h2>{invitations.data?.map(invite=><div key={invite.id} className="flex flex-wrap items-center gap-3 border-b py-2"><span className="flex-1">{invite.email} · {invite.role} · {invite.revoked_at?'Revoked':invite.accepted_at?'Accepted':new Date(invite.expires_at)<new Date()?'Expired':'Pending'}</span>{!invite.accepted_at&&!invite.revoked_at&&<Button variant="outline" disabled={busy} onClick={()=>run(async()=>{const {error}=await supabase.rpc('revoke_institution_invitation',{target:invite.id});if(error)throw error;})}>Revoke</Button>}</div>)}</section>
    </div>}
    {tab==='courses'&&<div className="space-y-5">
      <form className={panel} onSubmit={event=>submit(event,async form=>{const {error}=await supabase.from('courses').insert({institution_id:target,code:value(form,'code'),title:value(form,'title')});if(error)throw error;})}><h2 className="text-xl font-semibold">Create course</h2><label className="block">Course code<Input name="code" required maxLength={40}/></label><label className="block">Title<Input name="title" required minLength={2}/></label><Button disabled={busy}>Create course</Button></form>
      <section className={panel}><h2 className="text-xl font-semibold">Course assignments</h2>
        <label className="block">Course<select className={selectClass} value={courseId} onChange={e=>setCourseId(e.target.value)}><option value="">Choose course</option>{courses.data?.map(course=><option key={course.id} value={course.id}>{course.code} · {course.title}</option>)}</select></label>
        <label className="block">Member<select className={selectClass} value={memberId} onChange={e=>setMemberId(e.target.value)}><option value="">Choose member</option>{members.data?.map(member=><option key={member.user_id} value={member.user_id}>{member.email} · {member.role}</option>)}</select></label>
        {[false,true].map(remove=><Button className="mr-2" key={String(remove)} variant={remove?'outline':'default'} disabled={busy||!courseId||!memberId} onClick={()=>run(async()=>{const {error}=await supabase.rpc('enroll_course_member',{target:courseId,member:memberId,enrollment_role:members.data?.find(member=>member.user_id===memberId)?.role==='student'?'student':'instructor',remove_member:remove});if(error)throw error;})}>{remove?'Remove course access':'Assign course access'}</Button>)}
      </section>
      <form className={panel} onSubmit={event=>submit(event,async form=>{const {error}=await supabase.rpc('schedule_course_class',{target:courseId,title:value(form,'title'),starts:new Date(value(form,'starts')).toISOString(),ends:new Date(value(form,'ends')).toISOString(),zone:Intl.DateTimeFormat().resolvedOptions().timeZone});if(error)throw error;})}><h2 className="text-xl font-semibold">Schedule class</h2><p>Select the course above. Times use {Intl.DateTimeFormat().resolvedOptions().timeZone}.</p><label className="block">Title<Input name="title" required/></label><label className="block">Start<Input name="starts" type="datetime-local" required/></label><label className="block">End<Input name="ends" type="datetime-local" required/></label><Button disabled={busy||!courseId}>Schedule class for enrolled members</Button></form>
    </div>}
    {tab==='privacy'&&<section className={panel}><h2 className="text-xl font-semibold">Expression retention</h2><p>Saved policy: {policy.data?.retention_enabled?`${policy.data.expression_retention_days} days`:'disabled'}. Retention deletes expired expression observations; attendance is preserved.</p>
      <form className="space-y-3" onSubmit={event=>submit(event,async form=>{const {error}=await supabase.from('institution_privacy_policy').upsert({institution_id:target,retention_enabled:form.get('enabled')==='on',expression_retention_days:Number(value(form,'days'))});if(error)throw error;})}><label className="flex gap-2"><input name="enabled" type="checkbox"/>Enable observation deletion</label><label className="block">Retention days<Input name="days" type="number" min={7} max={3650} defaultValue={policy.data?.expression_retention_days??90}/></label><Button disabled={busy}>Save retention policy</Button></form>
      <Button variant="destructive" disabled={busy||!policy.data?.retention_enabled} onClick={()=>run(async()=>{const {data,error}=await supabase.rpc('apply_institution_retention',{target});if(error)throw error;toast.info(`${data} expired observations deleted`);})}>Apply saved retention policy now</Button>
      <p>Learners manage biometric consent in Settings. Withdrawal clears descriptors and requests private image deletion. Instructor-reviewed attendance remains available.</p>
    </section>}
    {tab==='audit'&&<section className={panel}><h2 className="text-xl font-semibold">Recent audit history</h2>{audit.data?.map(row=><div key={row.id} className="border-b py-2"><p>{row.action} · {new Date(row.created_at).toLocaleString()}</p><pre className="whitespace-pre-wrap break-all text-xs">{JSON.stringify(row.details)}</pre></div>)}</section>}
  </MainLayout>;
}
