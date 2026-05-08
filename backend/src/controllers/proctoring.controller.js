import Session from '../models/Session.js';

// Helper function for Euclidean distance
function euclideanDistance(a, b) {
  if (!a || !b || a.length !== b.length) return Infinity;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += (a[i] - b[i]) ** 2;
  }
  return Math.sqrt(sum);
}

// POST /api/proctoring/verify
export const verifyProctoring = async (req, res, next) => {
  try {
    console.log('📥 Received proctoring request');
    
    const { 
      liveDescriptor, 
      sessionId, 
      faceCount, 
      headPose, 
      gazeAngle, 
      isFullscreen, 
      hasFocus 
    } = req.body;
    
    if (!sessionId) {
      return res.status(400).json({ message: 'sessionId is required' });
    }
    
    const session = await Session.findById(sessionId).populate('student');
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }
    
    const violations = [];
    let identityVerified = false;
    let identityConfidence = 0;
    
    // 1. Face detection check
    if (faceCount === 0) {
      violations.push({
        type: 'face_not_detected',
        severity: 'medium',
        timestamp: new Date(),
        metadata: { message: 'No face detected in frame' }
      });
    }
    
    if (faceCount > 1) {
      violations.push({
        type: 'multiple_faces',
        severity: 'high',
        timestamp: new Date(),
        metadata: { faceCount, message: `${faceCount} faces detected` }
      });
    }
    
    // 2. Face verification
    if (faceCount === 1 && liveDescriptor && liveDescriptor.length > 0) {
      const storedDescriptor = session.student?.faceDescriptor;
      
      if (storedDescriptor && storedDescriptor.length > 0) {
        const distance = euclideanDistance(liveDescriptor, storedDescriptor);
        const MATCH_THRESHOLD = 0.6;
        identityVerified = distance < MATCH_THRESHOLD;
        identityConfidence = Math.max(0, 1 - distance / MATCH_THRESHOLD);
        
        if (!identityVerified) {
          violations.push({
            type: 'face_mismatch',
            severity: 'high',
            timestamp: new Date(),
            metadata: { distance, confidence: identityConfidence }
          });
        }
      }
    }
    
    // 3. Head pose check
    if (headPose) {
      const yaw = Math.abs(headPose.yaw || 0);
      const pitch = Math.abs(headPose.pitch || 0);
      
      if (yaw > 30) {
        violations.push({
          type: 'head_pose_violation',
          severity: yaw > 45 ? 'high' : 'medium',
          timestamp: new Date(),
          metadata: { yaw, message: `Head turned ${yaw.toFixed(1)}°` }
        });
      }
      
      if (pitch > 25) {
        violations.push({
          type: 'head_pose_violation',
          severity: 'medium',
          timestamp: new Date(),
          metadata: { pitch, message: `Head tilted ${pitch.toFixed(1)}°` }
        });
      }
    }
    
    // 4. Gaze check
    if (gazeAngle) {
      const deviation = Math.sqrt((gazeAngle.x || 0) ** 2 + (gazeAngle.y || 0) ** 2);
      if (deviation > 25) {
        violations.push({
          type: 'gaze_deviation',
          severity: deviation > 40 ? 'high' : 'medium',
          timestamp: new Date(),
          metadata: { deviation, gazeX: gazeAngle.x, gazeY: gazeAngle.y }
        });
      }
    }
    
    // 5. Browser checks
    if (isFullscreen === false) {
      violations.push({
        type: 'fullscreen_exit',
        severity: 'medium',
        timestamp: new Date(),
        metadata: { message: 'Exited fullscreen mode' }
      });
    }
    
    if (hasFocus === false) {
      violations.push({
        type: 'window_focus_lost',
        severity: 'medium',
        timestamp: new Date(),
        metadata: { message: 'Window lost focus' }
      });
    }
    
    // Add violations to session
    for (const violation of violations) {
      session.violations.push(violation);
    }
    
    session.identityVerified = identityVerified;
    session.identityConfidence = identityConfidence;
    await session.save();
    
    // Auto-flag if too many high severity violations
    const highSeverityCount = session.violations.filter(v => v.severity === 'high').length;
    let autoFlagged = false;
    
    if (highSeverityCount >= 3 && session.status === 'in_progress') {
      session.status = 'flagged';
      await session.save();
      autoFlagged = true;
    }
    
    res.json({
      verified: violations.length === 0,
      identityVerified,
      identityConfidence,
      violations: violations.length,
      violationTypes: violations.map(v => v.type),
      autoFlagged
    });
    
  } catch (err) {
    console.error('Proctoring error:', err);
    res.status(500).json({ message: 'Proctoring verification failed', error: err.message });
  }
};

// POST /api/proctoring/tab-switch
export const logTabSwitch = async (req, res, next) => {
  try {
    const { sessionId } = req.body;
    
    if (!sessionId) {
      return res.status(400).json({ message: 'sessionId is required' });
    }
    
    const session = await Session.findById(sessionId);
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }
    
    session.violations.push({
      type: 'tab_switch',
      severity: 'medium',
      timestamp: new Date(),
      metadata: { message: 'Student switched tabs' }
    });
    
    await session.save();
    res.json({ message: 'Tab switch logged', violationCount: session.violations.length });
  } catch (err) {
    console.error('Tab switch error:', err);
    res.status(500).json({ message: 'Failed to log tab switch' });
  }
};

// POST /api/proctoring/verify-identity
export const verifyIdentityOnce = async (req, res, next) => {
  try {
    const { liveDescriptor, sessionId } = req.body;
    
    if (!sessionId) {
      return res.status(400).json({ message: 'sessionId is required' });
    }
    
    if (!liveDescriptor || !Array.isArray(liveDescriptor)) {
      return res.status(400).json({ message: 'liveDescriptor array is required' });
    }
    
    const session = await Session.findById(sessionId).populate('student');
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }
    
    const storedDescriptor = session.student?.faceDescriptor;
    if (!storedDescriptor) {
      return res.status(400).json({ message: 'Student has not registered face' });
    }
    
    const distance = euclideanDistance(liveDescriptor, storedDescriptor);
    const MATCH_THRESHOLD = 0.6;
    const verified = distance < MATCH_THRESHOLD;
    const confidence = Math.max(0, 1 - distance / MATCH_THRESHOLD);
    
    session.identityVerified = verified;
    session.identityConfidence = confidence;
    await session.save();
    
    res.json({ verified, confidence, distance });
  } catch (err) {
    console.error('Identity verification error:', err);
    res.status(500).json({ message: 'Verification failed' });
  }
};

// GET /api/proctoring/session/:id/violations
export const getSessionViolations = async (req, res, next) => {
  try {
    const session = await Session.findById(req.params.id)
      .populate('student', 'name email')
      .populate('exam', 'title');
    
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }
    
    res.json({ 
      violations: session.violations,
      session: {
        id: session._id,
        student: session.student,
        exam: session.exam,
        status: session.status
      }
    });
  } catch (err) {
    console.error('Get violations error:', err);
    res.status(500).json({ message: 'Failed to get violations' });
  }
};

// POST /api/proctoring/session/:id/flag
export const flagSession = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const session = await Session.findById(req.params.id);
    
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }
    
    session.status = 'flagged';
    session.violations.push({
      type: 'manual_flag',
      severity: 'high',
      timestamp: new Date(),
      metadata: { reason: reason || 'Manually flagged by admin' }
    });
    
    await session.save();
    res.json({ message: 'Session flagged successfully', session });
  } catch (err) {
    console.error('Flag session error:', err);
    res.status(500).json({ message: 'Failed to flag session' });
  }
};