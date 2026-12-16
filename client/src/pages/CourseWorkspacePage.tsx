import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  FileUp,
  Play,
  PlusSquare,
  Sparkles,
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
}

export function CourseWorkspacePage() {
  const { id } = useParams();
  const [data, setData] = useState<CourseDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Upload state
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
      setError(err instanceof Error ? err.message : 'Failed to load course workspace.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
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
      fd.append('authorName', authorName.trim());
      fd.append('sourceReference', sourceReference.trim());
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
      setStatusMsg('Study material uploaded and text extracted successfully.');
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
      const res = await apiRequest<{ message: string }>(`/materials/${materialToDelete.id}`, {
        method: 'DELETE',
      });
      setStatusMsg(res.message);
      setMaterialToDelete(null);
      await loadWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
      setMaterialToDelete(null);
    }
  };

  if (loading) return <div className="card">Loading course workspace…</div>;
  if (!data) return <div className="alert alert-error">{error || 'Course workspace not found.'}</div>;

  return (
    <div>
      <div style={{ marginBottom: '0.85rem' }}>
        <Link to="/" className="btn btn-secondary btn-sm">
          <ArrowLeft size={15} aria-hidden="true" /> Back to Workspaces
        </Link>
      </div>

      <div className="page-header">
        <div>
          <div className="flex-wrap-gap" style={{ marginBottom: '0.35rem' }}>
            <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {data.course.code} · {data.course.semester}
            </span>
            <MasteryBadge level={data.mastery.level} />
          </div>
          <h1 className="page-title">{data.course.name}</h1>
          <p className="page-subtitle">{data.course.description}</p>
        </div>
        <div className="flex-wrap-gap">
          <button
            type="button"
            className="btn btn-accent"
            onClick={() => setShowUpload((v) => !v)}
            aria-expanded={showUpload}
          >
            <FileUp size={18} aria-hidden="true" /> Upload Material (PDF / Notes)
          </button>
          <Link to={`/quizzes/new?courseId=${data.course.id}`} className="btn btn-secondary">
            <PlusSquare size={18} aria-hidden="true" /> Create Manual Quiz
          </Link>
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

      {showUpload && (
        <section className="card" style={{ marginBottom: '1.5rem' }} aria-label="Upload lecture material">
          <h2 className="card-title">Upload Study Material (Private to Your Account)</h2>
          <p style={{ margin: '0 0 1rem', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Original author and source attribution are saved and displayed alongside every generated summary and quiz.
            You may permanently delete this material and all derived outputs at any time.
          </p>

          <form onSubmit={handleUpload}>
            <div className="form-group">
              <label htmlFor="mat-title">Material Title *</label>
              <input
                id="mat-title"
                type="text"
                required
                minLength={2}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Lecture 05: Query Optimization & EXPLAIN ANALYZE"
              />
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label htmlFor="mat-author">Original Author / Lecturer *</label>
                <input
                  id="mat-author"
                  type="text"
                  required
                  minLength={2}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="e.g. dr inż. Adam Krechowicz or Own Notes"
                />
              </div>
              <div className="form-group">
                <label htmlFor="mat-source">Source Reference *</label>
                <input
                  id="mat-source"
                  type="text"
                  required
                  minLength={2}
                  value={sourceReference}
                  onChange={(e) => setSourceReference(e.target.value)}
                  placeholder="e.g. CS-304 Lecture Slides, Chapter 5"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="mat-file">Upload PDF, TXT, or Markdown File (up to 15 MB)</label>
              <input
                id="mat-file"
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <span className="form-hint">
                Or leave file empty and paste your own lecture notes directly below.
              </span>
            </div>

            {!file && (
              <div className="form-group">
                <label htmlFor="mat-pasted">Paste Study Notes (alternative to file upload)</label>
                <textarea
                  id="mat-pasted"
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="Paste lecture notes or textbook excerpts (minimum 30 characters)..."
                />
              </div>
            )}

            <div className="flex-wrap-gap">
              <button type="submit" className="btn btn-primary" disabled={uploading}>
                {uploading ? 'Extracting text…' : 'Upload & Extract Text'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setShowUpload(false)}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <section className="card" aria-label="Uploaded study materials">
          <h2 className="card-title">Study Materials ({data.materials.length})</h2>
          {data.materials.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              No materials uploaded yet. Upload a lecture PDF or paste notes to generate summaries and quizzes.
            </p>
          ) : (
            <div className="stack-sm">
              {data.materials.map((m) => (
                <article
                  key={m.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '1rem',
                    background: 'var(--cream)',
                  }}
                >
                  <div className="row-between" style={{ alignItems: 'flex-start' }}>
                    <div>
                      <h3 style={{ margin: '0 0 0.25rem', fontSize: '1rem', color: 'var(--navy)' }}>
                        <Link to={`/materials/${m.id}`}>{m.title}</Link>
                      </h3>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        Author: <strong>{m.authorName}</strong> · {m.sourceReference}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                        {m.fileName} · {m.pageCount} page(s) · {m.wordCount} words · {m.summaryCount} summary(ies) ·{' '}
                        {m.quizCount} quiz(zes)
                      </div>
                    </div>
                  </div>
                  <div className="row-between" style={{ marginTop: '0.75rem' }}>
                    <Link to={`/materials/${m.id}`} className="btn btn-primary btn-sm">
                      <Sparkles size={15} aria-hidden="true" /> Study &amp; AI Tools <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      aria-label={`Delete material ${m.title}`}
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

        <div className="stack-md">
          <section className="card" aria-label="Course quizzes">
            <h2 className="card-title">Quizzes ({data.quizzes.length})</h2>
            {data.quizzes.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', margin: 0 }}>
                No quizzes yet. Open a study material to generate an AI quiz, or build a custom quiz manually.
              </p>
            ) : (
              <div className="stack-sm">
                {data.quizzes.map((q) => (
                  <article
                    key={q.id}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '0.9rem 1rem',
                    }}
                  >
                    <div className="row-between">
                      <strong style={{ color: 'var(--navy)' }}>{q.title}</strong>
                      <span className={`badge ${q.source === 'ai' ? 'badge-ai' : 'badge-beginner'}`}>
                        {q.source === 'ai' ? 'AI-Generated' : 'Manual'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0.3rem 0 0.65rem' }}>
                      {q.questionCount} questions · Difficulty: {q.difficulty} ·{' '}
                      {q.bestScore !== null ? `Best score: ${q.bestScore}%` : 'Not attempted yet'}
                    </div>
                    <Link to={`/quizzes/${q.id}`} className="btn btn-accent btn-sm">
                      <Play size={14} aria-hidden="true" /> Take Quiz
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="card" aria-label="Mastery and topic accuracy">
            <div className="row-between" style={{ marginBottom: '0.5rem' }}>
              <h2 className="card-title" style={{ margin: 0 }}>
                Subject Mastery &amp; Topic Accuracy
              </h2>
              <BookOpen size={18} color="var(--navy)" aria-hidden="true" />
            </div>
            <p style={{ margin: '0 0 1rem', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
              {data.mastery.rationale}
            </p>
            <TopicAccuracyBars topics={data.topicPerformance} />
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(materialToDelete)}
        title="Delete study material and derived outputs?"
        description={`Removing "${materialToDelete?.title ?? ''}" immediately deletes the extracted text and every AI summary and quiz generated from it.`}
        confirmLabel="Delete Material"
        cancelLabel="Cancel"
        destructive
        onConfirm={confirmDeleteMaterial}
        onCancel={() => setMaterialToDelete(null)}
      />
    </div>
  );
}
