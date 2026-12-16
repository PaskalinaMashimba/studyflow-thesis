import { Router } from 'express';
import { query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { calculateMasteryLevel, computeTopicPerformance, type AnswerDetail } from '../services/analyticsService.js';

export const progressRouter = Router();
progressRouter.use(requireAuth);

progressRouter.get('/overview', async (req, res, next) => {
  try {
    const userId = req.user!.id;

    const [countsRes, coursesRes, attemptsRes] = await Promise.all([
      query<{
        course_count: string;
        material_count: string;
        summary_count: string;
        quiz_count: string;
        attempt_count: string;
      }>(
        `SELECT
           (SELECT COUNT(*) FROM courses WHERE user_id = $1) AS course_count,
           (SELECT COUNT(*) FROM materials WHERE user_id = $1) AS material_count,
           (SELECT COUNT(*) FROM summaries WHERE user_id = $1) AS summary_count,
           (SELECT COUNT(*) FROM quizzes WHERE user_id = $1) AS quiz_count,
           (SELECT COUNT(*) FROM attempts WHERE user_id = $1) AS attempt_count`,
        [userId]
      ),
      query<{ id: string; name: string; code: string; color: string }>(
        'SELECT id, name, code, color FROM courses WHERE user_id = $1 ORDER BY name ASC',
        [userId]
      ),
      query<{
        id: string;
        quiz_id: string;
        course_id: string;
        quiz_title: string;
        course_name: string;
        mode: string;
        score_percent: string;
        correct_count: number;
        total_questions: number;
        duration_seconds: number;
        answers_detail: AnswerDetail[];
        weak_topics: string[];
        taken_at: string;
      }>(
        `SELECT a.id, a.quiz_id, a.course_id, q.title AS quiz_title, c.name AS course_name,
                a.mode, a.score_percent, a.correct_count, a.total_questions, a.duration_seconds,
                a.answers_detail, a.weak_topics, a.taken_at
         FROM attempts a
         JOIN quizzes q ON q.id = a.quiz_id
         JOIN courses c ON c.id = a.course_id
         WHERE a.user_id = $1
         ORDER BY a.taken_at ASC`,
        [userId]
      ),
    ]);

    const attempts = attemptsRes.rows;
    const allScores = attempts.map((a) => Number(a.score_percent));
    const overallAverage =
      allScores.length > 0
        ? Math.round((allScores.reduce((acc, s) => acc + s, 0) / allScores.length) * 10) / 10
        : 0;

    // Group per course
    const scoresByCourse = new Map<number, number[]>();
    const answersByCourse = new Map<number, AnswerDetail[]>();

    for (const a of attempts) {
      const cid = Number(a.course_id);
      const s = scoresByCourse.get(cid) ?? [];
      s.push(Number(a.score_percent));
      scoresByCourse.set(cid, s);

      const ans = answersByCourse.get(cid) ?? [];
      if (Array.isArray(a.answers_detail)) {
        ans.push(...a.answers_detail);
      }
      answersByCourse.set(cid, ans);
    }

    const courseProgress = coursesRes.rows.map((c) => {
      const cid = Number(c.id);
      const mastery = calculateMasteryLevel(scoresByCourse.get(cid) ?? []);
      const topics = computeTopicPerformance(answersByCourse.get(cid) ?? []);
      return {
        courseId: cid,
        courseName: c.name,
        code: c.code,
        color: c.color,
        mastery,
        weakTopics: topics.filter((t) => t.isWeak),
        strongTopics: topics.filter((t) => !t.isWeak),
      };
    });

    const allAnswers = attempts.flatMap((a) => (Array.isArray(a.answers_detail) ? a.answers_detail : []));
    const globalTopics = computeTopicPerformance(allAnswers);

    const scoreTrend = attempts.map((a) => ({
      attemptId: Number(a.id),
      date: a.taken_at,
      quizTitle: a.quiz_title,
      courseName: a.course_name,
      scorePercent: Number(a.score_percent),
      mode: a.mode,
    }));

    const attemptHistory = [...attempts].reverse().map((a) => ({
      id: Number(a.id),
      quizId: Number(a.quiz_id),
      courseId: Number(a.course_id),
      quizTitle: a.quiz_title,
      courseName: a.course_name,
      mode: a.mode,
      scorePercent: Number(a.score_percent),
      correctCount: a.correct_count,
      totalQuestions: a.total_questions,
      durationSeconds: a.duration_seconds,
      weakTopics: a.weak_topics,
      takenAt: a.taken_at,
    }));

    const counts = countsRes.rows[0];

    res.json({
      stats: {
        courses: Number(counts.course_count),
        materials: Number(counts.material_count),
        summaries: Number(counts.summary_count),
        quizzes: Number(counts.quiz_count),
        attempts: Number(counts.attempt_count),
        overallAverage,
      },
      courseProgress,
      weakTopics: globalTopics.filter((t) => t.isWeak),
      allTopics: globalTopics,
      scoreTrend,
      attemptHistory,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Open, Extensible Student Data Ownership (Slide 5):
 * Lets students export their complete personal learning workspace as portable JSON.
 */
progressRouter.get('/export', async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const [courses, materials, summaries, quizzes, attempts] = await Promise.all([
      query('SELECT id, name, code, semester, description, created_at FROM courses WHERE user_id = $1', [userId]),
      query(
        'SELECT id, course_id, title, author_name, source_reference, file_name, page_count, word_count, created_at FROM materials WHERE user_id = $1',
        [userId]
      ),
      query(
        'SELECT id, material_id, title, overview, key_concepts, sections, study_tips, provider, created_at FROM summaries WHERE user_id = $1',
        [userId]
      ),
      query(
        'SELECT id, course_id, material_id, title, source, difficulty, created_at FROM quizzes WHERE user_id = $1',
        [userId]
      ),
      query(
        'SELECT id, quiz_id, course_id, mode, score_percent, correct_count, total_questions, duration_seconds, weak_topics, taken_at FROM attempts WHERE user_id = $1 ORDER BY taken_at DESC',
        [userId]
      ),
    ]);

    res.setHeader('Content-Disposition', 'attachment; filename="studyflow-learning-export.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      student: {
        fullName: req.user!.fullName,
        email: req.user!.email,
      },
      courses: courses.rows,
      materials: materials.rows,
      summaries: summaries.rows,
      quizzes: quizzes.rows,
      attempts: attempts.rows,
    });
  } catch (err) {
    next(err);
  }
});
