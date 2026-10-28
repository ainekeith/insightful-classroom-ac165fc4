import { useQuery } from '@tanstack/react-query';
import { useInstitution } from '@/contexts/InstitutionContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
export function InstitutionSettings(){
 const {active,isAdmin,institutions}=useInstitution();
 const status=useQuery({queryKey:['service-readiness',active?.id],enabled:isAdmin,queryFn:async()=>{const {data,error}=await supabase.functions.invoke('deployment-status',{method:'GET'});if(error)throw error;return data as {databaseReady:boolean;livekitConfigured:boolean;emotionConfigured:boolean;emotionProvider?:string};},refetchInterval:30000});
 return <section className="glass-card space-y-3 p-5"><h2 className="text-xl font-semibold">Institution and account access</h2>
  <p>{active?`${active.name} · ${active.role==='admin'?'Institution administrator':active.role}`:'Awaiting an institution invitation. Public signup does not assign a staff role.'}</p>
  {institutions.length>1&&<p>Use the institution selector in the sidebar to switch workspaces. Each institution assigns its own role.</p>}
  <p>Meeting links use the current deployment address. Open a meeting invitation directly to join its respective class.</p>
  {isAdmin&&<><h3 className="font-semibold">Classroom services</h3>{status.error&&<p role="alert">Service status could not be loaded.</p>}{status.isLoading&&<p>Checking services...</p>}{status.data&&<><p>Database: {status.data.databaseReady?'ready':'unavailable'}</p><p>Live video: {status.data.livekitConfigured?'configured':'setup required'}</p><p>Expression classification: {status.data.emotionConfigured?`configured${status.data.emotionProvider?` (${status.data.emotionProvider})`:''}`:'provider key required'}</p></>}<Button variant="outline" disabled={status.isFetching} onClick={()=>status.refetch()}>Check services again</Button></>}
 </section>;
}
