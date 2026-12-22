import mongoose from 'mongoose';

// One document per violation: keeps Session documents small and writes append-only.
const violationSchema = new mongoose.Schema(
  {
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
    type: {
      type: String,
      required: true,
      enum: [
        'face_not_detected', 'multiple_faces', 'face_mismatch', 'head_pose',
        'tab_switch', 'fullscreen_exit', 'window_focus_lost',
        'speech_detected', 'suspicious_audio', 'external_help', 'student_absent',
      ],
    },
    severity: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    score: { type: Number, default: 0 },
    message: { type: String, default: '', maxlength: 300 },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

violationSchema.index({ session: 1, createdAt: -1 });

export default mongoose.model('Violation', violationSchema);
