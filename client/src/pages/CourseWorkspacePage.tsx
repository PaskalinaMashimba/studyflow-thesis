import {
  FileText,
  FileUp,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest, type MasteryAssessment, type TopicStat } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MasteryBadge } from '../components/MasteryBadge';
import { TopicAccuracyBars } from '../components/ProgressCharts';

interface CourseDetailResponse {
  course: {
    id: number;
    name: string;
    code: string;
    semester: string;
    description: string;
    color: string;
  };
  mastery: MasteryAssessment;
  topicPerformance: TopicStat[];
  materials: Array<{
    id: number;
    title: string;
    authorName: string;
    sourceReference: string;
    fileName: string;
    pageCount: number;
    wordCount: number;
    summaryCount: number;
    quizCount: number;
    createdAt: string;
  }>;
  quizzes: Array<{
    id: number;
    materialId: number | null;
    materialTitle: string | null;
    authorName: string | null;
    title: string;
    source: string;
    provider: string;
    difficulty: string;
    questionCount: number;
    attemptCount: number;
    bestScore: number | null;
    createdAt: string;
  }>;
  attempts?: Array<{
    id: number;
    quizId: number;
    quizTitle: string;
    scorePercent: number;
    correctCount: number;
    totalQuestions: number;
    durationSeconds: number;
    weakTopics: string[];
    takenAt: string;
  }>;
}

type SubjectTab = 'materials' | 'quizzes' | 'progress';

export function CourseWorkspacePage() {
  const { id } = useParams();
  const [data, setData] = useState<CourseDetailResponse | null>(null);
  const [tab, setTab] = useState<SubjectTab>('materials');
  const [filterText, setFilterText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [showUpload, setShowUpload] = useState(false);
  const [title, setTitle] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [sourceReference, setSourceReference] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [uploading, setUploading] = useState(false);

  const [materialToDelete, setMaterialToDelete] = useState<{ id: number; title: string } | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<CourseDetailResponse>(`/courses/${id}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load subject.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setTab('materials');
    setShowUpload(false);
    setFilterText('');
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('courseId', String(id));
      fd.append('title', title.trim());
      fd.append('authorName', authorName.trim() || 'My Notes');
      fd.append('sourceReference', sourceReference.trim() || data?.course.name || 'Study Material');
      if (file) {
        fd.append('file', file);
      } else {
        fd.append('pastedText', pastedText);
      }

      await apiRequest('/materials/upload', {
        method: 'POST',
        body: fd,
      });

      setTitle('');
      setAuthorName('');
      setSourceReference('');
      setFile(null);
      setPastedText('');
      setShowUpload(false);
      setStatusMsg('Material uploaded.');
      window.dispatchEvent(new Event('studyflow:courses-changed'));
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const confirmDeleteMaterial = async () => {
    if (!materialToDelete) return;
    try {
      await apiRequest(`/materials/${materialToDelete.id}`, { method: 'DELETE' });
      setStatusMsg('Material deleted.');
      setMaterialToDelete(null);
      window.dispatchEvent(new Event('studyflow:courses-changed'));
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
      setMaterialToDelete(null);
    }
  };

  if (loading) return <div className="card">Loading subject…</div>;
  if (!data) return <div className="alert alert-error">{error || 'Subject not found.'}</div>;

  const filteredMaterials = data.materials.filter((m) =>
    m.title.toLowerCase().includes(filterText.trim().toLowerCase()) ||
    m.authorName.toLowerCase().includes(filterText.trim().toLowerCase())
  );

  const attempts = data.attempts ?? [];

  return (
    <div className="stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <div className="flex-wrap-gap" style={{ marginBottom: '0.35rem' }}>
            {data.course.code && (
              <span style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>{data.course.code}</span>
            )}
            <MasteryBadge level={data.mastery.level} />
          </div>
          <h1 className="page-title">{data.course.name}</h1>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {statusMsg && (
        <div className="alert alert-success" role="status" aria-live="polite">
          {statusMsg}
        </div>
      )}

      {/* 3 Crystal-Clear Tabs Inside Each Subject */}
      <div className="sf-tabs" role="tablist" aria-label="Subject sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'materials'}
          className="sf-tab"
          onClick={() => setTab('materials')}
        >
          Materials ({data.materials.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'quizzes'}
          className="sf-tab"
          onClick={() => setTab('quizzes')}
        >
          Quizzes ({data.quizzes.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'progress'}
          className="sf-tab"
          onClick={() => setTab('progress')}
        >
          Progress &amp; History
        </button>
      </div>

      {/* TAB 1: MATERIALS (Each material cleanly separated) */}
      {tab === 'materials' && (
        <section role="tabpanel" className="stack-md">
          <div className="row-between">
            <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 360 }}>
              <Search
                size={17}
                color="var(--text-muted)"
                aria-hidden="true"
                style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
              />
              <input
                type="search"
                aria-label="Search materials in this subject"
                placeholder="Search materials…"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                style={{ paddingInlineStart: '2.4rem', minHeight: 44 }}
              />
            </div>
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => setShowUpload((v) => !v)}
              aria-expanded={showUpload}
            >
              <FileUp size={17} aria-hidden="true" /> Upload Material
            </button>
          </div>

          {showUpload && (
            <section className="card" aria-label="Upload material">
              <h2 className="card-title">Upload Material</h2>
              <form onSubmit={handleUpload}>
                <div className="form-group">
                  <label htmlFor="mat-title">Title</label>
                  <input
                    id="mat-title"
                    type="text"
                    required
                    minLength={2}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Lecture 05: Query Optimization"
                  />
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label htmlFor="mat-author">Author / Teacher</label>
                    <input
                      id="mat-author"
                      type="text"
                      required
                      minLength={2}
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      placeholder="e.g. Prof. Nowak or My Notes"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="mat-source">Source</label>
                    <input
                      id="mat-source"
                      type="text"
                      required
                      minLength={2}
                      value={sourceReference}
                      onChange={(e) => setSourceReference(e.target.value)}
                      placeholder="e.g. Week 5 Slides or Chapter 3"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="mat-file">File (PDF, TXT, MD)</label>
                  <input
                    id="mat-file"
                    type="file"
                    accept=".pdf,.txt,.md,application/pdf,text/plain"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </div>

                {!file && (
                  <div className="form-group">
                    <label htmlFor="mat-pasted">Or paste notes</label>
                    <textarea
                      id="mat-pasted"
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                      placeholder="Paste lecture text here…"
                    />
                  </div>
                )}

                <div className="flex-wrap-gap">
                  <button type="submit" className="btn btn-primary" disabled={uploading}>
                    {uploading ? 'Uploading…' : 'Save Material'}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => setShowUpload(false)}>
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          )}

          {filteredMaterials.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '2.25rem 1.5rem', color: 'var(--text-muted)' }}>
              {data.materials.length === 0 ? 'No materials uploaded yet.' : 'No matching materials.'}
            </div>
          ) : (
            <div className="stack-sm">
              {filteredMaterials.map((m) => (
                <article key={m.id} className="card row-between">
                  <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                    <FileText size={20} color="var(--gray-accent)" aria-hidden="true" style={{ marginTop: 3, flexShrink: 0 }} />
                    <div>
                      <h2 style={{ margin: '0 0 0.2rem', fontSize: '1.05rem' }}>
                        <Link to={`/materials/${m.id}`} style={{ color: 'var(--gray-dark)' }}>
                          {m.title}
                        </Link>
                      </h2>
                      <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                        {m.authorName} · {m.pageCount}p · {m.summaryCount} summary · {m.quizCount} quiz
                      </div>
                    </div>
                  </div>

                  <div className="flex-wrap-gap">
                    <Link to={`/materials/${m.id}`} className="btn btn-primary btn-sm">
                      Open
                    </Link>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label={`Delete ${m.title}`}
                      onClick={() => setMaterialToDelete({ id: m.id, title: m.title })}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: QUIZZES */}
      {tab === 'quizzes' && (
        <section role="tabpanel" className="stack-md">
          <div className="row-between">
            <span style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
              {data.quizzes.length} quiz{data.quizzes.length === 1 ? '' : 'zes'} in {data.course.name}
            </span>
            <Link to={`/quizzes/new?courseId=${data.course.id}`} className="btn btn-accent">
              <Plus size={17} aria-hidden="true" /> Create Quiz
            </Link>
          </div>

          {data.quizzes.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '2.25rem 1.5rem', color: 'var(--text-muted)' }}>
              No quizzes yet. Open a material to generate one or click Create Quiz above.
            </div>
          ) : (
            <div className="stack-sm">
              {data.quizzes.map((q) => (
                <article key={q.id} className="card row-between">
                  <div>
                    <strong style={{ fontSize: '1.02rem' }}>{q.title}</strong>
                    <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      {q.questionCount} questions · {q.difficulty}
                      {q.bestScore !== null ? ` · Best: ${q.bestScore}%` : ''}
                    </div>
                  </div>
                  <Link to={`/quizzes/${q.id}`} className="btn btn-primary btn-sm">
                    <Play size={14} aria-hidden="true" /> Start
                  </Link>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: PROGRESS & HISTORY FOR THIS SUBJECT */}
      {tab === 'progress' && (
        <section role="tabpanel" className="stack-md">
          <div className="summary-strip" style={{ marginBottom: 0 }}>
            <div className="summary-metric">
              <MasteryBadge level={data.mastery.level} />
            </div>
            <div className="summary-metric">
              <strong>{data.mastery.recentAverageScore}%</strong>
              <span>Recent Avg</span>
            </div>
            <div className="summary-metric">
              <strong>{data.mastery.attemptCount}</strong>
              <span>Attempts</span>
            </div>
          </div>

          <div className="card">
            <h2 className="card-title">Topics</h2>
            <TopicAccuracyBars topics={data.topicPerformance} />
          </div>

          <div className="card">
            <h2 className="card-title">Quiz History</h2>
            {attempts.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', margin: 0 }}>No attempts recorded for this subject yet.</p>
            ) : (
              <div className="stack-sm">
                {attempts.map((a) => (
                  <div
                    key={a.id}
                    className="row-between"
                    style={{
                      padding: '0.75rem 0.95rem',
                      background: 'var(--cream)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <div>
                      <Link to={`/quizzes/${a.quizId}`} style={{ fontWeight: 600 }}>
                        {a.quizTitle}
                      </Link>
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        {new Date(a.takenAt).toLocaleDateString()} · {a.durationSeconds}s
                        {a.weakTopics.length > 0 ? ` · Review: ${a.weakTopics.join(', ')}` : ''}
                      </div>
                    </div>
                    <strong>
                      {a.scorePercent}% ({a.correctCount}/{a.totalQuestions})
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(materialToDelete)}
        title="Delete material?"
        description={`Removing "${materialToDelete?.title ?? ''}" also removes its generated summaries and quizzes.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        onConfirm={confirmDeleteMaterial}
        onCancel={() => setMaterialToDelete(null)}
      />
    </div>
  );
}
