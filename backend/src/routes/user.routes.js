import express from 'express';
import { protect } from '../middleware/auth.middleware.js';
import { getProfile, updateProfile, getFaceStatus } from '../controllers/user.controller.js';

const router = express.Router();

router.use(protect);

router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.get('/face-status', getFaceStatus);

export default router;
