import Session from '../models/Session.js';
import Violation from '../models/Violation.js';
import { redis } from '../config/redis.js';
import { ml } from '../services/ml.service.js';
import { recordViolations, violation } from '../services/proctoring.service.js';
import { emitToAdmins } from '../socket.js';
import { sessionFilter } from '../utils/access.js';

const MAX_YAW = 35;
const MAX_PITCH = 30;
// Consecutive mismatched frames before we call it a different person (absorbs a single bad frame).
const MISMATCH_STREAK = 2;

// Students may only report on their own unfinished session (flagged sessions keep recording).
const findLiveSession = (req, id) =>
  Session.findOne({ _id: id, student: req.user._id, status: { $in: ['in_progress', 'flagged'] }, completedAt: null })
    .select('exam status')
    .populate('exam', 'title')
    .lean();

const summary = (state) => ({ totalScore: state.violationScore, flagged: state.status === 'flagged' });

export const verifyProctoring = async (req, res, next) => {
  try {
    const { sessionId, frameImage, hasFocus } = req.body;
    if (!sessionId || typeof frameImage !== 'string') {
      return res.status(400).json({ message: 'sessionId and frameImage are required' });
    }
    const session = await findLiveSession(req, sessionId);
    if (!session) return res.status(404).json({ message: 'Active session not found' });

    const r = await ml.analyze(frameImage, req.user.faceDescriptors);
    const found = [];

    if (r.face_count === 0) found.push(violation('face_not_detected', 'medium', 'No face visible'));
    if (r.face_count > 1) found.push(violation('multiple_faces', 'high', `${r.face_count} faces in view`, { faceCount: r.face_count }));

    const streakKey = `mismatch:${sessionId}`;
    if (r.match === false) {
      const streak = await redis.incr(streakKey);
      await redis.expire(streakKey, 120);
      if (streak >= MISMATCH_STREAK) {
        found.push(violation('face_mismatch', 'high', 'Face does not match the registered student', { similarity: r.similarity }));
      }
    } else if (r.match === true) {
      await redis.del(streakKey);
    }

    if (r.pose && (Math.abs(r.pose.yaw) > MAX_YAW || Math.abs(r.pose.pitch) > MAX_PITCH)) {
      found.push(violation('head_pose', 'low', 'Looking away from the screen', r.pose));
    }
    if (hasFocus === false) found.push(violation('window_focus_lost', 'medium', 'Exam window lost focus'));

    const set = r.similarity === null ? {} : { identityVerified: r.match, identityConfidence: r.similarity };
    const state = await recordViolations(session, req.user, found, set);

    res.json({
      faceCount: r.face_count,
      identityVerified: r.match === true,
      similarity: r.similarity,
      violations: found.map(({ type, severity, message }) => ({ type, severity, message })),
      ...summary(state),
    });
  } catch (err) {
    next(err);
  }
};

const BROWSER_EVENTS = {
  tab_switch: violation('tab_switch', 'medium', 'Switched tab or minimized the window'),
  fullscreen_exit: violation('fullscreen_exit', 'medium', 'Exited fullscreen'),
  window_focus_lost: violation('window_focus_lost', 'medium', 'Exam window lost focus'),
};

export const logBrowserEvent = async (req, res, next) => {
  try {
    const v = BROWSER_EVENTS[req.body.type];
    if (!v) return res.status(400).json({ message: 'Unknown event type' });
    const session = await findLiveSession(req, req.body.sessionId);
    if (!session) return res.status(404).json({ message: 'Active session not found' });

    const state = await recordViolations(session, req.user, [{ ...v, metadata: { source: 'browser' } }]);
    res.json(summary(state));
  } catch (err) {
    next(err);
  }
};

const AUDIO_TYPES = {
  speech_detected: 'speech_detected',
  loud_noise: 'suspicious_audio',
  multiple_speakers: 'external_help',
  prolonged_silence: 'student_absent',
};

export const logAudioViolation = async (req, res, next) => {
  try {
    const { sessionId, violation: v } = req.body;
    const type = AUDIO_TYPES[v?.type];
    if (!sessionId || !type) return res.status(400).json({ success: false, message: 'Invalid audio violation' });

    const session = await findLiveSession(req, sessionId);
    if (!session) return res.status(404).json({ success: false, message: 'Active session not found' });

    // At most one per type every 2s per session, across all API instances.
    const fresh = await redis.set(`audio:${sessionId}:${type}`, '1', { NX: true, PX: 2000 });
    if (!fresh) return res.status(429).json({ success: false, message: 'Rate limited' });

    const severity = ['low', 'medium', 'high'].includes(v.severity) ? v.severity : 'medium';
    const state = await recordViolations(session, req.user, [
      violation(type, severity, String(v.message || '').slice(0, 300), {
        source: 'audio', original_type: v.type, level: Number(v.level) || null, duration: Number(v.duration) || null,
      }),
    ]);
    res.json({ success: true, violationScore: state.violationScore, flagged: state.status === 'flagged' });
  } catch (err) {
    next(err);
  }
};

export const getSessionViolations = async (req, res, next) => {
  try {
    const session = await Session.findOne(sessionFilter(req, req.params.id))
      .populate('student', 'name email')
      .populate('exam', 'title')
      .lean();
    if (!session) return res.status(404).json({ message: 'Session not found' });
    // shortcut: capped at 1000 newest; add cursor pagination if sessions ever exceed that.
    const violations = await Violation.find({ session: session._id }).sort('-createdAt').limit(1000).lean();
    res.json({ violations, session });
  } catch (err) {
    next(err);
  }
};

export const flagSession = async (req, res, next) => {
  try {
    const session = await Session.findByIdAndUpdate(
      req.params.id,
      { status: 'flagged', flaggedReason: String(req.body.reason || 'Flagged by admin').slice(0, 300), flaggedAt: new Date() },
      { new: true }
    );
    if (!session) return res.status(404).json({ message: 'Session not found' });
    emitToAdmins('session:status', { sessionId: session._id, status: 'flagged', violationScore: session.violationScore });
    res.json({ message: 'Session flagged', sessionId: session._id });
  } catch (err) {
    next(err);
  }
};
