import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { generateQuizFromMaterial, generateStructuredSummary } from '../services/aiProvider.js';
import { completeAiJob, createAiJob, failAiJob, updateAiJobProgress } from '../services/jobTracker.js';

export const aiRouter = Router();
aiRouter.use(requireAuth);

const generateSummarySchema = z.object({
  materialId: z.coerce.number().int().positive(),
  async: z.boolean().optional().default(false),
});

const generateQuizSchema = z.object({
  materialId: z.coerce.number().int().positive(),
  questionCount: z.coerce.number().int().min(3).max(15).optional().default(6),
  difficulty: z.enum(['beginner', 'medium', 'expert']).optional().default('medium'),
  async: z.boolean().optional().default(false),
});

aiRouter.post('/summaries', async (req, res, next) => {
  try {
    const body = generateSummarySchema.parse(req.body);
    const matRes = await query<{
      id: string;
      title: string;
      extracted_text: string;
    }>('SELECT id, title, extracted_text FROM materials WHERE id = $1 AND user_id = $2', [
      body.materialId,
      req.user!.id,
    ]);

    const material = matRes.rows[0];
    if (!material) {
      throw new AppError(404, 'Study material not found.');
    }

    const jobId = await createAiJob(req.user!.id, Number(material.id), 'summary');

    const runPipeline = async () => {
      try {
        const { summary, meta } = await generateStructuredSummary(
          material.title,
          material.extracted_text,
          {
            onProgress: (stage, pct) => {
              void updateAiJobProgress(jobId, stage, pct);
            },
          }
        );

        const inserted = await query<{
          id: string;
          title: string;
          overview: string;
          key_concepts: unknown;
          sections: unknown;
          study_tips: unknown;
          provider: string;
          model_name: string;
          chunk_count: number;
          processing_ms: number;
          created_at: string;
        }>(
          `INSERT INTO summaries
             (material_id, user_id, title, overview, key_concepts, sections, study_tips,
              provider, model_name, chunk_count, processing_ms)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8, $9, $10, $11)
           RETURNING *`,
          [
            Number(material.id),
            req.user!.id,
            summary.title,
            summary.overview,
            JSON.stringify(summary.key_concepts),
            JSON.stringify(summary.sections),
            JSON.stringify(summary.study_tips),
            meta.provider,
            meta.modelName,
            meta.chunkCount,
            meta.processingMs,
          ]
        );

        const row = inserted.rows[0];
        await completeAiJob(jobId, Number(row.id), meta.provider, meta.retryCount, meta.processingMs);

        return {
          id: Number(row.id),
          title: row.title,
          overview: row.overview,
          keyConcepts: row.key_concepts,
          sections: row.sections,
          studyTips: row.study_tips,
          provider: row.provider,
          modelName: row.model_name,
          chunkCount: row.chunk_count,
          processingMs: row.processing_ms,
          createdAt: row.created_at,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Summary generation failed.';
        await failAiJob(jobId, msg);
        throw err;
      }
    };

    if (body.async) {
      void runPipeline().catch((err) => console.error('[AI Job Summary Error]', err));
      res.status(202).json({ jobId, status: 'queued' });
      return;
    }

    const summaryRecord = await runPipeline();
    res.status(201).json({ jobId, summary: summaryRecord });
  } catch (err) {
    next(err);
  }
});

aiRouter.post('/quizzes', async (req, res, next) => {
  try {
    const body = generateQuizSchema.parse(req.body);
    const matRes = await query<{
      id: string;
      course_id: string;
      title: string;
      extracted_text: string;
    }>('SELECT id, course_id, title, extracted_text FROM materials WHERE id = $1 AND user_id = $2', [
      body.materialId,
      req.user!.id,
    ]);

    const material = matRes.rows[0];
    if (!material) {
      throw new AppError(404, 'Study material not found.');
    }

    const jobId = await createAiJob(req.user!.id, Number(material.id), 'quiz');

    const runPipeline = async () => {
      try {
        const { quiz, meta } = await generateQuizFromMaterial(
          material.title,
          material.extracted_text,
          body.questionCount,
          body.difficulty,
          {
            onProgress: (stage, pct) => {
              void updateAiJobProgress(jobId, stage, pct);
            },
          }
        );

        const quizInsert = await query<{
          id: string;
          title: string;
          difficulty: string;
          source: string;
          provider: string;
          created_at: string;
        }>(
          `INSERT INTO quizzes (user_id, course_id, material_id, title, description, source, provider, difficulty)
           VALUES ($1, $2, $3, $4, $5, 'ai', $6, $7)
           RETURNING id, title, difficulty, source, provider, created_at`,
          [
            req.user!.id,
            Number(material.course_id),
            Number(material.id),
            quiz.title,
            `AI-assisted self-assessment quiz generated from "${material.title}".`,
            meta.provider,
            quiz.difficulty,
          ]
        );

        const quizId = Number(quizInsert.rows[0].id);

        for (let i = 0; i < quiz.questions.length; i++) {
          const q = quiz.questions[i];
          await query(
            `INSERT INTO questions (quiz_id, question_order, topic, prompt, options, correct_index, explanation)
             VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)`,
            [quizId, i + 1, q.topic, q.prompt, JSON.stringify(q.options), q.correct_index, q.explanation]
          );
        }

        await completeAiJob(jobId, quizId, meta.provider, meta.retryCount, meta.processingMs);

        return {
          id: quizId,
          title: quizInsert.rows[0].title,
          difficulty: quizInsert.rows[0].difficulty,
          source: quizInsert.rows[0].source,
          provider: quizInsert.rows[0].provider,
          questionCount: quiz.questions.length,
          createdAt: quizInsert.rows[0].created_at,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Quiz generation failed.';
        await failAiJob(jobId, msg);
        throw err;
      }
    };

    if (body.async) {
      void runPipeline().catch((err) => console.error('[AI Job Quiz Error]', err));
      res.status(202).json({ jobId, status: 'queued' });
      return;
    }

    const quizRecord = await runPipeline();
    res.status(201).json({ jobId, quiz: quizRecord });
  } catch (err) {
    next(err);
  }
});

aiRouter.get('/jobs/:jobId', async (req, res, next) => {
  try {
    const result = await query<{
      id: string;
      material_id: string;
      job_type: string;
      status: string;
      progress_percent: number;
      result_id: string | null;
      error_message: string | null;
      provider: string | null;
      retry_count: number;
      duration_ms: number | null;
      created_at: string;
      updated_at: string;
    }>('SELECT * FROM ai_jobs WHERE id = $1 AND user_id = $2', [req.params.jobId, req.user!.id]);

    const row = result.rows[0];
    if (!row) {
      throw new AppError(404, 'AI processing job not found.');
    }

    res.json({
      job: {
        id: row.id,
        materialId: Number(row.material_id),
        jobType: row.job_type,
        status: row.status,
        progressPercent: row.progress_percent,
        resultId: row.result_id ? Number(row.result_id) : null,
        errorMessage: row.error_message,
        provider: row.provider,
        retryCount: row.retry_count,
        durationMs: row.duration_ms,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      },
    });
  } catch (err) {
    next(err);
  }
});
