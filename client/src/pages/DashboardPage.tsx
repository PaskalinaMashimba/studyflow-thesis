import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, type CourseCard, type TopicStat } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MasteryBadge } from '../components/MasteryBadge';
import { useAuth } from '../context/AuthContext';

interface OverviewResponse {
  stats: {
    courses: number;
    materials: number;
    summaries: number;
    quizzes: number;
    attempts: number;
    overallAverage: number;
  };
  weakTopics: TopicStat[];
}

const SOFT_PALETTE_MAP: Record<string, string> = {
  '#1B2A4A': '#96CCEB',
  '#1E6B52': '#B8DDF2',
  '#B8551C': '#D8CFC0',
  '#4A306D': '#8E949E',
};

function softCourseAccent(raw: string): string {
  return SOFT_PALETTE_MAP[raw?.toUpperCase()] || raw || '#96CCEB';
}

export function DashboardPage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState<CourseCard[]>([]);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [semester, setSemester] = useState('2026/27 Winter');
  const [color, setColor] = useState('#96CCEB');
  const [saving, setSaving] = useState(false);

  const [courseToDelete, setCourseToDelete] = useState<CourseCard | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cRes, oRes] = await Promise.all([
        apiRequest<{ courses: CourseCard[] }>('/courses'),
        apiRequest<OverviewResponse>('/progress/overview'),
      ]);
      setCourses(cRes.courses);
      setOverview(oRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load courses.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateCourse = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiRequest('/courses', {
        method: 'POST',
        body: JSON.stringify({ name, code, semester, description: '', color }),
      });
      setName('');
      setCode('');
      setShowCreate(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create course.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteCourse = async () => {
    if (!courseToDelete) return;
    try {
      await apiRequest(`/courses/${courseToDelete.id}`, { method: 'DELETE' });
      setCourseToDelete(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
      setCourseToDelete(null);
    }
  };

  const firstName = user?.fullName?.split(' ')[0] || 'Student';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Hi, {firstName}</h1>
          <p className="page-subtitle">Your courses and study progress.</p>
        </div>
        <button
          type="button"
          className="btn btn-accent"
          onClick={() => setShowCreate((v) => !v)}
          aria-expanded={showCreate}
        >
          <Plus size={18} aria-hidden="true" /> New Course
        </button>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {showCreate && (
        <section className="card" style={{ marginBottom: '1.5rem' }} aria-label="Create new course">
          <h2 className="card-title">New Course</h2>
          <form onSubmit={handleCreateCourse}>
            <div className="grid-2">
              <div className="form-group">
                <label htmlFor="course-name">Course Name</label>
                <input
                  id="course-name"
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Algorithms"
                />
              </div>
              <div className="form-group">
                <label htmlFor="course-code">Code (optional)</label>
                <input
                  id="course-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. CS-205"
                />
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label htmlFor="course-semester">Term</label>
                <input
                  id="course-semester"
                  type="text"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="course-color">Color</label>
                <select id="course-color" value={color} onChange={(e) => setColor(e.target.value)}>
                  <option value="#96CCEB">Baby Blue</option>
                  <option value="#B8DDF2">Soft Sky</option>
                  <option value="#D8CFC0">Warm Beige</option>
                  <option value="#8E949E">Neutral Gray</option>
                </select>
              </div>
            </div>

            <div className="flex-wrap-gap">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving…' : 'Create'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {overview && (
        <section className="summary-strip" aria-label="Quick stats">
          <div className="summary-metric">
            <strong>{overview.stats.courses}</strong>
            <span>Courses</span>
          </div>
          <div className="summary-metric">
            <strong>{overview.stats.materials}</strong>
            <span>Materials</span>
          </div>
          <div className="summary-metric">
            <strong>{overview.stats.quizzes}</strong>
            <span>Quizzes</span>
          </div>
          <div className="summary-metric">
            <strong>{overview.stats.overallAverage}%</strong>
            <span>Avg Score</span>
          </div>
          {overview.weakTopics.length > 0 && (
            <div style={{ marginInlineStart: 'auto' }} className="flex-wrap-gap">
              <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>Focus on:</span>
              {overview.weakTopics.slice(0, 3).map((t) => (
                <Link key={t.topic} to="/progress" className="badge badge-weak">
                  {t.topic}
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      <section aria-label="Courses">
        {loading ? (
          <div className="card">Loading courses…</div>
        ) : courses.length === 0 ? (
          <div className="card">
            <p style={{ marginTop: 0 }}>No courses yet.</p>
            <button type="button" className="btn btn-accent" onClick={() => setShowCreate(true)}>
              <Plus size={18} aria-hidden="true" /> Add First Course
            </button>
          </div>
        ) : (
          <div className="grid-courses">
            {courses.map((course) => (
              <article
                key={course.id}
                className="card"
                style={{
                  borderTop: `4px solid ${softCourseAccent(course.color)}`,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '1rem',
                }}
              >
                <div>
                  <div className="row-between" style={{ marginBottom: '0.55rem' }}>
                    <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {course.code || course.semester}
                    </span>
                    <MasteryBadge level={course.mastery.level} />
                  </div>

                  <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.18rem', color: 'var(--gray-dark)' }}>
                    <Link to={`/courses/${course.id}`}>{course.name}</Link>
                  </h2>

                  <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                    {course.counts.materials} material{course.counts.materials === 1 ? '' : 's'} · {course.counts.quizzes}{' '}
                    quiz{course.counts.quizzes === 1 ? '' : 'zes'}
                    {course.mastery.attemptCount > 0 ? ` · ${course.mastery.recentAverageScore}% avg` : ''}
                  </div>
                </div>

                <div>
                  {course.mastery.attemptCount > 0 && (
                    <div className="progress-track" style={{ marginBottom: '1rem' }}>
                      <div
                        className="progress-fill"
                        style={{
                          width: `${course.mastery.recentAverageScore}%`,
                          background: softCourseAccent(course.color),
                        }}
                      />
                    </div>
                  )}

                  <div className="row-between">
                    <Link to={`/courses/${course.id}`} className="btn btn-primary btn-sm">
                      Open <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label={`Delete ${course.name}`}
                      onClick={() => setCourseToDelete(course)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(courseToDelete)}
        title="Delete course?"
        description={`This deletes "${courseToDelete?.name ?? ''}" and all materials, summaries, and quizzes inside it.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        onConfirm={confirmDeleteCourse}
        onCancel={() => setCourseToDelete(null)}
      />
    </div>
  );
}
