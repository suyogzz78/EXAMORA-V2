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
      Object.fromEntries(Object.entries({ name, email }).filter(([, v]) => v !== undefined)),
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
    
    const hasFaceDescriptor = user.faceDescriptors?.length > 0;

    res.json({
      faceRegistered: hasFaceDescriptor,
      faceRegisteredAt: user.faceRegisteredAt,
      faceImageUrl: user.faceImageUrl,
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/users/:id/face (admin) — lets a student re-enroll.
export const resetFace = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { faceDescriptors: [], faceRegisteredAt: null });
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ message: 'Face registration reset' });
  } catch (err) {
    next(err);
  }
};
