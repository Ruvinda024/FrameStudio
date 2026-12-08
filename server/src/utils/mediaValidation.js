import sharp from 'sharp';
import { ApiError } from './ApiError.js';

function isJpeg(buf) {
  return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function isPng(buf) {
  return (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

function isWebp(buf) {
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

function isMp4OrMov(buf) {
  return buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
}

function isWebm(buf) {
  return buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
}

/**
 * Inspect binary magic header + image metadata to reject spoofed MIME uploads cleanly.
 */
export async function validateUploadedMediaSignature(buffer, mimetype, { allowVideo = false } = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) {
    throw new ApiError(422, 'Uploaded file is empty or corrupt.');
  }

  if (mimetype === 'image/jpeg' || mimetype === 'image/png' || mimetype === 'image/webp') {
    const matchesMagic =
      (mimetype === 'image/jpeg' && isJpeg(buffer)) ||
      (mimetype === 'image/png' && isPng(buffer)) ||
      (mimetype === 'image/webp' && isWebp(buffer));

    if (!matchesMagic) {
      throw new ApiError(422, 'File contents do not match the declared image format.');
    }

    let meta;
    try {
      meta = await sharp(buffer).metadata();
    } catch {
      throw new ApiError(422, 'Uploaded image could not be parsed safely.');
    }

    const expectedSharpFmt = mimetype === 'image/jpeg' ? 'jpeg' : mimetype === 'image/png' ? 'png' : 'webp';
    if (!meta || meta.format !== expectedSharpFmt || !meta.width || !meta.height) {
      throw new ApiError(422, 'Invalid image dimensions or mismatched image container.');
    }

    return { kind: 'image', width: meta.width, height: meta.height };
  }

  if (allowVideo && (mimetype === 'video/mp4' || mimetype === 'video/quicktime' || mimetype === 'video/webm')) {
    const ok = mimetype === 'video/webm' ? isWebm(buffer) : isMp4OrMov(buffer);
    if (!ok) {
      throw new ApiError(422, 'File contents do not match the declared video container.');
    }
    return { kind: 'video', width: null, height: null };
  }

  throw new ApiError(422, 'Unsupported or disallowed file signature.');
}
