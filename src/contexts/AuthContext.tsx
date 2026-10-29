import { createContext,useCallback,useContext,useEffect,useState } from 'react';
import type { Session,User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { authCallbackUrl,passwordProblem } from '@/lib/authFlow';

function useAuthSession(){
 const [session,setSession]=useState<Session|null>(null);
 const [user,setUser]=useState<User|null>(null);
 const [loading,setLoading]=useState(true);
 const [authError,setAuthError]=useState<string|null>(null);
 const [isPasswordRecovery,setRecovery]=useState(false);
 useEffect(()=>{
  let disposed=false,revision=0;
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,next)=>{
   revision++;
   if(disposed)return;
   setSession(next);setUser(next?.user??null);setLoading(false);setAuthError(null);
   if(event==='PASSWORD_RECOVERY')setRecovery(true);
   if(event==='SIGNED_OUT')setRecovery(false);
  });
  const startRevision=revision;
  void(async()=>{
   try{
    const {data:{session:cached},error}=await supabase.auth.getSession();if(error)throw error;
    if(cached){const {data,error}=await supabase.auth.getUser(cached.access_token);if(error||!data.user)throw error??new Error('Session is unavailable');
     if(!disposed&&revision===startRevision){setSession(cached);setUser(data.user);}}
   }catch{if(!disposed){setSession(null);setUser(null);setAuthError('Your session could not be verified. Sign in again.');}}
   finally{if(!disposed)setLoading(false);}
  })();
  return()=>{disposed=true;subscription.unsubscribe();};
 },[]);
 const signIn=useCallback(async(email:string,password:string)=>supabase.auth.signInWithPassword({email:email.trim(),password}),[]);
 const signUp=useCallback(async(email:string,password:string,displayName?:string,returnTo='/')=>{
  const problem=passwordProblem(password);if(problem)return {error:new Error(problem)};
  return supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:authCallbackUrl(window.location.origin,returnTo),data:{display_name:displayName?.trim()}}});
 },[]);
 const signOut=useCallback(async()=>supabase.auth.signOut({scope:'local'}),[]);
 const requestPasswordReset=useCallback(async(email:string)=>supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:`${window.location.origin}/auth/reset-password`}),[]);
 const resendVerification=useCallback(async(email:string,returnTo='/')=>supabase.auth.resend({type:'signup',email:email.trim(),options:{emailRedirectTo:authCallbackUrl(window.location.origin,returnTo)}}),[]);
 const updatePassword=useCallback(async(password:string)=>{
  const problem=passwordProblem(password);if(problem)return {error:new Error(problem)};
  const {error}=await supabase.auth.updateUser({password});if(error)return {error};
  setRecovery(false);return {error:null};
 },[]);
 return {user,session,loading,authError,isPasswordRecovery,isAuthenticated:!!user,signIn,signUp,signOut,requestPasswordReset,resendVerification,updatePassword};
}
const AuthContext=createContext<ReturnType<typeof useAuthSession>|null>(null);
export function AuthProvider({children}:{children:React.ReactNode}){return <AuthContext.Provider value={useAuthSession()}>{children}</AuthContext.Provider>;}
export function useAuth(){const context=useContext(AuthContext);if(!context)throw new Error('AuthProvider is required');return context;}
