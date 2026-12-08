import { query } from '../config/db.js';
import { sendAdminAlertEmails } from './mail.service.js';
import { emitAdminNotification } from './notification.service.js';

const CACHE_TTL_MS = 30 * 1000;
const publicCache = new Map();

function getCached(key) {
  const entry = publicCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    publicCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value) {
  publicCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  return value;
}

export function clearPublicCatalogCache() {
  publicCache.clear();
}

/**
 * Fetch public CMS settings as a flat key-value object.
 */
export async function getPublicSettings() {
  const cached = getCached('public:settings');
  if (cached) return cached;

  const rows = await query(
    `SELECT setting_key, setting_value, value_type
     FROM settings
     WHERE is_public = TRUE`
  );

  return setCached(
    'public:settings',
    rows.reduce((acc, row) => {
    if (row.value_type === 'number') {
      acc[row.setting_key] = Number(row.setting_value);
    } else if (row.value_type === 'boolean') {
      acc[row.setting_key] = row.setting_value === 'true' || row.setting_value === '1';
    } else if (row.value_type === 'json') {
      try {
        acc[row.setting_key] = JSON.parse(row.setting_value);
      } catch {
        acc[row.setting_key] = row.setting_value;
      }
    } else {
      acc[row.setting_key] = row.setting_value;
    }
    return acc;
  }, {})
  );
}

/**
 * Fetch active packages along with their ordered feature lists.
 */
export async function getPackages({ serviceType = null, featuredOnly = false } = {}) {
  const conditions = ['p.is_active = TRUE'];
  const params = [];

  if (serviceType && ['photography', 'videography', 'combo'].includes(serviceType)) {
    conditions.push('p.service_type = ?');
    params.push(serviceType);
  }

  if (featuredOnly) {
    conditions.push('p.is_featured = TRUE');
  }

  const packages = await query(
    `SELECT
       p.id, p.slug, p.name, p.tagline, p.service_type, p.category,
       p.description, p.base_price, p.currency, p.deposit_percentage,
       p.duration_hours, p.deliverables_summary, p.turnaround_days,
       p.cover_image_url, p.is_featured, p.is_popular
     FROM packages p
     WHERE ${conditions.join(' AND ')}
     ORDER BY p.display_order ASC, p.id ASC`,
    params
  );

  if (packages.length === 0) return [];

  const packageIds = packages.map((pkg) => pkg.id);
  const placeholders = packageIds.map(() => '?').join(', ');

  const features = await query(
    `SELECT id, package_id, feature_text, is_highlighted, display_order
     FROM package_features
     WHERE package_id IN (${placeholders})
     ORDER BY display_order ASC, id ASC`,
    packageIds
  );

  const featuresByPkg = features.reduce((map, feat) => {
    if (!map.has(feat.package_id)) map.set(feat.package_id, []);
    map.get(feat.package_id).push({
      id: feat.id,
      text: feat.feature_text,
      isHighlighted: Boolean(feat.is_highlighted),
    });
    return map;
  }, new Map());

  return packages.map((pkg) => ({
    ...pkg,
    base_price: Number(pkg.base_price),
    deposit_percentage: Number(pkg.deposit_percentage),
    duration_hours: Number(pkg.duration_hours),
    is_featured: Boolean(pkg.is_featured),
    is_popular: Boolean(pkg.is_popular),
    features: featuresByPkg.get(pkg.id) || [],
  }));
}

/**
 * Fetch active add-ons, optionally filtered by service scope.
 */
export async function getAddOns({ serviceScope = null } = {}) {
  const conditions = ['is_active = TRUE'];
  const params = [];

  if (serviceScope && ['photography', 'videography'].includes(serviceScope)) {
    conditions.push('service_scope IN (?, ?)');
    params.push('all', serviceScope);
  }

  const rows = await query(
    `SELECT id, slug, name, description, service_scope, price, currency, is_quantity_allowed, max_quantity
     FROM add_ons
     WHERE ${conditions.join(' AND ')}
     ORDER BY display_order ASC, id ASC`,
    params
  );

  return rows.map((item) => ({
    ...item,
    price: Number(item.price),
    is_quantity_allowed: Boolean(item.is_quantity_allowed),
  }));
}

/**
 * Fetch a single active package by slug, including compatible add-ons and approved reviews.
 */
export async function getPackageBySlug(slug) {
  const rows = await query(
    `SELECT
       id, slug, name, tagline, service_type, category,
       description, base_price, currency, deposit_percentage,
       duration_hours, deliverables_summary, turnaround_days,
       cover_image_url, is_featured, is_popular
     FROM packages
     WHERE slug = ? AND is_active = TRUE
     LIMIT 1`,
    [slug]
  );

  if (rows.length === 0) return null;

  const pkg = rows[0];
  const features = await query(
    `SELECT id, feature_text, is_highlighted
     FROM package_features
     WHERE package_id = ?
     ORDER BY display_order ASC, id ASC`,
    [pkg.id]
  );

  const scopeFilter = pkg.service_type === 'combo' ? ['all', 'photography', 'videography'] : ['all', pkg.service_type];
  const scopePlaceholders = scopeFilter.map(() => '?').join(', ');

  const [addOns, relatedReviews] = await Promise.all([
    query(
      `SELECT id, slug, name, description, service_scope, price, currency, is_quantity_allowed, max_quantity
       FROM add_ons
       WHERE is_active = TRUE AND service_scope IN (${scopePlaceholders})
       ORDER BY display_order ASC, id ASC`,
      scopeFilter
    ),
    query(
      `SELECT id, reviewer_name, reviewer_role, reviewer_avatar_url, rating, headline, comment, event_label
       FROM reviews
       WHERE package_id = ? AND status = 'approved'
       ORDER BY is_featured DESC, created_at DESC`,
      [pkg.id]
    ),
  ]);

  return {
    ...pkg,
    base_price: Number(pkg.base_price),
    deposit_percentage: Number(pkg.deposit_percentage),
    duration_hours: Number(pkg.duration_hours),
    is_featured: Boolean(pkg.is_featured),
    is_popular: Boolean(pkg.is_popular),
    features: features.map((f) => ({
      id: f.id,
      text: f.feature_text,
      isHighlighted: Boolean(f.is_highlighted),
    })),
    recommendedAddOns: addOns.map((a) => ({
      ...a,
      price: Number(a.price),
      is_quantity_allowed: Boolean(a.is_quantity_allowed),
    })),
    reviews: relatedReviews,
  };
}

/**
 * Fetch portfolio categories and items with optional category, mediaType, search, and featured filters.
 */
export async function getPortfolio({
  categorySlug = null,
  mediaType = null,
  search = null,
  featuredOnly = false,
} = {}) {
  const categories = await query(
    `SELECT id, slug, name, description, cover_image_url
     FROM portfolio_categories
     WHERE is_active = TRUE
     ORDER BY display_order ASC, id ASC`
  );

  const conditions = ['pi.is_active = TRUE', 'pc.is_active = TRUE'];
  const params = [];

  if (categorySlug && categorySlug !== 'all') {
    conditions.push('pc.slug = ?');
    params.push(categorySlug);
  }

  if (mediaType && ['photo', 'video'].includes(mediaType)) {
    conditions.push('pi.media_type = ?');
    params.push(mediaType);
  }

  if (search && search.trim().length > 0) {
    const likePattern = `%${search.trim()}%`;
    conditions.push('(pi.title LIKE ? OR pi.location LIKE ? OR pi.caption LIKE ? OR pc.name LIKE ?)');
    params.push(likePattern, likePattern, likePattern, likePattern);
  }

  if (featuredOnly) {
    conditions.push('pi.is_featured = TRUE');
  }

  const items = await query(
    `SELECT
       pi.id, pi.slug, pi.title, pi.location, pi.media_type,
       pi.image_url, pi.video_preview_url, pi.aspect_ratio,
       pi.caption, pi.camera_gear, pi.shot_year,
       pc.slug AS category_slug, pc.name AS category_name,
       ph.display_name AS photographer_name, ph.slug AS photographer_slug
     FROM portfolio_items pi
     INNER JOIN portfolio_categories pc ON pc.id = pi.category_id
     LEFT JOIN photographers ph ON ph.id = pi.photographer_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY pi.display_order ASC, pi.id ASC`,
    params
  );

  return { categories, items };
}

/**
 * Fetch active photographers, optionally filtered by specialty.
 */
export async function getPhotographers({ featuredOnly = false, specialty = null } = {}) {
  const conditions = ['is_active = TRUE'];
  const params = [];

  if (featuredOnly) {
    conditions.push('is_featured = TRUE');
  }

  if (specialty && ['photography', 'videography', 'hybrid'].includes(specialty)) {
    conditions.push('specialty = ?');
    params.push(specialty);
  }

  return query(
    `SELECT
       id, slug, display_name, title, specialty, bio,
       years_experience, portrait_url, instagram_handle, awards_summary
     FROM photographers
     WHERE ${conditions.join(' AND ')}
     ORDER BY display_order ASC, id ASC`,
    params
  );
}

/**
 * Fetch a single photographer along with their featured portfolio works.
 */
export async function getPhotographerBySlug(slug) {
  const rows = await query(
    `SELECT
       id, slug, display_name, title, specialty, bio,
       years_experience, portrait_url, instagram_handle, awards_summary
     FROM photographers
     WHERE slug = ? AND is_active = TRUE
     LIMIT 1`,
    [slug]
  );

  if (rows.length === 0) return null;

  const photographer = rows[0];
  const works = await query(
    `SELECT
       pi.id, pi.slug, pi.title, pi.location, pi.media_type,
       pi.image_url, pi.aspect_ratio, pi.caption, pi.camera_gear, pi.shot_year,
       pc.slug AS category_slug, pc.name AS category_name
     FROM portfolio_items pi
     INNER JOIN portfolio_categories pc ON pc.id = pi.category_id
     WHERE pi.photographer_id = ? AND pi.is_active = TRUE
     ORDER BY pi.display_order ASC, pi.id ASC`,
    [photographer.id]
  );

  return { ...photographer, works };
}

/**
 * Fetch approved client testimonials with optional service_type filter.
 */
export async function getApprovedReviews({ featuredOnly = false, serviceType = null } = {}) {
  const conditions = ["r.status = 'approved'"];
  const params = [];

  if (featuredOnly) {
    conditions.push('r.is_featured = TRUE');
  }

  if (serviceType && ['photography', 'videography', 'combo'].includes(serviceType)) {
    conditions.push('p.service_type = ?');
    params.push(serviceType);
  }

  return query(
    `SELECT
       r.id, r.reviewer_name, r.reviewer_role, r.reviewer_avatar_url,
       r.rating, r.headline, r.comment, r.event_label, r.created_at,
       p.name AS package_name, p.slug AS package_slug, p.service_type
     FROM reviews r
     LEFT JOIN packages p ON p.id = r.package_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY r.is_featured DESC, r.created_at DESC`,
    params
  );
}

/**
 * Fetch active FAQs grouped or filtered by category.
 */
export async function getFaqs({ category = null } = {}) {
  const conditions = ['is_active = TRUE'];
  const params = [];

  if (category && category !== 'all') {
    conditions.push('category = ?');
    params.push(category);
  }

  return query(
    `SELECT id, category, question, answer, display_order
     FROM faqs
     WHERE ${conditions.join(' AND ')}
     ORDER BY display_order ASC, id ASC`,
    params
  );
}

/**
 * Check real availability for a specific event date, time period, and optional service type.
 */
export async function checkDateAvailability({ date, timePeriod = 'full_day', serviceType = 'all' }) {
  const specialtyCondition =
    serviceType === 'photography'
      ? "AND specialty IN ('photography', 'hybrid')"
      : serviceType === 'videography'
        ? "AND specialty IN ('videography', 'hybrid')"
        : '';

  const activePhotographers = await query(
    `SELECT id, slug, display_name, title, specialty, portrait_url
     FROM photographers
     WHERE is_active = TRUE ${specialtyCondition}
     ORDER BY display_order ASC`
  );

  const conflicts = await query(
    `SELECT photographer_id, time_period, status, reason
     FROM availability
     WHERE date_slot = ?
       AND status IN ('booked', 'blocked')
       AND (time_period = 'full_day' OR ? = 'full_day' OR time_period = ?)`,
    [date, timePeriod, timePeriod]
  );

  const bookingConflicts = await query(
    `SELECT photographer_id
     FROM bookings
     WHERE event_date = ?
       AND workflow_status NOT IN ('cancelled')
       AND photographer_id IS NOT NULL`,
    [date]
  );

  const unavailableIds = new Set([
    ...conflicts.filter((c) => c.photographer_id !== null).map((c) => c.photographer_id),
    ...bookingConflicts.map((b) => b.photographer_id),
  ]);

  const studioBlocked = conflicts.some((c) => c.photographer_id === null);

  const availableCrew = studioBlocked
    ? []
    : activePhotographers.filter((member) => !unavailableIds.has(member.id));

  return {
    date,
    timePeriod,
    serviceType,
    isAvailable: !studioBlocked && availableCrew.length > 0,
    availableCrewCount: availableCrew.length,
    totalMatchingCrew: activePhotographers.length,
    availableCrew,
    reason: studioBlocked ? 'Entire studio closed or reserved for a private production.' : null,
  };
}

/**
 * Persist a public studio consultation / contact inquiry.
 */
export async function createContactMessage({
  fullName,
  email,
  phone,
  serviceInterest,
  preferredDate,
  subject,
  message,
}) {
  const result = await query(
    `INSERT INTO contact_messages
       (full_name, email, phone, service_interest, preferred_date, subject, message, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'new')`,
    [
      fullName,
      email,
      phone || null,
      serviceInterest || null,
      preferredDate || null,
      subject,
      message,
    ]
  );

  const referenceCode = `INQ-${String(result.insertId).padStart(5, '0')}`;

  await Promise.all([
    emitAdminNotification({
      type: 'new_contact_inquiry',
      title: `New Inquiry (${referenceCode})`,
      message: `${fullName}: ${subject}`,
      actionUrl: '/admin/inquiries',
    }),
    sendAdminAlertEmails({
      alertTitle: `New Contact Inquiry · ${referenceCode}`,
      alertBody: `<strong>From:</strong> ${fullName} (${email})<br /><strong>Subject:</strong> ${subject}<br /><strong>Message:</strong> ${message}`,
      ctaPath: '/admin/inquiries',
      idempotencyPrefix: `admin-inq-${result.insertId}`,
    }),
  ]);

  return {
    id: result.insertId,
    referenceCode,
  };
}

/**
 * Aggregate all homepage sections in a single coordinated query batch.
 */
export async function getHomeBundle() {
  const cached = getCached('public:home');
  if (cached) return cached;

  const [settings, packages, portfolio, photographers, reviews, addOns] = await Promise.all([
    getPublicSettings(),
    getPackages(),
    getPortfolio({ featuredOnly: true }),
    getPhotographers({ featuredOnly: true }),
    getApprovedReviews({ featuredOnly: true }),
    getAddOns(),
  ]);

  return setCached('public:home', {
    settings,
    packages,
    portfolio,
    photographers,
    reviews,
    addOns,
  });
}
