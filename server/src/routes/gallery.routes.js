import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  downloadGalleryMedia,
  downloadGalleryZip,
  fetchGalleryDetail,
  fetchMyGalleries,
  streamGalleryMedia,
  submitFavorites,
  toggleFavorite,
} from '../controllers/gallery.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/my', fetchMyGalleries);

router.get(
  '/:slug',
  [param('slug').trim().isLength({ min: 3, max: 160 })],
  validateRequest,
  fetchGalleryDetail
);

router.post(
  '/:slug/media/:mediaId/favorite',
  verifyCsrf,
  [
    param('slug').trim().isLength({ min: 3, max: 160 }),
    param('mediaId').isInt({ min: 1 }),
  ],
  validateRequest,
  toggleFavorite
);

router.post(
  '/:slug/favorites/submit',
  verifyCsrf,
  [
    param('slug').trim().isLength({ min: 3, max: 160 }),
    body('note').optional({ values: 'falsy' }).trim().isLength({ max: 1000 }),
  ],
  validateRequest,
  submitFavorites
);

router.get(
  '/:slug/media/:mediaId/stream',
  [
    param('slug').trim().isLength({ min: 3, max: 160 }),
    param('mediaId').isInt({ min: 1 }),
  ],
  validateRequest,
  streamGalleryMedia
);

router.get(
  '/:slug/media/:mediaId/download',
  [
    param('slug').trim().isLength({ min: 3, max: 160 }),
    param('mediaId').isInt({ min: 1 }),
  ],
  validateRequest,
  downloadGalleryMedia
);

router.get(
  '/:slug/download-zip',
  [param('slug').trim().isLength({ min: 3, max: 160 })],
  validateRequest,
  downloadGalleryZip
);

export default router;
