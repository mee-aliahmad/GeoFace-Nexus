import { useCallback, useEffect, useRef, useState } from 'react';

interface CameraState {
  /** Callback ref — attach with `ref={videoRef}` on a <video> element. */
  videoRef: (node: HTMLVideoElement | null) => void;
  /** True once the video is actually producing frames, not merely permitted. */
  ready: boolean;
  error: string | null;
  /** Grab the current video frame as a JPEG Blob for upload. */
  capture: () => Promise<Blob | null>;
}

/** How long capture() waits for the first frame before giving up. */
const FIRST_FRAME_TIMEOUT_MS = 3000;

/**
 * Front-facing camera stream plus a still-capture helper.
 *
 * A callback ref rather than a RefObject, because the <video> element does not
 * necessarily exist when the stream arrives. VerificationFlow starts the camera
 * during its geofence step and only renders the video on the next step, so
 * attaching once inside the getUserMedia promise left the element with no
 * source: the preview stayed black and capture() returned null with
 * "Could not capture a frame from the camera". Attachment now happens whenever
 * either half becomes available.
 *
 * Requires a secure context: browsers block getUserMedia over plain
 * http://LAN-IP, so device testing needs HTTPS (a tunnel in dev).
 */
export function useCamera(enabled = true): CameraState {
  const nodeRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const attach = useCallback(() => {
    const node = nodeRef.current;
    const stream = streamRef.current;
    if (!node || !stream || node.srcObject === stream) return;

    node.srcObject = stream;
    // `ready` tracks real frames rather than permission: dimensions are only
    // known once metadata has loaded, and capture needs them.
    const onReady = () => setReady(true);
    node.addEventListener('loadedmetadata', onReady, { once: true });
    if (node.videoWidth) setReady(true);
    // Autoplay can be refused despite muted+playsInline; ignore and let the
    // metadata listener decide.
    void node.play().catch(() => undefined);
  }, []);

  const videoRef = useCallback(
    (node: HTMLVideoElement | null) => {
      nodeRef.current = node;
      attach();
    },
    [attach],
  );

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera is not available on this device');
      return;
    }
    setError(null);

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        attach();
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
      if (nodeRef.current) nodeRef.current.srcObject = null;
      setReady(false);
    };
  }, [enabled, attach]);

  const capture = useCallback(async (): Promise<Blob | null> => {
    const video = nodeRef.current;
    if (!video) return null;

    // The element can be attached and playing but not yet have decoded a frame,
    // which reads as videoWidth 0 and would silently produce a blank capture.
    const deadline = Date.now() + FIRST_FRAME_TIMEOUT_MS;
    while (!video.videoWidth && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (!video.videoWidth) return null;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85));
  }, []);

  return { videoRef, ready, error, capture };
}
