import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';
import { MAX_AVATAR_BYTES } from '../config/avatars.js';

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

// Memory storage: the file goes straight from the request to Supabase Storage, never to local disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_RESUME_BYTES, files: 1 },
  fileFilter: (_req, file, cb) =>
    file.mimetype === 'application/pdf' ? cb(null, true) : cb(new ApiError(415, 'Only PDF files are supported.')),
});

export const uploadResume = (req, res, next) =>
  upload.single('file')(req, res, (err) => {
    if (err) return next(err);
    if (!req.file) return next(new ApiError(400, 'Attach a PDF in the "file" field.'));
    // The MIME type comes from the client, so also check the PDF magic bytes.
    if (req.file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
      return next(new ApiError(415, 'That file does not look like a valid PDF.'));
    }
    next();
  });

// ── Profile pictures ─────────────────────────────────────────────────────────
// The client already crops and shrinks the photo to 256×256, so real uploads are a few KB. The server still checks
// size and type itself, and looks at the file's first bytes, because the MIME type is whatever the browser claims.
const IMAGE_SIGNATURES = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
};

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES, files: 1 },
  fileFilter: (_req, file, cb) =>
    IMAGE_SIGNATURES[file.mimetype] ? cb(null, true) : cb(new ApiError(415, 'Use a JPG, PNG or WebP image.')),
});

export const uploadAvatarImage = (req, res, next) =>
  imageUpload.single('file')(req, res, (err) => {
    if (err?.code === 'LIMIT_FILE_SIZE') return next(new ApiError(413, 'That picture is larger than 2 MB.'));
    if (err) return next(err);
    if (!req.file) return next(new ApiError(400, 'Attach an image in the "file" field.'));
    if (!IMAGE_SIGNATURES[req.file.mimetype](req.file.buffer)) return next(new ApiError(415, 'That file does not look like a valid image.'));
    next();
  });
