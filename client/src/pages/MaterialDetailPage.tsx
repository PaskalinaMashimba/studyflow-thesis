import { ArrowLeft, Brain, FileText, Play, Sparkles, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { AttributionBadge } from '../components/AttributionBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';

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

export function MaterialDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<MaterialDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [jobMessage, setJobMessage] = useState('');
  const [jobProgress, setJobProgress] = useState<number | null>(null);
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState<'beginner' | 'medium' | 'expert'>('medium');
  const [deleteOpen, setDeleteOpen] = useState(false);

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

  const pollJob = async (jobId: string, label: string) => {
    for (let attempt = 0; attempt < 40; attempt++) {
      const res = await apiRequest<{
        job: { status: string; progressPercent: number; errorMessage?: string | null };
      }>(`/ai/jobs/${jobId}`);
      setJobProgress(res.job.progressPercent);
      setJobMessage(`${label}: ${res.job.status} (${res.job.progressPercent}%)`);

      if (res.job.status === 'completed') {
        setJobProgress(100);
        setJobMessage(`${label} completed successfully.`);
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
    setJobProgress(10);
    setJobMessage('Starting AI summary pipeline…');
    try {
      const res = await apiRequest<{ jobId: string }>('/ai/summaries', {
        method: 'POST',
        body: JSON.stringify({ materialId: Number(id), async: true }),
      });
      await pollJob(res.jobId, 'AI Summary Generation');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Summary generation failed.');
      setJobProgress(null);
    }
  };

  const handleGenerateQuiz = async () => {
    setError('');
    setJobProgress(10);
    setJobMessage('Starting AI quiz generation pipeline…');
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
      await pollJob(res.jobId, 'AI Quiz Generation');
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

  if (loading) return <div className="card">Loading study material…</div>;
  if (!data) return <div className="alert alert-error">{error || 'Material not found.'}</div>;

  return (
    <div className="stack-md">
      <div className="row-between">
        <Link to={`/courses/${data.material.courseId}`} className="btn btn-secondary btn-sm">
          <ArrowLeft size={15} aria-hidden="true" /> Back to {data.material.courseName}
        </Link>
        <button type="button" className="btn btn-danger btn-sm" onClick={() => setDeleteOpen(true)}>
          <Trash2 size={15} aria-hidden="true" /> Delete Material &amp; Outputs
        </button>
      </div>

      <div>
        <h1 className="page-title">{data.material.title}</h1>
        <p className="page-subtitle">
          {data.material.fileName} · {data.material.pageCount} page(s) · {data.material.wordCount} extracted words
        </p>
      </div>

      <AttributionBadge
        authorName={data.material.authorName}
        sourceReference={data.material.sourceReference}
      />

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {jobProgress !== null && (
        <div className="card" role="status" aria-live="polite" style={{ borderLeft: '4px solid var(--amber)' }}>
          <div className="row-between" style={{ marginBottom: '0.45rem' }}>
            <strong>{jobMessage}</strong>
            <span>{jobProgress}%</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${jobProgress}%` }} />
          </div>
        </div>
      )}

      {/* AI Generation Controls */}
      <section className="card" aria-label="AI study generation controls">
        <h2 className="card-title">AI-Assisted Study Tools</h2>
        <div className="grid-2">
          <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.35rem', fontSize: '1rem', color: 'var(--navy)' }}>
              Structured Study Summary
            </h3>
            <p style={{ margin: '0 0 0.9rem', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              Chunks long text, extracts key concepts, revision sections, and exam study tips with strict JSON validation.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleGenerateSummary}
              disabled={jobProgress !== null && jobProgress < 100}
            >
              <Sparkles size={17} aria-hidden="true" /> Generate Structured Summary
            </button>
          </div>

          <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '1rem' }}>
            <h3 style={{ margin: '0 0 0.35rem', fontSize: '1rem', color: 'var(--navy)' }}>
              Topic-Tagged Self-Test Quiz
            </h3>
            <div className="flex-wrap-gap" style={{ marginBottom: '0.85rem' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                Questions:
                <select
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  style={{ width: 'auto', minHeight: 36, marginInlineStart: '0.4rem', padding: '0.2rem 0.5rem' }}
                >
                  {[4, 5, 6, 8, 10].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                Difficulty:
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as 'beginner' | 'medium' | 'expert')}
                  style={{ width: 'auto', minHeight: 36, marginInlineStart: '0.4rem', padding: '0.2rem 0.5rem' }}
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
              disabled={jobProgress !== null && jobProgress < 100}
            >
              <Brain size={17} aria-hidden="true" /> Generate Quiz from Material
            </button>
          </div>
        </div>
      </section>

      {/* Generated Summaries */}
      <section className="stack-md" aria-label="Generated summaries">
        <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--navy)' }}>
          Structured Summaries ({data.summaries.length})
        </h2>
        {data.summaries.length === 0 ? (
          <div className="card" style={{ color: 'var(--text-muted)' }}>
            No summaries generated yet. Click &ldquo;Generate Structured Summary&rdquo; above.
          </div>
        ) : (
          data.summaries.map((s) => (
            <article key={s.id} className="card stack-md">
              <div className="row-between">
                <div>
                  <h3 style={{ margin: 0, color: 'var(--navy)', fontSize: '1.2rem' }}>{s.title}</h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                    Engine: <span className="mono">{s.modelName}</span> ({s.provider}) · {s.chunkCount} chunk(s) ·{' '}
                    {s.processingMs} ms
                  </div>
                </div>
                <span className="badge badge-ai">{s.provider === 'gemini' ? 'Gemini API' : 'Local NLP Fallback'}</span>
              </div>

              <p style={{ margin: 0, fontSize: '0.96rem' }}>{s.overview}</p>

              <div>
                <h4 style={{ margin: '0 0 0.6rem', color: 'var(--navy)' }}>Key Concepts &amp; Definitions</h4>
                <div className="grid-2">
                  {s.keyConcepts.map((kc, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: 'var(--cream)',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '0.75rem 0.9rem',
                      }}
                    >
                      <strong style={{ color: 'var(--navy)' }}>{kc.term}</strong>
                      <p style={{ margin: '0.25rem 0 0', fontSize: '0.87rem', color: 'var(--text-muted)' }}>
                        {kc.definition}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 style={{ margin: '0 0 0.6rem', color: 'var(--navy)' }}>Structured Revision Notes</h4>
                <div className="stack-sm">
                  {s.sections.map((sec, idx) => (
                    <div key={idx}>
                      <strong style={{ color: 'var(--navy)' }}>{sec.heading}</strong>
                      <ul style={{ margin: '0.3rem 0 0.5rem 1.25rem', padding: 0 }}>
                        {sec.bullets.map((b, bi) => (
                          <li key={bi} style={{ marginBottom: '0.25rem', fontSize: '0.9rem' }}>
                            {b}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>

              {s.studyTips.length > 0 && (
                <div className="alert alert-info" style={{ marginBottom: 0 }}>
                  <strong>Active Revision Tips:</strong>
                  <ul style={{ margin: '0.4rem 0 0 1.2rem', padding: 0 }}>
                    {s.studyTips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          ))
        )}
      </section>

      {/* Linked Quizzes */}
      <section className="card" aria-label="Quizzes from this material">
        <h2 className="card-title">Quizzes Generated from This Material ({data.quizzes.length})</h2>
        {data.quizzes.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>No quizzes generated for this material yet.</p>
        ) : (
          <div className="stack-sm">
            {data.quizzes.map((q) => (
              <div
                key={q.id}
                className="row-between"
                style={{
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '0.8rem 1rem',
                }}
              >
                <div>
                  <strong style={{ color: 'var(--navy)' }}>{q.title}</strong>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    {q.questionCount} questions · {q.difficulty} · {q.provider}
                  </div>
                </div>
                <Link to={`/quizzes/${q.id}`} className="btn btn-accent btn-sm">
                  <Play size={14} aria-hidden="true" /> Start Quiz
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Extracted Source Text */}
      <section className="card" aria-label="Extracted source text">
        <div className="flex-wrap-gap" style={{ marginBottom: '0.75rem' }}>
          <FileText size={18} color="var(--navy)" aria-hidden="true" />
          <h2 className="card-title" style={{ margin: 0 }}>
            Extracted Material Text
          </h2>
        </div>
        <pre
          style={{
            whiteSpace: 'pre-wrap',
            fontFamily: 'var(--font-sans)',
            fontSize: '0.9rem',
            background: 'var(--cream)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            padding: '1rem',
            maxHeight: 360,
            overflowY: 'auto',
            margin: 0,
          }}
        >
          {data.material.extractedText}
        </pre>
      </section>

      <ConfirmDialog
        open={deleteOpen}
        title="Permanently delete this study material?"
        description={`Deleting "${data.material.title}" will immediately cascade and delete all ${data.summaries.length} generated summary(ies) and ${data.quizzes.length} linked quiz(zes).`}
        confirmLabel="Delete Everything"
        cancelLabel="Keep Material"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
