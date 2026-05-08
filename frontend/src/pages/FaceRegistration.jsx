import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useFaceApi } from '../hooks/useFaceApi';
import { Camera, CheckCircle, AlertCircle } from 'lucide-react';

export default function FaceRegistration() {
  const { user, registerFace } = useAuthStore();
  const navigate = useNavigate();
  const [registered, setRegistered] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState(null);
  
  const {
    isReady,
    startCamera,
    stopCamera,
    captureFaceDescriptor,
    capturePhoto,
    lastDetection
  } = useFaceApi();

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const handleRegister = async () => {
    setCapturing(true);
    setError(null);
    
    try {
      const descriptor = await captureFaceDescriptor();
      if (!descriptor) {
        throw new Error('No face detected. Please ensure your face is visible.');
      }
      
      const photo = await capturePhoto();
      
      await registerFace(Array.from(descriptor), photo);
      setRegistered(true);
      
      setTimeout(() => {
        if (user?.role === 'admin') {
          navigate('/admin/dashboard');
        } else {
          navigate('/student/dashboard');
        }
      }, 2000);
    } catch (err) {
      setError(err.message);
    } finally {
      setCapturing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        <div className="bg-slate-900/80 backdrop-blur border border-slate-800 rounded-2xl p-8">
          <div className="flex items-center gap-3 mb-8">
            <Camera className="w-8 h-8 text-electric" />
            <h1 className="text-2xl font-bold text-white">Face Registration</h1>
          </div>
          
          {registered ? (
            <div className="text-center py-8">
              <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-white mb-2">Registration Successful!</h2>
              <p className="text-slate-400">Redirecting to dashboard...</p>
            </div>
          ) : (
            <>
              <div className="relative mb-6">
                <video
                  ref={videoRef => {
                    if (videoRef && isReady) {
                      // Video element will be handled by useFaceApi
                    }
                  }}
                  autoPlay
                  playsInline
                  muted
                  className="w-full rounded-lg border border-slate-700"
                />
                {lastDetection && !lastDetection.detections?.length && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-lg">
                    <p className="text-yellow-400">No face detected</p>
                  </div>
                )}
              </div>
              
              {error && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 mb-6 flex gap-3">
                  <AlertCircle className="w-5 h-5 text-red-400" />
                  <p className="text-red-400">{error}</p>
                </div>
              )}
              
              <button
                onClick={handleRegister}
                disabled={capturing || !isReady}
                className="w-full py-3 rounded-lg bg-gradient-to-r from-electric to-blue-600 text-white font-semibold hover:shadow-lg hover:shadow-electric/50 disabled:opacity-50 transition-all"
              >
                {capturing ? 'Registering...' : 'Register Face'}
              </button>
              
              <p className="text-center text-slate-400 text-sm mt-4">
                Make sure your face is clearly visible and well-lit
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}