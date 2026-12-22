import User from '../models/User.js';
import { signToken } from '../utils/jwt.js';
import { ml, checkCapture } from '../services/ml.service.js';

export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ message: 'Password must be at least 8 characters' });
    }
    const existing = await User.findOne({ email });
    if (existing) return res.status(409).json({ message: 'Email already registered' });
    // Public signup is always a student; admins come from the seeder.
    const user = await User.create({ name, email, password, role: 'student' });
    const token = signToken(user._id, user.role);
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: String(email || '').toLowerCase() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    if (!user.isActive) return res.status(403).json({ message: 'Account deactivated' });
    const token = signToken(user._id, user.role);
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res) => {
  res.json({ user: req.user });
};

// POST /api/auth/register-face {frames[3..5]} — guided capture (straight/left/right...), one-time.
export const registerFace = async (req, res, next) => {
  try {
    const { frames } = req.body;
    if (req.user.faceDescriptors?.length) {
      return res.status(409).json({ message: 'Face already registered. Ask an admin to reset it.' });
    }
    if (!Array.isArray(frames) || frames.length < 3 || frames.length > 5 || frames.some((f) => typeof f !== 'string')) {
      return res.status(400).json({ message: 'Send 3 to 5 camera frames' });
    }

    const results = await Promise.all(frames.map((f) => ml.embed(f)));
    const problem = checkCapture(results);
    if (problem) return res.status(400).json({ message: problem });

    const user = await User.findOneAndUpdate(
      { _id: req.user._id, 'faceDescriptors.0': { $exists: false } },
      { faceDescriptors: results.map((r) => r.embedding), faceRegisteredAt: new Date() },
      { new: true }
    );
    if (!user) return res.status(409).json({ message: 'Face already registered' });
    res.json({ message: 'Face registered', samplesCollected: results.length });
  } catch (err) {
    next(err);
  }
};
