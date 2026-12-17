import {
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Compass,
  FileText,
  FileUp,
  Globe,
  MessageCircle,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest, type MasteryAssessment, type TopicStat } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MasteryBadge } from '../components/MasteryBadge';
import { TopicAccuracyBars } from '../components/ProgressCharts';
import { StudyTutorDrawer } from '../components/StudyTutorDrawer';
import { useLanguage } from '../context/LanguageContext';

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

interface StudyStep {
  id: number;
  order: number;
  title: string;
  targetLevel: 'beginner' | 'medium' | 'expert';
  summary: string;
  keyPoints: string[];
  topicTag: string;
  quizId: number | null;
  bestScore: number | null;
  isCompleted: boolean;
}

interface StudyPlanResponse {
  steps: StudyStep[];
  progress: {
    completed: number;
    total: number;
    percent: number;
  };
}

interface CareerInsightsResponse {
  courseId: number;
  courseName: string;
  country: string;
  lang: 'en' | 'pl';
  supportedCountries: string[];
  provider: string;
  model: string;
  insights: {
    relevanceSummary: string;
    howAiIsUsed: string[];
    employmentFocus: string[];
    targetRoles: string[];
    humanEdgeSkills: string[];
    countryHubNote: string;
    motivationTip: string;
  };
}

const COUNTRY_STORAGE_KEY = 'studyflow_country';
const DEFAULT_COUNTRIES = [
  'Poland',
  'Germany',
  'United Kingdom',
  'United States',
  'Netherlands',
  'Tanzania',
  'European Union',
];

const COUNTRY_LABELS_PL: Record<string, string> = {
  Poland: 'Polska',
  Germany: 'Niemcy',
  'United Kingdom': 'Wielka Brytania',
  'United States': 'Stany Zjednoczone',
  Netherlands: 'Holandia',
  Tanzania: 'Tanzania',
  'European Union': 'Unia Europejska',
};

const formatCountryLabel = (c: string, lang: 'en' | 'pl') => (lang === 'pl' ? COUNTRY_LABELS_PL[c] ?? c : c);

type SubjectTab = 'materials' | 'plan' | 'quizzes' | 'progress' | 'career';

export function CourseWorkspacePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { lang, t, formatLevel } = useLanguage();
  const [data, setData] = useState<CourseDetailResponse | null>(null);
  const [plan, setPlan] = useState<StudyPlanResponse | null>(null);
  const [tab, setTab] = useState<SubjectTab>('materials');
  const [filterText, setFilterText] = useState('');
  const [loading, setLoading] = useState(true);
  const [planBusy, setPlanBusy] = useState(false);
  const [expandedStepId, setExpandedStepId] = useState<number | null>(null);
  const [stepQuizLoadingId, setStepQuizLoadingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  // Career & AI Outlook state
  const [country, setCountry] = useState<string>(() => localStorage.getItem(COUNTRY_STORAGE_KEY) || 'Poland');
  const [careerData, setCareerData] = useState<CareerInsightsResponse | null>(null);
  const [careerLoading, setCareerLoading] = useState(false);

  // Side AI Tutor drawer
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorPrompt, setTutorPrompt] = useState('');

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
      const [courseRes, planRes] = await Promise.all([
        apiRequest<CourseDetailResponse>(`/courses/${id}`),
        apiRequest<StudyPlanResponse>(`/courses/${id}/study-plan`),
      ]);
      setData(courseRes);
      setPlan(planRes);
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
    setTutorOpen(false);
    setTutorPrompt('');
    setCareerData(null);
    void loadWorkspace();
  }, [loadWorkspace]);

  const loadCareerInsights = useCallback(
    async (selectedCountry: string, selectedLang: 'en' | 'pl') => {
      if (!id) return;
      setCareerLoading(true);
      try {
        const res = await apiRequest<CareerInsightsResponse>(
          `/courses/${id}/career-insights?country=${encodeURIComponent(selectedCountry)}&lang=${selectedLang}`
        );
        setCareerData(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load career insights.');
      } finally {
        setCareerLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    localStorage.setItem(COUNTRY_STORAGE_KEY, country);
    if (tab === 'career') {
      void loadCareerInsights(country, lang);
    }
  }, [tab, country, lang, loadCareerInsights]);

  const handleGeneratePlan = async () => {
    setPlanBusy(true);
    setError('');
    try {
      const res = await apiRequest<StudyPlanResponse>(`/courses/${id}/study-plan/generate`, {
        method: 'POST',
      });
      setPlan(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not build study plan.');
    } finally {
      setPlanBusy(false);
    }
  };

  const handleToggleStep = async (step: StudyStep) => {
    try {
      const res = await apiRequest<StudyPlanResponse>(`/courses/${id}/study-plan/${step.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isCompleted: !step.isCompleted }),
      });
      setPlan(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update step.');
    }
  };

  const handleStartStepQuiz = async (step: StudyStep) => {
    if (step.quizId) {
      navigate(`/quizzes/${step.quizId}`);
      return;
    }
    setStepQuizLoadingId(step.id);
    setError('');
    try {
      const res = await apiRequest<{ quizId: number }>(`/courses/${id}/study-plan/${step.id}/quiz`, {
        method: 'POST',
      });
      navigate(`/quizzes/${res.quizId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start step quiz.');
    } finally {
      setStepQuizLoadingId(null);
    }
  };

  const openTutorForStep = (step: StudyStep) => {
    setTutorPrompt(`Explain "${step.title}" step by step simply.`);
    setTutorOpen(true);
  };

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
  const steps = plan?.steps ?? [];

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

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setTutorPrompt('');
            setTutorOpen(true);
          }}
        >
          <MessageCircle size={18} aria-hidden="true" /> {t('askAi')}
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

      {/* 5 Clear Tabs Inside Each Subject: Materials -> Study Plan -> Quizzes -> Progress -> Career & AI */}
      <div className="sf-tabs" role="tablist" aria-label="Subject sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'materials'}
          className="sf-tab"
          onClick={() => setTab('materials')}
        >
          {t('tabMaterials')} ({data.materials.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'plan'}
          className="sf-tab"
          onClick={() => setTab('plan')}
        >
          {t('tabStudyPlan')}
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
          aria-selected={tab === 'progress'}
          className="sf-tab"
          onClick={() => setTab('progress')}
        >
          {t('tabProgress')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'career'}
          className="sf-tab"
          onClick={() => setTab('career')}
        >
          {t('tabCareerAi')}
        </button>
      </div>

      {/* TAB 1: STEP-BY-STEP STUDY PLAN */}
      {tab === 'plan' && (
        <section role="tabpanel" className="stack-md">
          {steps.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '2.25rem 1.5rem' }}>
              <p style={{ marginTop: 0, color: 'var(--text-muted)' }}>
                {data.materials.length === 0
                  ? 'Upload your notes first, then generate a step-by-step study plan.'
                  : 'Break your notes into small, guided study steps.'}
              </p>
              <div className="flex-wrap-gap" style={{ justifyContent: 'center' }}>
                {data.materials.length === 0 ? (
                  <button
                    type="button"
                    className="btn btn-accent"
                    onClick={() => {
                      setTab('materials');
                      setShowUpload(true);
                    }}
                  >
                    <FileUp size={17} aria-hidden="true" /> Upload Material
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-accent"
                    onClick={handleGeneratePlan}
                    disabled={planBusy}
                  >
                    <RefreshCw size={16} aria-hidden="true" /> {planBusy ? 'Building Plan…' : 'Create Study Plan'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="card">
                <div className="row-between" style={{ marginBottom: '0.6rem' }}>
                  <div>
                    <strong>
                      {plan?.progress.completed ?? 0} / {plan?.progress.total ?? 0} {t('stepsCompleted')}
                    </strong>
                    <span style={{ marginInlineStart: '0.6rem', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                      {t('level')}: {formatLevel(data.mastery.level)}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleGeneratePlan}
                    disabled={planBusy}
                  >
                    <RefreshCw size={14} aria-hidden="true" /> {planBusy ? t('rebuilding') : t('rebuildPlan')}
                  </button>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${plan?.progress.percent ?? 0}%` }} />
                </div>
                <div
                  className="row-between"
                  style={{
                    marginTop: '0.85rem',
                    paddingTop: '0.75rem',
                    borderTop: '1px solid var(--border)',
                    fontSize: '0.9rem',
                  }}
                >
                  <span style={{ color: 'var(--text-muted)' }}>
                    <Compass size={15} aria-hidden="true" style={{ verticalAlign: '-2px', marginInlineEnd: 6 }} />
                    {t('careerTeaser')}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--gray-dark)', fontWeight: 600 }}
                    onClick={() => setTab('career')}
                  >
                    {t('viewCareerOutlook')} →
                  </button>
                </div>
              </div>

              <div className="stack-sm">
                {steps.map((step) => {
                  const isOpen = expandedStepId === step.id;
                  return (
                    <article
                      key={step.id}
                      className="card"
                      style={{
                        borderLeft: `4px solid ${step.isCompleted ? 'var(--baby-blue)' : 'var(--beige-border)'}`,
                        padding: '1.1rem 1.35rem',
                      }}
                    >
                      <div className="step-row">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0, flex: 1 }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ padding: '0.15rem', minHeight: 30, flexShrink: 0 }}
                            aria-label={step.isCompleted ? `Mark Step ${step.order} incomplete` : `Mark Step ${step.order} complete`}
                            onClick={() => void handleToggleStep(step)}
                          >
                            {step.isCompleted ? (
                              <CheckCircle2 size={21} color="var(--gray-dark)" aria-hidden="true" />
                            ) : (
                              <Circle size={21} color="var(--text-muted)" aria-hidden="true" />
                            )}
                          </button>

                          <button
                            type="button"
                            className="step-title-btn"
                            aria-expanded={isOpen}
                            onClick={() => setExpandedStepId(isOpen ? null : step.id)}
                          >
                            <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                              {t('stepLabel')} {step.order} · {formatLevel(step.targetLevel).toUpperCase()}
                              {step.bestScore !== null ? ` · ${step.bestScore}%` : ''}
                            </span>
                            <span className="step-title-text">
                              {isOpen ? (
                                <ChevronDown size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
                              ) : (
                                <ChevronRight size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
                              )}
                              <span>{step.title}</span>
                            </span>
                          </button>
                        </div>

                        <div className="step-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={stepQuizLoadingId === step.id}
                            onClick={() => void handleStartStepQuiz(step)}
                          >
                            <Play size={14} aria-hidden="true" />{' '}
                            {stepQuizLoadingId === step.id ? t('pleaseWait') : t('quizShort')}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openTutorForStep(step)}
                          >
                            <MessageCircle size={14} aria-hidden="true" /> {t('askAi')}
                          </button>
                          <span className={`badge ${step.isCompleted ? 'badge-medium' : 'badge-beginner'}`}>
                            {step.isCompleted ? t('mastered') : t('toStudy')}
                          </span>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="step-notes-panel">
                          <div className="step-notes-label">{t('simpleGuideHeading')}</div>
                          <p style={{ margin: '0 0 0.75rem', fontSize: '0.96rem', color: 'var(--gray-dark)' }}>
                            {step.summary}
                          </p>
                          {step.keyPoints.length > 0 && (
                            <ul style={{ margin: '0 0 0.85rem 1.25rem', padding: 0, fontSize: '0.94rem', color: 'var(--text-muted)' }}>
                              {step.keyPoints.map((kp, i) => (
                                <li key={i} style={{ marginBottom: '0.35rem' }}>
                                  {kp}
                                </li>
                              ))}
                            </ul>
                          )}
                          <div className="flex-wrap-gap">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={stepQuizLoadingId === step.id}
                              onClick={() => void handleStartStepQuiz(step)}
                            >
                              <Play size={14} aria-hidden="true" /> {t('practiceQuiz')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openTutorForStep(step)}
                            >
                              <MessageCircle size={14} aria-hidden="true" /> {t('askAiFollowUp')}
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {/* TAB 2: MATERIALS */}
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

      {/* TAB 3: QUIZZES */}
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
              No quizzes yet. Start a Practice Quiz in Study Plan or click Create Quiz above.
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

      {/* TAB 4: PROGRESS & HISTORY FOR THIS SUBJECT */}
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
            <h2 className="card-title">Weak &amp; Strong Topics</h2>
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

      {/* TAB 5: CAREER & AI RELEVANCE (COUNTRY-AWARE) */}
      {tab === 'career' && (
        <section role="tabpanel" className="stack-md">
          <div className="card row-between">
            <div>
              <h2 className="card-title" style={{ margin: '0 0 0.2rem' }}>
                <Briefcase size={18} aria-hidden="true" style={{ verticalAlign: '-3px', marginInlineEnd: 8 }} />
                {t('careerTitle')}
              </h2>
              <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>{data.course.name}</div>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', fontWeight: 600 }}>
              <Globe size={16} color="var(--gray-accent)" aria-hidden="true" />
              <span>{t('countryLabel')}</span>
              <select
                aria-label={t('countryLabel')}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                style={{ width: 'auto', minHeight: 42, padding: '0.25rem 0.75rem' }}
              >
                {(careerData?.supportedCountries ?? DEFAULT_COUNTRIES).map((c) => (
                  <option key={c} value={c}>
                    {formatCountryLabel(c, lang)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {careerLoading || !careerData ? (
            <div className="card" style={{ color: 'var(--text-muted)' }}>
              {t('loadingCareer')}
            </div>
          ) : (
            <>
              <div className="card">
                <h3 className="card-title" style={{ fontSize: '1.05rem', marginBottom: '0.5rem' }}>
                  <Sparkles size={16} aria-hidden="true" style={{ verticalAlign: '-2px', marginInlineEnd: 7 }} />
                  {t('whyItMatters')}
                </h3>
                <p style={{ margin: '0 0 0.9rem', color: 'var(--gray-dark)' }}>
                  {careerData.insights.relevanceSummary}
                </p>
                <div
                  style={{
                    background: 'var(--baby-blue-tint)',
                    border: '1px solid var(--baby-blue)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '0.75rem 1rem',
                    fontSize: '0.94rem',
                    color: 'var(--gray-dark)',
                  }}
                >
                  <strong>{careerData.insights.motivationTip}</strong>
                </div>
              </div>

              <div className="grid-2">
                <div className="card">
                  <h3 className="card-title" style={{ fontSize: '1.02rem' }}>
                    {t('howAiUsed')}
                  </h3>
                  <ul style={{ margin: '0 0 0 1.2rem', padding: 0, color: 'var(--gray-dark)' }}>
                    {careerData.insights.howAiIsUsed.map((item, idx) => (
                      <li key={idx} style={{ marginBottom: '0.55rem', fontSize: '0.95rem' }}>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="card">
                  <h3 className="card-title" style={{ fontSize: '1.02rem' }}>
                    {t('whatToFocus')} ({formatCountryLabel(careerData.country, lang)})
                  </h3>
                  <ul style={{ margin: '0 0 0 1.2rem', padding: 0, color: 'var(--gray-dark)' }}>
                    {careerData.insights.employmentFocus.map((item, idx) => (
                      <li key={idx} style={{ marginBottom: '0.55rem', fontSize: '0.95rem' }}>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="grid-2">
                <div className="card">
                  <h3 className="card-title" style={{ fontSize: '1.02rem' }}>
                    {t('targetRoles')} · {formatCountryLabel(careerData.country, lang)}
                  </h3>
                  <div className="flex-wrap-gap" style={{ marginBottom: '0.9rem' }}>
                    {careerData.insights.targetRoles.map((role) => (
                      <span key={role} className="badge badge-medium">
                        {role}
                      </span>
                    ))}
                  </div>
                  <div
                    style={{
                      background: 'var(--cream)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '0.75rem 0.95rem',
                      fontSize: '0.9rem',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <strong style={{ display: 'block', color: 'var(--gray-dark)', marginBottom: '0.2rem' }}>
                      {t('marketSnapshot')}
                    </strong>
                    {careerData.insights.countryHubNote}
                  </div>
                </div>

                <div className="card">
                  <h3 className="card-title" style={{ fontSize: '1.02rem' }}>
                    {t('humanEdge')}
                  </h3>
                  <ul style={{ margin: '0 0 0 1.2rem', padding: 0, color: 'var(--gray-dark)' }}>
                    {careerData.insights.humanEdgeSkills.map((skill, idx) => (
                      <li key={idx} style={{ marginBottom: '0.55rem', fontSize: '0.95rem' }}>
                        {skill}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      <StudyTutorDrawer
        open={tutorOpen}
        courseId={data.course.id}
        courseName={data.course.name}
        initialPrompt={tutorPrompt}
        onClose={() => setTutorOpen(false)}
      />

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
