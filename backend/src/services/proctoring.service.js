import Session from '../models/Session.js';
import Violation from '../models/Violation.js';
import { emitToAdmins } from '../socket.js';

export const FLAG_THRESHOLD = Number(process.env.FLAG_THRESHOLD || 30);

export const SCORES = { low: 2, medium: 5, high: 10 };

export const violation = (type, severity, message, metadata = {}) => ({
  type, severity, score: SCORES[severity], message, metadata,
});

/**
 * Persist violations and update the session score atomically (safe under concurrent requests
 * and multiple API instances), auto-flag past the threshold, and push live events to admins.
 * session must have exam populated with title; student is the req.user doc.
 */
export const recordViolations = async (session, student, list, set = {}) => {
  const score = list.reduce((s, v) => s + v.score, 0);
  let updated = await Session.findByIdAndUpdate(
    session._id,
    { $inc: { violationScore: score, violationCount: list.length }, $set: set },
    { new: true, projection: 'status violationScore violationCount' }
  ).lean();

  if (list.length) {
    await Violation.insertMany(
      list.map((v) => ({ ...v, session: session._id, student: student._id, exam: session.exam._id }))
    );
  }

  if (updated.status === 'in_progress' && updated.violationScore >= FLAG_THRESHOLD) {
    const flagged = await Session.findOneAndUpdate(
      { _id: session._id, status: 'in_progress' },
      { status: 'flagged', flaggedReason: `Violation score reached ${updated.violationScore}`, flaggedAt: new Date() },
      { new: true, projection: 'status violationScore violationCount' }
    ).lean();
    if (flagged) {
      updated = flagged;
      emitToAdmins('session:status', { sessionId: session._id, status: 'flagged', violationScore: flagged.violationScore });
    }
  }

  const createdAt = new Date();
  for (const v of list) {
    emitToAdmins('violation', {
      sessionId: session._id,
      examId: session.exam._id,
      studentId: student._id,
      studentName: student.name,
      examTitle: session.exam.title,
      type: v.type,
      severity: v.severity,
      score: v.score,
      message: v.message,
      createdAt,
      violationScore: updated.violationScore,
      status: updated.status,
    });
  }
  return updated;
};
