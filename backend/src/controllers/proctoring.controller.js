import Session from '../models/Session.js';
import { pythonAPI } from '../services/python.service.js';

const sessionStates = new Map();

// Map Python violation types to Mongoose enum values
const violationMap = {
  'head_turned': 'head_pose',
  'head_tilted': 'head_pose',
  'head_rolled': 'head_pose',
  'gaze_off_screen': 'gaze_deviation',
  'gaze_deviation': 'gaze_deviation',
  'hands_detected': 'gadget_detected',
  'gadget_detected': 'gadget_detected',
  'no_face': 'face_not_detected',
  'multiple_faces': 'multiple_faces',
  'face_mismatch': 'face_mismatch',
  'tab_switch': 'tab_switch',
  'eyes_closed': 'gaze_deviation',
  'image_blur': 'poor_quality'
};

export const verifyProctoring = async (req, res, next) => {
  try {
    const { sessionId, frameImage, hasFocus } = req.body;
    
    if (!sessionId) {
      return res.status(400).json({ message: 'sessionId is required' });
    }
    
    const session = await Session.findById(sessionId).populate('student');
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }
    
    let sessionState = sessionStates.get(sessionId);
    if (!sessionState) {
      sessionState = { frameCount: 0, totalScore: 0, identityConfirmed: false };
      sessionStates.set(sessionId, sessionState);
    }
    
    const violations = [];
    let runningScore = 0;
    let identityVerified = sessionState.identityConfirmed;
    
    // Call Python service for analysis
    if (frameImage) {
      try {
        // Get face verification
        if (session.student) {
          const knnResult = await pythonAPI.verifyFace(frameImage, session.student._id.toString());
          identityVerified = knnResult.verified;
          sessionState.identityConfirmed = identityVerified;
          
          if (!identityVerified) {
            violations.push({
              type: 'face_mismatch',
              severity: 'high',
              score: 10,
              timestamp: new Date()
            });
            runningScore += 10;
          }
        }
        
        // Get frame analysis (head pose, gaze, etc.)
        const analysis = await pythonAPI.analyzeFrame(frameImage, sessionId);
        
        // Process violations from Python
        for (const v of analysis.violations || []) {
          const mappedType = violationMap[v.type] || v.type;
          
          // Skip if already added
          const alreadyExists = violations.some(existing => existing.type === mappedType);
          if (!alreadyExists) {
            const severity = v.severity === 'high' ? 'high' : 'medium';
            const score = severity === 'high' ? 10 : 3;
            
            violations.push({
              type: mappedType,
              severity: severity,
              score: score,
              timestamp: new Date(),
              metadata: { original_type: v.type, value: v.value }
            });
            runningScore += score;
          }
        }
        
        // Add head pose directly from analysis
        if (analysis.headPose) {
          if (Math.abs(analysis.headPose.yaw) > 20) {
            violations.push({
              type: 'head_pose',
              severity: 'medium',
              score: 3,
              timestamp: new Date(),
              metadata: { yaw: analysis.headPose.yaw }
            });
            runningScore += 3;
          }
          if (Math.abs(analysis.headPose.pitch) > 20) {
            violations.push({
              type: 'head_pose',
              severity: 'medium',
              score: 3,
              timestamp: new Date(),
              metadata: { pitch: analysis.headPose.pitch }
            });
            runningScore += 3;
          }
        }
        
      } catch (err) {
        console.error('Python error:', err.message);
      }
    }
    
    // Browser focus check
    if (hasFocus === false) {
      violations.push({
        type: 'window_focus_lost',
        severity: 'medium',
        score: 3,
        timestamp: new Date()
      });
      runningScore += 3;
    }
    
    // Save violations to session
    for (const v of violations) {
      session.violations.push({
        type: v.type,
        severity: v.severity,
        timestamp: v.timestamp,
        metadata: v.metadata || {}
      });
    }
    
    // Update session state
    sessionState.totalScore += runningScore;
    sessionState.frameCount++;
    sessionStates.set(sessionId, sessionState);
    
    // Flag session if too many violations
    if (sessionState.totalScore >= 15 && session.status === 'in_progress') {
      session.status = 'flagged';
    }
    
    session.identityVerified = identityVerified;
    await session.save();
    
    console.log(`✅ Proctoring: verified=${identityVerified}, violations=${violations.length}, totalScore=${sessionState.totalScore}`);
    
    res.json({
      identityVerified: identityVerified,
      violations: violations.length,
      violationTypes: violations.map(v => v.type),
      totalScore: sessionState.totalScore,
      flagged: sessionState.totalScore >= 15,
      frameNumber: sessionState.frameCount
    });
    
  } catch (err) {
    console.error('Proctoring error:', err);
    res.status(500).json({ message: err.message });
  }
};

export const verifyIdentityOnce = async (req, res, next) => {
  try {
    const { frameImage, sessionId } = req.body;
    
    const session = await Session.findById(sessionId).populate('student');
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }
    
    if (!frameImage || !session.student) {
      return res.json({ verified: true, confidence: 0.9 });
    }
    
    const knnResult = await pythonAPI.verifyFace(frameImage, session.student._id.toString());
    res.json({ verified: knnResult.verified, confidence: knnResult.confidence });
    
  } catch (err) {
    console.error('Verify identity error:', err);
    res.status(500).json({ message: err.message });
  }
};

export const logTabSwitch = async (req, res, next) => {
  try {
    const { sessionId } = req.body;
    const session = await Session.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    
    session.violations.push({
      type: 'tab_switch',
      severity: 'medium',
      timestamp: new Date()
    });
    await session.save();
    res.json({ message: 'Tab switch logged' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getSessionViolations = async (req, res, next) => {
  try {
    const session = await Session.findById(req.params.id)
      .populate('student', 'name email')
      .populate('exam', 'title');
    if (!session) return res.status(404).json({ message: 'Session not found' });
    res.json({ violations: session.violations, session });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const flagSession = async (req, res, next) => {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    session.status = 'flagged';
    await session.save();
    res.json({ message: 'Session flagged' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};