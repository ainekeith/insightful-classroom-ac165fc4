import { useEffect,useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
export function PrivateFaceImage({path,studentId,name}:{path:string;studentId:string;name:string}){
 const [url,setUrl]=useState('');
 useEffect(()=>{
  let cancelled=false;setUrl('');
  const objectPath=(path.includes('/face-images/')?path.split('/face-images/')[1]:path).split('?')[0];
  if(!objectPath.startsWith(`enrollments/${studentId}-`))return;
  void supabase.storage.from('face-images').createSignedUrl(objectPath,60).then(({data,error})=>{if(!cancelled&&!error)setUrl(data.signedUrl);});
  return()=>{cancelled=true;};
 },[path,studentId]);
 return url?<img src={url} alt={name} className="h-full w-full object-cover"/>:<span aria-label="Private enrollment image unavailable">—</span>;
}
