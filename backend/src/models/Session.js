import mongoose from 'mongoose';

const answerSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    answer: { type: String, default: '', maxlength: 20000 },
    submittedAt: { type: Date, default: null },
    score: { type: Number, default: null },
    feedback: { type: String, default: '' },
  },
  { _id: true }
);

// Violations live in their own collection (models/Violation.js); the session keeps running totals.
const sessionSchema = new mongoose.Schema(
  {
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'flagged', 'terminated'],
      default: 'pending',
    },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    answers: { type: [answerSchema], default: [] },
    violationScore: { type: Number, default: 0 },
    violationCount: { type: Number, default: 0 },
    flaggedReason: { type: String, default: null },
    flaggedAt: { type: Date, default: null },
    score: { type: Number, default: null },
    totalPoints: { type: Number, default: null },
    percentage: { type: Number, default: null },
    passed: { type: Boolean, default: false },
    gradedAt: { type: Date, default: null },
    proctoringActive: { type: Boolean, default: false },
    identityVerified: { type: Boolean, default: false },
    identityConfidence: { type: Number, default: null },
  },
  { timestamps: true }
);

sessionSchema.index({ exam: 1, student: 1 }, { unique: true }); // one attempt per exam
sessionSchema.index({ student: 1, createdAt: -1 });
sessionSchema.index({ createdAt: -1 });

export default mongoose.model('Session', sessionSchema);
