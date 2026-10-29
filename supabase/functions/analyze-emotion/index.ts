import { authorizeSession, authFailure, corsHeaders, json } from '../_shared/sessionAuth.ts';
import { resolveProvider, callProvider, ProviderError } from '../_shared/aiProvider.ts';
const emotions=['engagement','confusion','boredom','frustration'];
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'POST required'},405);
 try{
  const text=await req.text();if(text.length>400_000)return json({error:'Image too large'},413);
  const {image,session_id,request_id,persist=false,consent=false}=JSON.parse(text);
  if(typeof session_id!=='string'||typeof image!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image))return json({error:'Session and JPEG image required'},400);
  const {admin,session,identity,studentId,role}=await authorizeSession(req,session_id,true);
  if(session.status!=='active')return json({error:'Class is not active'},409);
  if(persist&&(!consent||role!=='student'))return json({error:'Learner consent required'},403);
  if(persist&&(typeof request_id!=='string'||!/^[0-9a-f-]{36}$/i.test(request_id)))return json({error:'Request ID required'},400);
  const provider=resolveProvider(name=>Deno.env.get(name));
  if(!provider)return json({error:'Configure GEMINI_API_KEY, LOVABLE_API_KEY, or a compatible expression provider in backend secrets',code:'provider_not_configured'},503);
  const {data:permitted,error:budgetError}=await admin.rpc('consume_analysis_budget',{rate_scope:`emotion:${session_id}:${identity}`,max_requests:role==='host'?120:6,window_seconds:60});
  if(budgetError)throw budgetError;if(!permitted)return json({error:'Analysis limit reached; try later',code:'rate_limited'},429);
  const {data:tenantBudget,error:tenantError}=await admin.rpc('consume_analysis_budget',{rate_scope:`institution:${session.institution_id}`,max_requests:600,window_seconds:60});
  if(tenantError)throw tenantError;if(!tenantBudget)return json({error:'Institution analysis limit reached',code:'rate_limited'},429);
  const result=await callProvider(provider,
   'Estimate visible learning-related expression only. Do not infer internal emotion, ability, identity or comprehension. Return uncertain for ambiguity, poor quality, multiple faces or no clear face. Always call report_emotion.',
   'Estimate the visible expression in this consented face crop.','report_emotion',
   {type:'object',properties:{emotion:{type:'string',enum:[...emotions,'uncertain']},confidence:{type:'number'},face_present:{type:'boolean'}},required:['emotion','confidence','face_present']},image);
  const model=`${provider.kind}:${provider.model}`;
  if(!emotions.includes(String(result.emotion))||typeof result.confidence!=='number'||!Number.isFinite(result.confidence)||result.confidence<.65||result.confidence>1||result.face_present!==true)
   return json({emotion:null,confidence:null,face_present:result.face_present===true,status:'uncertain',model});
  if(persist){
   const {error}=await admin.from('emotion_logs').upsert({session_id,student_id:studentId,participant_identity:identity,emotion:result.emotion,confidence:result.confidence,model_version:model,request_id},{onConflict:'request_id',ignoreDuplicates:true});
   if(error)throw error;
  }
  return json({emotion:result.emotion,confidence:result.confidence,face_present:true,model,status:'classified'});
 }catch(error){if(error instanceof ProviderError)return json({error:error.message,code:error.code},error.status);return authFailure(error);}
});
