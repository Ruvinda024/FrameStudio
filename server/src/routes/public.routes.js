import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  checkAvailability,
  fetchAddOns,
  fetchFaqs,
  fetchHomeBundle,
  fetchPackageDetail,
  fetchPackages,
  fetchPhotographerDetail,
  fetchPhotographers,
  fetchPortfolio,
  fetchPublicSettings,
  fetchReviews,
  submitContactInquiry,
} from '../controllers/public.controller.js';
import { contactFormLimiter } from '../middleware/rateLimiter.js';
import { validateRequest } from '../middleware/validate.js';

const router = Router();

router.get('/settings', fetchPublicSettings);
router.get('/home', fetchHomeBundle);
router.get('/packages', fetchPackages);
router.get(
  '/packages/:slug',
  [param('slug').trim().isSlug().withMessage('Invalid package slug.')],
  validateRequest,
  fetchPackageDetail
);
router.get('/addons', fetchAddOns);
router.get('/portfolio', fetchPortfolio);
router.get('/photographers', fetchPhotographers);
router.get(
  '/photographers/:slug',
  [param('slug').trim().isSlug().withMessage('Invalid artist slug.')],
  validateRequest,
  fetchPhotographerDetail
);
router.get('/reviews', fetchReviews);
router.get('/faqs', fetchFaqs);

router.get(
  '/availability/check',
  [
    query('date')
      .trim()
      .isISO8601({ strict: true })
      .withMessage('Please provide a valid event date (YYYY-MM-DD).')
      .custom((value) => {
        const selected = new Date(`${value}T00:00:00Z`);
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);
        if (selected < today) {
          throw new Error('Please choose today or a future date.');
        }
        return true;
      }),
    query('timePeriod')
      .optional()
      .isIn(['full_day', 'morning', 'afternoon', 'evening'])
      .withMessage('Invalid time period.'),
    query('serviceType')
      .optional()
      .isIn(['all', 'photography', 'videography', 'combo'])
      .withMessage('Invalid service type.'),
  ],
  validateRequest,
  checkAvailability
);

router.post(
  '/contact',
  contactFormLimiter,
  [
    body('fullName').trim().isLength({ min: 2, max: 150 }).withMessage('Full name is required (2–150 chars).'),
    body('email').trim().isEmail().normalizeEmail().withMessage('Please provide a valid email address.'),
    body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 40 }).withMessage('Phone number is too long.'),
    body('serviceInterest').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
    body('preferredDate').optional({ values: 'falsy' }).isISO8601({ strict: true }).withMessage('Invalid preferred date.'),
    body('subject').trim().isLength({ min: 3, max: 200 }).withMessage('Subject must be between 3 and 200 characters.'),
    body('message').trim().isLength({ min: 10, max: 3000 }).withMessage('Message must be at least 10 characters.'),
  ],
  validateRequest,
  submitContactInquiry
);

export default router;
