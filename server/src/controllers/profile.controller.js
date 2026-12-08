import {
  changeUserPassword,
  getFullProfile,
  updateProfileAvatar,
  updateProfileDetails,
} from '../services/profile.service.js';

export async function fetchProfile(req, res, next) {
  try {
    const profile = await getFullProfile(req.user.id);
    res.json({ success: true, data: profile });
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const profile = await updateProfileDetails(req.user.id, req.body, req);
    res.json({
      success: true,
      message: 'Profile details updated successfully.',
      data: profile,
    });
  } catch (error) {
    next(error);
  }
}

export async function uploadAvatar(req, res, next) {
  try {
    const result = await updateProfileAvatar(req.user.id, req.file, req);
    res.json({
      success: true,
      message: 'Profile picture updated successfully.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function updatePassword(req, res, next) {
  try {
    await changeUserPassword(req.user.id, req.body, req);
    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    next(error);
  }
}
