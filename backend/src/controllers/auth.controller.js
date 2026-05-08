import User from '../models/User.js';
import { signToken } from '../utils/jwt.js';

// POST /api/auth/register
export const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    const existing = await User.findOne({ email });
    if (existing) return res.status(409).json({ message: 'Email already registered' });

    // Only allow 'admin' if explicitly requested (you can restrict this further)
    const user = await User.create({ name, email, password, role: role === 'admin' ? 'admin' : 'student' });

    const token = signToken(user._id, user.role);
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/login
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    if (!user.isActive) return res.status(403).json({ message: 'Account deactivated' });

    const token = signToken(user._id, user.role);
    const { password: _, ...safeUser } = user.toObject();
    res.json({ token, user: safeUser });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/me
export const getMe = async (req, res) => {
  res.json({ user: req.user });
};

// POST /api/auth/register-face  — store face descriptor for KNN
export const registerFace = async (req, res, next) => {
  try {
    const { faceDescriptor, faceImageUrl } = req.body;
    if (!faceDescriptor || !Array.isArray(faceDescriptor)) {
      return res.status(400).json({ message: 'faceDescriptor array is required' });
    }

    req.user.faceDescriptor = faceDescriptor;
    req.user.faceRegisteredAt = new Date();
    if (faceImageUrl) req.user.faceImageUrl = faceImageUrl;
    await req.user.save();

    res.json({ message: 'Face registered successfully', faceRegisteredAt: req.user.faceRegisteredAt });
  } catch (err) {
    next(err);
  }
};
