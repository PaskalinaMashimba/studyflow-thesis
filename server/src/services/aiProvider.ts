import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';
import { chunkText } from './chunker.js';

// ---------- Strict Zod Output Schemas (Slide 15: Step 5 Parse & Validate JSON) ----------

export const summaryOutputSchema = z.object({
  title: z.string().min(3),
  overview: z.string().min(20),
  key_concepts: z
    .array(
      z.object({
        term: z.string().min(1),
        definition: z.string().min(5),
      })
    )
    .min(2)
    .max(12),
  sections: z
    .array(
      z.object({
        heading: z.string().min(2),
        bullets: z.array(z.string().min(5)).min(1).max(6),
      })
    )
    .min(1)
    .max(8),
  study_tips: z.array(z.string().min(5)).min(1).max(6),
});

export type StructuredSummaryOutput = z.infer<typeof summaryOutputSchema>;

export const quizQuestionOutputSchema = z
  .object({
    topic: z.string().min(2).max(80),
    prompt: z.string().min(10),
    options: z.array(z.string().min(1)).length(4),
    correct_index: z.number().int().min(0).max(3),
    explanation: z.string().min(10),
  });

export const quizOutputSchema = z.object({
  title: z.string().min(3),
  difficulty: z.enum(['beginner', 'medium', 'expert']),
  questions: z.array(quizQuestionOutputSchema).min(3).max(20),
});

export type StructuredQuizOutput = z.infer<typeof quizOutputSchema>;

export interface GenerationMetadata {
  provider: 'gemini' | 'extractive-fallback';
  modelName: string;
  chunkCount: number;
  retryCount: number;
  processingMs: number;
}

// ---------- JSON Parsing & Repair Helper (exported for experimental evaluation!) ----------

export function extractJsonFromModelText(raw: string): unknown {
  const trimmed = raw.trim();
  // Strip optional markdown fences like ```json ... ```
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    // Attempt to locate outermost JSON object braces
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Response does not contain a valid JSON object.');
  }
}

/**
 * Executes a model call with strict Zod validation and up to one automatic retry
 * carrying the exact validation error back to the model (Slide 15 Mitigation).
 */
export async function executeWithSchemaValidationAndRetry<T>(
  schema: z.ZodType<T>,
  invokeModel: (repairHint?: string) => Promise<string>,
  maxRetries = 1
): Promise<{ data: T; retryCount: number }> {
  let lastError = 'Unknown validation error';

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const rawText = await invokeModel(attempt === 0 ? undefined : lastError);
    try {
      const parsed = extractJsonFromModelText(rawText);
      const validated = schema.parse(parsed);
      return { data: validated, retryCount: attempt };
    } catch (err) {
      if (err instanceof z.ZodError) {
        lastError = `Schema validation errors: ${err.errors
          .map((e) => `${e.path.join('.')}: ${e.message}`)
          .join('; ')}`;
      } else if (err instanceof Error) {
        lastError = `JSON parse error: ${err.message}`;
      }
    }
  }

  throw new Error(`AI output failed JSON validation after ${maxRetries + 1} attempts. Last error: ${lastError}`);
}

// ---------- JSON Schema definitions for Gemini Structured Output ----------

const SUMMARY_JSON_SCHEMA = {
  type: 'object',
  required: ['title', 'overview', 'key_concepts', 'sections', 'study_tips'],
  properties: {
    title: { type: 'string' },
    overview: { type: 'string' },
    key_concepts: {
      type: 'array',
      items: {
        type: 'object',
        required: ['term', 'definition'],
        properties: {
          term: { type: 'string' },
          definition: { type: 'string' },
        },
      },
    },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        required: ['heading', 'bullets'],
        properties: {
          heading: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
        },
      },
    },
    study_tips: { type: 'array', items: { type: 'string' } },
  },
};

const QUIZ_JSON_SCHEMA = {
  type: 'object',
  required: ['title', 'difficulty', 'questions'],
  properties: {
    title: { type: 'string' },
    difficulty: { type: 'string', enum: ['beginner', 'medium', 'expert'] },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        required: ['topic', 'prompt', 'options', 'correct_index', 'explanation'],
        properties: {
          topic: { type: 'string' },
          prompt: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          correct_index: { type: 'integer' },
          explanation: { type: 'string' },
        },
      },
    },
  },
};

// ---------- Local Deterministic Academic NLP Fallback Engine ----------
// Runs seamlessly when GEMINI_API_KEY is not configured or for offline reproducible benchmarks.

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'are', 'was', 'were', 'have', 'has',
  'been', 'will', 'would', 'could', 'should', 'into', 'than', 'then', 'when', 'where', 'which',
  'while', 'what', 'their', 'there', 'these', 'those', 'about', 'after', 'before', 'between',
  'through', 'during', 'under', 'over', 'such', 'each', 'other', 'some', 'more', 'most', 'only',
  'very', 'also', 'can', 'may', 'not', 'but', 'all', 'any', 'both', 'because', 'using', 'used',
  'use', 'one', 'two', 'three', 'many', 'much', 'however', 'therefore', 'thus', 'often', 'called',
]);

function splitSentences(text: string): string[] {
  return text
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 35 && s.length <= 360 && /[a-zA-Z]/.test(s));
}

function tokenizeKeywords(text: string): string[] {
  return (text.toLowerCase().match(/\b[a-z][a-z0-9-]{3,}\b/g) ?? []).filter(
    (w) => !STOP_WORDS.has(w)
  );
}

function scoreSentencesByTermFrequency(sentences: string[]): Array<{ sentence: string; score: number; index: number }> {
  const freq = new Map<string, number>();
  for (const s of sentences) {
    for (const w of tokenizeKeywords(s)) {
      freq.set(w, (freq.get(w) ?? 0) + 1);
    }
  }

  return sentences.map((sentence, index) => {
    const words = tokenizeKeywords(sentence);
    const tfScore = words.reduce((acc, w) => acc + (freq.get(w) ?? 0), 0) / Math.max(1, words.length);
    const definitionBonus = /\b(is defined as|refers to|means|consists of|enables|ensures|provides|represents)\b/i.test(sentence)
      ? 1.35
      : 1;
    const positionBonus = index < 3 ? 1.15 : 1;
    return { sentence, score: tfScore * definitionBonus * positionBonus, index };
  });
}

function generateLocalSummary(materialTitle: string, fullText: string): StructuredSummaryOutput {
  const sentences = splitSentences(fullText);
  const scored = scoreSentencesByTermFrequency(sentences);
  const topScored = [...scored].sort((a, b) => b.score - a.score);

  const overviewSentences = topScored
    .slice(0, 3)
    .sort((a, b) => a.index - b.index)
    .map((x) => x.sentence);

  const overview =
    overviewSentences.join(' ') ||
    `Structured study overview extracted from "${materialTitle}" highlighting the main definitions, core mechanisms, and revision points.`;

  // Extract key concepts using term-definition patterns or top TF keywords
  const freq = new Map<string, number>();
  for (const w of tokenizeKeywords(fullText)) {
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  const topTerms = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([term]) => term);

  const key_concepts: Array<{ term: string; definition: string }> = [];
  const usedSentences = new Set<string>();

  for (const term of topTerms) {
    if (key_concepts.length >= 6) break;
    const matching = topScored.find(
      (item) =>
        !usedSentences.has(item.sentence) &&
        new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(item.sentence)
    );
    if (matching) {
      usedSentences.add(matching.sentence);
      const label = term.charAt(0).toUpperCase() + term.slice(1);
      key_concepts.push({
        term: label,
        definition: matching.sentence,
      });
    }
  }

  while (key_concepts.length < 3) {
    const idx = key_concepts.length;
    key_concepts.push({
      term: `Core Topic ${idx + 1}`,
      definition: sentences[idx] ?? `Key concept covered in ${materialTitle}.`,
    });
  }

  // Group paragraphs/chunks into logical revision sections
  const paragraphs = fullText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 40);

  const sections: Array<{ heading: string; bullets: string[] }> = [];
  const maxSections = Math.min(4, Math.max(2, Math.ceil(paragraphs.length / 2)));
  const perSection = Math.max(1, Math.ceil(paragraphs.length / maxSections));

  for (let i = 0; i < maxSections; i++) {
    const slice = paragraphs.slice(i * perSection, (i + 1) * perSection);
    if (slice.length === 0) break;
    const combined = slice.join('\n\n');
    const secSentences = splitSentences(combined);
    const secScored = scoreSentencesByTermFrequency(secSentences)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .sort((a, b) => a.index - b.index)
      .map((x) => x.sentence);

    const firstLine = slice[0].split('\n')[0].trim();
    const headingCandidate =
      firstLine.length >= 4 && firstLine.length <= 72 && !firstLine.endsWith('.')
        ? firstLine
        : `Section ${i + 1}: ${key_concepts[i % key_concepts.length].term} & Applications`;

    sections.push({
      heading: headingCandidate,
      bullets: secScored.length > 0 ? secScored : [slice[0].slice(0, 220)],
    });
  }

  const study_tips = [
    `Review the ${key_concepts.length} key concepts above and restate each definition in your own words without looking at the source notes.`,
    `Pay particular attention to how ${key_concepts[0].term} relates to ${key_concepts[1]?.term ?? 'the core architecture'} in practice.`,
    'Take a self-test quiz after reading this summary, then revisit any flagged weak topics in the original lecture material.',
  ];

  return {
    title: `Study Summary: ${materialTitle}`,
    overview,
    key_concepts,
    sections,
    study_tips,
  };
}

function generateLocalQuiz(
  materialTitle: string,
  fullText: string,
  questionCount: number,
  difficulty: 'beginner' | 'medium' | 'expert'
): StructuredQuizOutput {
  const sentences = splitSentences(fullText);
  const scored = scoreSentencesByTermFrequency(sentences).sort((a, b) => b.score - a.score);

  const freq = new Map<string, number>();
  for (const w of tokenizeKeywords(fullText)) {
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  const rankedTerms = [...freq.entries()]
    .filter(([w]) => w.length >= 5)
    .sort((a, b) => b[1] - a[1])
    .map(([w]) => w);

  const distractorPool = [
    ...rankedTerms.slice(0, 25).map((t) => t.charAt(0).toUpperCase() + t.slice(1)),
    'Serialization',
    'Encapsulation',
    'Synchronization',
    'Virtualization',
    'Normalization',
    'Optimization',
    'Authentication',
    'Replication',
  ];

  const desired = Math.min(Math.max(3, questionCount), 15);
  const questions: StructuredQuizOutput['questions'] = [];
  const usedSentences = new Set<string>();

  for (const item of scored) {
    if (questions.length >= desired) break;
    if (usedSentences.has(item.sentence)) continue;

    const wordsInSentence = tokenizeKeywords(item.sentence).filter((w) => w.length >= 5);
    const targetWord = wordsInSentence.find((w) => rankedTerms.includes(w)) ?? wordsInSentence[0];
    if (!targetWord) continue;

    const targetDisplay = targetWord.charAt(0).toUpperCase() + targetWord.slice(1);
    const blanked = item.sentence.replace(
      new RegExp(`\\b${targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'),
      '________'
    );
    if (!blanked.includes('________')) continue;

    const distractors = distractorPool
      .filter((d) => d.toLowerCase() !== targetWord.toLowerCase())
      .slice(questions.length % 5, (questions.length % 5) + 3);

    while (distractors.length < 3) {
      distractors.push(`Concept ${distractors.length + 1}`);
    }

    const correctIdx = questions.length % 4;
    const options = [...distractors];
    options.splice(correctIdx, 0, targetDisplay);

    const topicCandidate =
      wordsInSentence.find((w) => w !== targetWord && rankedTerms.includes(w)) ?? targetWord;
    const topic = topicCandidate.charAt(0).toUpperCase() + topicCandidate.slice(1);

    questions.push({
      topic,
      prompt: `According to "${materialTitle}", which concept best completes the following statement?\n"${blanked}"`,
      options,
      correct_index: correctIdx,
      explanation: `The source material states: "${item.sentence}"`,
    });
    usedSentences.add(item.sentence);
  }

  // Ensure at least 3 questions even on very short texts
  while (questions.length < Math.min(3, desired)) {
    const idx = questions.length;
    const sampleSentence = sentences[idx % Math.max(1, sentences.length)] ?? fullText.slice(0, 140);
    questions.push({
      topic: 'Core Concepts',
      prompt: `Which statement accurately reflects the lecture material "${materialTitle}"? (Item ${idx + 1})`,
      options: [
        sampleSentence.slice(0, 110),
        'The material explicitly recommends ignoring structured evaluation and revision.',
        'None of the described mechanisms apply to modern computing systems.',
        'The source states that all processes operate without constraints or trade-offs.',
      ],
      correct_index: 0,
      explanation: `Directly supported by the uploaded text: "${sampleSentence}"`,
    });
  }

  return {
    title: `${materialTitle} — Self-Check Quiz`,
    difficulty,
    questions,
  };
}

// ---------- Gemini API Integration (@google/genai Interactions API) ----------

function getGeminiClient(): GoogleGenAI | null {
  const key = env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  return new GoogleGenAI({ apiKey: key });
}

export async function invokeGeminiResilient(
  client: GoogleGenAI,
  prompt: string,
  jsonSchema?: Record<string, unknown>
): Promise<string> {
  const primaryModel = env.GEMINI_MODEL || 'gemini-4-hydrogen';
  const fallbackModel = 'gemini-3.5-flash-lite';

  // 1. Primary: Modern Interactions API on gemini-4-hydrogen
  try {
    const interaction = await client.interactions.create({
      model: primaryModel,
      input: prompt,
      ...(jsonSchema
        ? {
            response_format: {
              type: 'text' as const,
              mime_type: 'application/json',
              schema: jsonSchema,
            },
          }
        : {}),
    });
    const text = interaction.output_text;
    if (text) return text;
  } catch (err) {
    console.warn(`[Gemini] ${primaryModel} interactions failed, retrying fallback:`, err instanceof Error ? err.message : err);
  }

  // 2. Secondary: Fast free-tier Interactions API fallback (gemini-3.5-flash-lite)
  try {
    const interaction = await client.interactions.create({
      model: fallbackModel,
      input: prompt,
      ...(jsonSchema
        ? {
            response_format: {
              type: 'text' as const,
              mime_type: 'application/json',
              schema: jsonSchema,
            },
          }
        : {}),
    });
    const text = interaction.output_text;
    if (text) return text;
  } catch (err) {
    console.warn(`[Gemini] ${fallbackModel} interactions failed, trying generateContent:`, err instanceof Error ? err.message : err);
  }

  // 3. Tertiary: Direct generateContent endpoint on primary model (handles temporary Interactions 503 spikes)
  const genRes = await client.models.generateContent({
    model: primaryModel,
    contents: prompt,
    ...(jsonSchema
      ? {
          config: {
            responseMimeType: 'application/json',
          },
        }
      : {}),
  });
  const text = genRes.text;
  if (!text) {
    throw new Error('Gemini API returned an empty text output.');
  }
  return text;
}

async function callGeminiStructured(
  client: GoogleGenAI,
  prompt: string,
  jsonSchema: Record<string, unknown>
): Promise<string> {
  return invokeGeminiResilient(client, prompt, jsonSchema);
}

export async function generateStructuredSummary(
  materialTitle: string,
  extractedText: string,
  options: { onProgress?: (stage: 'chunking' | 'generating' | 'validating', pct: number) => void } = {}
): Promise<{ summary: StructuredSummaryOutput; meta: GenerationMetadata }> {
  const start = performance.now();
  options.onProgress?.('chunking', 20);
  const chunks = chunkText(extractedText, { maxChars: 6500, overlapChars: 350 });

  const client = getGeminiClient();
  if (!client) {
    options.onProgress?.('generating', 60);
    const localSummary = generateLocalSummary(materialTitle, extractedText);
    options.onProgress?.('validating', 90);
    const validated = summaryOutputSchema.parse(localSummary);
    return {
      summary: validated,
      meta: {
        provider: 'extractive-fallback',
        modelName: 'local-tfidf-academic-v1',
        chunkCount: Math.max(1, chunks.length),
        retryCount: 0,
        processingMs: Math.round(performance.now() - start),
      },
    };
  }

  options.onProgress?.('generating', 45);
  let totalRetries = 0;

  // Map-reduce strategy for multi-chunk long documents (Slide 15: Chunking, then merge results)
  let sourceForFinalPrompt = chunks[0]?.text ?? extractedText;

  if (chunks.length > 1) {
    const partialDigests: string[] = [];
    const maxChunksToProcess = Math.min(chunks.length, 8);
    for (let i = 0; i < maxChunksToProcess; i++) {
      const digestInteraction = await client.interactions.create({
        model: env.GEMINI_MODEL || 'gemini-4-hydrogen',
        input: `You are an academic study assistant. Extract the key definitions, theorems, formulas, and facts from chunk ${i + 1} of ${maxChunksToProcess} of "${materialTitle}" in concise bullet points:\n\n${chunks[i].text}`,
      });
      if (digestInteraction.output_text) {
        partialDigests.push(`--- Section ${i + 1} ---\n${digestInteraction.output_text}`);
      }
      options.onProgress?.('generating', 45 + Math.round(((i + 1) / maxChunksToProcess) * 30));
    }
    sourceForFinalPrompt = partialDigests.join('\n\n');
  }

  options.onProgress?.('validating', 82);
  const { data, retryCount } = await executeWithSchemaValidationAndRetry(
    summaryOutputSchema,
    async (repairHint) => {
      const prompt = [
        `Create a structured university study summary for the lecture material titled "${materialTitle}".`,
        'Return ONLY valid JSON matching the required schema.',
        'Include an accurate overview (2-4 sentences), 4-8 key_concepts (term + clear definition), 2-5 structured sections with concise study bullets, and 3 actionable study_tips.',
        repairHint ? `IMPORTANT: Your previous response failed validation (${repairHint}). Fix all issues strictly.` : '',
        '--- MATERIAL CONTENT ---',
        sourceForFinalPrompt,
      ]
        .filter(Boolean)
        .join('\n\n');
      return callGeminiStructured(client, prompt, SUMMARY_JSON_SCHEMA);
    },
    1
  );
  totalRetries += retryCount;

  return {
    summary: data,
    meta: {
      provider: 'gemini',
      modelName: env.GEMINI_MODEL || 'gemini-4-hydrogen',
      chunkCount: Math.max(1, chunks.length),
      retryCount: totalRetries,
      processingMs: Math.round(performance.now() - start),
    },
  };
}

export async function generateQuizFromMaterial(
  materialTitle: string,
  extractedText: string,
  questionCount: number,
  difficulty: 'beginner' | 'medium' | 'expert',
  options: { onProgress?: (stage: 'chunking' | 'generating' | 'validating', pct: number) => void } = {}
): Promise<{ quiz: StructuredQuizOutput; meta: GenerationMetadata }> {
  const start = performance.now();
  const safeCount = Math.min(15, Math.max(3, questionCount));
  options.onProgress?.('chunking', 20);
  const chunks = chunkText(extractedText, { maxChars: 6500, overlapChars: 350 });

  const client = getGeminiClient();
  if (!client) {
    options.onProgress?.('generating', 60);
    const localQuiz = generateLocalQuiz(materialTitle, extractedText, safeCount, difficulty);
    options.onProgress?.('validating', 90);
    const validated = quizOutputSchema.parse(localQuiz);
    return {
      quiz: validated,
      meta: {
        provider: 'extractive-fallback',
        modelName: 'local-cloze-mcq-v1',
        chunkCount: Math.max(1, chunks.length),
        retryCount: 0,
        processingMs: Math.round(performance.now() - start),
      },
    };
  }

  options.onProgress?.('generating', 50);
  // Sample evenly across chunks so long documents are covered end-to-end
  const selectedText =
    chunks.length <= 2
      ? chunks.map((c) => c.text).join('\n\n')
      : [chunks[0], chunks[Math.floor(chunks.length / 2)], chunks[chunks.length - 1]]
          .map((c, idx) => `--- Excerpt ${idx + 1} ---\n${c.text}`)
          .join('\n\n');

  options.onProgress?.('validating', 80);
  const { data, retryCount } = await executeWithSchemaValidationAndRetry(
    quizOutputSchema,
    async (repairHint) => {
      const prompt = [
        `Generate a ${difficulty}-level university self-assessment multiple-choice quiz with exactly ${safeCount} questions based ONLY on the material "${materialTitle}".`,
        'Each question MUST have:',
        '- topic: a short 2-4 word subtopic label (used for weak-topic tracking)',
        '- prompt: clear, unambiguous question',
        '- options: array of exactly 4 plausible answer strings',
        '- correct_index: integer 0..3 pointing to the single correct option',
        '- explanation: concise rationale pointing back to the concept in the material',
        'Return ONLY valid JSON matching the schema.',
        repairHint ? `IMPORTANT: Your previous response failed validation (${repairHint}). Fix all issues strictly.` : '',
        '--- MATERIAL CONTENT ---',
        selectedText,
      ]
        .filter(Boolean)
        .join('\n\n');
      return callGeminiStructured(client, prompt, QUIZ_JSON_SCHEMA);
    },
    1
  );

  return {
    quiz: data,
    meta: {
      provider: 'gemini',
      modelName: env.GEMINI_MODEL || 'gemini-4-hydrogen',
      chunkCount: Math.max(1, chunks.length),
      retryCount,
      processingMs: Math.round(performance.now() - start),
    },
  };
}
