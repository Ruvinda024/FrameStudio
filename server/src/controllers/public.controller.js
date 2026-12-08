import {
  checkDateAvailability,
  createContactMessage,
  getAddOns,
  getApprovedReviews,
  getFaqs,
  getHomeBundle,
  getPackageBySlug,
  getPackages,
  getPhotographerBySlug,
  getPhotographers,
  getPortfolio,
  getPublicSettings,
} from '../services/public.service.js';
import { ApiError } from '../utils/ApiError.js';

export async function fetchPublicSettings(_req, res, next) {
  try {
    const settings = await getPublicSettings();
    res.json({ success: true, data: settings });
  } catch (error) {
    next(error);
  }
}

export async function fetchHomeBundle(_req, res, next) {
  try {
    const data = await getHomeBundle();
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function fetchPackages(req, res, next) {
  try {
    const { serviceType, featured } = req.query;
    const packages = await getPackages({
      serviceType: serviceType || null,
      featuredOnly: featured === 'true',
    });
    res.json({ success: true, data: packages });
  } catch (error) {
    next(error);
  }
}

export async function fetchPackageDetail(req, res, next) {
  try {
    const pkg = await getPackageBySlug(req.params.slug);
    if (!pkg) {
      return next(new ApiError(404, 'Requested package was not found.'));
    }
    return res.json({ success: true, data: pkg });
  } catch (error) {
    return next(error);
  }
}

export async function fetchAddOns(req, res, next) {
  try {
    const addOns = await getAddOns({ serviceScope: req.query.serviceScope || null });
    res.json({ success: true, data: addOns });
  } catch (error) {
    next(error);
  }
}

export async function fetchPortfolio(req, res, next) {
  try {
    const { category, mediaType, search, featured } = req.query;
    const data = await getPortfolio({
      categorySlug: category || null,
      mediaType: mediaType || null,
      search: search || null,
      featuredOnly: featured === 'true',
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function fetchPhotographers(req, res, next) {
  try {
    const photographers = await getPhotographers({
      featuredOnly: req.query.featured === 'true',
      specialty: req.query.specialty || null,
    });
    res.json({ success: true, data: photographers });
  } catch (error) {
    next(error);
  }
}

export async function fetchPhotographerDetail(req, res, next) {
  try {
    const photographer = await getPhotographerBySlug(req.params.slug);
    if (!photographer) {
      return next(new ApiError(404, 'Artist profile was not found.'));
    }
    return res.json({ success: true, data: photographer });
  } catch (error) {
    return next(error);
  }
}

export async function fetchReviews(req, res, next) {
  try {
    const reviews = await getApprovedReviews({
      featuredOnly: req.query.featured === 'true',
      serviceType: req.query.serviceType || null,
    });
    res.json({ success: true, data: reviews });
  } catch (error) {
    next(error);
  }
}

export async function fetchFaqs(req, res, next) {
  try {
    const faqs = await getFaqs({ category: req.query.category || null });
    res.json({ success: true, data: faqs });
  } catch (error) {
    next(error);
  }
}

export async function checkAvailability(req, res, next) {
  try {
    const { date, timePeriod, serviceType } = req.query;
    const result = await checkDateAvailability({
      date,
      timePeriod: timePeriod || 'full_day',
      serviceType: serviceType || 'all',
    });
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function submitContactInquiry(req, res, next) {
  try {
    const created = await createContactMessage(req.body);
    res.status(201).json({
      success: true,
      message: 'Your inquiry has been received by our studio concierge.',
      data: created,
    });
  } catch (error) {
    next(error);
  }
}
