import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { calculateMasteryLevel, computeTopicPerformance, type AnswerDetail } from '../services/analyticsService.js';

export const coursesRouter = Router();
coursesRouter.use(requireAuth);

const courseSchema = z.object({
  name: z.string().trim().min(2, 'Course name must be at least 2 characters').max(120),
  code: z.string().trim().max(32).optional().default(''),
  semester: z.string().trim().max(40).optional().default('2026/27'),
  description: z.string().trim().max(600).optional().default(''),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#1B2A4A'),
});

coursesRouter.get('/', async (req, res, next) => {
  try {
    const userId = req.user!.id;

    const coursesRes = await query<{
      id: string;
      name: string;
      code: string;
      semester: string;
      description: string;
      color: string;
      created_at: string;
      material_count: string;
      summary_count: string;
      quiz_count: string;
      attempt_count: string;
    }>(
      `SELECT
         c.id, c.name, c.code, c.semester, c.description, c.color, c.created_at,
         (SELECT COUNT(*) FROM materials m WHERE m.course_id = c.id) AS material_count,
         (SELECT COUNT(*) FROM summaries s JOIN materials m ON m.id = s.material_id WHERE m.course_id = c.id) AS summary_count,
         (SELECT COUNT(*) FROM quizzes q WHERE q.course_id = c.id) AS quiz_count,
         (SELECT COUNT(*) FROM attempts a WHERE a.course_id = c.id AND a.user_id = $1) AS attempt_count
       FROM courses c
       WHERE c.user_id = $1
       ORDER BY c.created_at DESC`,
      [userId]
    );

    const attemptsRes = await query<{
      course_id: string;
      score_percent: string;
      answers_detail: AnswerDetail[];
    }>(
      `SELECT course_id, score_percent, answers_detail
       FROM attempts
       WHERE user_id = $1
       ORDER BY taken_at ASC`,
      [userId]
    );

    const scoresByCourse = new Map<number, number[]>();
    const answersByCourse = new Map<number, AnswerDetail[]>();

    for (const row of attemptsRes.rows) {
      const cid = Number(row.course_id);
      const list = scoresByCourse.get(cid) ?? [];
      list.push(Number(row.score_percent));
      scoresByCourse.set(cid, list);

      const ansList = answersByCourse.get(cid) ?? [];
      if (Array.isArray(row.answers_detail)) {
        ansList.push(...row.answers_detail);
      }
      answersByCourse.set(cid, ansList);
    }

    const courses = coursesRes.rows.map((c) => {
      const id = Number(c.id);
      const mastery = calculateMasteryLevel(scoresByCourse.get(id) ?? []);
      const weakTopics = computeTopicPerformance(answersByCourse.get(id) ?? [])
        .filter((t) => t.isWeak)
        .slice(0, 3);

      return {
        id,
        name: c.name,
        code: c.code,
        semester: c.semester,
        description: c.description,
        color: c.color,
        createdAt: c.created_at,
        counts: {
          materials: Number(c.material_count),
          summaries: Number(c.summary_count),
          quizzes: Number(c.quiz_count),
          attempts: Number(c.attempt_count),
        },
        mastery,
        weakTopics,
      };
    });

    res.json({ courses });
  } catch (err) {
    next(err);
  }
});

coursesRouter.post('/', async (req, res, next) => {
  try {
    const body = courseSchema.parse(req.body);
    const result = await query<{
      id: string;
      name: string;
      code: string;
      semester: string;
      description: string;
      color: string;
      created_at: string;
    }>(
      `INSERT INTO courses (user_id, name, code, semester, description, color)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, code, semester, description, color, created_at`,
      [req.user!.id, body.name, body.code, body.semester, body.description, body.color]
    );

    const row = result.rows[0];
    res.status(201).json({
      course: {
        id: Number(row.id),
        name: row.name,
        code: row.code,
        semester: row.semester,
        description: row.description,
        color: row.color,
        createdAt: row.created_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

coursesRouter.get('/:id', async (req, res, next) => {
  try {
    const courseId = Number(req.params.id);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      throw new AppError(400, 'Invalid course ID.');
    }

    const courseRes = await query<{
      id: string;
      name: string;
      code: string;
      semester: string;
      description: string;
      color: string;
      created_at: string;
    }>('SELECT id, name, code, semester, description, color, created_at FROM courses WHERE id = $1 AND user_id = $2', [
      courseId,
      req.user!.id,
    ]);

    const course = courseRes.rows[0];
    if (!course) {
      throw new AppError(404, 'Course workspace not found.');
    }

    const [materialsRes, quizzesRes, attemptsRes] = await Promise.all([
      query<{
        id: string;
        title: string;
        author_name: string;
        source_reference: string;
        file_name: string;
        file_size_bytes: string;
        page_count: number;
        word_count: number;
        created_at: string;
        summary_count: string;
        quiz_count: string;
      }>(
        `SELECT m.id, m.title, m.author_name, m.source_reference, m.file_name,
                m.file_size_bytes, m.page_count, m.word_count, m.created_at,
                (SELECT COUNT(*) FROM summaries s WHERE s.material_id = m.id) AS summary_count,
                (SELECT COUNT(*) FROM quizzes q WHERE q.material_id = m.id) AS quiz_count
         FROM materials m
         WHERE m.course_id = $1 AND m.user_id = $2
         ORDER BY m.created_at DESC`,
        [courseId, req.user!.id]
      ),
      query<{
        id: string;
        material_id: string | null;
        title: string;
        description: string;
        source: string;
        provider: string;
        difficulty: string;
        created_at: string;
        question_count: string;
        attempt_count: string;
        best_score: string | null;
        material_title: string | null;
        author_name: string | null;
      }>(
        `SELECT q.id, q.material_id, q.title, q.description, q.source, q.provider, q.difficulty, q.created_at,
                m.title AS material_title, m.author_name,
                (SELECT COUNT(*) FROM questions qs WHERE qs.quiz_id = q.id) AS question_count,
                (SELECT COUNT(*) FROM attempts a WHERE a.quiz_id = q.id AND a.user_id = $2) AS attempt_count,
                (SELECT MAX(a.score_percent) FROM attempts a WHERE a.quiz_id = q.id AND a.user_id = $2) AS best_score
         FROM quizzes q
         LEFT JOIN materials m ON m.id = q.material_id
         WHERE q.course_id = $1 AND q.user_id = $2
         ORDER BY q.created_at DESC`,
        [courseId, req.user!.id]
      ),
      query<{
        id: string;
        quiz_id: string;
        quiz_title: string;
        score_percent: string;
        correct_count: number;
        total_questions: number;
        duration_seconds: number;
        answers_detail: AnswerDetail[];
        weak_topics: string[];
        taken_at: string;
      }>(
        `SELECT a.id, a.quiz_id, q.title AS quiz_title, a.score_percent, a.correct_count,
                a.total_questions, a.duration_seconds, a.answers_detail, a.weak_topics, a.taken_at
         FROM attempts a
         JOIN quizzes q ON q.id = a.quiz_id
         WHERE a.course_id = $1 AND a.user_id = $2
         ORDER BY a.taken_at ASC`,
        [courseId, req.user!.id]
      ),
    ]);

    const scores = attemptsRes.rows.map((a) => Number(a.score_percent));
    const allAnswers = attemptsRes.rows.flatMap((a) => (Array.isArray(a.answers_detail) ? a.answers_detail : []));
    const mastery = calculateMasteryLevel(scores);
    const topicPerformance = computeTopicPerformance(allAnswers);

    res.json({
      course: {
        id: Number(course.id),
        name: course.name,
        code: course.code,
        semester: course.semester,
        description: course.description,
        color: course.color,
        createdAt: course.created_at,
      },
      mastery,
      topicPerformance,
      materials: materialsRes.rows.map((m) => ({
        id: Number(m.id),
        title: m.title,
        authorName: m.author_name,
        sourceReference: m.source_reference,
        fileName: m.file_name,
        fileSizeBytes: Number(m.file_size_bytes),
        pageCount: m.page_count,
        wordCount: m.word_count,
        summaryCount: Number(m.summary_count),
        quizCount: Number(m.quiz_count),
        createdAt: m.created_at,
      })),
      quizzes: quizzesRes.rows.map((q) => ({
        id: Number(q.id),
        materialId: q.material_id ? Number(q.material_id) : null,
        materialTitle: q.material_title,
        authorName: q.author_name,
        title: q.title,
        description: q.description,
        source: q.source,
        provider: q.provider,
        difficulty: q.difficulty,
        questionCount: Number(q.question_count),
        attemptCount: Number(q.attempt_count),
        bestScore: q.best_score !== null ? Number(q.best_score) : null,
        createdAt: q.created_at,
      })),
      attempts: [...attemptsRes.rows].reverse().map((a) => ({
        id: Number(a.id),
        quizId: Number(a.quiz_id),
        quizTitle: a.quiz_title,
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

coursesRouter.patch('/:id', async (req, res, next) => {
  try {
    const courseId = Number(req.params.id);
    const body = courseSchema.partial().parse(req.body);
    const existing = await query('SELECT id FROM courses WHERE id = $1 AND user_id = $2', [
      courseId,
      req.user!.id,
    ]);
    if (existing.rows.length === 0) {
      throw new AppError(404, 'Course workspace not found.');
    }

    const updated = await query<{
      id: string;
      name: string;
      code: string;
      semester: string;
      description: string;
      color: string;
    }>(
      `UPDATE courses
       SET name = COALESCE($3, name),
           code = COALESCE($4, code),
           semester = COALESCE($5, semester),
           description = COALESCE($6, description),
           color = COALESCE($7, color),
           updated_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING id, name, code, semester, description, color`,
      [courseId, req.user!.id, body.name, body.code, body.semester, body.description, body.color]
    );

    const row = updated.rows[0];
    res.json({
      course: {
        id: Number(row.id),
        name: row.name,
        code: row.code,
        semester: row.semester,
        description: row.description,
        color: row.color,
      },
    });
  } catch (err) {
    next(err);
  }
});

coursesRouter.delete('/:id', async (req, res, next) => {
  try {
    const courseId = Number(req.params.id);
    const result = await query('DELETE FROM courses WHERE id = $1 AND user_id = $2 RETURNING id', [
      courseId,
      req.user!.id,
    ]);
    if (result.rows.length === 0) {
      throw new AppError(404, 'Course workspace not found.');
    }
    res.json({ message: 'Course workspace and all associated materials, summaries, and quizzes deleted.' });
  } catch (err) {
    next(err);
  }
});
