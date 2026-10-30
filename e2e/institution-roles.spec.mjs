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
test('session creation sends explicit ownership and preserves details through a database failure and retry',async({page})=>{
 await account(page,membership('admin'));
 let attempts=0,saved=null;const pageErrors=[];page.on('pageerror',error=>pageErrors.push(error.message));
 await page.route('**/rest/v1/sessions**',async route=>{
  if(route.request().method()==='POST'){
   attempts++;const body=route.request().postDataJSON();
   expect(body.created_by).toBe('20000000-0000-4000-8000-000000000001');expect(body.institution_id).toBe(membership('admin')[0].id);
   if(attempts===1){await route.fulfill({status:403,contentType:'application/json',body:JSON.stringify({message:'new row violates row-level security policy',code:'42501'})});return;}
   saved={...body,id:'20000000-0000-4000-8000-000000000099',status:'pending',created_at:new Date().toISOString(),started_at:null,ended_at:null};
   await route.fulfill({status:201,contentType:'application/json',body:JSON.stringify(saved)});return;
  }
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(saved?[saved]:[])});
 });
 await page.goto('/sessions');await page.getByRole('button',{name:'New Session',exact:true}).click();
 const dialog=page.getByRole('dialog');await dialog.getByLabel('Session Name *').fill('  Retry class  ');await dialog.getByRole('button',{name:'Create Session',exact:true}).click();
 await expect(dialog.getByRole('alert')).toContainText('42501');await expect(dialog.getByLabel('Session Name *')).toHaveValue('  Retry class  ');
 await dialog.getByRole('button',{name:'Create Session',exact:true}).click();await expect(dialog).toHaveCount(0);
 await expect(page.getByRole('heading',{name:'Retry class',exact:true})).toBeVisible();expect(attempts).toBe(2);expect(pageErrors).toEqual([]);
});
test('password recovery gives a neutral email response without revealing account existence',async({page})=>{
 let recovery=false;
 await page.route('https://**.supabase.co/**',async route=>{if(new URL(route.request().url()).pathname.endsWith('/recover'))recovery=true;await route.fulfill({status:200,contentType:'application/json',body:'{}'});});
 await page.goto('/auth');await page.getByRole('button',{name:'Forgot password?'}).click();await page.getByLabel('Email',{exact:true}).fill('recovery@test.example');await page.getByRole('button',{name:'Send reset link'}).click();
 await expect(page.getByRole('status')).toContainText('If an account exists');expect(recovery).toBe(true);
});
test('unauthenticated visitors cannot set a new password without a recovery session',async({page})=>{
 await page.goto('/auth/reset-password');await expect(page.getByText('Open a valid password reset link from your email first.')).toBeVisible();await expect(page.getByLabel('New password',{exact:true})).toHaveCount(0);
});
test('signup preserves the institution invitation in email confirmation redirects',async({page})=>{
 let redirect='';
 await page.route('https://**.supabase.co/**',async route=>{
  const url=new URL(route.request().url());if(url.pathname.endsWith('/signup')){redirect=url.searchParams.get('redirect_to')??'';const body=route.request().postDataJSON();expect(body.data.role).toBeUndefined();}
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({user:{id:'20000000-0000-4000-8000-000000000001',email:'signup@test.example',identities:[]},session:null})});
 });
 await page.goto('/auth?redirect=%2Finstitution%2Fjoin%2Ftest-invitation');await page.getByRole('button',{name:'Create an account',exact:true}).click();
 await page.getByLabel('Full name').fill('Signup Learner');await page.getByLabel('Email',{exact:true}).fill('signup@test.example');await page.getByLabel('Password',{exact:true}).fill('a memorable passphrase');await page.getByLabel('Confirm password',{exact:true}).fill('a memorable passphrase');await page.getByRole('button',{name:'Create account',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Verify your email'})).toBeVisible();expect(new URL(redirect).searchParams.get('next')).toBe('/institution/join/test-invitation');
});
test('the only administrator sees why demotion and removal are unavailable',async({page})=>{
 await account(page,membership('admin'));
 await page.route('**/rpc/institution_members',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify([{user_id:'20000000-0000-4000-8000-000000000001',email:'browser-role@test.example',display_name:'Owner',role:'admin',student_id:null}])}));
 await page.goto('/admin');await expect(page.getByText('This institution has one administrator.',{exact:false})).toBeVisible();await expect(page.getByLabel('Role for browser-role@test.example')).toBeDisabled();await expect(page.getByRole('button',{name:'Remove',exact:true})).toBeDisabled();
});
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
