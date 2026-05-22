import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { sessionAPI, proctoringAPI } from '../../api/services';
import { AlertTriangle, Camera, Shield, Eye, Monitor } from 'lucide-react';

// Load face-api dynamically
let faceapi;
const loadFaceApi = async () => {
  if (!faceapi) {
    faceapi = await import('face-api.js');
  }
  return faceapi;
};

export default function ExamRoom() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [session, setSession] = useState(null);
  const [exam, setExam] = useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [proctoringStatus, setProctoringStatus] = useState({
    faceDetected: false,
    faceVerified: false,
    headStable: true,
    gazeNormal: true,
    violations: 0
  });
  const [showAlert, setShowAlert] = useState(null);
  
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const proctoringIntervalRef = useRef(null);

  // Capture current video frame as base64 for Python analysis
  const captureFrameAsBase64 = () => {
    if (!videoRef.current || !videoRef.current.videoWidth) return null;
    
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.5); // Compressed to 50% quality
  };

  // Load face-api models
  useEffect(() => {
    const initFaceApi = async () => {
      try {
        const faceapiModule = await loadFaceApi();
        const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';
        
        await Promise.all([
          faceapiModule.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
          faceapiModule.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapiModule.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        
        console.log('✅ Face-api models loaded');
        setModelsLoaded(true);
        startCamera();
      } catch (err) {
        console.error('Failed to load face-api:', err);
      }
    };
    
    initFaceApi();
    
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (timerRef.current) clearInterval(timerRef.current);
      if (proctoringIntervalRef.current) clearInterval(proctoringIntervalRef.current);
    };
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 640, height: 480, facingMode: 'user' } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        await videoRef.current.play();
        console.log('✅ Camera started');
      }
    } catch (err) {
      console.error('Camera error:', err);
    }
  };

  // Load session data
  useEffect(() => {
    const loadSession = async () => {
      try {
        const res = await sessionAPI.getById(sessionId);
        const sessionData = res.data.session;
        setSession(sessionData);
        setExam(sessionData.exam);
        
        const savedAnswers = {};
        if (sessionData.answers) {
          sessionData.answers.forEach(ans => {
            if (ans.questionId) savedAnswers[ans.questionId] = ans.answer;
          });
        }
        setAnswers(savedAnswers);
        
        if (sessionData.startedAt && sessionData.exam?.duration) {
          const started = new Date(sessionData.startedAt);
          const now = new Date();
          const elapsed = Math.floor((now - started) / 1000);
          const remaining = Math.max(0, (sessionData.exam.duration * 60) - elapsed);
          setTimeLeft(remaining);
          
          timerRef.current = setInterval(() => {
            setTimeLeft(prev => {
              if (prev <= 1) {
                clearInterval(timerRef.current);
                handleSubmitExam();
                return 0;
              }
              return prev - 1;
            });
          }, 1000);
        }
        
        setLoading(false);
      } catch (err) {
        console.error('Failed to load session:', err);
        navigate('/student/dashboard');
      }
    };
    
    if (sessionId) loadSession();
  }, [sessionId]);

  // Proctoring check function with Python integration
  const performProctoringCheck = async () => {
    if (!modelsLoaded || !videoRef.current) return;
    
    try {
      const faceapiModule = await loadFaceApi();
      
      // Capture frame for Python analysis
      const frameImage = captureFrameAsBase64();
      
      // Detect face with descriptor
      const detection = await faceapiModule
        .detectSingleFace(videoRef.current, new faceapiModule.SsdMobilenetv1Options())
        .withFaceLandmarks()
        .withFaceDescriptor();
      
      const hasFace = !!detection;
      let faceDescriptor = null;
      let headYaw = 0, headPitch = 0;
      
      if (detection) {
        faceDescriptor = Array.from(detection.descriptor);
        
        // Calculate head pose from landmarks
        const landmarks = detection.landmarks;
        const nose = landmarks.getNose();
        const jawOutline = landmarks.getJawOutline();
        
        if (nose.length > 0 && jawOutline.length > 0) {
          const noseX = nose[0].x;
          const leftJaw = jawOutline[0].x;
          const rightJaw = jawOutline[jawOutline.length - 1].x;
          headYaw = ((noseX - ((leftJaw + rightJaw) / 2)) / (rightJaw - leftJaw)) * 60;
          headPitch = ((nose[0].y - (landmarks.getLeftEye()[0]?.y || 0)) / 50) * 30;
        }
        
        console.log(`📊 Face detected - Head Yaw: ${headYaw.toFixed(1)}°, Pitch: ${headPitch.toFixed(1)}°`);
      }
      
      // Check conditions
      const isHeadStable = Math.abs(headYaw) < 30 && Math.abs(headPitch) < 25;
      const faceCount = hasFace ? 1 : 0;
      
      // Update UI status
      setProctoringStatus(prev => ({
        ...prev,
        faceDetected: hasFace,
        headStable: isHeadStable,
      }));
      
      // Send to backend with frame image for Python analysis
      const result = await proctoringAPI.verify(
        faceDescriptor,                                      // liveDescriptor
        { yaw: headYaw, pitch: headPitch, roll: 0 },        // headPose
        { x: 0, y: 0 },                                     // gazeAngle
        faceCount,                                          // faceCount
        sessionId,                                          // sessionId
        frameImage                                          // frameImage for Python
      );
      
      console.log('📥 Proctoring result:', result.data);
      
      if (result.data.violations > 0) {
        setProctoringStatus(prev => ({ ...prev, violations: result.data.violations }));
        setShowAlert({
          message: `⚠️ ${result.data.violationTypes?.join(', ') || 'Proctoring violation'}`,
          timestamp: Date.now()
        });
        setTimeout(() => setShowAlert(null), 5000);
      }
      
    } catch (err) {
      console.error('Proctoring check failed:', err);
    }
  };

  // Start periodic proctoring checks
  useEffect(() => {
    if (!modelsLoaded || !sessionId) return;
    
    console.log('Starting proctoring system...');
    
    // Run immediately after 2 seconds
    setTimeout(performProctoringCheck, 2000);
    
    // Then every 3 seconds (more frequent for better detection)
    proctoringIntervalRef.current = setInterval(performProctoringCheck, 3000);
    
    return () => {
      if (proctoringIntervalRef.current) clearInterval(proctoringIntervalRef.current);
    };
  }, [modelsLoaded, sessionId]);

  // Tab switch detection
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && sessionId) {
        console.log('⚠️ Tab switch detected!');
        proctoringAPI.logTabSwitch(sessionId);
        setShowAlert({ message: '⚠️ Tab switch detected! Stay on exam tab.', timestamp: Date.now() });
        setTimeout(() => setShowAlert(null), 5000);
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [sessionId]);

  const handleSaveAnswer = async (questionId, answer) => {
    if (!questionId) return;
    try {
      await sessionAPI.submitAnswer(sessionId, questionId, answer);
      setAnswers(prev => ({ ...prev, [questionId]: answer }));
    } catch (err) {
      console.error('Failed to save answer:', err);
    }
  };

  const handleSubmitExam = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await sessionAPI.complete(sessionId);
      alert('Exam submitted successfully!');
      navigate('/student/dashboard');
    } catch (err) {
      console.error('Failed to submit exam:', err);
      alert('Error submitting exam.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 to-slate-900 flex items-center justify-center">
        <div className="text-white">Loading exam...</div>
      </div>
    );
  }

  const currentQuestion = exam?.questions?.[currentQuestionIndex];
  const currentAnswer = currentQuestion?._id ? answers[currentQuestion._id] || '' : '';
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 to-slate-900">
      {/* Proctoring Status Bar */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-slate-900/95 border-b border-slate-700 px-4 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs ${
              proctoringStatus.faceDetected ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
            }`}>
              <Shield className="w-3 h-3" />
              <span>{proctoringStatus.faceDetected ? 'Face OK' : 'No Face'}</span>
            </div>
            
            <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs ${
              proctoringStatus.headStable ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'
            }`}>
              <Monitor className="w-3 h-3" />
              <span>{proctoringStatus.headStable ? 'Head Stable' : 'Head Movement'}</span>
            </div>
            
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-full text-xs bg-orange-500/20 text-orange-400">
              <Eye className="w-3 h-3" />
              <span>Violations: {proctoringStatus.violations}</span>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Camera className={`w-4 h-4 ${modelsLoaded ? 'text-green-400' : 'text-yellow-400'}`} />
            <span className="text-xs text-slate-300">
              {modelsLoaded ? 'Proctoring Active' : 'Loading...'}
            </span>
          </div>
        </div>
      </div>

      {/* Alert Banner */}
      {showAlert && (
        <div className="fixed top-12 left-1/2 transform -translate-x-1/2 z-50 bg-yellow-500 text-black px-4 py-2 rounded-lg shadow-lg animate-pulse">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            <span className="text-sm font-medium">{showAlert.message}</span>
          </div>
        </div>
      )}

      {/* Camera Preview */}
      <div className="fixed bottom-4 right-4 w-48 h-36 rounded-lg overflow-hidden border-2 border-blue-500 shadow-lg z-50 bg-slate-800">
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
        <div className="absolute bottom-0 left-0 right-0 text-center bg-black/70 text-[10px] text-white py-0.5">
          {proctoringStatus.faceDetected ? '✓ Face Detected' : '✗ No Face Detected'}
        </div>
      </div>

      {/* Main Content */}
      <div className="p-6 pt-14">
        <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 mb-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-xl font-bold text-white">{exam?.title}</h1>
              <p className="text-slate-400 text-sm">{exam?.description}</p>
            </div>
            <div className="text-right">
              <p className="text-slate-400 text-xs">Time Remaining</p>
              <p className={`text-2xl font-bold ${timeLeft < 60 ? 'text-red-400' : 'text-blue-400'}`}>
                {formatTime(timeLeft || 0)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
          <div className="mb-4">
            <div className="flex justify-between text-sm text-slate-400 mb-2">
              <span>Question {currentQuestionIndex + 1} of {exam?.questions?.length}</span>
              <span>Points: {currentQuestion?.points || 0}</span>
            </div>
            <div className="w-full bg-slate-700 rounded-full h-1.5">
              <div className="bg-blue-500 h-1.5 rounded-full transition-all" 
                   style={{ width: `${((currentQuestionIndex + 1) / (exam?.questions?.length || 1)) * 100}%` }} />
            </div>
          </div>
          
          <h3 className="text-lg font-semibold text-white mb-4">{currentQuestion?.text}</h3>
          
          {currentQuestion?.type === 'multiple-choice' && currentQuestion?.options && (
            <div className="space-y-2">
              {currentQuestion.options.map((option) => (
                <label key={option.id} className="flex items-center gap-3 p-3 bg-slate-700/30 rounded-lg cursor-pointer hover:bg-slate-700/50">
                  <input
                    type="radio"
                    name="question"
                    value={option.id}
                    checked={currentAnswer === String(option.id)}
                    onChange={(e) => {
                      if (currentQuestion?._id) {
                        handleSaveAnswer(currentQuestion._id, e.target.value);
                        setAnswers(prev => ({ ...prev, [currentQuestion._id]: e.target.value }));
                      }
                    }}
                    className="w-4 h-4 text-blue-500"
                  />
                  <span className="text-slate-300">{option.text}</span>
                </label>
              ))}
            </div>
          )}
          
          {currentQuestion?.type === 'writing' && (
            <textarea
              value={currentAnswer}
              onChange={(e) => {
                if (currentQuestion?._id) {
                  setAnswers(prev => ({ ...prev, [currentQuestion._id]: e.target.value }));
                }
              }}
              onBlur={() => currentQuestion?._id && handleSaveAnswer(currentQuestion._id, currentAnswer)}
              placeholder="Type your answer here..."
              className="w-full p-3 bg-slate-700/30 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none min-h-[150px]"
            />
          )}
          
          {currentQuestion?.type === 'coding' && (
            <textarea
              value={currentAnswer}
              onChange={(e) => {
                if (currentQuestion?._id) {
                  setAnswers(prev => ({ ...prev, [currentQuestion._id]: e.target.value }));
                }
              }}
              onBlur={() => currentQuestion?._id && handleSaveAnswer(currentQuestion._id, currentAnswer)}
              placeholder="Write your code here..."
              className="w-full p-3 bg-slate-700/30 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none min-h-[200px] font-mono text-sm"
            />
          )}
        </div>

        <div className="flex justify-between mt-6">
          <button
            onClick={() => {
              if (currentQuestion?._id) handleSaveAnswer(currentQuestion._id, currentAnswer);
              if (currentQuestionIndex > 0) setCurrentQuestionIndex(prev => prev - 1);
            }}
            disabled={currentQuestionIndex === 0}
            className="px-5 py-2 rounded-lg bg-slate-700 text-white disabled:opacity-50 hover:bg-slate-600 transition-colors"
          >
            Previous
          </button>
          
          <button
            onClick={() => {
              if (currentQuestionIndex + 1 === exam?.questions?.length) {
                handleSubmitExam();
              } else {
                if (currentQuestion?._id) handleSaveAnswer(currentQuestion._id, currentAnswer);
                setCurrentQuestionIndex(prev => prev + 1);
              }
            }}
            disabled={submitting}
            className="px-5 py-2 rounded-lg bg-gradient-to-r from-blue-500 to-purple-600 text-white font-semibold disabled:opacity-50 transition-all hover:shadow-lg"
          >
            {currentQuestionIndex + 1 === exam?.questions?.length ? 'Submit Exam' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}