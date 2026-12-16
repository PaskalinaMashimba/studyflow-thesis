export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'StudyFlow REST API',
    version: '1.0.0',
    description:
      'REST API for StudyFlow — a personal student learning management system with course workspaces, PDF text extraction, Gemini AI summaries & quizzes, weak-topic analytics, mastery levels, and peer quiz challenges.',
  },
  servers: [{ url: '/api', description: 'Primary API endpoint' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  paths: {
    '/health': { get: { summary: 'API & PostgreSQL health check', tags: ['System'] } },
    '/auth/register': { post: { summary: 'Register a new student account', tags: ['Auth'] } },
    '/auth/login': { post: { summary: 'Authenticate and receive JWT', tags: ['Auth'] } },
    '/auth/me': { get: { summary: 'Fetch authenticated user profile', tags: ['Auth'] } },
    '/courses': {
      get: { summary: 'List student course workspaces with mastery levels', tags: ['Courses'] },
      post: { summary: 'Create a new course workspace', tags: ['Courses'] },
    },
    '/courses/{id}': {
      get: { summary: 'Fetch single course workspace with materials, quizzes, and topic analytics', tags: ['Courses'] },
      patch: { summary: 'Update course workspace details', tags: ['Courses'] },
      delete: { summary: 'Delete course workspace and cascade delete children', tags: ['Courses'] },
    },
    '/materials/upload': {
      post: { summary: 'Upload PDF/TXT/MD study material with teacher/author attribution and extract text', tags: ['Materials'] },
    },
    '/materials/{id}': {
      get: { summary: 'Inspect material text, summaries, and linked quizzes', tags: ['Materials'] },
      delete: { summary: 'Permanently delete material and all generated summaries/quizzes', tags: ['Materials'] },
    },
    '/ai/summaries': { post: { summary: 'Generate structured summary from material text (sync or async job)', tags: ['AI'] } },
    '/ai/quizzes': { post: { summary: 'Generate topic-tagged MCQ quiz from material text (sync or async job)', tags: ['AI'] } },
    '/ai/jobs/{jobId}': { get: { summary: 'Poll asynchronous AI processing job status', tags: ['AI'] } },
    '/quizzes': {
      get: { summary: 'List quizzes across workspaces', tags: ['Quizzes'] },
      post: { summary: 'Create a manual quiz with custom questions and explanations', tags: ['Quizzes'] },
    },
    '/quizzes/{id}/attempts': { post: { summary: 'Submit quiz attempt and receive scoring, explanations, and weak topics', tags: ['Quizzes'] } },
    '/progress/overview': { get: { summary: 'Retrieve global stats, score trends, weak-topic analytics, and per-course mastery levels', tags: ['Progress'] } },
    '/progress/export': { get: { summary: 'Export complete personal learning data as JSON', tags: ['Progress'] } },
    '/challenges': {
      get: { summary: 'List peer challenges and pair quiz sessions', tags: ['Social Learning'] },
      post: { summary: 'Create a shareable peer challenge or pair quiz from a quiz snapshot', tags: ['Social Learning'] },
    },
    '/challenges/join': { post: { summary: 'Join a peer challenge or pair quiz using an invite code', tags: ['Social Learning'] } },
    '/admin/overview': { get: { summary: 'Admin user management and aggregate platform stats', tags: ['Admin'] } },
  },
};
