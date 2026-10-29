import { authorizeSession,authFailure,corsHeaders,json } from '../_shared/sessionAuth.ts';
import { resolveProvider,callProvider,ProviderError } from '../_shared/aiProvider.ts';
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'POST required'},405);
 try{
  const {session_id}=await req.json();if(typeof session_id!=='string')return json({error:'Session required'},400);
  const {admin,role}=await authorizeSession(req,session_id);if(role!=='host')return json({error:'Instructor access required'},403);
  const {data:allowed,error:budgetError}=await admin.rpc('consume_analysis_budget',{rate_scope:`insights:${session_id}`,max_requests:3,window_seconds:60});
  if(budgetError)throw budgetError;if(!allowed)return json({error:'Please wait before requesting more suggestions'},429);
  const provider=resolveProvider(name=>Deno.env.get(name));if(!provider)return json({error:'Expression provider key required'},503);
  const {data:observations,error}=await admin.from('emotion_logs').select('emotion,confidence').eq('session_id',session_id).order('timestamp',{ascending:false}).limit(500);
  if(error)throw error;if(!observations?.length)return json({insights:[]});
  const breakdown=observations.reduce((counts:Record<string,number>,row)=>{counts[row.emotion]=(counts[row.emotion]??0)+1;return counts;},{});
  const result=await callProvider(provider,
   'Suggest at most three optional teaching actions from uncertain visual expression estimates. These are sampled observations, not proof of emotion or understanding. State that limitation. Do not invent trends or recommend grading or punishment. Always call provide_insights.',
   JSON.stringify({window:'Up to 500 most recent observations',count:observations.length,breakdown}),'provide_insights',
   {type:'object',properties:{insights:{type:'array',items:{type:'object',properties:{title:{type:'string'},description:{type:'string'},priority:{type:'string',enum:['high','medium','low']},type:{type:'string',enum:['warning','suggestion','positive']}},required:['title','description','priority','type']}}},required:['insights']});
  const insights=Array.isArray(result.insights)?result.insights.filter(item=>item&&typeof item.title==='string'&&typeof item.description==='string'&&['high','medium','low'].includes(item.priority)&&['warning','suggestion','positive'].includes(item.type)).slice(0,3):[];
  return json({insights});
 }catch(error){if(error instanceof ProviderError)return json({error:error.message,code:error.code},error.status);return authFailure(error);}
});
