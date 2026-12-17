import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { requireAuth, revokeToken, signToken } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { getClientIp, recordSecurityEvent } from '../services/auditService.js';

export const authRouter = Router();

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .refine((v) => /[a-z]/.test(v) && /[A-Z]/.test(v) && /\d/.test(v), {
      message: 'Password must include uppercase, lowercase, and at least one number.',
    }),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

authRouter.post('/register', async (req, res, next) => {
  try {
    const body = registerSchema.parse(req.body);
    const existing = await query('SELECT id FROM users WHERE email = $1', [body.email]);
    if (existing.rows.length > 0) {
      throw new AppError(409, 'An account with this email address already exists.');
    }

    const passwordHash = await bcrypt.hash(body.password, 12);
    const inserted = await query<{
      id: string;
      full_name: string;
      email: string;
      role: 'student' | 'admin';
      created_at: string;
    }>(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, 'student')
       RETURNING id, full_name, email, role, created_at`,
      [body.fullName, body.email, passwordHash]
    );

    const row = inserted.rows[0];
    const user = {
      id: Number(row.id),
      fullName: row.full_name,
      email: row.email,
      role: row.role,
    };

    const token = signToken(user);
    await recordSecurityEvent({
      userId: user.id,
      eventType: 'REGISTER',
      outcome: 'success',
      ipAddress: getClientIp(req),
      detail: `Registered account ${user.email}`,
    });
    res.status(201).json({
      token,
      user: { ...user, createdAt: row.created_at },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const result = await query<{
      id: string;
      full_name: string;
      email: string;
      password_hash: string;
      role: 'student' | 'admin';
      is_active: boolean;
      created_at: string;
    }>(
      `SELECT id, full_name, email, password_hash, role, is_active, created_at
       FROM users WHERE email = $1`,
      [body.email]
    );

    const row = result.rows[0];
    if (!row) {
      await recordSecurityEvent({
        eventType: 'LOGIN_FAILED',
        outcome: 'failure',
        ipAddress: getClientIp(req),
        detail: `Unknown email ${body.email}`,
      });
      throw new AppError(401, 'Invalid email or password.');
    }

    if (!row.is_active) {
      await recordSecurityEvent({
        userId: Number(row.id),
        eventType: 'LOGIN_FAILED',
        outcome: 'failure',
        ipAddress: getClientIp(req),
        detail: 'Suspended account login attempt',
      });
      throw new AppError(403, 'This account has been deactivated by an administrator.');
    }

    const valid = await bcrypt.compare(body.password, row.password_hash);
    if (!valid) {
      await recordSecurityEvent({
        userId: Number(row.id),
        eventType: 'LOGIN_FAILED',
        outcome: 'failure',
        ipAddress: getClientIp(req),
        detail: 'Invalid password',
      });
      throw new AppError(401, 'Invalid email or password.');
    }

    const user = {
      id: Number(row.id),
      fullName: row.full_name,
      email: row.email,
      role: row.role,
    };

    const token = signToken(user);
    await recordSecurityEvent({
      userId: user.id,
      eventType: 'LOGIN_SUCCESS',
      outcome: 'success',
      ipAddress: getClientIp(req),
      detail: `Signed in (${user.role})`,
    });
    res.json({
      token,
      user: { ...user, createdAt: row.created_at },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const result = await query<{
      id: string;
      full_name: string;
      email: string;
      role: 'student' | 'admin';
      created_at: string;
    }>('SELECT id, full_name, email, role, created_at FROM users WHERE id = $1', [req.user!.id]);

    const row = result.rows[0];
    if (!row) {
      throw new AppError(404, 'User not found.');
    }

    res.json({
      user: {
        id: Number(row.id),
        fullName: row.full_name,
        email: row.email,
        role: row.role,
        createdAt: row.created_at,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', requireAuth, async (req, res, next) => {
  try {
    if (req.user?.jti) {
      await revokeToken(req.user.jti, req.user.id, req.user.tokenExp);
    }
    await recordSecurityEvent({
      userId: req.user!.id,
      eventType: 'LOGOUT',
      outcome: 'success',
      ipAddress: getClientIp(req),
      detail: 'JWT token revoked server-side',
    });
    res.json({ message: 'Signed out and session token revoked.' });
  } catch (err) {
    next(err);
  }
});
