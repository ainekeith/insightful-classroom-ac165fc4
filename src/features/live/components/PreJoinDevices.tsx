import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

export interface JoinMediaOptions {
  camera: boolean;
  microphone: boolean;
  cameraId?: string;
  microphoneId?: string;
}

export function PreJoinDevices({ onJoin }: { onJoin: (options: JoinMediaOptions) => void }) {
  const [camera, setCamera] = useState(false);
  const [microphone, setMicrophone] = useState(false);
  const [cameraId, setCameraId] = useState('');
  const [microphoneId, setMicrophoneId] = useState('');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => {
    let stopped = false;
    const refresh = async () => {
      try {
        const list = await navigator.mediaDevices?.enumerateDevices();
        if (!stopped && list) setDevices(list.filter(device => device.deviceId));
      } catch { /* Device selection is optional; receive-only joining remains available. */ }
    };
    void refresh();
    navigator.mediaDevices?.addEventListener('devicechange', refresh);
    return () => {
      stopped = true;
      navigator.mediaDevices?.removeEventListener('devicechange', refresh);
    };
  }, []);

  useEffect(() => {
    if (!preview || !camera) return;
    let cancelled = false;
    let acquired: MediaStream | null = null;
    setError('');
    setLoading(true);
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera preview requires a supported browser and HTTPS. You can still join without devices.');
        acquired = await navigator.mediaDevices.getUserMedia({ video: cameraId ? { deviceId: { exact: cameraId } } : true, audio: false });
        if (cancelled) { acquired.getTracks().forEach(track => track.stop()); return; }
        stream.current = acquired;
        if (video.current) {
          video.current.srcObject = acquired;
          await video.current.play();
        }
        const list = await navigator.mediaDevices.enumerateDevices();
        if (!cancelled) setDevices(list.filter(device => device.deviceId));
      } catch {
        acquired?.getTracks().forEach(track => track.stop());
        if (!cancelled) setError('Camera preview is unavailable. Check browser permissions or choose another camera. You can join with the camera off.');
      } finally { if (!cancelled) setLoading(false); }
    };
    void start();
    return () => {
      cancelled = true;
      acquired?.getTracks().forEach(track => track.stop());
      if (stream.current === acquired) stream.current = null;
    };
  }, [preview, camera, cameraId]);

  const selectDevice = (kind: MediaDeviceKind, value: string, update: (value: string) => void) => (
    <select className="w-full rounded-md border bg-background p-2 text-sm" value={value} onChange={event => update(event.target.value)}>
      <option value="">System default</option>
      {devices.filter(device => device.kind === kind).map((device, index) => <option key={device.deviceId} value={device.deviceId}>{device.label || `${kind === 'videoinput' ? 'Camera' : 'Microphone'} ${index + 1}`}</option>)}
    </select>
  );

  return <div className="space-y-3 text-left">
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={camera} onChange={event => setCamera(event.target.checked)} />Join with camera on</label>
    <label className="block space-y-1 text-sm"><span>Camera</span>{selectDevice('videoinput', cameraId, setCameraId)}</label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={microphone} onChange={event => setMicrophone(event.target.checked)} />Join with microphone on</label>
    <label className="block space-y-1 text-sm"><span>Microphone</span>{selectDevice('audioinput', microphoneId, setMicrophoneId)}</label>
    {preview && camera && <video ref={video} muted playsInline aria-label="Your camera preview" className="aspect-video w-full rounded-lg bg-black object-cover" />}
    {loading && preview && camera && <p role="status" className="text-sm">Waiting for camera permission...</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => { if (preview) setPreview(false); else { setCamera(true); setPreview(true); } }}>{preview ? 'Stop preview' : 'Preview camera'}</Button>
      <Button onClick={() => {
        // Release the preview before LiveKit acquires the selected camera.
        stream.current?.getTracks().forEach(track => track.stop());
        setPreview(false);
        onJoin({ camera, microphone, cameraId: cameraId || undefined, microphoneId: microphoneId || undefined });
      }}>Join session</Button>
    </div>
    <p className="text-xs text-muted-foreground">Camera and microphone start off. Preview stays on this device; nothing is sent to the class until you join.</p>
  </div>;
}
