import { describe, expect, it } from 'vitest';
import { chunkText } from '../src/services/chunker.js';

describe('chunkText', () => {
  it('returns empty array for blank input', () => {
    expect(chunkText('   \n\n  ')).toEqual([]);
  });

  it('keeps short texts in a single chunk', () => {
    const text = 'PostgreSQL uses B-Tree indexes by default for fast lookups.';
    const chunks = chunkText(text, { maxChars: 1000, overlapChars: 100 });
    expect(chunks).toHaveLength(1);
    expect(chunks[0].text).toBe(text);
    expect(chunks[0].index).toBe(0);
  });

  it('splits multi-paragraph documents into overlapping chunks within maxChars', () => {
    const para =
      'Database normalization eliminates transitive dependencies and update anomalies while preserving lossless joins across relational tables. ';
    const longDoc = Array.from({ length: 12 }, (_, i) => `Section ${i + 1}.\n${para.repeat(4)}`).join('\n\n');

    const chunks = chunkText(longDoc, { maxChars: 1200, overlapChars: 180 });
    expect(chunks.length).toBeGreaterThan(3);
    for (const chunk of chunks) {
      expect(chunk.charCount).toBeLessThanOrEqual(1200);
      expect(chunk.wordCount).toBeGreaterThan(10);
    }
  });
});
