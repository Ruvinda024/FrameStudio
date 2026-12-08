import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { validateUploadedMediaSignature } from '../utils/mediaValidation.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');
const AVATARS_DIR = path.join(UPLOADS_ROOT, 'avatars');

const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

if (env.cloudinary.isConfigured) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

export const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TO_EXT[file.mimetype]) {
      return cb(new ApiError(422, 'Only JPG, PNG, and WebP images up to 5MB are allowed.'));
    }
    return cb(null, true);
  },
});

/**
 * Store an uploaded avatar image in Cloudinary when configured, or locally in /uploads/avatars.
 */
export async function storeAvatarFile(file, userId) {
  if (!file) {
    throw new ApiError(422, 'Please select an image file to upload.');
  }

  await validateUploadedMediaSignature(file.buffer, file.mimetype);

  if (env.cloudinary.isConfigured) {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'framestudio/avatars',
          public_id: `user_${userId}_${Date.now()}`,
          transformation: [{ width: 480, height: 480, crop: 'fill', gravity: 'face' }],
        },
        (error, uploaded) => {
          if (error) reject(error);
          else resolve(uploaded);
        }
      );
      stream.end(file.buffer);
    });

    return {
      url: result.secure_url,
      provider: 'cloudinary',
    };
  }

  await fs.mkdir(AVATARS_DIR, { recursive: true });
  const ext = ALLOWED_MIME_TO_EXT[file.mimetype] || '.jpg';
  const filename = `avatar_${userId}_${crypto.randomBytes(8).toString('hex')}${ext}`;
  const targetPath = path.join(AVATARS_DIR, filename);
  await fs.writeFile(targetPath, file.buffer);

  return {
    url: `${env.serverUrl}/uploads/avatars/${filename}`,
    provider: 'local',
  };
}
