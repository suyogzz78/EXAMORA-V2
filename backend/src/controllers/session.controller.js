import Session from '../models/Session.js';
import Exam from '../models/Exam.js';
import { sessionFilter, stripAnswers } from '../utils/access.js';
import { ml, checkCapture } from '../services/ml.service.js';
import { emitToAdmins } from '../socket.js';

// GET /api/sessions — admin gets all, student gets own. ?page=&limit= (default 200, max 1000)
export const getSessions = async (req, res, next) => {
  try {
    const query = req.user.role === 'admin' ? {} : { student: req.user._id };
    const limit = Math.min(Number(req.query.limit) || 200, 1000);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const sessions = await Session.find(query)
      .select('-answers')
      .populate('exam', 'title duration type questions.points')
      .populate('student', 'name email faceRegisteredAt')
      .sort('-createdAt')
      .skip((page - 1) * limit)
      .limit(limit);
    res.json({ sessions });
  } catch (err) {
    next(err);
  }
};

// POST /api/sessions/start {examId, frames[3..5]} — identity + liveness check, then start or resume.
export const startSession = async (req, res, next) => {
  try {
    const { examId, frames } = req.body;
    const exam = await Exam.findById(examId).select('title status').lean();
    if (!exam || !['scheduled', 'active'].includes(exam.status)) return res.status(404).json({ message: 'Exam not found' });
    if (!req.user.faceDescriptors?.length) return res.status(400).json({ message: 'Please register your face first' });
    if (!Array.isArray(frames) || frames.length < 3 || frames.length > 5 || frames.some((f) => typeof f !== 'string')) {
      return res.status(400).json({ message: 'Send 3 to 5 camera frames' });
    }

    const existing = await Session.findOne({ exam: examId, student: req.user._id });
    if (existing?.completedAt) return res.status(409).json({ message: 'You have already taken this exam' });

    const results = await Promise.all(frames.map((f) => ml.analyze(f, req.user.faceDescriptors)));
    if (results.some((r) => r.face_count !== 1)) {
      return res.status(400).json({ message: 'Exactly one face must be visible in every frame' });
    }
    if (results.some((r) => !r.match)) {
      return res.status(403).json({ message: 'Your face does not match your registered face' });
    }
    const problem = checkCapture(results);
    if (problem) return res.status(400).json({ message: problem });

    const identity = { identityVerified: true, identityConfidence: Math.min(...results.map((r) => r.similarity)) };
    if (existing) {
      Object.assign(existing, identity);
      await existing.save();
      return res.json({ session: existing });
    }

    let session;
    try {
      session = await Session.create({
        exam: examId, student: req.user._id, status: 'in_progress', startedAt: new Date(), proctoringActive: true, ...identity,
      });
    } catch (err) {
      // Two concurrent starts: the unique {exam, student} index lets exactly one win.
      if (err.code === 11000) return res.json({ session: await Session.findOne({ exam: examId, student: req.user._id }) });
      throw err;
    }
    emitToAdmins('session:status', { sessionId: session._id, status: 'in_progress', violationScore: 0 });
    res.status(201).json({ session });
  } catch (err) {
    next(err);
  }
};

const GRACE_MS = 60_000;

// POST /api/sessions/:id/submit-answer
export const submitAnswer = async (req, res, next) => {
  try {
    const { questionId, answer } = req.body;
    const session = await Session.findOne({ _id: req.params.id, student: req.user._id, completedAt: null })
      .populate('exam', 'duration questions._id');
    if (!session) return res.status(404).json({ message: 'Session not found or already submitted' });
    if (Date.now() > session.startedAt.getTime() + session.exam.duration * 60_000 + GRACE_MS) {
      return res.status(409).json({ message: 'Time is up for this exam' });
    }
    if (!session.exam.questions.some((q) => q._id.equals(questionId))) {
      return res.status(400).json({ message: 'Unknown question' });
    }

    const idx = session.answers.findIndex((a) => a.questionId.equals(questionId));
    const entry = { questionId, answer: String(answer ?? ''), submittedAt: new Date() };
    if (idx >= 0) Object.assign(session.answers[idx], entry);
    else session.answers.push(entry);
    await session.save();
    res.json({ message: 'Answer saved' });
  } catch (err) {
    next(err);
  }
};

// POST /api/sessions/:id/complete
export const completeSession = async (req, res, next) => {
  try {
    const session = await Session.findOne({ _id: req.params.id, student: req.user._id, completedAt: null });
    if (!session) return res.status(404).json({ message: 'Session not found or already submitted' });

    // A flagged session stays flagged for admin review.
    if (session.status === 'in_progress') session.status = 'completed';
    session.completedAt = new Date();
    session.proctoringActive = false;
    await session.save();
    emitToAdmins('session:status', { sessionId: session._id, status: session.status, violationScore: session.violationScore });

    res.json({ session });
  } catch (err) {
    next(err);
  }
};

// GET /api/sessions/:id — get session details
export const getSessionById = async (req, res, next) => {
  try {
    const session = await Session.findOne(sessionFilter(req, req.params.id))
      .populate('exam', 'title type passingScore duration questions totalPoints')
      .populate('student', 'name email faceRegisteredAt');
    if (!session) return res.status(404).json({ message: 'Session not found' });

    const body = session.toObject();
    if (req.user.role !== 'admin') body.exam = stripAnswers(body.exam);

    res.json({
      session: body,
      proctoringActive: session.proctoringActive,
      totalScore: session.violationScore,
      flagged: session.status === 'flagged',
    });
  } catch (err) {
    next(err);
  }
};

// PUT /api/sessions/:id/grades - Update grades for a session
export const updateGrades = async (req, res, next) => {
  try {
    const { answers, score, totalPoints, percentage, passed } = req.body;
    
    const session = await Session.findById(req.params.id);
    
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }
    
    // Update answers with scores and feedback
    if (answers && Array.isArray(answers)) {
      for (const graded of answers) {
        const target = session.answers.find((a) => a.questionId.equals(graded.questionId));
        if (target) Object.assign(target, { score: graded.score, feedback: graded.feedback });
      }
    }
    
    // Update session grading info
    session.score = score;
    session.totalPoints = totalPoints;
    session.percentage = percentage;
    session.passed = passed;
    session.gradedAt = new Date();
    
    await session.save();
    
    const populatedSession = await Session.findById(req.params.id)
      .populate('exam', 'title type passingScore questions totalPoints')
      .populate('student', 'name email');
    
    res.json({ 
      success: true,
      session: populatedSession,
      message: 'Grades saved successfully!'
    });
  } catch (err) {
    console.error('Error updating grades:', err);
    next(err);
  }
};