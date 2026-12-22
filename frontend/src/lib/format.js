// Display-only scale for the integrity ring; the backend decides when a session is flagged.
export const RING_SCALE = 30;

export const formatClock = (totalSeconds) => {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
};

export const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export const formatTime = (value) =>
  value ? new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';

const VIOLATION_LABELS = {
  face_not_detected: 'No face in view',
  no_face: 'No face in view',
  multiple_faces: 'More than one person',
  face_mismatch: 'Face does not match',
  identity_failure: 'Face does not match',
  head_pose: 'Looking away',
  head_turned: 'Looking away',
  head_tilted: 'Looking away',
  gaze_deviation: 'Looking away',
  gaze_off_screen: 'Looking away',
  tab_switch: 'Switched tab',
  window_focus_lost: 'Left the exam window',
  fullscreen_exit: 'Left fullscreen',
  gadget_detected: 'Device detected',
  poor_quality: 'Poor camera image',
  speech_detected: 'Speech detected',
  suspicious_audio: 'Loud noise',
  loud_noise: 'Loud noise',
  external_help: 'Multiple voices',
  multiple_speakers: 'Multiple voices',
  student_absent: 'No sound for a long time',
  prolonged_silence: 'No sound for a long time',
  manual_flag: 'Flagged by instructor',
};

export const violationLabel = (type) => VIOLATION_LABELS[type] || String(type || '').replace(/_/g, ' ');

export const STATUS = {
  in_progress: { label: 'In progress', tone: 'brand' },
  completed: { label: 'Submitted', tone: 'ok' },
  flagged: { label: 'Flagged', tone: 'bad' },
  terminated: { label: 'Terminated', tone: 'bad' },
  pending: { label: 'Not started', tone: 'neutral' },
};

export const EXAM_STATUS = {
  draft: { label: 'Draft', tone: 'neutral' },
  scheduled: { label: 'Scheduled', tone: 'brand' },
  active: { label: 'Open', tone: 'ok' },
  completed: { label: 'Closed', tone: 'neutral' },
};

export const EXAM_TYPES = {
  'multiple-choice': 'Multiple choice',
  writing: 'Written',
  coding: 'Coding',
};

export const SEVERITY_TONE = { high: 'bad', medium: 'warn', low: 'neutral' };
