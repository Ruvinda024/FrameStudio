import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ZipArchive } from 'archiver';
import { query, withTransaction } from '../config/db.js';
import { isStaffRole } from '../middleware/auth.js';
import { ApiError } from '../utils/ApiError.js';
import {
  deleteLocalPrivateFiles,
  getSignedCloudinaryUrl,
  resolveLocalPrivatePath,
  storeGalleryMediaFile,
} from './mediaStorage.service.js';
import { sendAdminAlertEmails, sendGalleryLifecycleEmail } from './mail.service.js';
import { emitAdminNotification, emitUserNotification } from './notification.service.js';

function makeGallerySlug(title, orderCode) {
  const cleanTitle = String(title || 'gallery')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const rand = crypto.randomBytes(2).toString('hex');
  return `${cleanTitle}-${String(orderCode || 'fs').toLowerCase()}-${rand}`;
}

async function recordGalleryActivity(galleryId, actorUserId, action, details = null) {
  await query(
    `INSERT INTO gallery_activity (gallery_id, actor_user_id, action, details_json)
     VALUES (?, ?, ?, ?)`,
    [galleryId, actorUserId, action, details ? JSON.stringify(details) : null]
  );
}

/**
 * Resolve photographer row linked to a user ID (if role === 'photographer').
 */
export async function getPhotographerProfileForUser(userId) {
  const rows = await query(
    `SELECT id, slug, display_name, specialty FROM photographers WHERE user_id = ? AND is_active = TRUE LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

/**
 * Strict RBAC + ownership + publication + expiration check for a gallery.
 */
export async function assertGalleryAccess(slugOrId, actorUser, { mode = 'read' } = {}) {
  const isNumeric = /^\d+$/.test(String(slugOrId));
  const rows = await query(
    `SELECT
       g.*,
       b.order_code, b.event_type, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS booking_event_date,
       b.event_location,
       p.name AS package_name,
       ph.display_name AS photographer_name, ph.user_id AS photographer_user_id,
       pr.full_name AS customer_name, u.email AS customer_email
     FROM galleries g
     INNER JOIN bookings b ON b.id = g.booking_id
     INNER JOIN packages p ON p.id = b.package_id
     INNER JOIN users u ON u.id = g.user_id
     LEFT JOIN profiles pr ON pr.user_id = u.id
     LEFT JOIN photographers ph ON ph.id = g.photographer_id
     WHERE ${isNumeric ? 'g.id = ?' : 'g.slug = ?'}
     LIMIT 1`,
    [isNumeric ? Number(slugOrId) : slugOrId]
  );

  if (rows.length === 0) {
    throw new ApiError(404, 'Private gallery not found.');
  }

  const gallery = rows[0];
  const role = String(actorUser.role).toLowerCase();

  if (isStaffRole(role)) {
    return gallery;
  }

  if (role === 'photographer') {
    const isAssigned =
      gallery.photographer_user_id &&
      Number(gallery.photographer_user_id) === Number(actorUser.id);
    if (!isAssigned) {
      throw new ApiError(403, 'You are not assigned to this gallery.');
    }
    return gallery;
  }

  // Customer access rules
  if (mode === 'write') {
    throw new ApiError(403, 'Customers cannot modify gallery assets.');
  }

  const isOwner = Number(gallery.user_id) === Number(actorUser.id);
  const accessRows = !isOwner
    ? await query(
        `SELECT can_download, expires_at FROM gallery_access WHERE gallery_id = ? AND user_id = ? LIMIT 1`,
        [gallery.id, actorUser.id]
      )
    : [];

  if (!isOwner && accessRows.length === 0) {
    throw new ApiError(403, 'You do not have permission to access this private gallery.');
  }

  if (gallery.status !== 'ready' || gallery.review_status !== 'published') {
    throw new ApiError(403, 'This gallery has not been published yet.');
  }

  const effectiveExpiry = accessRows[0]?.expires_at || gallery.expires_at;
  if (effectiveExpiry && new Date(effectiveExpiry) < new Date()) {
    throw new ApiError(403, 'Access to this gallery has expired. Contact studio concierge to extend access.');
  }

  return gallery;
}

function buildMediaUrls(gallerySlug, mediaRow) {
  return {
    id: mediaRow.id,
    galleryId: mediaRow.gallery_id,
    albumId: mediaRow.album_id,
    mediaType: mediaRow.media_type,
    title: mediaRow.title,
    caption: mediaRow.caption,
    categoryLabel: mediaRow.category_label,
    width: mediaRow.width,
    height: mediaRow.height,
    fileSizeBytes: Number(mediaRow.file_size_bytes || 0),
    durationSeconds: mediaRow.duration_seconds,
    mimeType: mediaRow.mime_type,
    isFavorite: Boolean(mediaRow.is_user_favorite ?? mediaRow.is_favorite),
    previewUrl: `/api/galleries/${encodeURIComponent(gallerySlug)}/media/${mediaRow.id}/stream?variant=preview`,
    originalStreamUrl: `/api/galleries/${encodeURIComponent(gallerySlug)}/media/${mediaRow.id}/stream?variant=original`,
    downloadUrl: `/api/galleries/${encodeURIComponent(gallerySlug)}/media/${mediaRow.id}/download`,
    createdAt: mediaRow.created_at,
  };
}

// ============================================================
// Customer Gallery Queries & Actions
// ============================================================

export async function listCustomerGalleries(userId) {
  const rows = await query(
    `SELECT
       g.id, g.slug, g.title, g.description, g.status, g.review_status,
       g.allow_downloads, DATE_FORMAT(g.event_date, '%Y-%m-%d') AS event_date,
       DATE_FORMAT(g.delivery_date, '%Y-%m-%d') AS delivery_date,
       g.expires_at, g.published_at, g.favorites_submitted_at,
       b.order_code, b.event_type, b.event_location,
       p.name AS package_name,
       ph.display_name AS photographer_name,
       (SELECT COUNT(*) FROM gallery_media gm WHERE gm.gallery_id = g.id) AS media_count,
       (SELECT COUNT(*) FROM media_favorites mf WHERE mf.gallery_id = g.id AND mf.user_id = ?) AS favorite_count,
       (SELECT gm.id FROM gallery_media gm WHERE gm.gallery_id = g.id AND gm.media_type = 'photo' ORDER BY gm.display_order ASC, gm.id ASC LIMIT 1) AS cover_media_id
     FROM galleries g
     INNER JOIN bookings b ON b.id = g.booking_id
     INNER JOIN packages p ON p.id = b.package_id
     LEFT JOIN photographers ph ON ph.id = g.photographer_id
     WHERE (g.user_id = ? OR EXISTS (SELECT 1 FROM gallery_access ga WHERE ga.gallery_id = g.id AND ga.user_id = ?))
       AND g.status = 'ready'
       AND g.review_status = 'published'
       AND (g.expires_at IS NULL OR g.expires_at > NOW())
     ORDER BY g.published_at DESC, g.created_at DESC`,
    [userId, userId, userId]
  );

  return rows.map((r) => ({
    ...r,
    allow_downloads: Boolean(r.allow_downloads),
    media_count: Number(r.media_count || 0),
    favorite_count: Number(r.favorite_count || 0),
    coverUrl: r.cover_media_id
      ? `/api/galleries/${encodeURIComponent(r.slug)}/media/${r.cover_media_id}/stream?variant=preview`
      : null,
  }));
}

export async function getGalleryFullDetail(slugOrId, actorUser, { albumId = null, mediaType = 'all', favoritesOnly = false } = {}) {
  const gallery = await assertGalleryAccess(slugOrId, actorUser, { mode: 'read' });

  const albums = await query(
    `SELECT id, title, description, display_order
     FROM gallery_albums
     WHERE gallery_id = ?
     ORDER BY display_order ASC, id ASC`,
    [gallery.id]
  );

  const mediaConditions = ['gm.gallery_id = ?'];
  const mediaParams = [actorUser.id, gallery.id];

  if (albumId && albumId !== 'all') {
    mediaConditions.push('gm.album_id = ?');
    mediaParams.push(Number(albumId));
  }
  if (mediaType && ['photo', 'video'].includes(mediaType)) {
    mediaConditions.push('gm.media_type = ?');
    mediaParams.push(mediaType);
  }
  if (favoritesOnly) {
    mediaConditions.push('mf.id IS NOT NULL');
  }

  const mediaRows = await query(
    `SELECT
       gm.*,
       mf.id IS NOT NULL AS is_user_favorite
     FROM gallery_media gm
     LEFT JOIN media_favorites mf ON mf.media_id = gm.id AND mf.user_id = ?
     WHERE ${mediaConditions.join(' AND ')}
     ORDER BY gm.display_order ASC, gm.id ASC`,
    mediaParams
  );

  return {
    gallery: {
      id: gallery.id,
      slug: gallery.slug,
      title: gallery.title,
      description: gallery.description,
      status: gallery.status,
      reviewStatus: gallery.review_status,
      allowDownloads: Boolean(gallery.allow_downloads),
      eventDate: gallery.event_date || gallery.booking_event_date,
      deliveryDate: gallery.delivery_date,
      expiresAt: gallery.expires_at,
      publishedAt: gallery.published_at,
      favoritesSubmittedAt: gallery.favorites_submitted_at,
      favoritesNote: gallery.favorites_note,
      orderCode: gallery.order_code,
      eventType: gallery.event_type,
      eventLocation: gallery.event_location,
      packageName: gallery.package_name,
      photographerName: gallery.photographer_name,
      customerName: gallery.customer_name,
      customerEmail: gallery.customer_email,
    },
    albums,
    media: mediaRows.map((m) => buildMediaUrls(gallery.slug, m)),
  };
}

export async function toggleCustomerFavorite(slug, mediaId, userId) {
  const gallery = await assertGalleryAccess(slug, { id: userId, role: 'customer' }, { mode: 'read' });

  const mediaRows = await query(
    `SELECT id FROM gallery_media WHERE id = ? AND gallery_id = ? LIMIT 1`,
    [Number(mediaId), gallery.id]
  );
  if (mediaRows.length === 0) {
    throw new ApiError(404, 'Media item not found in this gallery.');
  }

  const existing = await query(
    `SELECT id FROM media_favorites WHERE media_id = ? AND user_id = ? LIMIT 1`,
    [Number(mediaId), userId]
  );

  let isFavorite = false;
  if (existing.length > 0) {
    await query(`DELETE FROM media_favorites WHERE id = ?`, [existing[0].id]);
  } else {
    await query(
      `INSERT INTO media_favorites (gallery_id, media_id, user_id) VALUES (?, ?, ?)`,
      [gallery.id, Number(mediaId), userId]
    );
    isFavorite = true;
  }

  const countRows = await query(
    `SELECT COUNT(*) AS count FROM media_favorites WHERE gallery_id = ? AND user_id = ?`,
    [gallery.id, userId]
  );

  return {
    mediaId: Number(mediaId),
    isFavorite,
    totalFavorites: Number(countRows[0]?.count || 0),
  };
}

export async function submitCustomerFavorites(slug, userId, note = '') {
  const gallery = await assertGalleryAccess(slug, { id: userId, role: 'customer' }, { mode: 'read' });

  const favCountRows = await query(
    `SELECT COUNT(*) AS count FROM media_favorites WHERE gallery_id = ? AND user_id = ?`,
    [gallery.id, userId]
  );
  const favCount = Number(favCountRows[0]?.count || 0);
  if (favCount === 0) {
    throw new ApiError(422, 'Please mark at least one favorite photo before sending your selection.');
  }

  await query(
    `UPDATE galleries SET favorites_submitted_at = NOW(), favorites_note = ? WHERE id = ?`,
    [note ? note.trim() : null, gallery.id]
  );

  await recordGalleryActivity(gallery.id, userId, 'favorites.submitted', { favCount });

  if (gallery.photographer_user_id) {
    await emitUserNotification({
      userId: gallery.photographer_user_id,
      type: 'new_customer_favorite',
      title: `Client Favorites Ready (${gallery.title})`,
      message: `${gallery.customer_name || 'Customer'} submitted ${favCount} favorite selection(s).`,
      actionUrl: '/photographer',
      category: 'gallery',
    });
  }

  await emitAdminNotification({
    type: 'new_customer_favorite',
    title: `Customer Submitted Favorites`,
    message: `${favCount} favorites submitted for gallery "${gallery.title}".`,
    actionUrl: '/admin/galleries',
  });

  return { favCount, submittedAt: new Date().toISOString() };
}

export async function handleMediaStream(slug, mediaId, variant, actorUser, req, res) {
  const gallery = await assertGalleryAccess(slug, actorUser, { mode: 'read' });

  const rows = await query(
    `SELECT * FROM gallery_media WHERE id = ? AND gallery_id = ? LIMIT 1`,
    [Number(mediaId), gallery.id]
  );
  if (rows.length === 0) {
    throw new ApiError(404, 'Media item not found.');
  }

  const media = rows[0];
  if (media.storage_provider === 'cloudinary') {
    const targetId = variant === 'original' ? media.original_url : media.preview_url;
    const signedUrl = getSignedCloudinaryUrl(
      targetId,
      media.media_type === 'video' ? 'video' : 'image',
      false
    );
    return res.redirect(signedUrl);
  }

  const ref = variant === 'original' ? media.original_url : media.preview_url;
  const fullPath = resolveLocalPrivatePath(ref);
  const stat = fs.statSync(fullPath);

  const mimeType =
    variant === 'preview' && media.media_type === 'photo' && ref.endsWith('.webp')
      ? 'image/webp'
      : media.mime_type || (media.media_type === 'video' ? 'video/mp4' : 'image/jpeg');

  res.setHeader('Cache-Control', 'private, max-age=300');

  const range = req.headers.range;
  if (range && media.media_type === 'video') {
    const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
    const start = parseInt(startStr, 10);
    const end = endStr ? parseInt(endStr, 10) : stat.size - 1;
    const chunkSize = end - start + 1;

    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': mimeType,
    });
    return fs.createReadStream(fullPath, { start, end }).pipe(res);
  }

  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Length', stat.size);
  return fs.createReadStream(fullPath).pipe(res);
}

export async function handleSingleMediaDownload(slug, mediaId, actorUser, req, res) {
  const gallery = await assertGalleryAccess(slug, actorUser, { mode: 'read' });

  if (!gallery.allow_downloads && actorUser.role === 'customer') {
    throw new ApiError(403, 'Downloads are currently disabled for this gallery.');
  }

  const rows = await query(
    `SELECT * FROM gallery_media WHERE id = ? AND gallery_id = ? LIMIT 1`,
    [Number(mediaId), gallery.id]
  );
  if (rows.length === 0) {
    throw new ApiError(404, 'Media item not found.');
  }

  const media = rows[0];
  await query(
    `INSERT INTO gallery_downloads (gallery_id, media_id, user_id, download_type, item_count, ip_address)
     VALUES (?, ?, ?, 'single', 1, ?)`,
    [gallery.id, media.id, actorUser.id, req.ip || null]
  );

  if (media.storage_provider === 'cloudinary') {
    const signedUrl = getSignedCloudinaryUrl(
      media.original_url,
      media.media_type === 'video' ? 'video' : 'image',
      true
    );
    return res.redirect(signedUrl);
  }

  const fullPath = resolveLocalPrivatePath(media.original_url);
  const ext = path.extname(fullPath) || (media.media_type === 'video' ? '.mp4' : '.jpg');
  const safeBase = (media.title || `frame-${media.id}`).replace(/[^a-zA-Z0-9_-]+/g, '-');
  return res.download(fullPath, `${safeBase}${ext}`);
}

export async function handleBulkZipDownload(slug, actorUser, { favoritesOnly = false } = {}, req, res) {
  const gallery = await assertGalleryAccess(slug, actorUser, { mode: 'read' });

  if (!gallery.allow_downloads && actorUser.role === 'customer') {
    throw new ApiError(403, 'Downloads are currently disabled for this gallery.');
  }

  const mediaRows = favoritesOnly
    ? await query(
        `SELECT gm.*
         FROM gallery_media gm
         INNER JOIN media_favorites mf ON mf.media_id = gm.id AND mf.user_id = ?
         WHERE gm.gallery_id = ?
         ORDER BY gm.display_order ASC, gm.id ASC`,
        [actorUser.id, gallery.id]
      )
    : await query(
        `SELECT * FROM gallery_media WHERE gallery_id = ? ORDER BY display_order ASC, id ASC`,
        [gallery.id]
      );

  if (mediaRows.length === 0) {
    throw new ApiError(404, 'No media files available for ZIP download.');
  }

  await query(
    `INSERT INTO gallery_downloads (gallery_id, media_id, user_id, download_type, item_count, ip_address)
     VALUES (?, NULL, ?, ?, ?, ?)`,
    [
      gallery.id,
      actorUser.id,
      favoritesOnly ? 'favorites_zip' : 'bulk_zip',
      mediaRows.length,
      req.ip || null,
    ]
  );

  const zipName = `FrameStudio-${gallery.slug}${favoritesOnly ? '-favorites' : ''}.zip`;
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${zipName}"`);

  const archive = new ZipArchive({ zlib: { level: 6 } });
  archive.on('error', (err) => {
    if (!res.headersSent) res.status(500).end(err.message);
  });
  archive.pipe(res);

  for (const item of mediaRows) {
    if (item.storage_provider === 'local_private') {
      try {
        const fullPath = resolveLocalPrivatePath(item.original_url);
        const ext = path.extname(fullPath) || '.jpg';
        const safeName = `${String(item.id).padStart(4, '0')}_${(item.title || 'frame').replace(/[^a-zA-Z0-9_-]+/g, '-')}${ext}`;
        archive.file(fullPath, { name: safeName });
      } catch {
        // Skip missing file gracefully
      }
    }
  }

  await archive.finalize();
}

// ============================================================
// Photographer Workspace & Upload Operations
// ============================================================

export async function getPhotographerWorkspace(actorUser) {
  const isAdmin = isStaffRole(actorUser.role);
  const photographer = isAdmin ? null : await getPhotographerProfileForUser(actorUser.id);

  if (!isAdmin && !photographer) {
    return {
      photographer: null,
      assignedBookings: [],
      galleries: [],
    };
  }

  const bookingWhere = isAdmin
    ? "b.workflow_status <> 'cancelled'"
    : "b.photographer_id = ? AND b.workflow_status <> 'cancelled'";
  const bookingParams = isAdmin ? [] : [photographer.id];

  const [assignedBookings, galleries] = await Promise.all([
    query(
      `SELECT
         b.id, b.order_code, b.event_type, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date,
         b.event_location, b.workflow_status, b.contact_name, p.name AS package_name,
         g.id AS gallery_id, g.slug AS gallery_slug, g.status AS gallery_status, g.review_status
       FROM bookings b
       INNER JOIN packages p ON p.id = b.package_id
       LEFT JOIN galleries g ON g.booking_id = b.id
       WHERE ${bookingWhere}
       ORDER BY b.event_date ASC`,
      bookingParams
    ),
    query(
      `SELECT
         g.id, g.slug, g.title, g.status, g.review_status, g.allow_downloads,
         DATE_FORMAT(g.event_date, '%Y-%m-%d') AS event_date,
         DATE_FORMAT(g.delivery_date, '%Y-%m-%d') AS delivery_date,
         g.expires_at, g.published_at, g.favorites_submitted_at,
         b.order_code, pr.full_name AS customer_name,
         (SELECT COUNT(*) FROM gallery_media gm WHERE gm.gallery_id = g.id) AS media_count,
         (SELECT COUNT(*) FROM media_favorites mf WHERE mf.gallery_id = g.id) AS favorite_count
       FROM galleries g
       INNER JOIN bookings b ON b.id = g.booking_id
       LEFT JOIN profiles pr ON pr.user_id = g.user_id
       WHERE ${isAdmin ? '1 = 1' : 'g.photographer_id = ?'}
       ORDER BY g.updated_at DESC`,
      isAdmin ? [] : [photographer.id]
    ),
  ]);

  return {
    photographer,
    assignedBookings,
    galleries: galleries.map((g) => ({
      ...g,
      allow_downloads: Boolean(g.allow_downloads),
      media_count: Number(g.media_count || 0),
      favorite_count: Number(g.favorite_count || 0),
    })),
  };
}

export async function createGalleryForBooking({ bookingOrderCode, title, description = '', deliveryDate = null }, actorUser) {
  const bookingRows = await query(
    `SELECT b.*, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date_str,
            ph.user_id AS photographer_user_id
     FROM bookings b
     LEFT JOIN photographers ph ON ph.id = b.photographer_id
     WHERE b.order_code = ?
     LIMIT 1`,
    [bookingOrderCode]
  );

  if (bookingRows.length === 0) {
    throw new ApiError(404, `Booking "${bookingOrderCode}" not found.`);
  }

  const booking = bookingRows[0];
  if (actorUser.role === 'photographer') {
    if (!booking.photographer_user_id || Number(booking.photographer_user_id) !== Number(actorUser.id)) {
      throw new ApiError(403, 'You can only create galleries for bookings assigned to you.');
    }
  }

  const existing = await query(`SELECT id, slug FROM galleries WHERE booking_id = ? LIMIT 1`, [booking.id]);
  if (existing.length > 0) {
    return getGalleryFullDetail(existing[0].slug, actorUser, { mode: 'read' });
  }

  const galleryTitle = title?.trim() || `${booking.event_type} — ${booking.order_code}`;
  const slug = makeGallerySlug(galleryTitle, booking.order_code);

  const insertRes = await withTransaction(async (conn) => {
    const [gRes] = await conn.execute(
      `INSERT INTO galleries
         (booking_id, user_id, photographer_id, slug, title, event_date, delivery_date, description, status, review_status, allow_downloads)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'preparing', 'draft', TRUE)`,
      [
        booking.id,
        booking.user_id,
        booking.photographer_id,
        slug,
        galleryTitle,
        booking.event_date_str,
        deliveryDate || null,
        description ? description.trim() : null,
      ]
    );
    const galleryId = gRes.insertId;

    await conn.execute(
      `INSERT INTO gallery_albums (gallery_id, title, description, display_order)
       VALUES (?, 'Highlights & Editorial', 'Curated highlights from your session', 1)`,
      [galleryId]
    );

    await conn.execute(
      `INSERT INTO gallery_access (gallery_id, user_id, access_role, can_download)
       VALUES (?, ?, 'owner', TRUE)`,
      [galleryId, booking.user_id]
    );

    return galleryId;
  });

  await recordGalleryActivity(insertRes, actorUser.id, 'gallery.created', { bookingOrderCode });
  return getGalleryFullDetail(slug, actorUser, { mode: 'read' });
}

export async function createGalleryAlbum(slug, { title, description = '' }, actorUser) {
  const gallery = await assertGalleryAccess(slug, actorUser, { mode: 'write' });
  const [maxOrder] = await query(
    `SELECT COALESCE(MAX(display_order), 0) + 1 AS nextOrder FROM gallery_albums WHERE gallery_id = ?`,
    [gallery.id]
  );

  const res = await query(
    `INSERT INTO gallery_albums (gallery_id, title, description, display_order) VALUES (?, ?, ?, ?)`,
    [gallery.id, title.trim(), description ? description.trim() : null, Number(maxOrder?.nextOrder || 1)]
  );

  return { id: res.insertId, galleryId: gallery.id, title: title.trim(), description };
}

export async function uploadMediaBatch(slug, files, { albumId = null, categoryLabel = '', caption = '' }, actorUser) {
  const gallery = await assertGalleryAccess(slug, actorUser, { mode: 'write' });
  if (!files || files.length === 0) {
    throw new ApiError(422, 'Please attach at least one photo or video file.');
  }

  const uploaded = [];
  const skippedDuplicates = [];

  for (const file of files) {
    const stored = await storeGalleryMediaFile(file, gallery.id);

    // Duplicate detection within gallery
    const dupRows = await query(
      `SELECT id, title FROM gallery_media WHERE gallery_id = ? AND file_hash_sha256 = ? LIMIT 1`,
      [gallery.id, stored.fileHash]
    );
    if (dupRows.length > 0) {
      await deleteLocalPrivateFiles({
        storage_provider: stored.storageProvider,
        original_url: stored.originalRef,
        preview_url: stored.previewRef,
      });
      skippedDuplicates.push(file.originalname);
      continue;
    }

    const baseTitle = path.parse(file.originalname).name.replace(/[_-]+/g, ' ').slice(0, 150) || 'Studio Frame';
    const [orderRow] = await query(
      `SELECT COALESCE(MAX(display_order), 0) + 1 AS nextOrder FROM gallery_media WHERE gallery_id = ?`,
      [gallery.id]
    );

    const ins = await query(
      `INSERT INTO gallery_media
         (gallery_id, album_id, media_type, title, caption, category_label, storage_public_id,
          storage_provider, preview_url, original_url, width, height, file_size_bytes,
          file_hash_sha256, mime_type, duration_seconds, display_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        gallery.id,
        albumId ? Number(albumId) : null,
        stored.mediaType,
        baseTitle,
        caption ? caption.trim() : null,
        categoryLabel ? categoryLabel.trim() : (stored.mediaType === 'video' ? 'Cinema Film' : 'Highlights'),
        stored.storagePublicId,
        stored.storageProvider,
        stored.previewRef,
        stored.originalRef,
        stored.width,
        stored.height,
        stored.fileSizeBytes,
        stored.fileHash,
        stored.mimeType,
        stored.durationSeconds,
        Number(orderRow?.nextOrder || 1),
      ]
    );

    uploaded.push({ id: ins.insertId, title: baseTitle, mediaType: stored.mediaType });
  }

  await recordGalleryActivity(gallery.id, actorUser.id, 'media.uploaded', {
    uploadedCount: uploaded.length,
    skippedDuplicates,
  });

  if (uploaded.length > 0 && gallery.review_status === 'published') {
    const [gDetails] = await query(
      `SELECT g.*, b.order_code, pr.full_name AS customer_name, u.email AS customer_email
       FROM galleries g
       INNER JOIN bookings b ON b.id = g.booking_id
       INNER JOIN users u ON u.id = g.user_id
       LEFT JOIN profiles pr ON pr.user_id = u.id
       WHERE g.id = ? LIMIT 1`,
      [gallery.id]
    );
    const hasVideo = uploaded.some((u) => u.mediaType === 'video');
    const hasPhoto = uploaded.some((u) => u.mediaType === 'photo');
    const mediaKind =
      hasVideo && hasPhoto ? 'Photographs & Films' : hasVideo ? 'Cinema Films' : 'Photographs';

    if (gDetails) {
      await Promise.all([
        emitUserNotification({
          userId: gDetails.user_id,
          type: 'gallery_media_uploaded',
          title: `New ${mediaKind} Uploaded`,
          message: `${uploaded.length} new item(s) added to "${gDetails.title}".`,
          actionUrl: `/galleries/${gDetails.slug}`,
          category: 'gallery',
        }),
        sendGalleryLifecycleEmail('gallery_media_uploaded', gDetails, {
          mediaKind,
          itemCount: String(uploaded.length),
        }),
      ]);
    }
  }

  return { uploaded, skippedDuplicates };
}

export async function deleteGalleryMediaItem(slug, mediaId, actorUser) {
  const gallery = await assertGalleryAccess(slug, actorUser, { mode: 'write' });
  const rows = await query(
    `SELECT * FROM gallery_media WHERE id = ? AND gallery_id = ? LIMIT 1`,
    [Number(mediaId), gallery.id]
  );
  if (rows.length === 0) throw new ApiError(404, 'Media item not found.');

  await deleteLocalPrivateFiles(rows[0]);
  await query(`DELETE FROM gallery_media WHERE id = ?`, [Number(mediaId)]);
  await recordGalleryActivity(gallery.id, actorUser.id, 'media.deleted', { mediaId: Number(mediaId) });
  return { deletedId: Number(mediaId) };
}

export async function submitGalleryForAdminReview(slug, actorUser) {
  const gallery = await assertGalleryAccess(slug, actorUser, { mode: 'write' });
  const [countRow] = await query(
    `SELECT COUNT(*) AS count FROM gallery_media WHERE gallery_id = ?`,
    [gallery.id]
  );
  if (Number(countRow?.count || 0) === 0) {
    throw new ApiError(422, 'Upload at least one photo or video before submitting for admin review.');
  }

  await query(
    `UPDATE galleries SET review_status = 'submitted_for_review' WHERE id = ?`,
    [gallery.id]
  );
  await recordGalleryActivity(gallery.id, actorUser.id, 'gallery.submitted_for_review');

  await emitAdminNotification({
    type: 'gallery_upload_completed',
    title: `Gallery Ready for Review (${gallery.order_code})`,
    message: `${actorUser.fullName || 'Lead artist'} submitted "${gallery.title}" (${countRow.count} items).`,
    actionUrl: '/admin/galleries',
  });

  return { reviewStatus: 'submitted_for_review' };
}

// ============================================================
// Admin Gallery Management
// ============================================================

export async function listAdminGalleries({ search = '', reviewStatus = 'all' } = {}) {
  const conditions = ['1 = 1'];
  const params = [];

  if (reviewStatus && reviewStatus !== 'all') {
    conditions.push('g.review_status = ?');
    params.push(reviewStatus);
  }

  if (search && search.trim()) {
    const p = `%${search.trim()}%`;
    conditions.push('(g.title LIKE ? OR b.order_code LIKE ? OR pr.full_name LIKE ? OR u.email LIKE ?)');
    params.push(p, p, p, p);
  }

  const [galleries, eligibleBookings] = await Promise.all([
    query(
      `SELECT
         g.*, DATE_FORMAT(g.event_date, '%Y-%m-%d') AS event_date_str,
         DATE_FORMAT(g.delivery_date, '%Y-%m-%d') AS delivery_date_str,
         b.order_code, b.event_type, b.workflow_status AS booking_status,
         pr.full_name AS customer_name, u.email AS customer_email,
         ph.display_name AS photographer_name,
         (SELECT COUNT(*) FROM gallery_media gm WHERE gm.gallery_id = g.id) AS media_count,
         (SELECT COUNT(*) FROM media_favorites mf WHERE mf.gallery_id = g.id) AS favorite_count,
         (SELECT COUNT(*) FROM gallery_downloads gd WHERE gd.gallery_id = g.id) AS download_count
       FROM galleries g
       INNER JOIN bookings b ON b.id = g.booking_id
       INNER JOIN users u ON u.id = g.user_id
       LEFT JOIN profiles pr ON pr.user_id = u.id
       LEFT JOIN photographers ph ON ph.id = g.photographer_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY g.created_at DESC`,
      params
    ),
    query(
      `SELECT b.order_code, b.event_type, DATE_FORMAT(b.event_date, '%Y-%m-%d') AS event_date,
              b.contact_name, p.name AS package_name
       FROM bookings b
       INNER JOIN packages p ON p.id = b.package_id
       LEFT JOIN galleries g ON g.booking_id = b.id
       WHERE g.id IS NULL AND b.workflow_status <> 'cancelled'
       ORDER BY b.event_date ASC`
    ),
  ]);

  return {
    galleries: galleries.map((g) => ({
      ...g,
      event_date: g.event_date_str,
      delivery_date: g.delivery_date_str,
      allow_downloads: Boolean(g.allow_downloads),
      media_count: Number(g.media_count || 0),
      favorite_count: Number(g.favorite_count || 0),
      download_count: Number(g.download_count || 0),
    })),
    eligibleBookings,
  };
}

export async function updateAdminGallery(slug, updates, adminUser) {
  const gallery = await assertGalleryAccess(slug, adminUser, { mode: 'write' });

  const nextTitle = updates.title !== undefined ? updates.title.trim() : gallery.title;
  const nextDescription = updates.description !== undefined ? updates.description : gallery.description;
  const nextPhotographerId =
    updates.photographerId !== undefined
      ? (updates.photographerId ? Number(updates.photographerId) : null)
      : gallery.photographer_id;
  const nextDeliveryDate = updates.deliveryDate !== undefined ? (updates.deliveryDate || null) : gallery.delivery_date;
  const nextExpiresAt = updates.expiresAt !== undefined ? (updates.expiresAt || null) : gallery.expires_at;
  const nextAllowDownloads =
    updates.allowDownloads !== undefined ? Boolean(updates.allowDownloads) : Boolean(gallery.allow_downloads);

  let nextStatus = gallery.status;
  let nextReviewStatus = updates.reviewStatus || gallery.review_status;
  let nextPublishedAt = gallery.published_at;

  if (nextReviewStatus === 'published') {
    nextStatus = 'ready';
    nextPublishedAt = gallery.published_at || new Date();
  } else if (nextReviewStatus === 'archived') {
    nextStatus = 'archived';
  } else if (['draft', 'submitted_for_review', 'changes_requested', 'approved'].includes(nextReviewStatus)) {
    nextStatus = 'preparing';
  }

  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE galleries
       SET title = ?, description = ?, photographer_id = ?, delivery_date = ?,
           expires_at = ?, allow_downloads = ?, status = ?, review_status = ?, published_at = ?
       WHERE id = ?`,
      [
        nextTitle,
        nextDescription,
        nextPhotographerId,
        nextDeliveryDate,
        nextExpiresAt,
        nextAllowDownloads ? 1 : 0,
        nextStatus,
        nextReviewStatus,
        nextPublishedAt,
        gallery.id,
      ]
    );

    if (nextReviewStatus === 'published') {
      await conn.execute(
        `UPDATE bookings SET workflow_status = 'gallery_delivered'
         WHERE id = ? AND workflow_status <> 'cancelled'`,
        [gallery.booking_id]
      );
    }
  });

  await recordGalleryActivity(gallery.id, adminUser.id, `gallery.${nextReviewStatus}`, updates);

  if (nextReviewStatus === 'published' && gallery.review_status !== 'published') {
    const [gDetails] = await query(
      `SELECT g.*, b.order_code, pr.full_name AS customer_name, u.email AS customer_email
       FROM galleries g
       INNER JOIN bookings b ON b.id = g.booking_id
       INNER JOIN users u ON u.id = g.user_id
       LEFT JOIN profiles pr ON pr.user_id = u.id
       WHERE g.id = ? LIMIT 1`,
      [gallery.id]
    );

    await Promise.all([
      emitUserNotification({
        userId: gallery.user_id,
        type: 'gallery_published',
        title: `Your Private Gallery Is Live`,
        message: `"${nextTitle}" has been delivered and is ready for viewing & download.`,
        actionUrl: `/galleries/${gallery.slug}`,
        category: 'gallery',
      }),
      gDetails
        ? sendGalleryLifecycleEmail('gallery_delivery', gDetails, {}, { idempotencyKey: `gal-pub-${gallery.id}` })
        : Promise.resolve(),
      sendAdminAlertEmails({
        alertTitle: `Gallery Delivered · ${gDetails?.order_code || gallery.slug}`,
        alertBody: `Private client gallery <strong>${nextTitle}</strong> was published for customer ${gDetails?.customer_email || ''}.`,
        ctaPath: '/admin/galleries',
        idempotencyPrefix: `admin-gal-pub-${gallery.id}`,
      }),
    ]);
  }

  return getGalleryFullDetail(gallery.slug, adminUser, { mode: 'read' });
}

export async function triggerGalleryExpirationReminder(slug, adminUser) {
  const gallery = await assertGalleryAccess(slug, adminUser, { mode: 'read' });
  const [gDetails] = await query(
    `SELECT g.*, b.order_code, pr.full_name AS customer_name, u.email AS customer_email
     FROM galleries g
     INNER JOIN bookings b ON b.id = g.booking_id
     INNER JOIN users u ON u.id = g.user_id
     LEFT JOIN profiles pr ON pr.user_id = u.id
     WHERE g.id = ? LIMIT 1`,
    [gallery.id]
  );

  await Promise.all([
    emitUserNotification({
      userId: gallery.user_id,
      type: 'gallery_expiration_reminder',
      title: `Gallery Expiration Reminder (${gallery.title})`,
      message: gallery.expires_at
        ? `Please download your master archive before ${new Date(gallery.expires_at).toISOString().slice(0, 10)}.`
        : 'Please remember to download and back up your gallery archive.',
      actionUrl: `/galleries/${gallery.slug}`,
      category: 'expiration',
    }),
    gDetails ? sendGalleryLifecycleEmail('gallery_expiring', gDetails) : Promise.resolve(),
  ]);

  await recordGalleryActivity(gallery.id, adminUser.id, 'gallery.expiration_reminder_sent');
  return { sent: true };
}
