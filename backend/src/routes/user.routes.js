import express from 'express';
import { protect, adminOnly } from '../middleware/auth.middleware.js';
import { getProfile, updateProfile, getFaceStatus, resetFace } from '../controllers/user.controller.js';

const router = express.Router();

router.use(protect);

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.get('/face-status', getFaceStatus);
router.delete('/:id/face', adminOnly, resetFace);

export default router;
