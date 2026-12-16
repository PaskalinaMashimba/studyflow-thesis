import { AlertTriangle, ArrowRight, BookOpen, FileText, Plus, Sparkles, Trash2 } from 'lucide-react';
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

  // Create workspace form
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [semester, setSemester] = useState('2026/27 Winter');
  const [description, setDescription] = useState('');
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
      setError(err instanceof Error ? err.message : 'Failed to load workspaces.');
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
        body: JSON.stringify({ name, code, semester, description, color }),
      });
      setName('');
      setCode('');
      setDescription('');
      setShowCreate(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create course workspace.');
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
      setError(err instanceof Error ? err.message : 'Failed to delete course.');
      setCourseToDelete(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome, {user?.fullName}</h1>
          <p className="page-subtitle">
            One workspace per course: organize materials, generate AI summaries &amp; quizzes, and close knowledge gaps.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-accent"
          onClick={() => setShowCreate((v) => !v)}
          aria-expanded={showCreate}
        >
          <Plus size={18} aria-hidden="true" /> New Course Workspace
        </button>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {showCreate && (
        <section className="card" style={{ marginBottom: '1.5rem' }} aria-label="Create new course workspace">
          <h2 className="card-title">Create Course Workspace</h2>
          <form onSubmit={handleCreateCourse}>
            <div className="grid-2">
              <div className="form-group">
                <label htmlFor="course-name">Course Name *</label>
                <input
                  id="course-name"
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Algorithms and Data Structures"
                />
              </div>
              <div className="form-group">
                <label htmlFor="course-code">Course Code</label>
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
                <label htmlFor="course-semester">Academic Term</label>
                <input
                  id="course-semester"
                  type="text"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="course-color">Accent Color</label>
                <select id="course-color" value={color} onChange={(e) => setColor(e.target.value)}>
                  <option value="#96CCEB">Baby Blue</option>
                  <option value="#B8DDF2">Soft Sky</option>
                  <option value="#D8CFC0">Warm Beige</option>
                  <option value="#8E949E">Neutral Gray</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="course-desc">Course Description</label>
              <textarea
                id="course-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Topics, syllabus highlights, or exam goals..."
                style={{ minHeight: 80 }}
              />
            </div>

            <div className="flex-wrap-gap">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Creating…' : 'Save Workspace'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {overview && (
        <section className="grid-kpi" aria-label="Learning statistics">
          <div className="kpi-card">
            <div className="kpi-label">Course Workspaces</div>
            <div className="kpi-value">{overview.stats.courses}</div>
            <div className="kpi-note">Active subjects</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Study Materials</div>
            <div className="kpi-value">{overview.stats.materials}</div>
            <div className="kpi-note">{overview.stats.summaries} AI summaries generated</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Self-Test Quizzes</div>
            <div className="kpi-value">{overview.stats.quizzes}</div>
            <div className="kpi-note">{overview.stats.attempts} attempts recorded</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Average Score</div>
            <div className="kpi-value">{overview.stats.overallAverage}%</div>
            <div className="kpi-note">
              {overview.weakTopics.length === 0
                ? 'No weak topics flagged'
                : `${overview.weakTopics.length} weak topic(s) to review`}
            </div>
          </div>
        </section>
      )}

      {overview && overview.weakTopics.length > 0 && (
        <section
          className="card"
          style={{ marginBottom: '1.75rem', borderLeft: '4px solid var(--crimson)' }}
          aria-label="Weak topics requiring revision"
        >
          <div className="row-between">
            <div className="flex-wrap-gap">
              <AlertTriangle size={20} color="var(--crimson)" aria-hidden="true" />
              <h2 className="card-title" style={{ margin: 0 }}>
                Weak Topics Detected (&lt; 70% Accuracy)
              </h2>
            </div>
            <Link to="/progress" className="btn btn-secondary btn-sm">
              Full Analytics <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="flex-wrap-gap" style={{ marginTop: '0.85rem' }}>
            {overview.weakTopics.map((t) => (
              <span key={t.topic} className="badge badge-weak">
                {t.topic}: {t.accuracyPercent}% ({t.correct}/{t.total})
              </span>
            ))}
          </div>
        </section>
      )}

      <section aria-label="Course workspaces">
        <div className="row-between" style={{ marginBottom: '1rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--navy)' }}>Your Course Workspaces</h2>
        </div>

        {loading ? (
          <div className="card">Loading your workspaces…</div>
        ) : courses.length === 0 ? (
          <div className="card">
            <p style={{ marginTop: 0 }}>You have no course workspaces yet. Create your first course to upload lecture notes.</p>
            <button type="button" className="btn btn-accent" onClick={() => setShowCreate(true)}>
              <Plus size={18} aria-hidden="true" /> Create First Course
            </button>
          </div>
        ) : (
          <div className="grid-courses">
            {courses.map((course) => (
              <article
                key={course.id}
                className="card"
                style={{
                  borderTop: `5px solid ${softCourseAccent(course.color)}`,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '1rem',
                }}
              >
                <div>
                  <div className="row-between" style={{ marginBottom: '0.5rem' }}>
                    <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {course.code || 'COURSE'} · {course.semester}
                    </span>
                    <MasteryBadge level={course.mastery.level} />
                  </div>

                  <h3 style={{ margin: '0.15rem 0 0.45rem', fontSize: '1.15rem', color: 'var(--navy)' }}>
                    <Link to={`/courses/${course.id}`}>{course.name}</Link>
                  </h3>

                  <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                    {course.description || 'No description added yet.'}
                  </p>
                </div>

                <div>
                  <div
                    className="flex-wrap-gap"
                    style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}>
                      <FileText size={14} aria-hidden="true" /> {course.counts.materials} materials
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}>
                      <Sparkles size={14} aria-hidden="true" /> {course.counts.summaries} summaries
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}>
                      <BookOpen size={14} aria-hidden="true" /> {course.counts.quizzes} quizzes
                    </span>
                  </div>

                  {course.mastery.attemptCount > 0 && (
                    <div style={{ marginBottom: '0.85rem' }}>
                      <div className="row-between" style={{ fontSize: '0.8rem', marginBottom: '0.25rem' }}>
                        <span>Recent quiz average</span>
                        <strong>{course.mastery.recentAverageScore}%</strong>
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{
                            width: `${course.mastery.recentAverageScore}%`,
                            background: softCourseAccent(course.color),
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {course.weakTopics.length > 0 && (
                    <div className="flex-wrap-gap" style={{ marginBottom: '0.85rem' }}>
                      {course.weakTopics.map((wt) => (
                        <span key={wt.topic} className="badge badge-weak" style={{ fontSize: '0.72rem' }}>
                          Weak: {wt.topic}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="row-between">
                    <Link to={`/courses/${course.id}`} className="btn btn-primary btn-sm">
                      Open Workspace <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      aria-label={`Delete ${course.name}`}
                      onClick={() => setCourseToDelete(course)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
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
        title="Delete course workspace?"
        description={`Deleting "${courseToDelete?.name ?? ''}" permanently removes all uploaded lecture materials, AI summaries, quizzes, and attempt history inside this workspace.`}
        confirmLabel="Delete Permanently"
        cancelLabel="Keep Workspace"
        destructive
        onConfirm={confirmDeleteCourse}
        onCancel={() => setCourseToDelete(null)}
      />
    </div>
  );
}
