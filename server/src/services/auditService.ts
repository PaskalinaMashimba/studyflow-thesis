import type { Request } from 'express';
import { query } from '../db/pool.js';

export type SecurityEventType =
  | 'REGISTER'
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'LOGOUT'
  | 'MATERIAL_DELETED'
  | 'ACCOUNT_STATUS_CHANGED';

export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : typeof fwd === 'string' ? fwd.split(',')[0] : req.ip;
  return (raw || 'unknown').trim().slice(0, 64);
}

export async function recordSecurityEvent(params: {
  userId?: number | null;
  eventType: SecurityEventType;
  outcome: 'success' | 'failure';
  ipAddress: string;
  detail?: string;
}): Promise<void> {
  try {
    await query(
      `INSERT INTO security_audit_logs (user_id, event_type, outcome, ip_address, detail)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        params.userId ?? null,
        params.eventType,
        params.outcome,
        params.ipAddress,
        (params.detail ?? '').slice(0, 200),
      ]
    );
  } catch (err) {
    console.error('[Audit] Failed to record security event:', err);
  }
}
