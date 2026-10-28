import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useInstitution } from '@/contexts/InstitutionContext';
import { supabase } from '@/integrations/supabase/client';
import { functionErrorMessage } from '@/lib/functionError';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export function PrivacyPreferences() {
  const { active }=useInstitution();
  const cache=useQueryClient();
  const [busy,setBusy]=useState(false);
  const record=useQuery({queryKey:['my-learning-record',active?.id],enabled:!!active,
    queryFn:async()=>{const {data,error}=await supabase.rpc('my_learning_record',{target:active!.id});if(error)throw error;return data as {biometric_allowed:boolean}|null;}});
  const update=async(allow?:boolean)=>{
    if(!active)return;setBusy(true);
    try{
      const {data,error}=await supabase.functions.invoke('privacy-request',{body:{institution_id:active.id,allow_processing:allow,action:allow===undefined?'retry_deletions':undefined}});
      if(error)throw new Error(await functionErrorMessage(error,'Privacy request failed'));
      if(data?.error)throw new Error(data.error);
      toast.success(data.deletion_pending?'Consent saved. Image deletion is queued; retry when the service is available.':'Privacy preference applied');
    }catch(error){toast.error(error instanceof Error?error.message:'Privacy request failed');}
    finally{await cache.invalidateQueries();setBusy(false);}
  };
  return <section className="glass-card space-y-4 p-5"><h2 className="text-xl font-semibold">Biometric privacy and attendance alternatives</h2>
    <p>Face recognition is optional. You can join lessons and use instructor-reviewed attendance without biometric enrollment. Expression analysis has a separate opt-in inside each lesson.</p>
    {record.isLoading&&<p>Loading consent...</p>}{record.error&&<p role="alert">Your privacy record could not be loaded.</p>}
    {record.data?<><p>Biometric enrollment: {record.data.biometric_allowed?'allowed':'not allowed'}</p>
      <p>Opting in permits staff to enroll your face for attendance. Withdrawal immediately clears the descriptor and requests deletion of your private enrollment images. Existing attendance records are retained.</p>
      <Button disabled={busy||record.data.biometric_allowed} onClick={()=>update(true)}>Allow biometric enrollment</Button>
      <Button className="ml-2" variant="outline" disabled={busy} onClick={()=>update(false)}>Withdraw and delete enrollment images</Button>
      <Button className="ml-2" variant="outline" disabled={busy} onClick={()=>update()}>Retry pending image deletion</Button>
    </>:<p>Your administrator must link a learner record before biometric enrollment is available.</p>}
  </section>;
}
