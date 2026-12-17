import { ArrowLeft, Brain, Lock, MessageCircle, Play, Sparkles, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StudyTutorDrawer } from '../components/StudyTutorDrawer';
import { useLanguage } from '../context/LanguageContext';

interface MaterialDetail {
  material: {
    id: number;
    courseId: number;
    courseName: string;
    title: string;
    authorName: string;
    sourceReference: string;
    fileName: string;
    pageCount: number;
    wordCount: number;
    extractedText: string;
    createdAt: string;
  };
  summaries: Array<{
    id: number;
    title: string;
    overview: string;
    keyConcepts: Array<{ term: string; definition: string }>;
    sections: Array<{ heading: string; bullets: string[] }>;
    studyTips: string[];
    provider: string;
    modelName: string;
    chunkCount: number;
    processingMs: number;
    createdAt: string;
  }>;
  quizzes: Array<{
    id: number;
    title: string;
    source: string;
    provider: string;
    difficulty: string;
    questionCount: number;
    createdAt: string;
  }>;
}

type ActiveTab = 'summary' | 'quizzes' | 'source';

export function MaterialDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [data, setData] = useState<MaterialDetail | null>(null);
  const [tab, setTab] = useState<ActiveTab>('summary');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [jobMessage, setJobMessage] = useState('');
  const [jobProgress, setJobProgress] = useState<number | null>(null);
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState<'beginner' | 'medium' | 'expert'>('medium');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);

  const loadMaterial = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<MaterialDetail>(`/materials/${id}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load material.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadMaterial();
  }, [loadMaterial]);

  const pollJob = async (jobId: string, label: string, nextTab: ActiveTab) => {
    for (let attempt = 0; attempt < 40; attempt++) {
      const res = await apiRequest<{
        job: { status: string; progressPercent: number; errorMessage?: string | null };
      }>(`/ai/jobs/${jobId}`);
      setJobProgress(res.job.progressPercent);
      setJobMessage(`${label} (${res.job.progressPercent}%)`);

      if (res.job.status === 'completed') {
        setJobProgress(null);
        setJobMessage('');
        setTab(nextTab);
        await loadMaterial();
        return;
      }
      if (res.job.status === 'failed') {
        throw new Error(res.job.errorMessage || `${label} failed.`);
      }
      await new Promise((r) => setTimeout(r, 300));
    }
  };

  const handleGenerateSummary = async () => {
    setError('');
    setJobProgress(15);
    setJobMessage('Generating summary…');
    try {
      const res = await apiRequest<{ jobId: string }>('/ai/summaries', {
        method: 'POST',
        body: JSON.stringify({ materialId: Number(id), async: true }),
      });
      await pollJob(res.jobId, 'Generating summary', 'summary');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Summary generation failed.');
      setJobProgress(null);
    }
  };

  const handleGenerateQuiz = async () => {
    setError('');
    setJobProgress(15);
    setJobMessage('Generating quiz…');
    try {
      const res = await apiRequest<{ jobId: string }>('/ai/quizzes', {
        method: 'POST',
        body: JSON.stringify({
          materialId: Number(id),
          questionCount,
          difficulty,
          async: true,
        }),
      });
      await pollJob(res.jobId, 'Generating quiz', 'quizzes');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quiz generation failed.');
      setJobProgress(null);
    }
  };

  const handleDelete = async () => {
    if (!data) return;
    try {
      await apiRequest(`/materials/${data.material.id}`, { method: 'DELETE' });
      navigate(`/courses/${data.material.courseId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
      setDeleteOpen(false);
    }
  };

  if (loading) return <div className="card">Loading material…</div>;
  if (!data) return <div className="alert alert-error">{error || 'Material not found.'}</div>;

  const latestSummary = data.summaries[0] ?? null;

  return (
    <div className="stack-md">
      <div className="row-between">
        <Link to={`/courses/${data.material.courseId}`} className="btn btn-secondary btn-sm">
          <ArrowLeft size={15} aria-hidden="true" /> {data.material.courseName}
        </Link>
        <div className="flex-wrap-gap">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setTutorOpen(true)}>
            <MessageCircle size={15} aria-hidden="true" /> Ask AI
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="Delete material and generated outputs"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 size={16} aria-hidden="true" /> Delete
          </button>
        </div>
      </div>

      <div>
        <h1 className="page-title">{data.material.title}</h1>
        <div className="meta-credit">
          <span>
            Author: <strong>{data.material.authorName}</strong>
          </span>
          <span>·</span>
          <span>{data.material.sourceReference}</span>
          <span>·</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <Lock size={14} aria-hidden="true" /> Private
          </span>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {jobProgress !== null && (
        <div className="card" role="status" aria-live="polite">
          <div className="row-between" style={{ marginBottom: '0.45rem' }}>
            <strong>{jobMessage}</strong>
            <span>{jobProgress}%</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${jobProgress}%` }} />
          </div>
        </div>
      )}

      {/* Clean 3-Tab Switcher */}
      <div className="sf-tabs" role="tablist" aria-label="Material views">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'summary'}
          className="sf-tab"
          onClick={() => setTab('summary')}
        >
          {t('tabSummary')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'quizzes'}
          className="sf-tab"
          onClick={() => setTab('quizzes')}
        >
          {t('tabQuizzes')} ({data.quizzes.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'source'}
          className="sf-tab"
          onClick={() => setTab('source')}
        >
          {t('tabOriginalText')} ({data.material.pageCount}p)
        </button>
      </div>

      {/* TAB 1: SUMMARY */}
      {tab === 'summary' && (
        <section role="tabpanel" className="stack-md">
          {!latestSummary ? (
            <div className="card" style={{ textAlign: 'center', padding: '2.25rem 1.5rem' }}>
              <p style={{ marginTop: 0, color: 'var(--text-muted)' }}>No summary yet for this material.</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleGenerateSummary}
                disabled={jobProgress !== null}
              >
                <Sparkles size={17} aria-hidden="true" /> Generate Summary
              </button>
            </div>
          ) : (
            <article className="card stack-md">
              <div className="row-between">
                <h2 className="card-title" style={{ margin: 0, fontSize: '1.2rem' }}>
                  {latestSummary.title}
                </h2>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleGenerateSummary}
                  disabled={jobProgress !== null}
                >
                  <Sparkles size={15} aria-hidden="true" /> {t('regenerate')}
                </button>
              </div>

              <p style={{ margin: 0 }}>{latestSummary.overview}</p>

              <div>
                <h3 style={{ margin: '0 0 0.6rem', fontSize: '1rem', color: 'var(--gray-dark)' }}>{t('keyConcepts')}</h3>
                <div className="grid-2">
                  {latestSummary.keyConcepts.map((kc, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: 'var(--cream)',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '0.85rem 1rem',
                      }}
                    >
                      <strong style={{ color: 'var(--gray-dark)' }}>{kc.term}</strong>
                      <p style={{ margin: '0.25rem 0 0', fontSize: '0.92rem', color: 'var(--text-muted)' }}>
                        {kc.definition}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 style={{ margin: '0 0 0.6rem', fontSize: '1rem', color: 'var(--gray-dark)' }}>{t('keyPoints')}</h3>
                <div className="stack-sm">
                  {latestSummary.sections.map((sec, idx) => (
                    <div key={idx}>
                      <strong>{sec.heading}</strong>
                      <ul style={{ margin: '0.3rem 0 0.4rem 1.25rem', padding: 0 }}>
                        {sec.bullets.map((b, bi) => (
                          <li key={bi} style={{ marginBottom: '0.25rem', fontSize: '0.95rem' }}>
                            {b}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>

              {latestSummary.studyTips.length > 0 && (
                <div
                  style={{
                    background: 'var(--baby-blue-soft)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '0.9rem 1.1rem',
                  }}
                >
                  <strong>Quick Study Tips</strong>
                  <ul style={{ margin: '0.35rem 0 0 1.2rem', padding: 0, fontSize: '0.93rem' }}>
                    {latestSummary.studyTips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          )}
        </section>
      )}

      {/* TAB 2: QUIZZES */}
      {tab === 'quizzes' && (
        <section role="tabpanel" className="stack-md">
          <div className="card row-between">
            <div className="flex-wrap-gap">
              <label style={{ fontSize: '0.92rem', fontWeight: 600 }}>
                Questions
                <select
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  style={{ width: 'auto', minHeight: 40, marginInlineStart: '0.45rem', padding: '0.2rem 0.6rem' }}
                >
                  {[4, 5, 6, 8, 10].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ fontSize: '0.92rem', fontWeight: 600 }}>
                Level
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as 'beginner' | 'medium' | 'expert')}
                  style={{ width: 'auto', minHeight: 40, marginInlineStart: '0.45rem', padding: '0.2rem 0.6rem' }}
                >
                  <option value="beginner">Beginner</option>
                  <option value="medium">Medium</option>
                  <option value="expert">Expert</option>
                </select>
              </label>
            </div>
            <button
              type="button"
              className="btn btn-accent"
              onClick={handleGenerateQuiz}
              disabled={jobProgress !== null}
            >
              <Brain size={17} aria-hidden="true" /> {t('generateQuiz')}
            </button>
          </div>

          {data.quizzes.length === 0 ? (
            <div className="card" style={{ color: 'var(--text-muted)' }}>
              No quizzes yet. Click Generate Quiz above.
            </div>
          ) : (
            <div className="stack-sm">
              {data.quizzes.map((q) => (
                <div key={q.id} className="card row-between">
                  <div>
                    <strong>{q.title}</strong>
                    <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                      {q.questionCount} questions · {q.difficulty}
                    </div>
                  </div>
                  <Link to={`/quizzes/${q.id}`} className="btn btn-primary btn-sm">
                    <Play size={14} aria-hidden="true" /> {t('startQuiz')}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: SOURCE TEXT */}
      {tab === 'source' && (
        <section role="tabpanel" className="card">
          <div className="row-between" style={{ marginBottom: '0.75rem' }}>
            <h2 className="card-title" style={{ margin: 0 }}>
              {data.material.fileName}
            </h2>
            <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              {data.material.pageCount} page(s) · {data.material.wordCount} words
            </span>
          </div>
          <pre
            style={{
              whiteSpace: 'pre-wrap',
              fontFamily: 'var(--font-sans)',
              fontSize: '0.96rem',
              lineHeight: 1.65,
              background: 'var(--cream)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              padding: '1.1rem 1.25rem',
              maxHeight: 480,
              overflowY: 'auto',
              margin: 0,
            }}
          >
            {data.material.extractedText}
          </pre>
        </section>
      )}

      <StudyTutorDrawer
        open={tutorOpen}
        courseId={data.material.courseId}
        courseName={data.material.courseName}
        materialId={data.material.id}
        onClose={() => setTutorOpen(false)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete material?"
        description={`Deleting "${data.material.title}" also removes its ${data.summaries.length} summary(ies) and ${data.quizzes.length} quiz(zes).`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
