import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, type MasteryAssessment, type TopicStat } from '../api/client';
import { MasteryBadge } from '../components/MasteryBadge';
import { ScoreTrendChart, TopicAccuracyBars, type ScorePoint } from '../components/ProgressCharts';

interface ProgressData {
  stats: {
    courses: number;
    materials: number;
    summaries: number;
    quizzes: number;
    attempts: number;
    overallAverage: number;
  };
  courseProgress: Array<{
    courseId: number;
    courseName: string;
    code: string;
    color: string;
    mastery: MasteryAssessment;
    weakTopics: TopicStat[];
  }>;
  weakTopics: TopicStat[];
  allTopics: TopicStat[];
  scoreTrend: ScorePoint[];
  attemptHistory: Array<{
    id: number;
    quizId: number;
    quizTitle: string;
    courseName: string;
    mode: string;
    scorePercent: number;
    correctCount: number;
    totalQuestions: number;
    durationSeconds: number;
    weakTopics: string[];
    takenAt: string;
  }>;
}

export function ProgressPage() {
  const [data, setData] = useState<ProgressData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<ProgressData>('/progress/overview')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load progress analytics.'))
      .finally(() => setLoading(false));
  }, []);

  const handleExport = async () => {
    try {
      const payload = await apiRequest<unknown>('/progress/export');
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'studyflow-learning-export.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  if (loading) return <div className="card">Loading learning analytics…</div>;
  if (!data) return <div className="alert alert-error">{error || 'Unable to load analytics.'}</div>;

  return (
    <div className="stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Progress &amp; Weak-Topic Analytics</h1>
          <p className="page-subtitle">
            Track longitudinal quiz improvement, subject mastery tiers, and recurring weak topics — with full JSON export.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={handleExport}>
          <Download size={17} aria-hidden="true" /> Export My Learning Data (JSON)
        </button>
      </div>

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title">Score Progression Over Time</h2>
          <p style={{ margin: '0 0 0.75rem', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Dashed gray line marks the 70% mastery threshold.
          </p>
          <ScoreTrendChart data={data.scoreTrend} />
        </section>

        <section className="card">
          <h2 className="card-title">Topic-Level Accuracy Breakdown</h2>
          <TopicAccuracyBars topics={data.allTopics} />
        </section>
      </div>

      <section className="card" aria-label="Course mastery tiers">
        <h2 className="card-title">Subject Mastery Levels (Beginner → Medium → Expert)</h2>
        <div className="grid-courses">
          {data.courseProgress.map((cp) => (
            <div
              key={cp.courseId}
              style={{
                border: '1px solid var(--border)',
                borderLeft: `4px solid var(--baby-blue)`,
                borderRadius: 'var(--radius-sm)',
                padding: '0.95rem',
              }}
            >
              <div className="row-between" style={{ marginBottom: '0.35rem' }}>
                <Link to={`/courses/${cp.courseId}`} style={{ fontWeight: 700, color: 'var(--navy)' }}>
                  {cp.courseName}
                </Link>
                <MasteryBadge level={cp.mastery.level} />
              </div>
              <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                Avg: <strong>{cp.mastery.averageScore}%</strong> · Recent: <strong>{cp.mastery.recentAverageScore}%</strong> ·{' '}
                {cp.mastery.attemptCount} attempts · Consistency: {cp.mastery.consistencyScore}%
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.45rem 0 0' }}>
                {cp.mastery.rationale}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Responsive Container-Queried Data Table (Modern Web Guidance) */}
      <section aria-label="Complete attempt history">
        <div tabIndex={0} role="region" aria-labelledby="attempt-history-caption" className="table-wrapper">
          <table className="sf-table">
            <caption id="attempt-history-caption">Quiz Attempt History ({data.attemptHistory.length} attempts)</caption>
            <thead>
              <tr>
                <th>Quiz</th>
                <th>Course</th>
                <th>Score</th>
                <th>Duration</th>
                <th>Weak Topics</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {data.attemptHistory.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ color: 'var(--text-muted)' }}>
                    No quiz attempts recorded yet.
                  </td>
                </tr>
              ) : (
                data.attemptHistory.map((a) => (
                  <tr key={a.id}>
                    <th>
                      <Link to={`/quizzes/${a.quizId}`}>{a.quizTitle}</Link>
                    </th>
                    <td data-label="Course">{a.courseName}</td>
                    <td data-label="Score">
                      <strong style={{ color: a.scorePercent >= 70 ? 'var(--emerald)' : 'var(--crimson)' }}>
                        {a.scorePercent}%
                      </strong>{' '}
                      ({a.correctCount}/{a.totalQuestions})
                    </td>
                    <td data-label="Duration">{a.durationSeconds}s</td>
                    <td data-label="Weak Topics">
                      {a.weakTopics.length === 0 ? 'None' : a.weakTopics.join(', ')}
                    </td>
                    <td data-label="Date">{new Date(a.takenAt).toLocaleDateString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
