import { FileText, FileUp, Search, Trash2 } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest, type CourseCard } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useLanguage } from '../context/LanguageContext';

interface MaterialListItem {
  id: number;
  courseId: number;
  courseName: string;
  title: string;
  authorName: string;
  sourceReference: string;
  fileName: string;
  pageCount: number;
  wordCount: number;
  summaryCount: number;
  quizCount: number;
  createdAt: string;
}

export function MaterialsPage() {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [materials, setMaterials] = useState<MaterialListItem[]>([]);
  const [subjects, setSubjects] = useState<CourseCard[]>([]);
  const [filterText, setFilterText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [showUpload, setShowUpload] = useState(searchParams.get('new') === '1');
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [sourceReference, setSourceReference] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [uploading, setUploading] = useState(false);

  const [toDelete, setToDelete] = useState<MaterialListItem | null>(null);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setShowUpload(true);
    }
  }, [searchParams]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [mRes, cRes] = await Promise.all([
        apiRequest<{ materials: MaterialListItem[] }>('/materials'),
        apiRequest<{ courses: CourseCard[] }>('/courses'),
      ]);
      setMaterials(mRes.materials);
      setSubjects(cRes.courses);
      if (!courseId && cRes.courses.length > 0) {
        setCourseId(String(cRes.courses[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load materials.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const closeUpload = () => {
    setShowUpload(false);
    if (searchParams.has('new')) {
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('courseId', courseId);
      fd.append('title', title.trim());
      fd.append('authorName', authorName.trim() || 'My Notes');
      fd.append('sourceReference', sourceReference.trim() || 'Study Material');
      if (file) {
        fd.append('file', file);
      } else {
        fd.append('pastedText', pastedText);
      }
      await apiRequest('/materials/upload', { method: 'POST', body: fd });
      setTitle('');
      setAuthorName('');
      setSourceReference('');
      setFile(null);
      setPastedText('');
      closeUpload();
      setStatusMsg('Material uploaded.');
      window.dispatchEvent(new Event('studyflow:courses-changed'));
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await apiRequest(`/materials/${toDelete.id}`, { method: 'DELETE' });
      setToDelete(null);
      setStatusMsg('Material deleted.');
      window.dispatchEvent(new Event('studyflow:courses-changed'));
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
      setToDelete(null);
    }
  };

  const filtered = materials.filter((m) => {
    const q = filterText.trim().toLowerCase();
    if (!q) return true;
    return (
      m.title.toLowerCase().includes(q) ||
      m.courseName.toLowerCase().includes(q) ||
      m.authorName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <h1 className="page-title">{t('materials')}</h1>
        <button
          type="button"
          className="btn btn-accent"
          onClick={() => setShowUpload((v) => !v)}
          aria-expanded={showUpload}
        >
          <FileUp size={17} aria-hidden="true" /> {t('newMaterial')}
        </button>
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
        <section className="card" aria-label="Add new material">
          <h2 className="card-title">Add New Material</h2>
          {subjects.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>
              Create a subject first, then upload materials into it.
            </p>
          ) : (
            <form onSubmit={handleUpload}>
              <div className="grid-2">
                <div className="form-group">
                  <label htmlFor="all-mat-subject">Subject</label>
                  <select
                    id="all-mat-subject"
                    required
                    value={courseId}
                    onChange={(e) => setCourseId(e.target.value)}
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="all-mat-title">Title</label>
                  <input
                    id="all-mat-title"
                    type="text"
                    required
                    minLength={2}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Chapter 2 Notes"
                  />
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label htmlFor="all-mat-author">Author / Teacher</label>
                  <input
                    id="all-mat-author"
                    type="text"
                    required
                    minLength={2}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="e.g. Prof. Nowak or My Notes"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="all-mat-source">Source</label>
                  <input
                    id="all-mat-source"
                    type="text"
                    required
                    minLength={2}
                    value={sourceReference}
                    onChange={(e) => setSourceReference(e.target.value)}
                    placeholder="e.g. Lecture Slides or Textbook"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="all-mat-file">File (PDF, TXT, MD)</label>
                <input
                  id="all-mat-file"
                  type="file"
                  accept=".pdf,.txt,.md,application/pdf,text/plain"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </div>

              {!file && (
                <div className="form-group">
                  <label htmlFor="all-mat-pasted">Or paste notes</label>
                  <textarea
                    id="all-mat-pasted"
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder="Paste text here…"
                  />
                </div>
              )}

              <div className="flex-wrap-gap">
                <button type="submit" className="btn btn-primary" disabled={uploading}>
                  {uploading ? 'Uploading…' : 'Save Material'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={closeUpload}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {materials.length > 0 && (
        <div style={{ maxWidth: 400, position: 'relative' }}>
          <Search
            size={17}
            color="var(--text-muted)"
            aria-hidden="true"
            style={{ position: 'absolute', left: 13, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
          />
          <input
            type="search"
            aria-label="Search all materials"
            placeholder="Search materials…"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            style={{ paddingInlineStart: '2.4rem' }}
          />
        </div>
      )}

      {loading ? (
        <div className="card">Loading materials…</div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2.25rem 1.5rem', color: 'var(--text-muted)' }}>
          No materials yet.
        </div>
      ) : (
        <div className="stack-sm">
          {filtered.map((m) => (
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
                    <Link to={`/courses/${m.courseId}`} style={{ fontWeight: 600 }}>
                      {m.courseName}
                    </Link>{' '}
                    · {m.authorName} · {m.pageCount}p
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
                  onClick={() => setToDelete(m)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete material?"
        description={`Removing "${toDelete?.title ?? ''}" also removes its generated summaries and quizzes.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
