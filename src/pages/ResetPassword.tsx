import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
export default function ResetPassword(){
 const auth=useAuth();const [password,setPassword]=useState('');const [confirmation,setConfirmation]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [saved,setSaved]=useState(false);
 return <main className="flex min-h-screen items-center justify-center p-5"><section className="glass-card w-full max-w-md space-y-4 p-7"><h1 className="text-2xl font-semibold">Choose a new password</h1>
  {auth.loading?<p role="status">Verifying your recovery session...</p>:saved?<><p role="status">Your password has been updated.</p><Link className="underline" to="/">Continue to your account</Link></>:!auth.user?<><p>Open a valid password reset link from your email first.</p><Link className="underline" to="/auth">Request another reset link</Link></>:<form className="space-y-4" onSubmit={async event=>{event.preventDefault();setError('');if(password!==confirmation){setError('Passwords do not match.');return;}setBusy(true);try{const {error}=await auth.updatePassword(password);if(error)throw error;setPassword('');setConfirmation('');setSaved(true);}catch(error){setError(error instanceof Error?error.message:'Password could not be updated.');}finally{setBusy(false);}}}>
   <label className="block">New password<Input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></label>
   <label className="block">Confirm new password<Input type="password" autoComplete="new-password" required value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label>
   <Button disabled={busy}>{busy?'Saving...':'Update password'}</Button>
  </form>}{error&&<p role="alert" className="text-destructive">{error}</p>}
 </section></main>;
}
