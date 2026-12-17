import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { runMigrations } from '../src/db/migrate.js';
import { pool, query } from '../src/db/pool.js';

const app = createApp();
const testEmail1 = `student_test_${Date.now()}@example.edu`;
const testEmail2 = `peer_test_${Date.now()}@example.edu`;

let token1 = '';
let token2 = '';
let courseId = 0;
let materialId = 0;
let quizId = 0;

beforeAll(async () => {
  await runMigrations();
});

afterAll(async () => {
  await query('DELETE FROM users WHERE email IN ($1, $2)', [testEmail1, testEmail2]);
  await pool.end();
});

describe('StudyFlow REST API end-to-end integration', () => {
  it('GET /api/health returns healthy database status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database.ok).toBe(true);
  });

  it('registers two students and authenticates them via JWT', async () => {
    const r1 = await request(app).post('/api/auth/register').send({
      fullName: 'Alice Student',
      email: testEmail1,
      password: 'SecurePassword123!',
    });
    expect(r1.status).toBe(201);
    expect(r1.body.token).toBeTruthy();
    token1 = r1.body.token;

    const r2 = await request(app).post('/api/auth/register').send({
      fullName: 'Bob Peer',
      email: testEmail2,
      password: 'SecurePassword123!',
    });
    expect(r2.status).toBe(201);
    token2 = r2.body.token;
  });

  it('creates a course workspace, uploads lecture notes with teacher attribution, and enforces privacy', async () => {
    const courseRes = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        name: 'Distributed Systems',
        code: 'CS-401',
        semester: '2026/27',
        description: 'Consensus, Raft, replication, and fault tolerance.',
      });
    expect(courseRes.status).toBe(201);
    courseId = courseRes.body.course.id;

    const uploadRes = await request(app)
      .post('/api/materials/upload')
      .set('Authorization', `Bearer ${token1}`)
      .field('courseId', String(courseId))
      .field('title', 'Lecture 1: Consensus & Raft')
      .field('authorName', 'dr inż. Adam Krechowicz')
      .field('sourceReference', 'CS-401 Lecture Notes')
      .field(
        'pastedText',
        'Consensus protocols allow distributed nodes to agree on a replicated state machine log despite network partitions and node failures. Raft decomposes consensus into leader election, log replication, and safety guarantees. Every Raft node operates in one of three states: leader, follower, or candidate. A leader appends client commands to its log and replicates entries to followers before committing them once a majority quorum acknowledges receipt.'
      );
    expect(uploadRes.status).toBe(201);
    materialId = uploadRes.body.material.id;

    // Privacy check (Slide 8 & 9): User 2 must NOT see User 1's material
    const unauthorizedView = await request(app)
      .get(`/api/materials/${materialId}`)
      .set('Authorization', `Bearer ${token2}`);
    expect(unauthorizedView.status).toBe(404);
  });

  it('generates structured summary and quiz, takes quiz, tracks weak topics, and supports peer challenge', async () => {
    const sumRes = await request(app)
      .post('/api/ai/summaries')
      .set('Authorization', `Bearer ${token1}`)
      .send({ materialId });
    expect(sumRes.status).toBe(201);
    expect(sumRes.body.summary.keyConcepts.length).toBeGreaterThanOrEqual(2);

    const quizRes = await request(app)
      .post('/api/ai/quizzes')
      .set('Authorization', `Bearer ${token1}`)
      .send({ materialId, questionCount: 4, difficulty: 'medium' });
    expect(quizRes.status).toBe(201);
    quizId = quizRes.body.quiz.id;

    const quizDetail = await request(app)
      .get(`/api/quizzes/${quizId}`)
      .set('Authorization', `Bearer ${token1}`);
    expect(quizDetail.status).toBe(200);
    expect(quizDetail.body.questions.length).toBeGreaterThanOrEqual(3);

    const answers = quizDetail.body.questions.map((q: { id: number }) => ({
      questionId: q.id,
      selectedIndex: 0,
    }));

    const attemptRes = await request(app)
      .post(`/api/quizzes/${quizId}/attempts`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ answers, durationSeconds: 42 });
    expect(attemptRes.status).toBe(201);
    expect(attemptRes.body.attempt.totalQuestions).toBe(quizDetail.body.questions.length);

    // Peer challenge flow
    const chCreate = await request(app)
      .post('/api/challenges')
      .set('Authorization', `Bearer ${token1}`)
      .send({ quizId, mode: 'challenge' });
    expect(chCreate.status).toBe(201);
    const shareCode = chCreate.body.challenge.shareCode;

    const chJoin = await request(app)
      .post('/api/challenges/join')
      .set('Authorization', `Bearer ${token2}`)
      .send({ shareCode });
    expect(chJoin.status).toBe(200);

    // Progress overview + student data export
    const progRes = await request(app)
      .get('/api/progress/overview')
      .set('Authorization', `Bearer ${token1}`);
    expect(progRes.status).toBe(200);
    expect(progRes.body.stats.attempts).toBe(1);

    const exportRes = await request(app)
      .get('/api/progress/export')
      .set('Authorization', `Bearer ${token1}`);
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.courses).toHaveLength(1);

    // Step-by-step study plan + step quiz + side AI tutor chat
    const planRes = await request(app)
      .get(`/api/courses/${courseId}/study-plan`)
      .set('Authorization', `Bearer ${token1}`);
    expect(planRes.status).toBe(200);
    expect(planRes.body.steps.length).toBeGreaterThanOrEqual(3);

    const stepId = planRes.body.steps[0].id;
    const stepQuizRes = await request(app)
      .post(`/api/courses/${courseId}/study-plan/${stepId}/quiz`)
      .set('Authorization', `Bearer ${token1}`);
    expect(stepQuizRes.status).toBe(201);
    expect(stepQuizRes.body.quizId).toBeGreaterThan(0);

    const tutorRes = await request(app)
      .post(`/api/courses/${courseId}/tutor`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ message: 'Explain Raft leader election simply' });
    expect(tutorRes.status).toBe(201);
    expect(tutorRes.body.assistantMessage.content.length).toBeGreaterThan(20);
  });

  it('cascades deletion of material to all generated summaries and quizzes (Teachers Rights)', async () => {
    const delRes = await request(app)
      .delete(`/api/materials/${materialId}`)
      .set('Authorization', `Bearer ${token1}`);
    expect(delRes.status).toBe(200);

    const quizCheck = await request(app)
      .get(`/api/quizzes/${quizId}`)
      .set('Authorization', `Bearer ${token1}`);
    expect(quizCheck.status).toBe(404);
  });

  it('revokes JWT server-side on logout so reused tokens are rejected with 401', async () => {
    const outRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token2}`);
    expect(outRes.status).toBe(200);

    const reused = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token2}`);
    expect(reused.status).toBe(401);
  });
});
