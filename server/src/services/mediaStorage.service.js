import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import sharp from 'sharp';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { validateUploadedMediaSignature } from '../utils/mediaValidation.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Intentionally outside public /uploads so no unauthenticated static access is possible
export const PRIVATE_GALLERIES_ROOT = path.resolve(__dirname, '../../private_storage/galleries');

const IMAGE_MIME_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const VIDEO_MIME_EXT = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

if (env.cloudinary.isConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

export const galleryMediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 150 * 1024 * 1024, // 150MB max per file (videos up to 150MB, photos checked below <= 25MB)
    files: 20,
  },
  fileFilter: (_req, file, cb) => {
    const isImage = Boolean(IMAGE_MIME_EXT[file.mimetype]);
    const isVideo = Boolean(VIDEO_MIME_EXT[file.mimetype]);
    if (!isImage && !isVideo) {
      return cb(new ApiError(422, 'Unsupported file type. Allowed: JPG, PNG, WebP, MP4, WebM, MOV.'));
    }
    return cb(null, true);
  },
});

export function computeBufferSha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export async function storeGalleryMediaFile(file, galleryId) {
  if (!file) {
    throw new ApiError(422, 'No file uploaded.');
  }

  const isImage = Boolean(IMAGE_MIME_EXT[file.mimetype]);
  const isVideo = Boolean(VIDEO_MIME_EXT[file.mimetype]);

  if (isImage && file.size > 25 * 1024 * 1024) {
    throw new ApiError(422, `Image "${file.originalname}" exceeds the 25MB limit.`);
  }

  const sig = await validateUploadedMediaSignature(file.buffer, file.mimetype, { allowVideo: true });
  const fileHash = computeBufferSha256(file.buffer);
  const mediaType = isVideo ? 'video' : 'photo';

  let width = sig.width || null;
  let height = sig.height || null;
  let previewBuffer = null;

  if (isImage) {
    previewBuffer = await sharp(file.buffer)
      .rotate()
      .resize({ width: 1200, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  }

  if (env.cloudinary.isConfigured) {
    const publicId = `framestudio/private_galleries/${galleryId}/${crypto.randomBytes(10).toString('hex')}`;
    const uploaded = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          resource_type: isVideo ? 'video' : 'image',
          type: 'authenticated',
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      stream.end(file.buffer);
    });

    return {
      mediaType,
      storageProvider: 'cloudinary',
      storagePublicId: uploaded.public_id,
      previewRef: uploaded.public_id,
      originalRef: uploaded.public_id,
      width: uploaded.width || width,
      height: uploaded.height || height,
      durationSeconds: uploaded.duration ? Math.round(uploaded.duration) : null,
      fileSizeBytes: file.size,
      fileHash,
      mimeType: file.mimetype,
    };
  }

  // Secure local private storage outside public /uploads
  const galleryDir = path.join(PRIVATE_GALLERIES_ROOT, String(galleryId));
  await fs.mkdir(galleryDir, { recursive: true });

  const ext = isImage ? IMAGE_MIME_EXT[file.mimetype] : VIDEO_MIME_EXT[file.mimetype];
  const baseKey = `${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  const origName = `${baseKey}_orig${ext}`;
  const origPath = path.join(galleryDir, origName);
  await fs.writeFile(origPath, file.buffer);

  let previewName = origName;
  if (isImage && previewBuffer) {
    previewName = `${baseKey}_preview.webp`;
    await fs.writeFile(path.join(galleryDir, previewName), previewBuffer);
  }

  return {
    mediaType,
    storageProvider: 'local_private',
    storagePublicId: `${galleryId}/${origName}`,
    previewRef: `${galleryId}/${previewName}`,
    originalRef: `${galleryId}/${origName}`,
    width,
    height,
    durationSeconds: null,
    fileSizeBytes: file.size,
    fileHash,
    mimeType: file.mimetype,
  };
}

export function getSignedCloudinaryUrl(publicId, resourceType = 'image', attachment = false) {
  return cloudinary.url(publicId, {
    resource_type: resourceType,
    type: 'authenticated',
    sign_url: true,
    secure: true,
    ...(resourceType === 'image' && !attachment
      ? { fetch_format: 'auto', quality: 'auto' }
      : {}),
    flags: attachment ? 'attachment' : undefined,
    expires_at: Math.floor(Date.now() / 1000) + 300,
  });
}

export function resolveLocalPrivatePath(storageRef) {
  const safeRelative = path.normalize(storageRef).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(PRIVATE_GALLERIES_ROOT, safeRelative);
  if (!fullPath.startsWith(PRIVATE_GALLERIES_ROOT + path.sep) || !fsSync.existsSync(fullPath)) {
    throw new ApiError(404, 'Media file could not be located in private storage.');
  }
  return fullPath;
}

export async function deleteLocalPrivateFiles(mediaRow) {
  if (mediaRow.storage_provider !== 'local_private') return;
  for (const ref of [mediaRow.original_url, mediaRow.preview_url]) {
    if (!ref) continue;
    try {
      const fullPath = resolveLocalPrivatePath(ref);
      await fs.unlink(fullPath);
    } catch {
      // Ignore if already removed
    }
  }
}
