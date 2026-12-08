import {
  getGalleryFullDetail,
  handleBulkZipDownload,
  handleMediaStream,
  handleSingleMediaDownload,
  listCustomerGalleries,
  submitCustomerFavorites,
  toggleCustomerFavorite,
} from '../services/gallery.service.js';

export async function fetchMyGalleries(req, res, next) {
  try {
    const galleries = await listCustomerGalleries(req.user.id);
    res.json({ success: true, data: galleries });
  } catch (error) {
    next(error);
  }
}

export async function fetchGalleryDetail(req, res, next) {
  try {
    const detail = await getGalleryFullDetail(req.params.slug, req.user, {
      albumId: req.query.albumId || null,
      mediaType: req.query.mediaType || 'all',
      favoritesOnly: req.query.favoritesOnly === 'true',
    });
    res.json({ success: true, data: detail });
  } catch (error) {
    next(error);
  }
}

export async function toggleFavorite(req, res, next) {
  try {
    const result = await toggleCustomerFavorite(req.params.slug, req.params.mediaId, req.user.id);
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function submitFavorites(req, res, next) {
  try {
    const result = await submitCustomerFavorites(req.params.slug, req.user.id, req.body.note || '');
    res.json({
      success: true,
      message: `${result.favCount} favorite selection(s) sent to your photographer.`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function streamGalleryMedia(req, res, next) {
  try {
    await handleMediaStream(
      req.params.slug,
      req.params.mediaId,
      req.query.variant || 'preview',
      req.user,
      req,
      res
    );
  } catch (error) {
    next(error);
  }
}

export async function downloadGalleryMedia(req, res, next) {
  try {
    await handleSingleMediaDownload(req.params.slug, req.params.mediaId, req.user, req, res);
  } catch (error) {
    next(error);
  }
}

export async function downloadGalleryZip(req, res, next) {
  try {
    await handleBulkZipDownload(
      req.params.slug,
      req.user,
      { favoritesOnly: req.query.favoritesOnly === 'true' },
      req,
      res
    );
  } catch (error) {
    next(error);
  }
}
