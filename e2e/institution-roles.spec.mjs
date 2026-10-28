import { test,expect } from '@playwright/test';

async function account(page,memberships){
 const user={id:'20000000-0000-4000-8000-000000000001',email:'browser-role@test.example',aud:'authenticated',role:'authenticated',email_confirmed_at:new Date().toISOString(),app_metadata:{provider:'email'},user_metadata:{display_name:'Role test'},created_at:new Date().toISOString()};
 const payload={sub:user.id,email:user.email,role:'authenticated',exp:Math.floor(Date.now()/1000)+3600,iat:Math.floor(Date.now()/1000)};
 const token=[{alg:'HS256',typ:'JWT'},payload].map(value=>Buffer.from(JSON.stringify(value)).toString('base64url')).join('.')+'.dGVzdA';
 await page.addInitScript(({user,token})=>localStorage.setItem('sb-browser-test-auth-token',JSON.stringify({access_token:token,refresh_token:'test-refresh',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user})),{user,token});
 await page.route('https://**.supabase.co/**',async route=>{
  const path=new URL(route.request().url()).pathname;
  let data=[];
  if(path.endsWith('/auth/v1/user'))data=user;
  if(path.endsWith('/rpc/my_institutions'))data=memberships;
  if(path.endsWith('/rpc/my_learning_record'))data={student_code:'TEST-1',name:'Learner',biometric_allowed:false,attendance:[]};
  if(path.endsWith('/rpc/session_emotion_summary'))data={};
  await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization,apikey,content-type,x-client-info,prefer'},body:JSON.stringify(data)});
 });
}
const membership=role=>[{id:'20000000-0000-4000-8000-000000000010',name:'Institution A',role}];
test('new accounts remain pending and cannot open instructor or administrator tools',async({page})=>{
 await account(page,[]);await page.goto('/');
 await expect(page.getByRole('heading',{name:'Welcome to SCASED'})).toBeVisible();
 await expect(page.getByRole('link',{name:'Students',exact:true})).toHaveCount(0);
 await expect(page.getByRole('link',{name:'Admin',exact:true})).toHaveCount(0);
 await page.goto('/capture');await expect(page).toHaveURL('http://127.0.0.1:5174/');
});
test('learners see their classes and records, without instructor controls',async({page})=>{
 await account(page,membership('student'));await page.goto('/');
 await expect(page.getByRole('heading',{name:'My learning'})).toBeVisible();
 await expect(page.getByRole('link',{name:'Capture',exact:true})).toHaveCount(0);
 await page.goto('/sessions');await expect(page.getByRole('button',{name:'New Session',exact:true})).toHaveCount(0);
 await page.goto('/admin');await expect(page.getByRole('heading',{name:'My learning'})).toBeVisible();
});
test('instructors have teaching tools but cannot manage institutional roles',async({page})=>{
 await account(page,membership('instructor'));await page.goto('/');
 await expect(page.getByRole('heading',{name:'Dashboard',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Students',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Admin',exact:true})).toHaveCount(0);
 await page.goto('/admin');await expect(page).toHaveURL('http://127.0.0.1:5174/');
});
test('institution administrators can reach scoped membership management',async({page})=>{
 await account(page,membership('admin'));await page.goto('/admin');
 await expect(page.getByRole('heading',{name:'Institution administration'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Scoped memberships'})).toBeVisible();
});
test('switching institutions applies that institutions role and clears administrator forms',async({page})=>{
 await account(page,[...membership('admin'),{id:'20000000-0000-4000-8000-000000000011',name:'Institution B',role:'student'}]);
 await page.goto('/admin');await expect(page.getByRole('heading',{name:'Institution administration'})).toBeVisible();
 await page.getByLabel('Institution',{exact:true}).selectOption({label:'Institution B'});
 await expect(page.getByRole('heading',{name:'My learning'})).toBeVisible();
 await expect(page.getByRole('link',{name:'Admin',exact:true})).toHaveCount(0);
});
test('meeting invitation leads to the exact session as a guest without a signup',async({page})=>{
 const session='20000000-0000-4000-8000-000000000020';
 await page.route('https://**.supabase.co/**',async route=>{
  const body=route.request().postDataJSON();
  const data=body?.action==='validate'?{session_id:session,session_name:'Invited class',session_status:'active',livekit_configured:true}:{token:'test-token',session_id:session,session_name:'Invited class',room_id:session,room_name:`scased-${session}`,role:'student',livekit_url:'wss://test.invalid',attendance_status:'pending_review'};
  await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization,apikey,content-type,x-client-info'},body:JSON.stringify(data)});
 });
 await page.goto('/join/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
 await expect(page.getByText('Invited class',{exact:true})).toBeVisible();
 await page.getByLabel('Full name').fill('Invited Learner');await page.getByRole('button',{name:'Join Session',exact:true}).click();
 await expect(page).toHaveURL(`http://127.0.0.1:5174/live/guest/${session}`);
 await expect(page.getByRole('heading',{name:'Invited class'})).toBeVisible();
});
