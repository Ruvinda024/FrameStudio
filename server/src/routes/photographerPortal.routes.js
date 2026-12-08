import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  addGalleryAlbum,
  createDraftGallery,
  fetchPhotographerGallery,
  fetchWorkspace,
  removeGalleryMedia,
  submitGalleryReview,
  uploadGalleryMedia,
} from '../controllers/photographerPortal.controller.js';
import { ADMIN_STAFF_ROLES, ROLES, requireAuth, requireRole } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { validateRequest } from '../middleware/validate.js';
import { galleryMediaUpload } from '../services/mediaStorage.service.js';

const router = Router();

router.use(requireAuth, requireRole(ROLES.PHOTOGRAPHER, ...ADMIN_STAFF_ROLES));

router.get('/workspace', fetchWorkspace);

router.post(
  '/galleries',
  verifyCsrf,
  [
    body('bookingOrderCode').trim().isLength({ min: 4, max: 40 }),
    body('title').optional({ values: 'falsy' }).trim().isLength({ min: 3, max: 200 }),
    body('description').optional({ values: 'falsy' }).trim().isLength({ max: 2000 }),
    body('deliveryDate').optional({ values: 'falsy' }).isISO8601({ strict: true }),
  ],
  validateRequest,
  createDraftGallery
);

router.get(
  '/galleries/:slug',
  [param('slug').trim().isLength({ min: 3, max: 160 })],
  validateRequest,
  fetchPhotographerGallery
);

router.post(
  '/galleries/:slug/albums',
  verifyCsrf,
  [
    param('slug').trim().isLength({ min: 3, max: 160 }),
    body('title').trim().isLength({ min: 2, max: 140 }),
    body('description').optional({ values: 'falsy' }).trim().isLength({ max: 255 }),
  ],
  validateRequest,
  addGalleryAlbum
);

router.post(
  '/galleries/:slug/upload',
  verifyCsrf,
  [param('slug').trim().isLength({ min: 3, max: 160 })],
  validateRequest,
  galleryMediaUpload.array('files', 20),
  uploadGalleryMedia
);

router.delete(
  '/galleries/:slug/media/:mediaId',
  verifyCsrf,
  [
    param('slug').trim().isLength({ min: 3, max: 160 }),
    param('mediaId').isInt({ min: 1 }),
  ],
  validateRequest,
  removeGalleryMedia
);

router.post(
  '/galleries/:slug/submit-review',
  verifyCsrf,
  [param('slug').trim().isLength({ min: 3, max: 160 })],
  validateRequest,
  submitGalleryReview
);

export default router;
