const API_BASE = import.meta.env.VITE_API_URL || '/api';

export interface User {
  id: number;
  fullName: string;
  email: string;
  role: 'student' | 'admin';
  createdAt?: string;
}

export interface MasteryAssessment {
  level: 'Beginner' | 'Medium' | 'Expert';
  averageScore: number;
  recentAverageScore: number;
  attemptCount: number;
  consistencyScore: number;
  rationale: string;
}

export interface TopicStat {
  topic: string;
  correct: number;
  total: number;
  accuracyPercent: number;
  isWeak: boolean;
}

export interface CourseCard {
  id: number;
  name: string;
  code: string;
  semester: string;
  description: string;
  color: string;
  createdAt: string;
  counts: {
    materials: number;
    summaries: number;
    quizzes: number;
    attempts: number;
  };
  mastery: MasteryAssessment;
  weakTopics: TopicStat[];
}

export function getStoredToken(): string | null {
  return localStorage.getItem('studyflow_token');
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem('studyflow_token', token);
  } else {
    localStorage.removeItem('studyflow_token');
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message =
      typeof data === 'object' && data && 'error' in data
        ? String((data as { error: string }).error)
        : `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data as T;
}
