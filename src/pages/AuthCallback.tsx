import { useEffect } from 'react';
import { Link,useNavigate,useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { safeReturnPath } from '@/lib/authFlow';
export default function AuthCallback(){
 const auth=useAuth();const [params]=useSearchParams();const navigate=useNavigate();const next=safeReturnPath(params.get('next'));
 const failed=params.has('error')||new URLSearchParams(window.location.hash.slice(1)).has('error');
 useEffect(()=>{if(!auth.loading&&!failed&&auth.user)navigate(auth.isPasswordRecovery?'/auth/reset-password':next,{replace:true});},[auth.loading,auth.user,auth.isPasswordRecovery,failed,next,navigate]);
 return <main className="mx-auto max-w-lg space-y-4 p-8"><h1 className="text-2xl font-semibold">Account confirmation</h1>
  {auth.loading?<p role="status">Verifying your account link...</p>:<><p role="alert">{failed?'This link is expired or invalid. Request a fresh confirmation or password reset link.':'No verified session was found. Open the full email link or sign in.'}</p><Link className="underline" to={`/auth?redirect=${encodeURIComponent(next)}`}>Return to sign in</Link></>}
 </main>;
}
