import {
  createGalleryForBooking,
  getGalleryFullDetail,
  listAdminGalleries,
  triggerGalleryExpirationReminder,
  updateAdminGallery,
} from '../services/gallery.service.js';

export async function fetchAdminGalleries(req, res, next) {
  try {
    const data = await listAdminGalleries({
      search: req.query.search || '',
      reviewStatus: req.query.reviewStatus || 'all',
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function createAdminGallery(req, res, next) {
  try {
    const detail = await createGalleryForBooking(req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Private gallery created.',
      data: detail,
    });
  } catch (error) {
    next(error);
  }
}

export async function fetchAdminGalleryDetail(req, res, next) {
  try {
    const detail = await getGalleryFullDetail(req.params.slug, req.user);
    res.json({ success: true, data: detail });
  } catch (error) {
    next(error);
  }
}

export async function patchAdminGallery(req, res, next) {
  try {
    const detail = await updateAdminGallery(req.params.slug, req.body, req.user);
    res.json({
      success: true,
      message: 'Gallery updated.',
      data: detail,
    });
  } catch (error) {
    next(error);
  }
}

export async function sendExpirationReminder(req, res, next) {
  try {
    const result = await triggerGalleryExpirationReminder(req.params.slug, req.user);
    res.json({
      success: true,
      message: 'Expiration reminder notification sent to client.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
