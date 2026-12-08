import {
  createGalleryAlbum,
  createGalleryForBooking,
  deleteGalleryMediaItem,
  getGalleryFullDetail,
  getPhotographerWorkspace,
  submitGalleryForAdminReview,
  uploadMediaBatch,
} from '../services/gallery.service.js';

export async function fetchWorkspace(req, res, next) {
  try {
    const data = await getPhotographerWorkspace(req.user);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function createDraftGallery(req, res, next) {
  try {
    const detail = await createGalleryForBooking(req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Gallery draft ready.',
      data: detail,
    });
  } catch (error) {
    next(error);
  }
}

export async function fetchPhotographerGallery(req, res, next) {
  try {
    const detail = await getGalleryFullDetail(req.params.slug, req.user, {
      albumId: req.query.albumId || null,
      mediaType: req.query.mediaType || 'all',
    });
    res.json({ success: true, data: detail });
  } catch (error) {
    next(error);
  }
}

export async function addGalleryAlbum(req, res, next) {
  try {
    const album = await createGalleryAlbum(req.params.slug, req.body, req.user);
    res.status(201).json({ success: true, message: 'Album created.', data: album });
  } catch (error) {
    next(error);
  }
}

export async function uploadGalleryMedia(req, res, next) {
  try {
    const result = await uploadMediaBatch(req.params.slug, req.files, req.body, req.user);
    res.status(201).json({
      success: true,
      message: `Uploaded ${result.uploaded.length} file(s)${result.skippedDuplicates.length ? ` (${result.skippedDuplicates.length} duplicate skipped)` : ''}.`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function removeGalleryMedia(req, res, next) {
  try {
    const result = await deleteGalleryMediaItem(req.params.slug, req.params.mediaId, req.user);
    res.json({ success: true, message: 'Media item deleted.', data: result });
  } catch (error) {
    next(error);
  }
}

export async function submitGalleryReview(req, res, next) {
  try {
    const result = await submitGalleryForAdminReview(req.params.slug, req.user);
    res.json({
      success: true,
      message: 'Gallery submitted for admin review.',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
