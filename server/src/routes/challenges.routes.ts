import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { computeTopicPerformance, type AnswerDetail } from '../services/analyticsService.js';

export const challengesRouter = Router();
challengesRouter.use(requireAuth);

interface SnapshotQuestion {
  id: number;
  order: number;
  topic: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const createChallengeSchema = z.object({
  quizId: z.coerce.number().int().positive(),
  mode: z.enum(['challenge', 'pair']).default('challenge'),
});

const joinChallengeSchema = z.object({
  shareCode: z.string().trim().min(4).max(16).transform((s) => s.toUpperCase()),
});

const submitChallengeSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.coerce.number().int().positive(),
      selectedIndex: z.coerce.number().int().min(0),
    })
  ),
  durationSeconds: z.coerce.number().int().min(0).max(86400).optional().default(0),
});

challengesRouter.get('/', async (req, res, next) => {
  try {
    const result = await query<{
      id: string;
      share_code: string;
      creator_user_id: string;
      quiz_id: string;
      course_name: string;
      quiz_title: string;
      mode: string;
      status: string;
      created_at: string;
      participants: unknown;
    }>(
      `SELECT qc.id, qc.share_code, qc.creator_user_id, qc.quiz_id, qc.course_name,
              qc.quiz_title, qc.mode, qc.status, qc.created_at,
              COALESCE(
                (SELECT json_agg(
                  json_build_object(
                    'userId', cp.user_id,
                    'displayName', cp.display_name,
                    'scorePercent', cp.score_percent,
                    'correctCount', cp.correct_count,
                    'totalQuestions', cp.total_questions,
                    'durationSeconds', cp.duration_seconds,
                    'completedAt', cp.completed_at
                  ) ORDER BY cp.score_percent DESC NULLS LAST, cp.duration_seconds ASC NULLS LAST
                ) FROM challenge_participants cp WHERE cp.challenge_id = qc.id),
                '[]'::json
              ) AS participants
       FROM quiz_challenges qc
       WHERE qc.creator_user_id = $1
          OR EXISTS (
            SELECT 1 FROM challenge_participants cp
            WHERE cp.challenge_id = qc.id AND cp.user_id = $1
          )
       ORDER BY qc.created_at DESC`,
      [req.user!.id]
    );

    res.json({
      challenges: result.rows.map((r) => ({
        id: Number(r.id),
        shareCode: r.share_code,
        creatorUserId: Number(r.creator_user_id),
        quizId: Number(r.quiz_id),
        courseName: r.course_name,
        quizTitle: r.quiz_title,
        mode: r.mode,
        status: r.status,
        participants: r.participants,
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

challengesRouter.post('/', async (req, res, next) => {
  try {
    const body = createChallengeSchema.parse(req.body);

    const quizRes = await query<{
      id: string;
      title: string;
      course_name: string;
    }>(
      `SELECT q.id, q.title, c.name AS course_name
       FROM quizzes q
       JOIN courses c ON c.id = q.course_id
       WHERE q.id = $1 AND q.user_id = $2`,
      [body.quizId, req.user!.id]
    );
    const quiz = quizRes.rows[0];
    if (!quiz) {
      throw new AppError(404, 'Quiz not found.');
    }

    const qRes = await query<{
      id: string;
      question_order: number;
      topic: string;
      prompt: string;
      options: string[];
      correct_index: number;
      explanation: string;
    }>(
      `SELECT id, question_order, topic, prompt, options, correct_index, explanation
       FROM questions WHERE quiz_id = $1 ORDER BY question_order ASC`,
      [body.quizId]
    );

    if (qRes.rows.length === 0) {
      throw new AppError(400, 'Cannot create a peer challenge from an empty quiz.');
    }

    const snapshot: SnapshotQuestion[] = qRes.rows.map((q) => ({
      id: Number(q.id),
      order: q.question_order,
      topic: q.topic,
      prompt: q.prompt,
      options: q.options,
      correctIndex: q.correct_index,
      explanation: q.explanation,
    }));

    const shareCode = `SF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const inserted = await query<{ id: string; share_code: string; created_at: string }>(
      `INSERT INTO quiz_challenges
         (share_code, creator_user_id, quiz_id, course_name, quiz_title, mode, status, questions_snapshot)
       VALUES ($1, $2, $3, $4, $5, $6, 'open', $7::jsonb)
       RETURNING id, share_code, created_at`,
      [shareCode, req.user!.id, body.quizId, quiz.course_name, quiz.title, body.mode, JSON.stringify(snapshot)]
    );

    const challengeId = Number(inserted.rows[0].id);

    await query(
      `INSERT INTO challenge_participants (challenge_id, user_id, display_name)
       VALUES ($1, $2, $3)
       ON CONFLICT (challenge_id, user_id) DO NOTHING`,
      [challengeId, req.user!.id, req.user!.fullName]
    );

    res.status(201).json({
      challenge: {
        id: challengeId,
        shareCode: inserted.rows[0].share_code,
        courseName: quiz.course_name,
        quizTitle: quiz.title,
        mode: body.mode,
        questionCount: snapshot.length,
        createdAt: inserted.rows[0].created_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

challengesRouter.post('/join', async (req, res, next) => {
  try {
    const body = joinChallengeSchema.parse(req.body);
    const found = await query<{
      id: string;
      share_code: string;
      course_name: string;
      quiz_title: string;
      mode: string;
      status: string;
    }>('SELECT id, share_code, course_name, quiz_title, mode, status FROM quiz_challenges WHERE share_code = $1', [
      body.shareCode,
    ]);

    const challenge = found.rows[0];
    if (!challenge) {
      throw new AppError(404, 'No quiz challenge or pair session found for that invite code.');
    }

    const challengeId = Number(challenge.id);
    if (challenge.mode === 'pair') {
      const pCount = await query<{ cnt: string }>(
        'SELECT COUNT(*) AS cnt FROM challenge_participants WHERE challenge_id = $1 AND user_id != $2',
        [challengeId, req.user!.id]
      );
      if (Number(pCount.rows[0].cnt) >= 2) {
        throw new AppError(409, 'This pair quiz session already has two participants.');
      }
    }

    await query(
      `INSERT INTO challenge_participants (challenge_id, user_id, display_name)
       VALUES ($1, $2, $3)
       ON CONFLICT (challenge_id, user_id) DO NOTHING`,
      [challengeId, req.user!.id, req.user!.fullName]
    );

    await query(`UPDATE quiz_challenges SET status = 'active' WHERE id = $1 AND status = 'open'`, [
      challengeId,
    ]);

    res.json({
      challenge: {
        id: challengeId,
        shareCode: challenge.share_code,
        courseName: challenge.course_name,
        quizTitle: challenge.quiz_title,
        mode: challenge.mode,
        status: 'active',
      },
    });
  } catch (err) {
    next(err);
  }
});

challengesRouter.get('/:id', async (req, res, next) => {
  try {
    const challengeId = Number(req.params.id);
    const membership = await query(
      'SELECT 1 FROM challenge_participants WHERE challenge_id = $1 AND user_id = $2',
      [challengeId, req.user!.id]
    );
    if (membership.rows.length === 0) {
      throw new AppError(403, 'Join this challenge with its invite code first.');
    }

    const chRes = await query<{
      id: string;
      share_code: string;
      course_name: string;
      quiz_title: string;
      mode: string;
      status: string;
      questions_snapshot: SnapshotQuestion[];
      created_at: string;
    }>('SELECT * FROM quiz_challenges WHERE id = $1', [challengeId]);

    const ch = chRes.rows[0];
    if (!ch) {
      throw new AppError(404, 'Challenge not found.');
    }

    const participantsRes = await query<{
      user_id: string;
      display_name: string;
      score_percent: string | null;
      correct_count: number | null;
      total_questions: number | null;
      duration_seconds: number | null;
      completed_at: string | null;
    }>(
      `SELECT user_id, display_name, score_percent, correct_count, total_questions, duration_seconds, completed_at
       FROM challenge_participants
       WHERE challenge_id = $1
       ORDER BY score_percent DESC NULLS LAST, duration_seconds ASC NULLS LAST`,
      [challengeId]
    );

    res.json({
      challenge: {
        id: Number(ch.id),
        shareCode: ch.share_code,
        courseName: ch.course_name,
        quizTitle: ch.quiz_title,
        mode: ch.mode,
        status: ch.status,
        createdAt: ch.created_at,
      },
      questions: ch.questions_snapshot.map((q) => ({
        id: q.id,
        order: q.order,
        topic: q.topic,
        prompt: q.prompt,
        options: q.options,
      })),
      participants: participantsRes.rows.map((p) => ({
        userId: Number(p.user_id),
        displayName: p.display_name,
        scorePercent: p.score_percent !== null ? Number(p.score_percent) : null,
        correctCount: p.correct_count,
        totalQuestions: p.total_questions,
        durationSeconds: p.duration_seconds,
        completedAt: p.completed_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

challengesRouter.post('/:id/submit', async (req, res, next) => {
  try {
    const challengeId = Number(req.params.id);
    const body = submitChallengeSchema.parse(req.body);

    const chRes = await query<{
      id: string;
      quiz_id: string;
      mode: string;
      questions_snapshot: SnapshotQuestion[];
    }>(
      `SELECT qc.id, qc.quiz_id, qc.mode, qc.questions_snapshot
       FROM quiz_challenges qc
       JOIN challenge_participants cp ON cp.challenge_id = qc.id
       WHERE qc.id = $1 AND cp.user_id = $2`,
      [challengeId, req.user!.id]
    );

    const ch = chRes.rows[0];
    if (!ch) {
      throw new AppError(404, 'Challenge session not found or you have not joined it.');
    }

    const answerMap = new Map<number, number>();
    for (const a of body.answers) {
      answerMap.set(a.questionId, a.selectedIndex);
    }

    let correctCount = 0;
    const answersDetail: AnswerDetail[] = [];
    const review = ch.questions_snapshot.map((q) => {
      const selected = answerMap.has(q.id) ? answerMap.get(q.id)! : -1;
      const isCorrect = selected === q.correctIndex;
      if (isCorrect) correctCount += 1;
      answersDetail.push({
        questionId: q.id,
        topic: q.topic,
        selectedIndex: selected,
        correctIndex: q.correctIndex,
        isCorrect,
      });
      return {
        questionId: q.id,
        topic: q.topic,
        prompt: q.prompt,
        options: q.options,
        selectedIndex: selected,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const total = ch.questions_snapshot.length;
    const scorePercent = Math.round((correctCount / Math.max(1, total)) * 10000) / 100;
    const topicBreakdown = computeTopicPerformance(answersDetail);

    await query(
      `UPDATE challenge_participants
       SET score_percent = $3,
           correct_count = $4,
           total_questions = $5,
           duration_seconds = $6,
           answers_detail = $7::jsonb,
           completed_at = NOW()
       WHERE challenge_id = $1 AND user_id = $2`,
      [challengeId, req.user!.id, scorePercent, correctCount, total, body.durationSeconds, JSON.stringify(answersDetail)]
    );

    // Check if all joined participants have completed
    const pendingRes = await query<{ cnt: string }>(
      'SELECT COUNT(*) AS cnt FROM challenge_participants WHERE challenge_id = $1 AND completed_at IS NULL',
      [challengeId]
    );
    if (Number(pendingRes.rows[0].cnt) === 0) {
      await query(`UPDATE quiz_challenges SET status = 'completed' WHERE id = $1`, [challengeId]);
    }

    res.status(201).json({
      result: {
        challengeId,
        mode: ch.mode,
        scorePercent,
        correctCount,
        totalQuestions: total,
        durationSeconds: body.durationSeconds,
        topicBreakdown,
        review,
      },
    });
  } catch (err) {
    next(err);
  }
});
