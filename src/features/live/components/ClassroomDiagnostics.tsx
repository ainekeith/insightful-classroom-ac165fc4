import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { functionErrorMessage } from '@/lib/functionError';
import { Button } from '@/components/ui/button';

interface Diagnostics {
  videoConfigured: boolean;
  videoReachable: boolean;
  roomExists: boolean;
  webhookSeen: boolean;
  expressionConfigured: boolean;
}

export function ClassroomDiagnostics({ sessionId }: { sessionId: string }) {
  const [result, setResult] = useState<Diagnostics | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const check = async () => {
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke('classroom-diagnostics', { body: { session_id: sessionId } });
      if (error || data?.error) throw new Error(data?.error || await functionErrorMessage(error, 'Could not check classroom services'));
      setResult(data);
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not check classroom services'); }
    finally { setBusy(false); }
  };
  return <div className="space-y-2 border-t pt-3 text-left text-sm" aria-live="polite">
    <Button variant="outline" disabled={busy} onClick={check}>{busy ? 'Checking classroom...' : 'Check classroom connection'}</Button>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {result && <>
      <p>{result.videoReachable ? 'Video server accepted the configured credentials.' : result.videoConfigured ? 'Video credentials are saved, but the server check failed. Ask the instructor to check the LiveKit project URL and matching key pair.' : 'Video setup is incomplete.'}</p>
      <p>{result.roomExists ? 'A video room is available for this class.' : 'No video room yet. The room is created when an authorized participant joins.'}</p>
      <p>{result.webhookSeen ? 'Signed connection evidence has reached this class.' : 'No signed connection evidence yet. After a test call, check the LiveKit webhook configuration if this remains unchanged.'}</p>
      {!result.expressionConfigured && <p>Expression analysis still needs provider setup. Video lessons can run independently.</p>}
      <p className="text-xs text-muted-foreground">This checks the server connection. Test two devices to confirm camera, microphone and network access.</p>
    </>}
  </div>;
}
