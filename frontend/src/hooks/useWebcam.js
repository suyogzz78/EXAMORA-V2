import { useCallback, useEffect, useRef, useState } from 'react';

const CAMERA_ERRORS = {
  NotAllowedError: 'Camera access was blocked. Allow camera access in your browser settings, then reload the page.',
  NotFoundError: 'No camera was found. Connect a camera and reload the page.',
  NotReadableError: 'Your camera is being used by another app. Close it and reload the page.',
};

// Owns one camera stream; capture() returns a 640x480 JPEG data URL.
export default function useWebcam() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);
  const [status, setStatus] = useState('starting'); // starting | ready | error
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' }, audio: false })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(CAMERA_ERRORS[err.name] || 'The camera could not be started. Reload the page and try again.');
        setStatus('error');
      });
    if (!navigator.mediaDevices) {
      setError('This browser cannot use a camera. Use a recent version of Chrome, Edge or Firefox over HTTPS.');
      setStatus('error');
    }
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Re-attach when the <video> element remounts (e.g. moving between screens).
  const attach = useCallback((el) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) el.srcObject = streamRef.current;
  }, []);

  const capture = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return null;
    const canvas = canvasRef.current || (canvasRef.current = document.createElement('canvas'));
    canvas.width = 640;
    canvas.height = 480;
    canvas.getContext('2d').drawImage(video, 0, 0, 640, 480);
    return canvas.toDataURL('image/jpeg', 0.8);
  }, []);

  return { attach, capture, status, error };
}
