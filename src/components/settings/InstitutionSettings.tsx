import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getStoredPublicAppUrl, setStoredPublicAppUrl } from '@/lib/publicAppUrl';
import { toast } from 'sonner';

export function InstitutionSettings() {
  const [name, setName] = useState('');
  const [publicUrl, setPublicUrl] = useState(getStoredPublicAppUrl);
  const queryClient = useQueryClient();
  const readiness = useQuery({
    queryKey: ['classroom-readiness'],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('deployment-status', { method: 'GET' });
      if (error) throw error;
      return data as { databaseReady: boolean; livekitConfigured: boolean; emotionConfigured: boolean };
    },
    refetchInterval: 30000,
  });
  const institutions = useQuery({
    queryKey: ['my-institutions'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_institutions');
      if (error) throw error;
      return data;
    },
  });
  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('create_institution', { institution_name: name.trim() });
      if (error) throw error;
    },
    onSuccess: async () => {
      setName('');
      await queryClient.invalidateQueries();
      toast.success('Institution created. You are its administrator.');
    },
    onError: (error: Error) => toast.error(error.message),
  });
  return <Card className="mb-6">
    <CardHeader>
      <CardTitle>Institution and meeting links</CardTitle>
      <CardDescription>Your institution controls access to its classes and student records.</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      <div className="space-y-2 rounded-lg border p-3" aria-live="polite">
        <p className="font-medium">Classroom service setup</p>
        {readiness.isLoading && <p>Checking services...</p>}
        {readiness.error && <p>Could not check services. Try again below.</p>}
        {readiness.data && <>
          <p>Database: {readiness.data.databaseReady ? 'ready' : 'unavailable'}</p>
          <p>Live video: {readiness.data.livekitConfigured ? 'credentials saved; a test call is still required' : 'setup required'}</p>
          <p>Expression classification: {readiness.data.emotionConfigured ? 'credentials saved; model validation is still required' : 'setup required'}</p>
          {!readiness.data.livekitConfigured && <p className="text-sm text-muted-foreground">In Supabase, open Edge Functions → Secrets and save LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET from your LiveKit project. These secrets belong on the backend.</p>}
        </>}
        <Button variant="outline" onClick={() => readiness.refetch()} disabled={readiness.isFetching}>Check services again</Button>
      </div>
      {institutions.isLoading && <p role="status">Loading institution membership…</p>}
      {institutions.error && <p role="alert">Institution settings are unavailable. The backend must include the institutional migration.</p>}
      {institutions.data?.map(institution => <p key={institution.id}>{institution.name} · {institution.role}</p>)}
      {institutions.data?.length === 0 && <form className="space-y-2" onSubmit={event => { event.preventDefault(); create.mutate(); }}>
        <Label htmlFor="institution-name">Create your institution</Label>
        <Input id="institution-name" required minLength={2} maxLength={160} value={name} onChange={event => setName(event.target.value)} />
        <Button type="submit" disabled={create.isPending}>Create institution</Button>
        <p className="text-sm text-muted-foreground">If you are a student or joining an existing institution, ask its administrator to enroll your account.</p>
      </form>}
      {(institutions.data?.length ?? 0) > 1 && <p role="status">Multiple institutions are linked to this account. Automatic defaults are disabled; explicit institution selection is required before creating records.</p>}
      <form className="space-y-2" onSubmit={event => {
        event.preventDefault();
        try {
          const normalized = publicUrl.trim() ? new URL(publicUrl.trim()) : null;
          if (normalized && (normalized.protocol !== 'https:' || normalized.pathname !== '/' || normalized.search || normalized.hash)) throw new Error('Enter an HTTPS website origin, for example https://classes.example.edu');
          setPublicUrl(setStoredPublicAppUrl(normalized?.origin || ''));
          toast.success('Meeting link address saved on this device');
        } catch (error) { toast.error(error instanceof Error ? error.message : 'Invalid address'); }
      }}>
        <Label htmlFor="public-classroom-url">Published website address</Label>
        <Input id="public-classroom-url" type="url" placeholder="https://classes.example.edu" value={publicUrl} onChange={event => setPublicUrl(event.target.value)} />
        <Button type="submit" variant="outline">Save meeting link address</Button>
      </form>
    </CardContent>
  </Card>;
}
