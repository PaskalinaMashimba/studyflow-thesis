import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { generateQuizFromMaterial } from '../services/aiProvider.js';
import {
  generateCareerInsights,
  SUPPORTED_COUNTRIES,
  type SupportedCountry,
  type SupportedLang,
} from '../services/careerInsightService.js';
import { answerTutorQuestion, generateCourseStudyPlan } from '../services/studyPlanService.js';

export const studyPlanRouter = Router();
studyPlanRouter.use(requireAuth);

const tutorPromptSchema = z.object({
  message: z.string().trim().min(2, 'Please type a question').max(1200),
  materialId: z.coerce.number().int().positive().nullable().optional(),
});

const toggleStepSchema = z.object({
  isCompleted: z.boolean(),
});

async function loadCourseMaterials(courseId: number, userId: number) {
  const res = await query<{
    id: string;
    title: string;
    author_name: string;
    extracted_text: string;
  }>(
    `SELECT id, title, author_name, extracted_text
     FROM materials
     WHERE course_id = $1 AND user_id = $2
     ORDER BY created_at ASC`,
    [courseId, userId]
  );
  return res.rows.map((r) => ({
    id: Number(r.id),
    title: r.title,
    authorName: r.author_name,
    extractedText: r.extracted_text,
  }));
}

async function fetchFormattedSteps(courseId: number, userId: number) {
  const res = await query<{
    id: string;
    step_order: number;
    title: string;
    target_level: 'beginner' | 'medium' | 'expert';
    summary: string;
    key_points: string[];
    topic_tag: string;
    quiz_id: string | null;
    is_completed: boolean;
    best_score: string | null;
  }>(
    `SELECT s.id, s.step_order, s.title, s.target_level, s.summary, s.key_points,
            s.topic_tag, s.quiz_id, s.is_completed,
            (SELECT MAX(a.score_percent) FROM attempts a WHERE a.quiz_id = s.quiz_id AND a.user_id = $2) AS best_score
     FROM study_plan_steps s
     WHERE s.course_id = $1 AND s.user_id = $2
     ORDER BY s.step_order ASC`,
    [courseId, userId]
  );

  return res.rows.map((r) => {
    const bestScore = r.best_score !== null ? Number(r.best_score) : null;
    const completed = r.is_completed || (bestScore !== null && bestScore >= 70);
    return {
      id: Number(r.id),
      order: r.step_order,
      title: r.title,
      targetLevel: r.target_level,
      summary: r.summary,
      keyPoints: Array.isArray(r.key_points) ? r.key_points : [],
      topicTag: r.topic_tag,
      quizId: r.quiz_id ? Number(r.quiz_id) : null,
      bestScore,
      isCompleted: completed,
    };
  });
}

studyPlanRouter.get('/:id/study-plan', async (req, res, next) => {
  try {
    const courseId = Number(req.params.id);
    const courseRes = await query<{ id: string; name: string }>(
      'SELECT id, name FROM courses WHERE id = $1 AND user_id = $2',
      [courseId, req.user!.id]
    );
    const course = courseRes.rows[0];
    if (!course) {
      throw new AppError(404, 'Subject not found.');
    }

    let steps = await fetchFormattedSteps(courseId, req.user!.id);

    // Auto-create initial step-by-step plan on first open when materials exist
    if (steps.length === 0) {
      const materials = await loadCourseMaterials(courseId, req.user!.id);
      if (materials.length > 0) {
        const { plan } = await generateCourseStudyPlan(course.name, materials);
        for (let i = 0; i < plan.steps.length; i++) {
          const st = plan.steps[i];
          await query(
            `INSERT INTO study_plan_steps
               (course_id, user_id, step_order, title, target_level, summary, key_points, topic_tag)
             VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`,
            [courseId, req.user!.id, i + 1, st.title, st.target_level, st.summary, JSON.stringify(st.key_points), st.topic_tag]
          );
        }
        steps = await fetchFormattedSteps(courseId, req.user!.id);
      }
    }

    const completedCount = steps.filter((s) => s.isCompleted).length;
    res.json({
      steps,
      progress: {
        completed: completedCount,
        total: steps.length,
        percent: steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

studyPlanRouter.post('/:id/study-plan/generate', async (req, res, next) => {
  try {
    const courseId = Number(req.params.id);
    const courseRes = await query<{ id: string; name: string }>(
      'SELECT id, name FROM courses WHERE id = $1 AND user_id = $2',
      [courseId, req.user!.id]
    );
    const course = courseRes.rows[0];
    if (!course) {
      throw new AppError(404, 'Subject not found.');
    }

    const materials = await loadCourseMaterials(courseId, req.user!.id);
    const { plan, provider } = await generateCourseStudyPlan(course.name, materials);

    await query('DELETE FROM study_plan_steps WHERE course_id = $1 AND user_id = $2', [
      courseId,
      req.user!.id,
    ]);

    for (let i = 0; i < plan.steps.length; i++) {
      const st = plan.steps[i];
      await query(
        `INSERT INTO study_plan_steps
           (course_id, user_id, step_order, title, target_level, summary, key_points, topic_tag)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`,
        [courseId, req.user!.id, i + 1, st.title, st.target_level, st.summary, JSON.stringify(st.key_points), st.topic_tag]
      );
    }

    const steps = await fetchFormattedSteps(courseId, req.user!.id);
    res.status(201).json({
      provider,
      steps,
      progress: {
        completed: 0,
        total: steps.length,
        percent: 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

studyPlanRouter.patch('/:id/study-plan/:stepId', async (req, res, next) => {
  try {
    const courseId = Number(req.params.id);
    const stepId = Number(req.params.stepId);
    const body = toggleStepSchema.parse(req.body);

    const updated = await query(
      `UPDATE study_plan_steps
       SET is_completed = $3
       WHERE id = $1 AND course_id = $2 AND user_id = $4
       RETURNING id`,
      [stepId, courseId, body.isCompleted, req.user!.id]
    );
    if (updated.rows.length === 0) {
      throw new AppError(404, 'Study step not found.');
    }

    const steps = await fetchFormattedSteps(courseId, req.user!.id);
    const completedCount = steps.filter((s) => s.isCompleted).length;
    res.json({
      steps,
      progress: {
        completed: completedCount,
        total: steps.length,
        percent: steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0,
      },
    });
  } catch (err) {
    next(err);
  }
});

studyPlanRouter.post('/:id/study-plan/:stepId/quiz', async (req, res, next) => {
  try {
    const courseId = Number(req.params.id);
    const stepId = Number(req.params.stepId);

    const stepRes = await query<{
      id: string;
      step_order: number;
      title: string;
      target_level: 'beginner' | 'medium' | 'expert';
      summary: string;
      key_points: string[];
      topic_tag: string;
      quiz_id: string | null;
    }>(
      `SELECT * FROM study_plan_steps
       WHERE id = $1 AND course_id = $2 AND user_id = $3`,
      [stepId, courseId, req.user!.id]
    );

    const step = stepRes.rows[0];
    if (!step) {
      throw new AppError(404, 'Study step not found.');
    }

    // Reuse existing step quiz if already created
    if (step.quiz_id) {
      res.json({ quizId: Number(step.quiz_id) });
      return;
    }

    const materials = await loadCourseMaterials(courseId, req.user!.id);
    const focusContext = [
      `Step ${step.step_order}: ${step.title}`,
      step.summary,
      ...(Array.isArray(step.key_points) ? step.key_points : []),
      ...materials.map((m) => m.extractedText),
    ].join('\n\n');

    const { quiz, meta } = await generateQuizFromMaterial(
      `Step ${step.step_order}: ${step.title}`,
      focusContext,
      4,
      step.target_level
    );

    const firstMatId = materials[0]?.id ?? null;
    const quizInsert = await query<{ id: string }>(
      `INSERT INTO quizzes (user_id, course_id, material_id, title, description, source, provider, difficulty)
       VALUES ($1, $2, $3, $4, $5, 'ai', $6, $7)
       RETURNING id`,
      [
        req.user!.id,
        courseId,
        firstMatId,
        `Step ${step.step_order} Check: ${step.title}`,
        `Focused practice quiz for "${step.title}".`,
        meta.provider,
        step.target_level,
      ]
    );
    const quizId = Number(quizInsert.rows[0].id);

    for (let i = 0; i < quiz.questions.length; i++) {
      const q = quiz.questions[i];
      await query(
        `INSERT INTO questions (quiz_id, question_order, topic, prompt, options, correct_index, explanation)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)`,
        [quizId, i + 1, step.topic_tag || q.topic, q.prompt, JSON.stringify(q.options), q.correct_index, q.explanation]
      );
    }

    await query('UPDATE study_plan_steps SET quiz_id = $2 WHERE id = $1', [stepId, quizId]);
    res.status(201).json({ quizId });
  } catch (err) {
    next(err);
  }
});

// ---------- Side AI Study Tutor Chat ----------

studyPlanRouter.get('/:id/tutor', async (req, res, next) => {
  try {
    const courseId = Number(req.params.id);
    const check = await query('SELECT id FROM courses WHERE id = $1 AND user_id = $2', [
      courseId,
      req.user!.id,
    ]);
    if (check.rows.length === 0) {
      throw new AppError(404, 'Subject not found.');
    }

    const msgs = await query<{
      id: string;
      role: 'user' | 'assistant';
      content: string;
      citations: Array<{ materialTitle: string; authorName: string }>;
      provider: string;
      created_at: string;
    }>(
      `SELECT id, role, content, citations, provider, created_at
       FROM tutor_messages
       WHERE course_id = $1 AND user_id = $2
       ORDER BY created_at ASC
       LIMIT 60`,
      [courseId, req.user!.id]
    );

    res.json({
      messages: msgs.rows.map((m) => ({
        id: Number(m.id),
        role: m.role,
        content: m.content,
        citations: m.citations,
        provider: m.provider,
        createdAt: m.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

studyPlanRouter.post('/:id/tutor', async (req, res, next) => {
  try {
    const courseId = Number(req.params.id);
    const body = tutorPromptSchema.parse(req.body);

    const courseRes = await query<{ id: string; name: string }>(
      'SELECT id, name FROM courses WHERE id = $1 AND user_id = $2',
      [courseId, req.user!.id]
    );
    const course = courseRes.rows[0];
    if (!course) {
      throw new AppError(404, 'Subject not found.');
    }

    const userMsgRes = await query<{ id: string; created_at: string }>(
      `INSERT INTO tutor_messages (course_id, user_id, material_id, role, content)
       VALUES ($1, $2, $3, 'user', $4)
       RETURNING id, created_at`,
      [courseId, req.user!.id, body.materialId ?? null, body.message]
    );

    const [materials, steps, historyRes] = await Promise.all([
      loadCourseMaterials(courseId, req.user!.id),
      fetchFormattedSteps(courseId, req.user!.id),
      query<{ role: 'user' | 'assistant'; content: string }>(
        `SELECT role, content FROM tutor_messages
         WHERE course_id = $1 AND user_id = $2
         ORDER BY created_at DESC LIMIT 8`,
        [courseId, req.user!.id]
      ),
    ]);

    const answer = await answerTutorQuestion(
      course.name,
      body.message,
      materials,
      [...historyRes.rows].reverse(),
      steps
    );

    const assistantRes = await query<{ id: string; created_at: string }>(
      `INSERT INTO tutor_messages (course_id, user_id, material_id, role, content, citations, provider)
       VALUES ($1, $2, $3, 'assistant', $4, $5::jsonb, $6)
       RETURNING id, created_at`,
      [
        courseId,
        req.user!.id,
        body.materialId ?? null,
        answer.reply,
        JSON.stringify(answer.citations),
        answer.provider,
      ]
    );

    res.status(201).json({
      userMessage: {
        id: Number(userMsgRes.rows[0].id),
        role: 'user',
        content: body.message,
        citations: [],
        createdAt: userMsgRes.rows[0].created_at,
      },
      assistantMessage: {
        id: Number(assistantRes.rows[0].id),
        role: 'assistant',
        content: answer.reply,
        citations: answer.citations,
        provider: answer.provider,
        createdAt: assistantRes.rows[0].created_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

studyPlanRouter.delete('/:id/tutor', async (req, res, next) => {
  try {
    const courseId = Number(req.params.id);
    await query('DELETE FROM tutor_messages WHERE course_id = $1 AND user_id = $2', [
      courseId,
      req.user!.id,
    ]);
    res.json({ message: 'Chat cleared.' });
  } catch (err) {
    next(err);
  }
});

studyPlanRouter.get('/:id/career-insights', async (req, res, next) => {
  try {
    const courseId = Number(req.params.id);
    const rawCountry = typeof req.query.country === 'string' ? req.query.country.trim() : 'Poland';
    const country: SupportedCountry = (SUPPORTED_COUNTRIES as string[]).includes(rawCountry)
      ? (rawCountry as SupportedCountry)
      : 'Poland';
    const lang: SupportedLang = req.query.lang === 'pl' ? 'pl' : 'en';

    const courseRes = await query<{ id: string; name: string; description: string }>(
      'SELECT id, name, description FROM courses WHERE id = $1 AND user_id = $2',
      [courseId, req.user!.id]
    );
    const course = courseRes.rows[0];
    if (!course) {
      throw new AppError(404, 'Subject not found.');
    }

    const matRes = await query<{ title: string }>(
      'SELECT title FROM materials WHERE course_id = $1 AND user_id = $2 ORDER BY created_at DESC LIMIT 12',
      [courseId, req.user!.id]
    );

    const result = await generateCareerInsights({
      courseName: course.name,
      courseDescription: course.description,
      materialTitles: matRes.rows.map((r) => r.title),
      country,
      lang,
    });

    res.json({
      courseId,
      courseName: course.name,
      country,
      lang,
      supportedCountries: SUPPORTED_COUNTRIES,
      provider: result.provider,
      model: result.model,
      insights: result.insights,
    });
  } catch (err) {
    next(err);
  }
});
