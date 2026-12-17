import { Plus, Search, Trash2 } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest, type CourseCard } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MasteryBadge } from '../components/MasteryBadge';
import { useLanguage } from '../context/LanguageContext';

export function DashboardPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [subjects, setSubjects] = useState<CourseCard[]>([]);
  const [queryText, setQueryText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showCreate, setShowCreate] = useState(searchParams.get('new') === '1');
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [saving, setSaving] = useState(false);

  const [subjectToDelete, setSubjectToDelete] = useState<CourseCard | null>(null);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setShowCreate(true);
    }
  }, [searchParams]);

  const loadSubjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ courses: CourseCard[] }>('/courses');
      setSubjects(res.courses);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load subjects.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSubjects();
  }, [loadSubjects]);

  const closeCreate = () => {
    setShowCreate(false);
    if (searchParams.has('new')) {
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await apiRequest<{ course: { id: number } }>('/courses', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          code: tag.trim(),
          semester: '',
          description: '',
          color: '#96CCEB',
        }),
      });
      setName('');
      setTag('');
      closeCreate();
      window.dispatchEvent(new Event('studyflow:courses-changed'));
      navigate(`/courses/${res.course.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add subject.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!subjectToDelete) return;
    try {
      await apiRequest(`/courses/${subjectToDelete.id}`, { method: 'DELETE' });
      setSubjectToDelete(null);
      window.dispatchEvent(new Event('studyflow:courses-changed'));
      await loadSubjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
      setSubjectToDelete(null);
    }
  };

  const filtered = subjects.filter((s) => {
    const q = queryText.trim().toLowerCase();
    if (!q) return true;
    return s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q);
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('mySubjects')}</h1>
        </div>
        <button
          type="button"
          className="btn btn-accent"
          onClick={() => setShowCreate((v) => !v)}
          aria-expanded={showCreate}
        >
          <Plus size={18} aria-hidden="true" /> {t('newSubject')}
        </button>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {showCreate && (
        <section className="card" style={{ marginBottom: '1.5rem' }} aria-label="Add subject">
          <h2 className="card-title">{t('addSubjectTitle')}</h2>
          <form onSubmit={handleCreate}>
            <div className="grid-2">
              <div className="form-group">
                <label htmlFor="sub-name">{t('subjectName')}</label>
                <input
                  id="sub-name"
                  type="text"
                  required
                  minLength={2}
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Database Systems, Biology, Spanish"
                />
              </div>
              <div className="form-group">
                <label htmlFor="sub-tag">{t('subjectCode')}</label>
                <input
                  id="sub-tag"
                  type="text"
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  placeholder="e.g. University, School, Personal"
                />
              </div>
            </div>
            <div className="flex-wrap-gap">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? t('pleaseWait') : t('saveSubject')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={closeCreate}>
                {t('cancel')}
              </button>
            </div>
          </form>
        </section>
      )}

      {subjects.length > 0 && (
        <div style={{ marginBottom: '1.35rem', maxWidth: 420, position: 'relative' }}>
          <Search
            size={18}
            color="var(--text-muted)"
            aria-hidden="true"
            style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
          />
          <input
            type="search"
            aria-label={t('findSubject')}
            placeholder={t('findSubject')}
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            style={{ paddingInlineStart: '2.5rem' }}
          />
        </div>
      )}

      {loading ? (
        <div className="card">Loading subjects…</div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
          <p style={{ marginTop: 0, color: 'var(--text-muted)' }}>
            {subjects.length === 0 ? 'Add your first subject to get started.' : 'No subjects match your search.'}
          </p>
          {subjects.length === 0 && (
            <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
              <Plus size={18} aria-hidden="true" /> New Subject
            </button>
          )}
        </div>
      ) : (
        <div className="grid-courses">
          {filtered.map((subject) => (
            <article key={subject.id} className="subject-card card">
              <div className="row-between" style={{ marginBottom: '0.6rem' }}>
                <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  {subject.code || 'Subject'}
                </span>
                <MasteryBadge level={subject.mastery.level} />
              </div>

              <h2 style={{ margin: '0 0 0.6rem', fontSize: '1.2rem' }}>
                <Link to={`/courses/${subject.id}`} style={{ color: 'var(--gray-dark)' }}>
                  {subject.name}
                </Link>
              </h2>

              <div className="row-between" style={{ marginTop: 'auto', paddingTop: '0.75rem' }}>
                <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  {subject.counts.materials} {t('materialsCount')} · {subject.counts.quizzes} {t('quizzesCount')}
                </span>
                <div className="flex-wrap-gap">
                  <Link to={`/courses/${subject.id}`} className="btn btn-primary btn-sm">
                    {t('openSubject')}
                  </Link>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Delete ${subject.name}`}
                    onClick={() => setSubjectToDelete(subject)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(subjectToDelete)}
        title="Delete subject?"
        description={`This deletes "${subjectToDelete?.name ?? ''}" and all files, summaries, and quizzes inside it.`}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setSubjectToDelete(null)}
      />
    </div>
  );
}
