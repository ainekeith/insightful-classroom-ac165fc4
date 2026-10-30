import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
async function moduleAt(path){const source=await readFile(new URL(path,import.meta.url),'utf8');const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);}
const {parseRosterCsv}=await moduleAt('../src/lib/rosterCsv.ts');
const {resolveProvider,callProvider}=await moduleAt('../supabase/functions/_shared/aiProvider.ts');
const {safeReturnPath,passwordProblem,authCallbackUrl}=await moduleAt('../src/lib/authFlow.ts');
const {buildSessionCreate,sessionCreationError}=await moduleAt('../src/lib/sessionCreate.ts');
test('session requests explicitly bind the actor and active institution',()=>{
 const result=buildSessionCreate({session_name:'  Test class  ',created_by:'spoofed',institution_id:'other',course_name:'  ',classroom_id:''},{userId:'actor',institutionId:'institution',role:'instructor'});
 assert.equal(result.created_by,'actor');assert.equal(result.institution_id,'institution');assert.equal(result.session_name,'Test class');assert.equal(result.classroom_id,null);assert.equal(result.course_name,null);
});
test('session creation rejects missing identity, institution, learner roles and blank names',()=>{
 for(const scope of [{},{userId:'actor'},{userId:'actor',institutionId:'institution',role:'student'}])assert.throws(()=>buildSessionCreate({session_name:'Class'},scope));
 assert.throws(()=>buildSessionCreate({session_name:'   '},{userId:'actor',institutionId:'institution',role:'admin'}));
});
test('plain database errors retain actionable session failure messages',()=>{
 assert.match(sessionCreationError({message:'new row violates row-level security policy',code:'42501'}),/42501/);
 assert.equal(sessionCreationError({message:'Classroom must belong to the session institution',code:'42501'}),'Choose a classroom from the selected institution.');
 assert.match(sessionCreationError({code:'PGRST116'}),/duplicate/);
 assert.equal(sessionCreationError({message:'Service unavailable'}),'Service unavailable');
});
test('authentication redirects preserve invitations and reject external destinations',()=>{
 for(const value of ['https://attacker.test','//attacker.test','/\\attacker.test','/\nattacker'])assert.equal(safeReturnPath(value),'/');
 const path='/institution/join/test-invitation';assert.equal(safeReturnPath(path),path);
 assert.equal(new URL(authCallbackUrl('https://classes.test',path)).searchParams.get('next'),path);
});
test('new passwords require a bounded passphrase length',()=>{
 assert.ok(passwordProblem('short'));assert.ok(passwordProblem('x'.repeat(129)));assert.equal(passwordProblem('a memorable passphrase'),null);
});
test('CSV supports quoted names, escaped quotes and CRLF',()=>{
 const rows=parseRosterCsv('\uFEFFemail,name,student_code,role\r\na@example.test,"Alice, A",A01,student\r\nb@example.test,"Bob ""B""",,instructor');
 assert.equal(rows[0].name,'Alice, A');assert.equal(rows[1].name,'Bob "B"');assert.equal(rows.length,2);
});
test('CSV rejects duplicate email, missing codes, bad roles and malformed rows',()=>{
 for(const source of ['email,name,student_code\na@example.test,A,A1\na@example.test,A,A2','email,name,student_code\na@example.test,A,','email,name,student_code,role\na@example.test,A,A1,admin','email,name,student_code\na@example.test,"A,A1'])assert.throws(()=>parseRosterCsv(source));
});
test('provider selection uses configured compatible, Gemini or Lovable credentials',()=>{
 const resolve=env=>resolveProvider(key=>env[key]);
 assert.equal(resolve({}),null);
 assert.equal(resolve({GEMINI_API_KEY:'test'}).kind,'gemini');
 assert.equal(resolve({EMOTION_API_KEY:'AIza-test'}).kind,'gemini');
 assert.equal(resolve({LOVABLE_API_KEY:'test'}).kind,'lovable');
 assert.equal(resolve({EMOTION_API_KEY:'test',EMOTION_API_URL:'https://provider.test',EMOTION_MODEL:'model',GEMINI_API_KEY:'test'}).kind,'compatible');
});
test('Gemini uses server header auth and extracts structured function output',async t=>{
 const provider=resolveProvider(key=>({GEMINI_API_KEY:'private-test-key',GEMINI_MODEL:'test-model'})[key]);
 t.mock.method(globalThis,'fetch',async(url,request)=>{
  assert.equal(request.headers['x-goog-api-key'],'private-test-key');assert.ok(!url.includes('private-test-key'));
  const body=JSON.parse(request.body);assert.equal(body.contents[0].parts[1].inlineData.data,'abc=');
  return Response.json({candidates:[{content:{parts:[{functionCall:{name:'report_emotion',args:{emotion:'uncertain',confidence:0,face_present:false}}}]}}]});
 });
 const result=await callProvider(provider,'System','Prompt','report_emotion',{},'data:image/jpeg;base64,abc=');
 assert.equal(result.emotion,'uncertain');assert.equal(result.face_present,false);
});
test('provider errors expose no key or provider body and preserve rate limiting',async t=>{
 const provider=resolveProvider(key=>({LOVABLE_API_KEY:'private-test-key'})[key]);
 for(const [status,expected]of[[429,429],[401,502]]){
  const mock=t.mock.method(globalThis,'fetch',async()=>new Response('secret provider details',{status}));
  await assert.rejects(callProvider(provider,'s','p','report_emotion',{}),error=>error.status===expected&&!error.message.includes('private-test-key')&&!error.message.includes('secret provider details'));
  mock.mock.restore();
 }
});
