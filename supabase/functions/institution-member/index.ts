import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.89.0';
import { RoomServiceClient } from 'https://esm.sh/livekit-server-sdk@2.15.0';
import { adminClient,corsHeaders,json } from '../_shared/sessionAuth.ts';
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'POST required'},405);
 const authorization=req.headers.get('Authorization')??'';
 if(!authorization.startsWith('Bearer '))return json({error:'Authentication required'},401);
 try{
  const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:authorization}}});
  const {data:{user},error:authError}=await client.auth.getUser(authorization.slice(7));if(authError||!user)return json({error:'Your session expired. Sign in again before changing institutional roles.',code:'session_expired'},401);
  const {institution_id,member_id,new_role}=await req.json();
  if(typeof institution_id!=='string'||typeof member_id!=='string')return json({error:'Institution and member required'},400);
  const {data:allowed}=await client.rpc('is_institution_admin',{target:institution_id});if(!allowed)return json({error:'Institution administrator required'},403);
  const admin=adminClient();
  const {data:budget,error:budgetError}=await admin.rpc('consume_analysis_budget',{rate_scope:`membership:${institution_id}:${user.id}`,max_requests:20,window_seconds:60});
  if(budgetError)throw budgetError;if(!budget)return json({error:'Please wait before changing more memberships'},429);
  const {error}=await client.rpc('change_institution_member',{target:institution_id,member:member_id,new_role:new_role??null});
  if(error)return json({error:error.message},400);
  let mediaRemovalPending=false;
  try{
   const {data:rooms,error:roomError}=await admin.from('live_rooms').select('room_name,sessions!inner(institution_id)').eq('sessions.institution_id',institution_id).eq('status','live').limit(100);
   if(roomError)throw roomError;
   if(rooms?.length===100)mediaRemovalPending=true;
   const url=Deno.env.get('LIVEKIT_URL'),key=Deno.env.get('LIVEKIT_API_KEY'),secret=Deno.env.get('LIVEKIT_API_SECRET');
   if(rooms?.length&&(!url||!key||!secret))throw new Error('Media unavailable');
   if(url&&key&&secret&&rooms?.length){
    const service=new RoomServiceClient(url.replace(/^ws/,'http'),key,secret,{requestTimeout:5});
    const active=await service.listRooms(rooms.map(room=>room.room_name));
    // Bound concurrent provider work even for institutions with many active classes.
    for(let start=0;start<active.length;start+=5){
     const results=await Promise.allSettled(active.slice(start,start+5).map(async room=>{
      const participants=await service.listParticipants(room.name);
      if(participants.some(participant=>participant.identity===member_id))await service.removeParticipant(room.name,member_id);
     }));
     if(results.some(result=>result.status==='rejected'))mediaRemovalPending=true;
    }
   }
  }catch{mediaRemovalPending=true;}
  return json({success:true,media_removal_pending:mediaRemovalPending});
 }catch{return json({error:'Membership operation unavailable'},503);}
});
