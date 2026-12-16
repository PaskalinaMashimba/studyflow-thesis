import crypto from 'node:crypto';
import { query } from '../db/pool.js';

export type JobStatus = 'queued' | 'chunking' | 'generating' | 'validating' | 'completed' | 'failed';

export async function createAiJob(
  userId: number,
  materialId: number,
  jobType: 'summary' | 'quiz'
): Promise<string> {
  const id = `job_${crypto.randomBytes(8).toString('hex')}`;
  await query(
    `INSERT INTO ai_jobs (id, user_id, material_id, job_type, status, progress_percent)
     VALUES ($1, $2, $3, $4, 'queued', 5)`,
    [id, userId, materialId, jobType]
  );
  return id;
}

export async function updateAiJobProgress(
  jobId: string,
  status: JobStatus,
  progressPercent: number
): Promise<void> {
  await query(
    `UPDATE ai_jobs
     SET status = $2, progress_percent = $3, updated_at = NOW()
     WHERE id = $1`,
    [jobId, status, Math.min(100, Math.max(0, progressPercent))]
  );
}

export async function completeAiJob(
  jobId: string,
  resultId: number,
  provider: string,
  retryCount: number,
  durationMs: number
): Promise<void> {
  await query(
    `UPDATE ai_jobs
     SET status = 'completed',
         progress_percent = 100,
         result_id = $2,
         provider = $3,
         retry_count = $4,
         duration_ms = $5,
         updated_at = NOW()
     WHERE id = $1`,
    [jobId, resultId, provider, retryCount, durationMs]
  );
}

export async function failAiJob(jobId: string, errorMessage: string): Promise<void> {
  await query(
    `UPDATE ai_jobs
     SET status = 'failed',
         error_message = $2,
         updated_at = NOW()
     WHERE id = $1`,
    [jobId, errorMessage.slice(0, 500)]
  );
}
