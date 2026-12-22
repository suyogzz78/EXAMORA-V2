import express from 'express';
import {
  verifyProctoring,
  logBrowserEvent,
  getSessionViolations,
  flagSession,
  logAudioViolation,
} from '../controllers/proctoring.controller.js';
import { protect, adminOnly } from '../middleware/auth.middleware.js';

const router = express.Router();

router.use(protect);

router.post('/verify', verifyProctoring);
router.post('/event', logBrowserEvent);
router.post('/audio-violation', logAudioViolation);
router.get('/session/:id/violations', getSessionViolations);
router.post('/session/:id/flag', adminOnly, flagSession);

export default router;
