import express from 'express';
import { protect, adminOnly } from '../middleware/auth.middleware.js';
import {
  verifyProctoring,
  verifyIdentityOnce,
  getSessionViolations,
  logTabSwitch,
  flagSession,
} from '../controllers/proctoring.controller.js';

const router = express.Router();

router.use(protect);

// Student endpoints
router.post('/verify', verifyProctoring);
router.post('/verify-identity', verifyIdentityOnce);
router.post('/tab-switch', logTabSwitch);

// Admin endpoints
router.get('/session/:id/violations', getSessionViolations);
router.post('/session/:id/flag', adminOnly, flagSession);

export default router;