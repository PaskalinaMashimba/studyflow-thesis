import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { computeTopicPerformance, type AnswerDetail } from '../services/analyticsService.js';

export const quizzesRouter = Router();
quizzesRouter.use(requireAuth);

const createQuizSchema = z.object({
  courseId: z.coerce.number().int().positive(),
  materialId: z.coerce.number().int().positive().nullable().optional(),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(500).optional().default(''),
  difficulty: z.enum(['beginner', 'medium', 'expert']).optional().default('medium'),
  questions: z
    .array(
      z.object({
        topic: z.string().trim().min(2).max(80).default('General'),
        prompt: z.string().trim().min(5).max(800),
        options: z.array(z.string().trim().min(1).max(300)).min(2).max(6),
        correctIndex: z.coerce.number().int().min(0),
        explanation: z.string().trim().max(600).optional().default(''),
      })
    )
    .min(1, 'A quiz must contain at least one question')
    .max(30),
});

const submitAttemptSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.coerce.number().int().positive(),
      selectedIndex: z.coerce.number().int().min(0),
    })
  ),
  durationSeconds: z.coerce.number().int().min(0).max(86400).optional().default(0),
});

quizzesRouter.get('/', async (req, res, next) => {
  try {
    const courseId = req.query.courseId ? Number(req.query.courseId) : null;
    const params: unknown[] = [req.user!.id];
    let filterSql = '';
    if (courseId && Number.isInteger(courseId)) {
      params.push(courseId);
      filterSql = `AND q.course_id = $${params.length}`;
    }

    const result = await query<{
      id: string;
      course_id: string;
      course_name: string;
      material_id: string | null;
      material_title: string | null;
      author_name: string | null;
      source_reference: string | null;
      title: string;
      description: string;
      source: string;
      provider: string;
      difficulty: string;
      created_at: string;
      question_count: string;
      attempt_count: string;
      best_score: string | null;
      last_taken_at: string | null;
    }>(
      `SELECT q.id, q.course_id, c.name AS course_name, q.material_id,
              m.title AS material_title, m.author_name, m.source_reference,
              q.title, q.description, q.source, q.provider, q.difficulty, q.created_at,
              (SELECT COUNT(*) FROM questions qs WHERE qs.quiz_id = q.id) AS question_count,
              (SELECT COUNT(*) FROM attempts a WHERE a.quiz_id = q.id AND a.user_id = $1) AS attempt_count,
              (SELECT MAX(a.score_percent) FROM attempts a WHERE a.quiz_id = q.id AND a.user_id = $1) AS best_score,
              (SELECT MAX(a.taken_at) FROM attempts a WHERE a.quiz_id = q.id AND a.user_id = $1) AS last_taken_at
       FROM quizzes q
       JOIN courses c ON c.id = q.course_id
       LEFT JOIN materials m ON m.id = q.material_id
       WHERE q.user_id = $1 ${filterSql}
       ORDER BY q.created_at DESC`,
      params
    );

    res.json({
      quizzes: result.rows.map((q) => ({
        id: Number(q.id),
        courseId: Number(q.course_id),
        courseName: q.course_name,
        materialId: q.material_id ? Number(q.material_id) : null,
        materialTitle: q.material_title,
        authorName: q.author_name,
        sourceReference: q.source_reference,
        title: q.title,
        description: q.description,
        source: q.source,
        provider: q.provider,
        difficulty: q.difficulty,
        questionCount: Number(q.question_count),
        attemptCount: Number(q.attempt_count),
        bestScore: q.best_score !== null ? Number(q.best_score) : null,
        lastTakenAt: q.last_taken_at,
        createdAt: q.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

quizzesRouter.post('/', async (req, res, next) => {
  try {
    const body = createQuizSchema.parse(req.body);

    const courseCheck = await query('SELECT id FROM courses WHERE id = $1 AND user_id = $2', [
      body.courseId,
      req.user!.id,
    ]);
    if (courseCheck.rows.length === 0) {
      throw new AppError(404, 'Course workspace not found.');
    }

    if (body.materialId) {
      const matCheck = await query('SELECT id FROM materials WHERE id = $1 AND user_id = $2', [
        body.materialId,
        req.user!.id,
      ]);
      if (matCheck.rows.length === 0) {
        throw new AppError(404, 'Referenced material not found.');
      }
    }

    for (const q of body.questions) {
      if (q.correctIndex >= q.options.length) {
        throw new AppError(400, `Question "${q.prompt.slice(0, 40)}..." has an out-of-range correct answer index.`);
      }
    }

    const inserted = await query<{ id: string; title: string; created_at: string }>(
      `INSERT INTO quizzes (user_id, course_id, material_id, title, description, source, provider, difficulty)
       VALUES ($1, $2, $3, $4, $5, 'manual', 'manual', $6)
       RETURNING id, title, created_at`,
      [req.user!.id, body.courseId, body.materialId ?? null, body.title, body.description, body.difficulty]
    );

    const quizId = Number(inserted.rows[0].id);

    for (let i = 0; i < body.questions.length; i++) {
      const q = body.questions[i];
      await query(
        `INSERT INTO questions (quiz_id, question_order, topic, prompt, options, correct_index, explanation)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)`,
        [quizId, i + 1, q.topic, q.prompt, JSON.stringify(q.options), q.correctIndex, q.explanation]
      );
    }

    res.status(201).json({
      quiz: {
        id: quizId,
        title: inserted.rows[0].title,
        questionCount: body.questions.length,
        createdAt: inserted.rows[0].created_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

quizzesRouter.get('/:id', async (req, res, next) => {
  try {
    const quizId = Number(req.params.id);
    if (!Number.isInteger(quizId) || quizId <= 0) {
      throw new AppError(400, 'Invalid quiz ID.');
    }

    const quizRes = await query<{
      id: string;
      course_id: string;
      course_name: string;
      material_id: string | null;
      material_title: string | null;
      author_name: string | null;
      source_reference: string | null;
      title: string;
      description: string;
      source: string;
      provider: string;
      difficulty: string;
      created_at: string;
    }>(
      `SELECT q.*, c.name AS course_name, m.title AS material_title,
              m.author_name, m.source_reference
       FROM quizzes q
       JOIN courses c ON c.id = q.course_id
       LEFT JOIN materials m ON m.id = q.material_id
       WHERE q.id = $1 AND q.user_id = $2`,
      [quizId, req.user!.id]
    );

    const quiz = quizRes.rows[0];
    if (!quiz) {
      throw new AppError(404, 'Quiz not found.');
    }

    const questionsRes = await query<{
      id: string;
      question_order: number;
      topic: string;
      prompt: string;
      options: string[];
      correct_index: number;
      explanation: string;
    }>(
      `SELECT id, question_order, topic, prompt, options, correct_index, explanation
       FROM questions
       WHERE quiz_id = $1
       ORDER BY question_order ASC`,
      [quizId]
    );

    const attemptsRes = await query<{
      id: string;
      score_percent: string;
      correct_count: number;
      total_questions: number;
      duration_seconds: number;
      weak_topics: string[];
      taken_at: string;
    }>(
      `SELECT id, score_percent, correct_count, total_questions, duration_seconds, weak_topics, taken_at
       FROM attempts
       WHERE quiz_id = $1 AND user_id = $2
       ORDER BY taken_at DESC
       LIMIT 10`,
      [quizId, req.user!.id]
    );

    res.json({
      quiz: {
        id: Number(quiz.id),
        courseId: Number(quiz.course_id),
        courseName: quiz.course_name,
        materialId: quiz.material_id ? Number(quiz.material_id) : null,
        materialTitle: quiz.material_title,
        authorName: quiz.author_name,
        sourceReference: quiz.source_reference,
        title: quiz.title,
        description: quiz.description,
        source: quiz.source,
        provider: quiz.provider,
        difficulty: quiz.difficulty,
        createdAt: quiz.created_at,
      },
      questions: questionsRes.rows.map((q) => ({
        id: Number(q.id),
        order: q.question_order,
        topic: q.topic,
        prompt: q.prompt,
        options: q.options,
      })),
      recentAttempts: attemptsRes.rows.map((a) => ({
        id: Number(a.id),
        scorePercent: Number(a.score_percent),
        correctCount: a.correct_count,
        totalQuestions: a.total_questions,
        durationSeconds: a.duration_seconds,
        weakTopics: a.weak_topics,
        takenAt: a.taken_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

quizzesRouter.post('/:id/attempts', async (req, res, next) => {
  try {
    const quizId = Number(req.params.id);
    const body = submitAttemptSchema.parse(req.body);

    const quizRes = await query<{ id: string; course_id: string; title: string }>(
      'SELECT id, course_id, title FROM quizzes WHERE id = $1 AND user_id = $2',
      [quizId, req.user!.id]
    );
    const quiz = quizRes.rows[0];
    if (!quiz) {
      throw new AppError(404, 'Quiz not found.');
    }

    const questionsRes = await query<{
      id: string;
      topic: string;
      prompt: string;
      options: string[];
      correct_index: number;
      explanation: string;
    }>(
      `SELECT id, topic, prompt, options, correct_index, explanation
       FROM questions
       WHERE quiz_id = $1
       ORDER BY question_order ASC`,
      [quizId]
    );

    if (questionsRes.rows.length === 0) {
      throw new AppError(400, 'Quiz has no questions.');
    }

    const answerMap = new Map<number, number>();
    for (const a of body.answers) {
      answerMap.set(a.questionId, a.selectedIndex);
    }

    let correctCount = 0;
    const answersDetail: AnswerDetail[] = [];
    const reviewItems: Array<{
      questionId: number;
      topic: string;
      prompt: string;
      options: string[];
      selectedIndex: number;
      correctIndex: number;
      isCorrect: boolean;
      explanation: string;
    }> = [];

    for (const q of questionsRes.rows) {
      const qid = Number(q.id);
      const selected = answerMap.has(qid) ? answerMap.get(qid)! : -1;
      const isCorrect = selected === q.correct_index;
      if (isCorrect) correctCount += 1;

      answersDetail.push({
        questionId: qid,
        topic: q.topic,
        selectedIndex: selected,
        correctIndex: q.correct_index,
        isCorrect,
      });

      reviewItems.push({
        questionId: qid,
        topic: q.topic,
        prompt: q.prompt,
        options: q.options,
        selectedIndex: selected,
        correctIndex: q.correct_index,
        isCorrect,
        explanation: q.explanation,
      });
    }

    const total = questionsRes.rows.length;
    const scorePercent = Math.round((correctCount / total) * 10000) / 100;
    const topicStats = computeTopicPerformance(answersDetail);
    const weakTopics = topicStats.filter((t) => t.isWeak).map((t) => t.topic);

    const inserted = await query<{ id: string; taken_at: string }>(
      `INSERT INTO attempts
         (user_id, quiz_id, course_id, mode, score_percent, correct_count, total_questions,
          duration_seconds, answers_detail, weak_topics)
       VALUES ($1, $2, $3, 'solo', $4, $5, $6, $7, $8::jsonb, $9::jsonb)
       RETURNING id, taken_at`,
      [
        req.user!.id,
        quizId,
        Number(quiz.course_id),
        scorePercent,
        correctCount,
        total,
        body.durationSeconds,
        JSON.stringify(answersDetail),
        JSON.stringify(weakTopics),
      ]
    );

    res.status(201).json({
      attempt: {
        id: Number(inserted.rows[0].id),
        quizId,
        quizTitle: quiz.title,
        scorePercent,
        correctCount,
        totalQuestions: total,
        durationSeconds: body.durationSeconds,
        weakTopics,
        topicBreakdown: topicStats,
        review: reviewItems,
        takenAt: inserted.rows[0].taken_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

quizzesRouter.delete('/:id', async (req, res, next) => {
  try {
    const quizId = Number(req.params.id);
    const deleted = await query('DELETE FROM quizzes WHERE id = $1 AND user_id = $2 RETURNING id', [
      quizId,
      req.user!.id,
    ]);
    if (deleted.rows.length === 0) {
      throw new AppError(404, 'Quiz not found.');
    }
    res.json({ message: 'Quiz deleted successfully.' });
  } catch (err) {
    next(err);
  }
});
