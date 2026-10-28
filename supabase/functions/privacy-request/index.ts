import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.89.0';
import { adminClient, corsHeaders, json } from '../_shared/sessionAuth.ts';

Deno.serve(async req => {
  if(req.method==='OPTIONS') return new Response(null,{headers:corsHeaders});
  if(req.method!=='POST') return json({error:'POST required'},405);
  const authorization=req.headers.get('Authorization')??'';
  if(!authorization.startsWith('Bearer ')) return json({error:'Authentication required'},401);
  try {
    const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:authorization}}});
    const {data:{user},error:authError}=await client.auth.getUser();
    if(authError||!user) return json({error:'Authentication required'},401);
    const {institution_id,allow_processing,action}=await req.json();
    if(typeof institution_id!=='string') return json({error:'Institution required'},400);
    const {data:membership}=await client.from('institution_memberships').select('role').eq('institution_id',institution_id).eq('user_id',user.id).maybeSingle();
    if(!membership) return json({error:'Institution access required'},403);
    if(typeof allow_processing==='boolean') {
      const {error}=await client.rpc('set_biometric_preference',{target:institution_id,allow_processing});
      if(error) return json({error:'A linked learner record is required to change consent'},403);
    } else if(!['retry_deletions','process_deletions'].includes(action)) return json({error:'Consent preference or deletion action required'},400);
    const admin=adminClient();
    let query=admin.from('privacy_deletion_jobs').select('id,object_path').eq('institution_id',institution_id).is('completed_at',null).limit(100);
    if(action!=='process_deletions'||membership.role!=='admin') query=query.eq('requested_by',user.id);
    const {data:jobs,error}=await query;
    if(error) throw error;
    if(jobs?.length) {
      const {error:storageError}=await admin.storage.from('face-images').remove(jobs.map(job=>job.object_path));
      if(storageError) return json({success:true,deletion_pending:true,consent_saved:true});
      const {error:completionError}=await admin.from('privacy_deletion_jobs').update({completed_at:new Date().toISOString()}).in('id',jobs.map(job=>job.id));
      if(completionError) throw completionError;
    }
    return json({success:true,deletion_pending:false,deleted_objects:jobs?.length??0});
  } catch { return json({error:'Privacy request could not be completed. Your saved consent remains in effect; retry deletion if needed.'},503); }
});
