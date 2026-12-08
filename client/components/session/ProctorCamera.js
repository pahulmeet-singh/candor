'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CameraOff, Minus, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

// The live camera preview shown in the bottom-right corner during a session.
// The video never leaves this device: it is not recorded, uploaded or sent anywhere. It is only drawn on screen,
// and the camera is switched off as soon as the session page closes.
export function ProctorCamera() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  // 'starting' | 'on' | 'blocked' | 'unsupported'
  const [state, setState] = useState('starting');
  const [minimised, setMinimised] = useState(false);

  const stop = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) return setState('unsupported');
    setState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, facingMode: 'user' }, audio: false });
      stop();
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setState('on');
      // If the camera is unplugged or switched off from outside the page, say so.
      stream.getVideoTracks()[0]?.addEventListener('ended', () => setState('blocked'));
    } catch {
      setState('blocked');
    }
  }, []);

  useEffect(() => {
    start();
    return stop;
  }, [start]);

  // The <video> mounts after the first render; attach the stream once it exists.
  useEffect(() => {
    if (state === 'on' && videoRef.current && streamRef.current && videoRef.current.srcObject !== streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [state, minimised]);

  const live = state === 'on';

  if (minimised) {
    return (
      <button
        type="button"
        onClick={() => setMinimised(false)}
        className="fixed bottom-4 right-4 z-30 flex items-center gap-2 rounded-full border bg-card px-3 py-2 text-xs font-medium shadow-lg"
        aria-label="Show camera preview"
      >
        <span className={cn('size-2 rounded-full', live ? 'animate-pulse bg-destructive' : 'bg-muted-foreground')} aria-hidden="true" />
        {live ? 'Camera on' : 'Camera off'}
      </button>
    );
  }

  return (
    <aside aria-label="Proctoring camera" className="fixed bottom-4 right-4 z-30 w-44 overflow-hidden rounded-xl border bg-card shadow-lg sm:w-56">
      <div className="relative aspect-[4/3] bg-black">
        {/* Mirrored, like a mirror: what people expect from a front camera. */}
        <video ref={videoRef} autoPlay playsInline muted className={cn('size-full -scale-x-100 object-cover', !live && 'hidden')} aria-label="Your camera" />
        {!live && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-center text-xs text-white/80">
            {state === 'starting' ? (
              <>
                <Video className="size-5 animate-pulse" aria-hidden="true" />
                Turning the camera on…
              </>
            ) : (
              <>
                <CameraOff className="size-5" aria-hidden="true" />
                {state === 'unsupported' ? 'This browser cannot use a camera.' : 'Camera access is blocked. Allow it in the browser’s address bar.'}
                {state === 'blocked' && (
                  <Button size="sm" variant="secondary" className="h-7 px-2 text-xs" onClick={start}>
                    Try again
                  </Button>
                )}
              </>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() => setMinimised(true)}
          className="absolute right-1.5 top-1.5 rounded-md bg-black/50 p-1 text-white/90 hover:bg-black/70"
          aria-label="Minimise camera preview"
        >
          <Minus className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      <p className="flex items-center gap-2 px-3 py-2 text-xs font-medium">
        <span className={cn('size-2 rounded-full', live ? 'animate-pulse bg-destructive' : 'bg-muted-foreground')} aria-hidden="true" />
        {live ? 'Proctoring camera on' : 'Proctoring camera off'}
      </p>
    </aside>
  );
}
