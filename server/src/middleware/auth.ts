import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../db/pool.js';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: 'student' | 'admin';
  jti?: string;
  tokenExp?: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

interface JwtPayload {
  sub: string;
  email: string;
  role: 'student' | 'admin';
  jti?: string;
  exp?: number;
}

export function signToken(user: AuthUser): string {
  const jti = crypto.randomUUID();
  return jwt.sign(
    {
      sub: String(user.id),
      email: user.email,
      role: user.role,
      jti,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
}

export async function revokeToken(jti: string, userId: number, expUnix?: number): Promise<void> {
  const expiresAt = expUnix ? new Date(expUnix * 1000) : new Date(Date.now() + 7 * 24 * 3600 * 1000);
  await query(
    `INSERT INTO revoked_tokens (jti, user_id, expires_at)
     VALUES ($1, $2, $3)
     ON CONFLICT (jti) DO NOTHING`,
    [jti, userId, expiresAt.toISOString()]
  );
  // Best-effort opportunistic cleanup of expired revocations
  void query('DELETE FROM revoked_tokens WHERE expires_at < NOW()').catch(() => undefined);
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication token is required.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    const userId = Number(decoded.sub);
    if (!Number.isFinite(userId)) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }

    if (decoded.jti) {
      const revoked = await query('SELECT 1 FROM revoked_tokens WHERE jti = $1', [decoded.jti]);
      if (revoked.rows.length > 0) {
        res.status(401).json({ error: 'Session has been signed out. Please sign in again.' });
        return;
      }
    }

    const result = await query<{
      id: string;
      email: string;
      full_name: string;
      role: 'student' | 'admin';
      is_active: boolean;
    }>('SELECT id, email, full_name, role, is_active FROM users WHERE id = $1', [userId]);

    const row = result.rows[0];
    if (!row || !row.is_active) {
      res.status(401).json({ error: 'Account is inactive or no longer exists.' });
      return;
    }

    req.user = {
      id: Number(row.id),
      email: row.email,
      fullName: row.full_name,
      role: row.role,
      jti: decoded.jti,
      tokenExp: decoded.exp,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges are required for this action.' });
    return;
  }
  next();
}
