export interface TextChunk {
  index: number;
  text: string;
  charCount: number;
  wordCount: number;
}

export interface ChunkOptions {
  maxChars?: number;
  overlapChars?: number;
}

const DEFAULT_MAX_CHARS = 6000;
const DEFAULT_OVERLAP_CHARS = 400;

/**
 * Splits long extracted study material into overlapping semantic chunks.
 * Prefers paragraph boundaries, then sentence boundaries, falling back to
 * word boundaries only when a single sentence exceeds maxChars.
 */
export function chunkText(input: string, options: ChunkOptions = {}): TextChunk[] {
  const maxChars = Math.max(500, options.maxChars ?? DEFAULT_MAX_CHARS);
  const overlapChars = Math.min(Math.floor(maxChars * 0.25), Math.max(0, options.overlapChars ?? DEFAULT_OVERLAP_CHARS));

  const normalized = input.trim();
  if (!normalized) {
    return [];
  }

  if (normalized.length <= maxChars) {
    return [
      {
        index: 0,
        text: normalized,
        charCount: normalized.length,
        wordCount: normalized.split(/\s+/).filter(Boolean).length,
      },
    ];
  }

  // Split into paragraphs first, then break oversized paragraphs by sentence
  const paragraphs = normalized.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const units: string[] = [];

  for (const para of paragraphs) {
    if (para.length <= maxChars) {
      units.push(para);
    } else {
      const sentences = para.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [para];
      for (const s of sentences) {
        const trimmed = s.trim();
        if (!trimmed) continue;
        if (trimmed.length <= maxChars) {
          units.push(trimmed);
        } else {
          // Hard split very long unbroken text on whitespace
          let cursor = 0;
          while (cursor < trimmed.length) {
            let end = Math.min(cursor + maxChars, trimmed.length);
            if (end < trimmed.length) {
              const lastSpace = trimmed.lastIndexOf(' ', end);
              if (lastSpace > cursor + Math.floor(maxChars * 0.5)) {
                end = lastSpace;
              }
            }
            units.push(trimmed.slice(cursor, end).trim());
            cursor = end;
          }
        }
      }
    }
  }

  const chunks: TextChunk[] = [];
  let buffer = '';

  const flushBuffer = () => {
    const trimmed = buffer.trim();
    if (!trimmed) return;
    chunks.push({
      index: chunks.length,
      text: trimmed,
      charCount: trimmed.length,
      wordCount: trimmed.split(/\s+/).filter(Boolean).length,
    });
  };

  for (const unit of units) {
    const candidate = buffer ? `${buffer}\n\n${unit}` : unit;
    if (candidate.length <= maxChars) {
      buffer = candidate;
    } else {
      flushBuffer();
      if (overlapChars > 0 && buffer.length > 0) {
        const tail = buffer.slice(-overlapChars);
        const sentenceBreak = tail.search(/[.!?]\s+/);
        const cleanOverlap = sentenceBreak >= 0 ? tail.slice(sentenceBreak + 2).trim() : tail.trim();
        buffer = cleanOverlap && cleanOverlap.length + unit.length + 2 <= maxChars
          ? `${cleanOverlap}\n\n${unit}`
          : unit;
      } else {
        buffer = unit;
      }
    }
  }

  flushBuffer();
  return chunks;
}
