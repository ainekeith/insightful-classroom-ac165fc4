import { useState } from 'react';
import { Navigate,useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/hooks/useAuth';
import { safeReturnPath,passwordProblem } from '@/lib/authFlow';

type Mode='login'|'signup'|'forgot'|'verify';
export default function Auth(){
 const auth=useAuth();const [params]=useSearchParams();const next=safeReturnPath(params.get('redirect'));
 const [mode,setMode]=useState<Mode>(params.get('mode')==='verify'?'verify':'login');
 const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [confirmation,setConfirmation]=useState('');const [name,setName]=useState('');
 const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [notice,setNotice]=useState('');
 if(auth.loading)return <p role="status" className="p-10 text-center">Checking your session...</p>;
 if(auth.isPasswordRecovery)return <Navigate to="/auth/reset-password" replace/>;
 if(auth.user?.email_confirmed_at&&mode!=='forgot')return <Navigate to={next} replace/>;
 const verify=mode==='verify'||!!auth.user;
 const title=verify?'Verify your email':mode==='signup'?'Create your SCASED account':mode==='forgot'?'Reset your password':'Sign in to SCASED';
 const changeMode=(nextMode:Mode)=>{setMode(nextMode);setError('');setNotice('');setPassword('');setConfirmation('');};
 const submit=async(event:React.FormEvent)=>{
  event.preventDefault();setError('');setNotice('');setBusy(true);
  try{
   if(verify){const {error}=await auth.resendVerification(auth.user?.email??email,next);if(error)throw error;setNotice('If this account needs verification, a confirmation link has been sent.');}
   else if(mode==='forgot'){const {error}=await auth.requestPasswordReset(email);if(error)throw error;setNotice('If an account exists for this email, you will receive a password reset link.');}
   else if(mode==='signup'){
    const problem=passwordProblem(password);if(problem)throw new Error(problem);
    if(password!==confirmation)throw new Error('Passwords do not match.');
    const {error}=await auth.signUp(email,password,name,next);if(error)throw error;setPassword('');setConfirmation('');setMode('verify');setNotice('Check your email and open the confirmation link. Your institution invitation will be preserved.');
   }else{const {error}=await auth.signIn(email,password);if(error)throw error;}
  }catch(error){setError(error instanceof Error?error.message:'This request could not be completed.');}
  finally{setBusy(false);}
 };
 return <main className="flex min-h-screen items-center justify-center bg-background p-5"><section className="glass-card w-full max-w-md space-y-5 p-7">
  <h1 className="text-2xl font-semibold">{title}</h1>
  <p className="text-sm text-muted-foreground">One account can belong to multiple institutions. Institution administrators assign staff and learner roles; creating an account never grants instructor access.</p>
  {auth.authError&&<p role="alert">{auth.authError}</p>}
  {error&&<p role="alert" className="text-destructive">{error}</p>}{notice&&<p role="status">{notice}</p>}
  <form className="space-y-4" onSubmit={submit}>
   {mode==='signup'&&!verify&&<label className="block">Full name<Input autoComplete="name" required minLength={2} maxLength={160} value={name} onChange={e=>setName(e.target.value)}/></label>}
   <label className="block">Email<Input type="email" autoComplete="email" required value={auth.user?.email??email} disabled={!!auth.user} onChange={e=>setEmail(e.target.value)}/></label>
   {!verify&&mode!=='forgot'&&<label className="block">Password<Input type="password" autoComplete={mode==='signup'?'new-password':'current-password'} required minLength={mode==='signup'?12:1} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></label>}
   {mode==='signup'&&!verify&&<><label className="block">Confirm password<Input type="password" autoComplete="new-password" required value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label><p className="text-sm">Use at least 12 characters. A memorable passphrase works well.</p></>}
   <Button className="w-full" disabled={busy}>{busy?'Please wait...':verify?'Resend confirmation':mode==='forgot'?'Send reset link':mode==='signup'?'Create account':'Sign in'}</Button>
  </form>
  {!auth.user&&<div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>changeMode(mode==='login'?'signup':'login')}>{mode==='login'?'Create an account':'Back to sign in'}</Button>{mode==='login'&&<Button variant="ghost" onClick={()=>changeMode('forgot')}>Forgot password?</Button>}</div>}
  {auth.user&&<Button variant="outline" onClick={()=>auth.signOut()}>Use another account</Button>}
 </section></main>;
}
