import { useState, useEffect, useRef, useCallback } from 'react';
import * as faceapi from 'face-api.js';

export const useFaceApi = () => {
  const [isReady, setIsReady] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastDetection, setLastDetection] = useState(null);
  const [headPose, setHeadPose] = useState({ yaw: 0, pitch: 0, roll: 0 });
  const [gazeAngle, setGazeAngle] = useState({ x: 0, y: 0 });
  const [faceCount, setFaceCount] = useState(0);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const animationRef = useRef(null);

  // Load models
  useEffect(() => {
    const loadModels = async () => {
      try {
        console.log('Starting face-api initialization...');
        const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';
        
        await Promise.all([
          faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
          faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL),
        ]);
        
        console.log('✅ All face-api models loaded successfully');
        setIsReady(true);
        setIsLoading(false);
      } catch (err) {
        console.error('Failed to load face-api models:', err);
        setError('Failed to load face detection models');
        setIsLoading(false);
      }
    };
    
    loadModels();
    
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  // Start camera
  const startCamera = useCallback(async () => {
    try {
      if (streamRef.current) {
        stopCamera();
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        
        await videoRef.current.play();
        
        // Start detection loop
        startDetectionLoop();
      }
    } catch (err) {
      console.error('Failed to start camera:', err);
      setError('Camera access denied or unavailable');
    }
  }, []);

  // Stop camera
  const stopCamera = useCallback(() => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Calculate head pose from landmarks
  const calculateHeadPose = (landmarks) => {
    if (!landmarks) return { yaw: 0, pitch: 0, roll: 0 };
    
    // Get nose tip and other reference points
    const nose = landmarks.getNose();
    const jawOutline = landmarks.getJawOutline();
    
    if (nose.length > 0 && jawOutline.length > 0) {
      // Simple head pose estimation based on nose position relative to jaw
      const noseX = nose[0].x;
      const leftJaw = jawOutline[0].x;
      const rightJaw = jawOutline[jawOutline.length - 1].x;
      const faceCenter = (leftJaw + rightJaw) / 2;
      
      // Calculate yaw (left/right rotation)
      const yaw = ((noseX - faceCenter) / (rightJaw - leftJaw)) * 60;
      
      // Estimate pitch (up/down rotation) based on nose vertical position
      const noseY = nose[0].y;
      const eyeY = (landmarks.getLeftEye()[0]?.y + landmarks.getRightEye()[0]?.y) / 2;
      const pitch = ((noseY - eyeY) / 50) * 30;
      
      return { yaw: Math.min(Math.max(yaw, -45), 45), pitch: Math.min(Math.max(pitch, -30), 30), roll: 0 };
    }
    
    return { yaw: 0, pitch: 0, roll: 0 };
  };

  // Calculate gaze angle
  const calculateGazeAngle = (landmarks) => {
    if (!landmarks) return { x: 0, y: 0 };
    
    const leftEye = landmarks.getLeftEye();
    const rightEye = landmarks.getRightEye();
    
    if (leftEye.length > 0 && rightEye.length > 0) {
      // Get eye centers
      const leftEyeCenter = {
        x: leftEye.reduce((sum, p) => sum + p.x, 0) / leftEye.length,
        y: leftEye.reduce((sum, p) => sum + p.y, 0) / leftEye.length
      };
      const rightEyeCenter = {
        x: rightEye.reduce((sum, p) => sum + p.x, 0) / rightEye.length,
        y: rightEye.reduce((sum, p) => sum + p.y, 0) / rightEye.length
      };
      
      // Get iris positions (simplified - using eye corners)
      const leftEyeCorner = leftEye[0];
      const rightEyeCorner = rightEye[rightEye.length - 1];
      
      // Calculate gaze (how far eyes are looking left/right)
      const gazeX = ((leftEyeCenter.x - leftEyeCorner.x) / (rightEyeCorner.x - leftEyeCorner.x) - 0.5) * 40;
      const gazeY = ((leftEyeCenter.y - leftEyeCorner.y) / 20) * 30;
      
      return { x: Math.min(Math.max(gazeX, -30), 30), y: Math.min(Math.max(gazeY, -20), 20) };
    }
    
    return { x: 0, y: 0 };
  };

  // Start detection loop
  const startDetectionLoop = useCallback(() => {
    const detect = async () => {
      if (!videoRef.current || videoRef.current.paused || videoRef.current.ended) {
        animationRef.current = requestAnimationFrame(detect);
        return;
      }
      
      try {
        // Detect face with landmarks
        const detection = await faceapi
          .detectSingleFace(videoRef.current, new faceapi.SsdMobilenetv1Options())
          .withFaceLandmarks();
        
        if (detection) {
          const landmarks = detection.landmarks;
          const pose = calculateHeadPose(landmarks);
          const gaze = calculateGazeAngle(landmarks);
          
          setHeadPose(pose);
          setGazeAngle(gaze);
          setFaceCount(1);
          
          setLastDetection({ 
            detections: [detection], 
            timestamp: Date.now(),
            headPose: pose,
            gazeAngle: gaze
          });
        } else {
          setFaceCount(0);
          setLastDetection({ detections: [], timestamp: Date.now() });
        }
      } catch (err) {
        console.error('Detection error:', err);
      }
      
      animationRef.current = requestAnimationFrame(detect);
    };
    
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }
    
    animationRef.current = requestAnimationFrame(detect);
  }, []);

  // Capture face descriptor
  const captureFaceDescriptor = useCallback(async () => {
    if (!videoRef.current || !isReady) {
      return null;
    }
    
    try {
      const detection = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.SsdMobilenetv1Options())
        .withFaceLandmarks()
        .withFaceDescriptor();
      
      if (!detection) {
        console.log('No face detected');
        return null;
      }
      
      return Array.from(detection.descriptor);
    } catch (err) {
      console.error('Failed to capture face descriptor:', err);
      return null;
    }
  }, [isReady]);

  // Capture photo
  const capturePhoto = useCallback(async () => {
    if (!videoRef.current) {
      return null;
    }
    
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    
    return canvas.toDataURL('image/jpeg', 0.8);
  }, []);

  return {
    isReady,
    isLoading,
    error,
    videoRef,
    lastDetection,
    headPose,
    gazeAngle,
    faceCount,
    startCamera,
    stopCamera,
    captureFaceDescriptor,
    capturePhoto,
  };
};