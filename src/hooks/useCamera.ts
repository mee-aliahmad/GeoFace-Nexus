import { useCallback, useEffect, useRef, useState } from 'react';

interface CameraState {
  videoRef: React.RefObject<HTMLVideoElement>;
  ready: boolean;
  error: string | null;
  /** Grab the current video frame as a JPEG Blob for upload. */
  capture: () => Promise<Blob | null>;
}

/**
 * Front-facing camera stream plus a still-capture helper.
 *
 * Requires a secure context: browsers block getUserMedia over plain
 * http://LAN-IP, so device testing needs HTTPS (a tunnel in dev).
 */
export function useCamera(enabled = true): CameraState {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera is not available on this device');
      return;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setReady(true);
      })
      .catch((err: DOMException) => {
        setError(
          err.name === 'NotAllowedError'
            ? 'Camera permission denied. Enable it to verify your identity.'
            : err.name === 'NotFoundError'
              ? 'No camera found on this device.'
              : 'Could not start the camera.',
        );
      });

    return () => {
      cancelled = true;
      // Release the device, or the indicator light stays on after navigating away.
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [enabled]);

  const capture = useCallback(async (): Promise<Blob | null> => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return null;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85));
  }, []);

  return { videoRef, ready, error, capture };
}
