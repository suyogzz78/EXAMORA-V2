import User from '../models/User.js';

// GET /api/users/profile
export const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
};

// PUT /api/users/profile
export const updateProfile = async (req, res, next) => {
  try {
    const { name, email } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name, email },
      { new: true, runValidators: true }
    );
    res.json({ user });
  } catch (err) {
    next(err);
  }
};

// GET /api/users/face-status
export const getFaceStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const registered = !!user.faceDescriptor;
    res.json({
      faceRegistered: registered,
      faceRegisteredAt: user.faceRegisteredAt,
      faceImageUrl: user.faceImageUrl,
    });
  } catch (err) {
    next(err);
  }
};
