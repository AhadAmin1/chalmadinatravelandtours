const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const sharp = require('sharp');
const { v2: cloudinary } = require('cloudinary');
const env = require('../config/env');
const { AppError } = require('../utils/apiResponse');

if (env.storageDriver === 'cloudinary' && env.cloudinary.cloudName) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

/**
 * Inspects real file magic bytes to allow only JPEG, PNG, WebP, or AVIF images.
 * Prevents extension or Content-Type spoofing.
 */
const detectRealImageMime = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  // AVIF: ISO Base Media File Format with ftyp + avif/avis brand
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis') {
      return 'image/avif';
    }
  }

  return null;
};

const detectRealVideoMime = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  // MP4: ISO BMFF `ftyp`
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (brand !== 'avif' && brand !== 'avis') {
      return 'video/mp4';
    }
  }
  // WebM: EBML header 1A 45 DF A3
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return 'video/webm';
  }
  return null;
};

const sanitizeFolderName = (folder = 'general') => {
  const cleaned = String(folder || 'general')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  return cleaned || 'general';
};

const resolveSafeUploadPath = (relativePath) => {
  const baseDir = path.resolve(env.uploadDir);
  const resolved = path.resolve(baseDir, relativePath);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new AppError('Invalid upload target path', 400);
  }
  return resolved;
};

const uploadBufferToCloudinary = (buffer, { folder, publicId, resourceType = 'image', format = 'webp' }) =>
  new Promise((resolve, reject) => {
    const options = {
      folder: `${env.cloudinary.folder}/${folder}`,
      public_id: publicId,
      resource_type: resourceType,
      overwrite: false,
    };
    if (resourceType === 'image' && format) {
      options.format = format;
    }
    const stream = cloudinary.uploader.upload_stream(options, (err, result) => {
      if (err) return reject(err);
      return resolve(result);
    });
    stream.end(buffer);
  });

const MAX_VIDEO_BYTES = 3 * 1024 * 1024;

/**
 * Validates magic bytes, resizes max 2000px images to WebP + 400px thumbnail,
 * or validates & stores <=3MB MP4/WebM hero background videos.
 */
const processAndStoreImage = async ({ buffer, originalName, folder = 'general' }) => {
  const realImageMime = detectRealImageMime(buffer);
  const realVideoMime = realImageMime ? null : detectRealVideoMime(buffer);

  if (!realImageMime && !realVideoMime) {
    throw new AppError('Unsupported file signature. Only real JPG, PNG, WebP, AVIF, MP4, or WebM files are allowed.', 400);
  }

  const safeFolder = sanitizeFolderName(folder);
  const uuid = crypto.randomUUID();

  if (realVideoMime) {
    if (buffer.length > MAX_VIDEO_BYTES) {
      throw new AppError('Hero background video must be under 3MB for fast loading.', 400);
    }
    const ext = realVideoMime === 'video/webm' ? 'webm' : 'mp4';
    const videoFilename = `${uuid}.${ext}`;

    if (env.storageDriver === 'cloudinary') {
      if (!env.cloudinary.cloudName || !env.cloudinary.apiKey || !env.cloudinary.apiSecret) {
        throw new AppError('Cloudinary credentials are not configured in environment variables.', 500);
      }
      const uploadRes = await uploadBufferToCloudinary(buffer, {
        folder: safeFolder,
        publicId: uuid,
        resourceType: 'video',
        format: null,
      });
      return {
        filename: videoFilename,
        originalName: String(originalName || videoFilename).slice(0, 180),
        url: uploadRes.secure_url,
        publicId: uploadRes.public_id,
        thumbnailUrl: '',
        thumbnailPublicId: '',
        mimeType: realVideoMime,
        sizeBytes: buffer.length,
        width: 0,
        height: 0,
        storage: 'cloudinary',
        folder: safeFolder,
      };
    }

    const relVideo = path.join(safeFolder, videoFilename);
    const absVideo = resolveSafeUploadPath(relVideo);
    await fs.mkdir(path.dirname(absVideo), { recursive: true });
    await fs.writeFile(absVideo, buffer);

    return {
      filename: videoFilename,
      originalName: String(originalName || videoFilename).slice(0, 180),
      url: `/uploads/${safeFolder}/${videoFilename}`,
      publicId: `local/${safeFolder}/${videoFilename}`,
      thumbnailUrl: '',
      thumbnailPublicId: '',
      mimeType: realVideoMime,
      sizeBytes: buffer.length,
      width: 0,
      height: 0,
      storage: 'local',
      folder: safeFolder,
    };
  }

  const mainFilename = `${uuid}.webp`;
  const thumbFilename = `thumb-${uuid}.webp`;

  // Process main image: auto-orient, resize max 2000px, convert to compressed WebP
  const mainResult = await sharp(buffer)
    .rotate()
    .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  // Process 400px WebP thumbnail
  const thumbBuffer = await sharp(buffer)
    .rotate()
    .resize({ width: 400, height: 400, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 75 })
    .toBuffer();

  if (env.storageDriver === 'cloudinary') {
    if (!env.cloudinary.cloudName || !env.cloudinary.apiKey || !env.cloudinary.apiSecret) {
      throw new AppError('Cloudinary credentials are not configured in environment variables.', 500);
    }

    const [mainUpload, thumbUpload] = await Promise.all([
      uploadBufferToCloudinary(mainResult.data, { folder: safeFolder, publicId: uuid }),
      uploadBufferToCloudinary(thumbBuffer, { folder: safeFolder, publicId: `thumb-${uuid}` }),
    ]);

    return {
      filename: mainFilename,
      originalName: String(originalName || mainFilename).slice(0, 180),
      url: mainUpload.secure_url,
      publicId: mainUpload.public_id,
      thumbnailUrl: thumbUpload.secure_url,
      thumbnailPublicId: thumbUpload.public_id,
      mimeType: 'image/webp',
      sizeBytes: mainResult.info.size,
      width: mainResult.info.width,
      height: mainResult.info.height,
      storage: 'cloudinary',
      folder: safeFolder,
    };
  }

  // Local storage fallback in /server/uploads/<folder>/
  const relMain = path.join(safeFolder, mainFilename);
  const relThumb = path.join(safeFolder, thumbFilename);
  const absMain = resolveSafeUploadPath(relMain);
  const absThumb = resolveSafeUploadPath(relThumb);

  await fs.mkdir(path.dirname(absMain), { recursive: true });
  await Promise.all([fs.writeFile(absMain, mainResult.data), fs.writeFile(absThumb, thumbBuffer)]);

  const publicId = `local/${safeFolder}/${mainFilename}`;
  const thumbnailPublicId = `local/${safeFolder}/${thumbFilename}`;

  return {
    filename: mainFilename,
    originalName: String(originalName || mainFilename).slice(0, 180),
    url: `/uploads/${safeFolder}/${mainFilename}`,
    publicId,
    thumbnailUrl: `/uploads/${safeFolder}/${thumbFilename}`,
    thumbnailPublicId,
    mimeType: 'image/webp',
    sizeBytes: mainResult.info.size,
    width: mainResult.info.width,
    height: mainResult.info.height,
    storage: 'local',
    folder: safeFolder,
  };
};

const deleteStoredImage = async ({ publicId, thumbnailPublicId, storage }) => {
  if (storage === 'cloudinary') {
    if (env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret) {
      await Promise.all([
        publicId ? cloudinary.uploader.destroy(publicId, { resource_type: 'image' }) : null,
        thumbnailPublicId ? cloudinary.uploader.destroy(thumbnailPublicId, { resource_type: 'image' }) : null,
      ]);
    }
    return;
  }

  const removeLocal = async (id) => {
    if (!id || !id.startsWith('local/')) return;
    const rel = id.replace(/^local\//, '');
    const absPath = resolveSafeUploadPath(rel);
    try {
      await fs.unlink(absPath);
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
  };

  await Promise.all([removeLocal(publicId), removeLocal(thumbnailPublicId)]);
};

module.exports = {
  detectRealImageMime,
  processAndStoreImage,
  deleteStoredImage,
  resolveSafeUploadPath,
};
