import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';
import { executeWithSchemaValidationAndRetry, invokeGeminiResilient } from './aiProvider.js';

export const studyPlanSchema = z.object({
  steps: z
    .array(
      z.object({
        title: z.string().min(3).max(120),
        target_level: z.enum(['beginner', 'medium', 'expert']),
        topic_tag: z.string().min(2).max(60),
        summary: z.string().min(15).max(360),
        key_points: z.array(z.string().min(5).max(220)).min(2).max(4),
      })
    )
    .min(3)
    .max(6),
});

export type GeneratedStudyPlan = z.infer<typeof studyPlanSchema>;

const STUDY_PLAN_JSON_SCHEMA = {
  type: 'object',
  required: ['steps'],
  properties: {
    steps: {
      type: 'array',
      items: {
        type: 'object',
        required: ['title', 'target_level', 'topic_tag', 'summary', 'key_points'],
        properties: {
          title: { type: 'string' },
          target_level: { type: 'string', enum: ['beginner', 'medium', 'expert'] },
          topic_tag: { type: 'string' },
          summary: { type: 'string' },
          key_points: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
};

function getGeminiClient(): GoogleGenAI | null {
  const key = env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  return new GoogleGenAI({ apiKey: key });
}

function splitCleanSentences(text: string): string[] {
  return text
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 28 && s.length <= 340);
}

function extractLocalTopicName(block: string, fallbackIdx: number): string {
  const cleanedLines = block
    .split('\n')
    .map((l) => l.replace(/^Lecture\s*\d+\s*[:.-]\s*/i, '').trim())
    .filter(Boolean);

  const firstLine = cleanedLines[0] ?? '';
  if (firstLine.length >= 6 && firstLine.length <= 58 && !firstLine.endsWith('.')) {
    return firstLine;
  }

  // Extract the first meaningful subject/concept phrase from the opening sentence
  const firstSentence = (cleanedLines.join(' ').split(/[.!?]/)[0] ?? '').trim();
  const clauseMatch = firstSentence.match(
    /\b(?:using|such as|including|called|for|of)\s+([A-Za-z0-9-]+\s+[A-Za-z0-9-]+(?:\s+[A-Za-z0-9-]+)?)/i
  );
  const openingPhrase = firstSentence
    .replace(/^(The|A|An|In contrast,|When|Unlike)\s+/i, '')
    .split(/\b(is|are|was|provides|ensures|guarantees|separates|multiplex|require|organizes|keep|secures|frequently)\b/i)[0]
    ?.trim();

  if (openingPhrase && openingPhrase.length >= 6 && openingPhrase.length <= 54) {
    return openingPhrase.charAt(0).toUpperCase() + openingPhrase.slice(1);
  }
  if (clauseMatch?.[1] && clauseMatch[1].length >= 6) {
    return clauseMatch[1].charAt(0).toUpperCase() + clauseMatch[1].slice(1);
  }
  return `Core Topic ${fallbackIdx + 1}`;
}

function buildLocalStudyPlan(courseName: string, combinedText: string): GeneratedStudyPlan {
  // Split into body paragraphs, skipping short standalone file-title header lines
  const rawParagraphs = combinedText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 60);

  // Strip a duplicate heading line if embedded at the start of paragraph 1
  const paragraphs = rawParagraphs.map((p) => {
    const lines = p.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length > 1 && lines[0].length < 80 && !lines[0].endsWith('.')) {
      return lines.slice(1).join(' ');
    }
    return p;
  });

  const levelProgression: Array<'beginner' | 'medium' | 'expert'> = [
    'beginner',
    'beginner',
    'medium',
    'expert',
  ];

  const targetCount = Math.min(4, Math.max(3, paragraphs.length));
  const steps: GeneratedStudyPlan['steps'] = [];

  if (paragraphs.length === 0) {
    return {
      steps: [
        {
          title: `Step 1: What ${courseName} Is About`,
          target_level: 'beginner',
          topic_tag: 'Foundations',
          summary: `Start with the big picture and core vocabulary of ${courseName} before diving into details.`,
          key_points: [
            `Upload your first lecture PDF or notes in ${courseName} to personalize this roadmap.`,
            'Focus on understanding core definitions in your own words.',
          ],
        },
        {
          title: `Step 2: Core Mechanisms & Examples`,
          target_level: 'medium',
          topic_tag: 'Core Mechanisms',
          summary: `Connect the foundational terms to real examples and workflows in ${courseName}.`,
          key_points: [
            'Walk through concrete examples from lectures or labs.',
            'Practice recalling steps without looking at your notes.',
          ],
        },
        {
          title: `Step 3: Self-Testing & Weak-Topic Review`,
          target_level: 'expert',
          topic_tag: 'Exam Readiness',
          summary: `Verify mastery through short quizzes and focus extra time on any topic below 70%.`,
          key_points: [
            'Take a step quiz and review every explanation carefully.',
            'Use Ask AI on the side whenever a concept feels unclear.',
          ],
        },
      ],
    };
  }

  const groupSize = Math.max(1, Math.ceil(paragraphs.length / targetCount));
  for (let i = 0; i < targetCount; i++) {
    const group = paragraphs.slice(i * groupSize, (i + 1) * groupSize);
    if (group.length === 0) break;
    const chunk = group.join('\n\n');
    const sentences = splitCleanSentences(chunk);
    const topic = extractLocalTopicName(chunk, i);
    const level = levelProgression[Math.min(i, levelProgression.length - 1)];

    const summary =
      sentences[0]?.slice(0, 260) ||
      `Understand the core idea behind ${topic} and how it fits into ${courseName}.`;

    const uniquePoints = sentences
      .slice(1, 4)
      .filter((s) => s.toLowerCase() !== topic.toLowerCase())
      .map((s) => (s.length > 175 ? `${s.slice(0, 172)}…` : s));

    const points =
      uniquePoints.length > 0
        ? uniquePoints
        : [
            `Focus on what "${topic}" solves and how it differs from neighboring concepts in ${courseName}.`,
            `Before taking the quiz, restate the main rule of "${topic}" in one simple sentence without looking.`,
          ];

    steps.push({
      title: `${topic}`,
      target_level: level,
      topic_tag: topic.slice(0, 48),
      summary,
      key_points: points,
    });
  }

  return { steps };
}

export async function generateCourseStudyPlan(
  courseName: string,
  materials: Array<{ title: string; authorName: string; extractedText: string }>
): Promise<{ plan: GeneratedStudyPlan; provider: 'gemini' | 'extractive-fallback' }> {
  const combinedText = materials
    .map((m) => `${m.title}\n${m.extractedText}`)
    .join('\n\n')
    .slice(0, 18000);

  const client = getGeminiClient();
  if (!client || combinedText.trim().length < 40) {
    return {
      plan: buildLocalStudyPlan(courseName, combinedText),
      provider: 'extractive-fallback',
    };
  }

  try {
    const { data } = await executeWithSchemaValidationAndRetry(
      studyPlanSchema,
      async (repairHint) => {
        const prompt = [
          `You are a calm, supportive study coach. Break down the subject "${courseName}" into 4 small, step-by-step learning milestones based ONLY on the teacher's notes below.`,
          'Order the steps from beginner foundations -> medium core concepts -> expert application so a student is not overwhelmed.',
          'For each step return ONLY valid JSON matching { "steps": [{ "title", "target_level", "topic_tag", "summary", "key_points" }] }.',
          'For each step: title (short & clear), target_level (beginner|medium|expert), topic_tag (2-4 words), summary (1-2 clear, simple sentences), key_points (2-3 bite-sized shortcuts or exam differentiation points).',
          repairHint ? `Fix previous JSON validation error: ${repairHint}` : '',
          '--- TEACHER NOTES ---',
          combinedText,
        ]
          .filter(Boolean)
          .join('\n\n');

        return invokeGeminiResilient(client, prompt, STUDY_PLAN_JSON_SCHEMA);
      },
      1
    );

    return { plan: data, provider: 'gemini' };
  } catch (err) {
    console.warn('[StudyPlan] Falling back to local planner:', err instanceof Error ? err.message : err);
    return {
      plan: buildLocalStudyPlan(courseName, combinedText),
      provider: 'extractive-fallback',
    };
  }
}

export interface TutorAnswer {
  reply: string;
  citations: Array<{ materialTitle: string; authorName: string }>;
  provider: 'gemini' | 'extractive-fallback';
}

const STOP = new Set([
  'what', 'how', 'why', 'when', 'where', 'this', 'that', 'with', 'from', 'about', 'explain',
  'tell', 'give', 'more', 'into', 'does', 'mean', 'could', 'would', 'should', 'please', 'help',
  'understand', 'simply', 'simple', 'example', 'step', 'study', 'notes', 'have', 'been',
]);

function answerLocallyFromMaterials(
  courseName: string,
  question: string,
  materials: Array<{ title: string; authorName: string; extractedText: string }>,
  currentSteps: Array<{ title: string; summary: string; keyPoints: string[]; targetLevel: string; isCompleted: boolean }>
): TutorAnswer {
  const qLower = question.toLowerCase();
  const qTerms = (qLower.match(/\b[a-z0-9]{3,}\b/g) ?? []).filter((w) => !STOP.has(w));

  // If asking what to focus on next
  if (/(what.*focus|next step|where.*start|study plan|how.*start)/i.test(qLower) && currentSteps.length > 0) {
    const nextStep = currentSteps.find((s) => !s.isCompleted) ?? currentSteps[0];
    return {
      reply: [
        `Start with **${nextStep.title}** (${nextStep.targetLevel} level).`,
        '',
        nextStep.summary,
        '',
        'Focus on these small points first:',
        ...nextStep.keyPoints.map((kp) => `• ${kp}`),
        '',
        'Once you feel comfortable, click **Practice Quiz** on that step to check your understanding.',
      ].join('\n'),
      citations: materials.slice(0, 1).map((m) => ({ materialTitle: m.title, authorName: m.authorName })),
      provider: 'extractive-fallback',
    };
  }

  if (materials.length === 0) {
    return {
      reply: `You haven't uploaded any notes for **${courseName}** yet. Upload a PDF or paste your teacher's notes in the **Materials** tab, and I can break down every concept step by step for you.`,
      citations: [],
      provider: 'extractive-fallback',
    };
  }

  // Score sentences across all course materials against the student's question
  const scored: Array<{ sentence: string; score: number; materialTitle: string; authorName: string }> = [];
  for (const m of materials) {
    for (const s of splitCleanSentences(m.extractedText)) {
      const sLower = s.toLowerCase();
      let score = 0;
      for (const term of qTerms) {
        if (sLower.includes(term)) score += 2;
      }
      if (qTerms.length === 0) score = 1;
      if (score > 0) {
        scored.push({ sentence: s, score, materialTitle: m.title, authorName: m.authorName });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 3);

  if (top.length === 0) {
    const fallbackSentences = splitCleanSentences(materials[0].extractedText).slice(0, 2);
    return {
      reply: [
        `I didn't find that exact term in your uploaded **${courseName}** notes yet, so here is the closest related overview from **${materials[0].title}**:`,
        '',
        ...fallbackSentences.map((s) => `• ${s}`),
        '',
        'Try asking about one of the concepts in your Study Plan steps, or upload additional notes for this topic.',
      ].join('\n'),
      citations: [{ materialTitle: materials[0].title, authorName: materials[0].authorName }],
      provider: 'extractive-fallback',
    };
  }

  const uniqueCites = new Map<string, { materialTitle: string; authorName: string }>();
  for (const t of top) {
    uniqueCites.set(t.materialTitle, { materialTitle: t.materialTitle, authorName: t.authorName });
  }

  const wantsSimple = /(simple|simply|beginner|easy|eli5)/i.test(qLower);
  const wantsExample = /(example|practice|apply|scenario)/i.test(qLower);

  const lines = [
    wantsSimple
      ? `Here is the simple breakdown from your **${courseName}** notes:`
      : `Based on your **${courseName}** course notes:`,
    '',
    ...top.map((t, idx) => `${idx + 1}. ${t.sentence}`),
  ];

  if (wantsExample) {
    lines.push(
      '',
      'To practice this actively: cover the notes above, explain how these steps connect in your own words, then take the step quiz in your **Study Plan** tab.'
    );
  } else {
    lines.push(
      '',
      'Want to go deeper? Ask me for a simpler explanation, a concrete example, or take the step quiz to test yourself.'
    );
  }

  return {
    reply: lines.join('\n'),
    citations: [...uniqueCites.values()],
    provider: 'extractive-fallback',
  };
}

export async function answerTutorQuestion(
  courseName: string,
  question: string,
  materials: Array<{ title: string; authorName: string; extractedText: string }>,
  recentHistory: Array<{ role: 'user' | 'assistant'; content: string }>,
  currentSteps: Array<{ title: string; summary: string; keyPoints: string[]; targetLevel: string; isCompleted: boolean }>
): Promise<TutorAnswer> {
  const client = getGeminiClient();
  if (!client) {
    return answerLocallyFromMaterials(courseName, question, materials, currentSteps);
  }

  const notesContext = materials
    .map((m) => `### ${m.title} (Author: ${m.authorName})\n${m.extractedText.slice(0, 6000)}`)
    .join('\n\n')
    .slice(0, 18000);

  const historyText = recentHistory
    .slice(-6)
    .map((h) => `${h.role === 'user' ? 'Student' : 'Tutor'}: ${h.content}`)
    .join('\n');

  const prompt = [
    `You are a friendly, clear study tutor helping a student learn "${courseName}" step by step.`,
    'Answer concisely in plain, easy-to-understand language grounded in the teacher notes below. Break complex ideas into small steps when helpful.',
    notesContext ? `--- TEACHER NOTES ---\n${notesContext}` : 'No notes uploaded yet.',
    historyText ? `--- RECENT CHAT ---\n${historyText}` : '',
    `Student question: ${question}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const reply = await invokeGeminiResilient(client, prompt);
    return {
      reply: reply || 'Please try rephrasing your question.',
      citations: materials.slice(0, 2).map((m) => ({ materialTitle: m.title, authorName: m.authorName })),
      provider: 'gemini',
    };
  } catch (err) {
    console.warn('[Tutor] Falling back to local tutor:', err instanceof Error ? err.message : err);
    return answerLocallyFromMaterials(courseName, question, materials, currentSteps);
  }
}
