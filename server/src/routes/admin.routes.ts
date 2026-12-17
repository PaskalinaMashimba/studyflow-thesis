import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { getClientIp, recordSecurityEvent } from '../services/auditService.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireAdmin);

const updateUserSchema = z.object({
  role: z.enum(['student', 'admin']).optional(),
  isActive: z.boolean().optional(),
});

/**
 * Admin User Management (Slide 10 & Slide 12):
 * Admins manage user accounts and view aggregate system health metrics ONLY.
 * Private student materials, extracted text, and summaries are intentionally never exposed here.
 */
adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const [statsRes, usersRes, auditRes] = await Promise.all([
      query<{
        total_users: string;
        active_users: string;
        total_courses: string;
        total_materials: string;
        total_summaries: string;
        total_quizzes: string;
        total_attempts: string;
        total_challenges: string;
      }>(`
        SELECT
          (SELECT COUNT(*) FROM users) AS total_users,
          (SELECT COUNT(*) FROM users WHERE is_active = TRUE) AS active_users,
          (SELECT COUNT(*) FROM courses) AS total_courses,
          (SELECT COUNT(*) FROM materials) AS total_materials,
          (SELECT COUNT(*) FROM summaries) AS total_summaries,
          (SELECT COUNT(*) FROM quizzes) AS total_quizzes,
          (SELECT COUNT(*) FROM attempts) AS total_attempts,
          (SELECT COUNT(*) FROM quiz_challenges) AS total_challenges
      `),
      query<{
        id: string;
        full_name: string;
        email: string;
        role: string;
        is_active: boolean;
        created_at: string;
        course_count: string;
        material_count: string;
        attempt_count: string;
      }>(`
        SELECT u.id, u.full_name, u.email, u.role, u.is_active, u.created_at,
               (SELECT COUNT(*) FROM courses c WHERE c.user_id = u.id) AS course_count,
               (SELECT COUNT(*) FROM materials m WHERE m.user_id = u.id) AS material_count,
               (SELECT COUNT(*) FROM attempts a WHERE a.user_id = u.id) AS attempt_count
        FROM users u
        ORDER BY u.created_at DESC
      `),
      query<{
        id: string;
        event_type: string;
        outcome: string;
        ip_address: string;
        detail: string;
        created_at: string;
      }>(`
        SELECT id, event_type, outcome, ip_address, detail, created_at
        FROM security_audit_logs
        ORDER BY created_at DESC
        LIMIT 25
      `),
    ]);

    const s = statsRes.rows[0];
    res.json({
      stats: {
        totalUsers: Number(s.total_users),
        activeUsers: Number(s.active_users),
        totalCourses: Number(s.total_courses),
        totalMaterials: Number(s.total_materials),
        totalSummaries: Number(s.total_summaries),
        totalQuizzes: Number(s.total_quizzes),
        totalAttempts: Number(s.total_attempts),
        totalChallenges: Number(s.total_challenges),
      },
      users: usersRes.rows.map((u) => ({
        id: Number(u.id),
        fullName: u.full_name,
        email: u.email,
        role: u.role,
        isActive: u.is_active,
        courseCount: Number(u.course_count),
        materialCount: Number(u.material_count),
        attemptCount: Number(u.attempt_count),
        createdAt: u.created_at,
      })),
      auditLogs: auditRes.rows.map((a) => ({
        id: Number(a.id),
        eventType: a.event_type,
        outcome: a.outcome,
        ipAddress: a.ip_address,
        detail: a.detail,
        createdAt: a.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/users/:id', async (req, res, next) => {
  try {
    const targetId = Number(req.params.id);
    const body = updateUserSchema.parse(req.body);

    if (targetId === req.user!.id && body.isActive === false) {
      throw new AppError(400, 'Administrators cannot deactivate their own active account.');
    }

    const updated = await query<{
      id: string;
      full_name: string;
      email: string;
      role: string;
      is_active: boolean;
    }>(
      `UPDATE users
       SET role = COALESCE($2, role),
           is_active = COALESCE($3, is_active),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, full_name, email, role, is_active`,
      [targetId, body.role, body.isActive]
    );

    if (updated.rows.length === 0) {
      throw new AppError(404, 'User not found.');
    }

    const row = updated.rows[0];
    await recordSecurityEvent({
      userId: req.user!.id,
      eventType: 'ACCOUNT_STATUS_CHANGED',
      outcome: 'success',
      ipAddress: getClientIp(req),
      detail: `Updated user ${row.email} (active=${row.is_active}, role=${row.role})`,
    });
    res.json({
      user: {
        id: Number(row.id),
        fullName: row.full_name,
        email: row.email,
        role: row.role,
        isActive: row.is_active,
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/users/:id', async (req, res, next) => {
  try {
    const targetId = Number(req.params.id);
    if (targetId === req.user!.id) {
      throw new AppError(400, 'Administrators cannot delete their own account.');
    }
    const deleted = await query('DELETE FROM users WHERE id = $1 RETURNING id', [targetId]);
    if (deleted.rows.length === 0) {
      throw new AppError(404, 'User not found.');
    }
    res.json({ message: 'User account and all associated data permanently removed.' });
  } catch (err) {
    next(err);
  }
});
