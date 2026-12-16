import multer from 'multer';
import { env } from '../config/env.js';

const maxBytes = env.MAX_UPLOAD_MB * 1024 * 1024;

export const uploadMaterial = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxBytes,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const allowedMime = [
      'application/pdf',
      'text/plain',
      'text/markdown',
      'application/octet-stream',
    ];
    const ext = file.originalname.toLowerCase();
    const validExt = ext.endsWith('.pdf') || ext.endsWith('.txt') || ext.endsWith('.md');

    if (validExt && (allowedMime.includes(file.mimetype) || file.mimetype.startsWith('text/'))) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF (.pdf), plain text (.txt), and Markdown (.md) files are supported.'));
    }
  },
});
