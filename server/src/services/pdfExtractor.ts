import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export interface ExtractedDocument {
  text: string;
  pageCount: number;
  wordCount: number;
  extractionMs: number;
}

/**
 * Normalizes whitespace, removes null bytes and control characters,
 * and preserves paragraph boundaries for reliable downstream chunking.
 */
export function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function countWords(text: string): number {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  return tokens.length;
}

/**
 * Extracts readable text from an uploaded PDF, TXT, or Markdown buffer.
 * Verifies PDF magic bytes (%PDF-) before invoking pdf-parse so spoofed
 * files fail gracefully with an informative message.
 */
export async function extractDocumentText(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<ExtractedDocument> {
  const start = performance.now();
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.pdf') || mimeType === 'application/pdf') {
    const header = buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      throw new Error('The uploaded file does not appear to be a valid PDF document (invalid %PDF header).');
    }

    // Load pdf-parse internal implementation directly to avoid its legacy test-file side effect
    const pdfParse = require('pdf-parse/lib/pdf-parse.js') as (
      dataBuffer: Buffer
    ) => Promise<{ text: string; numpages: number }>;

    const parsed = await pdfParse(buffer);
    const cleaned = cleanExtractedText(parsed.text || '');

    if (cleaned.length < 30) {
      throw new Error(
        'No readable text could be extracted from this PDF. It may be a scanned image without an embedded text layer.'
      );
    }

    return {
      text: cleaned,
      pageCount: Math.max(1, parsed.numpages || 1),
      wordCount: countWords(cleaned),
      extractionMs: Math.round((performance.now() - start) * 100) / 100,
    };
  }

  // Plain text / Markdown fallback
  const decoded = cleanExtractedText(buffer.toString('utf-8'));
  if (decoded.length < 30) {
    throw new Error('Uploaded document contains too little text (minimum 30 characters required).');
  }

  const estimatedPages = Math.max(1, Math.ceil(countWords(decoded) / 350));
  return {
    text: decoded,
    pageCount: estimatedPages,
    wordCount: countWords(decoded),
    extractionMs: Math.round((performance.now() - start) * 100) / 100,
  };
}
