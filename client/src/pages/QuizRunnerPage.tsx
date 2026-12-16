import { ArrowLeft, CheckCircle2, Clock, RotateCcw, Swords, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest, type TopicStat } from '../api/client';
import { AttributionBadge } from '../components/AttributionBadge';
import { TopicAccuracyBars } from '../components/ProgressCharts';

interface QuizDetailResponse {
  quiz: {
    id: number;
    courseId: number;
    courseName: string;
    materialId: number | null;
    materialTitle: string | null;
    authorName: string | null;
    sourceReference: string | null;
    title: string;
    description: string;
    source: string;
    difficulty: string;
  };
  questions: Array<{
    id: number;
    order: number;
    topic: string;
    prompt: string;
    options: string[];
  }>;
}

interface AttemptResult {
  id: number;
  quizTitle: string;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  weakTopics: string[];
  topicBreakdown: TopicStat[];
  review: Array<{
    questionId: number;
    topic: string;
    prompt: string;
    options: string[];
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
    explanation: string;
  }>;
}

export function QuizRunnerPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<QuizDetailResponse | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [challengeNotice, setChallengeNotice] = useState('');

  const loadQuiz = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<QuizDetailResponse>(`/quizzes/${id}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load quiz.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadQuiz();
  }, [loadQuiz]);

  useEffect(() => {
    if (!data || result) return;
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [data, result]);

  const handleSubmit = async () => {
    if (!data) return;
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        answers: data.questions.map((q) => ({
          questionId: q.id,
          selectedIndex: answers[q.id] ?? -1,
        })),
        durationSeconds: elapsed,
      };
      const res = await apiRequest<{ attempt: AttemptResult }>(`/quizzes/${data.quiz.id}/attempts`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setResult(res.attempt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit quiz.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateChallenge = async (mode: 'challenge' | 'pair') => {
    if (!data) return;
    try {
      const res = await apiRequest<{ challenge: { shareCode: string } }>('/challenges', {
        method: 'POST',
        body: JSON.stringify({ quizId: data.quiz.id, mode }),
      });
      setChallengeNotice(
        `${mode === 'pair' ? 'Pair Quiz' : 'Peer Challenge'} created! Share invite code: ${res.challenge.shareCode}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create peer challenge.');
    }
  };

  if (loading) return <div className="card">Loading quiz…</div>;
  if (!data) return <div className="alert alert-error">{error || 'Quiz not found.'}</div>;

  const answeredCount = Object.keys(answers).length;
  const totalQ = data.questions.length;

  return (
    <div className="stack-md">
      <div className="row-between">
        <Link to={`/courses/${data.quiz.courseId}`} className="btn btn-secondary btn-sm">
          <ArrowLeft size={15} aria-hidden="true" /> Back to {data.quiz.courseName}
        </Link>
        <div className="flex-wrap-gap">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleCreateChallenge('challenge')}>
            <Swords size={15} aria-hidden="true" /> Challenge a Peer
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleCreateChallenge('pair')}>
            Pair Quiz Code
          </button>
        </div>
      </div>

      <div>
        <h1 className="page-title">{data.quiz.title}</h1>
        <p className="page-subtitle">
          {data.quiz.courseName} · {totalQ} questions · Difficulty: {data.quiz.difficulty}
        </p>
      </div>

      {data.quiz.materialId && (
        <AttributionBadge
          authorName={data.quiz.authorName}
          sourceReference={data.quiz.sourceReference}
          materialId={data.quiz.materialId}
          materialTitle={data.quiz.materialTitle}
        />
      )}

      {challengeNotice && (
        <div className="alert alert-success" role="status">
          {challengeNotice}{' '}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ marginInlineStart: '0.5rem' }}
            onClick={() => navigate('/challenges')}
          >
            Open Peer Quizzes
          </button>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {!result ? (
        <>
          <div className="card">
            <div className="row-between" style={{ marginBottom: '0.45rem' }}>
              <strong>
                Progress: {answeredCount} / {totalQ} answered
              </strong>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: 'var(--text-muted)' }}>
                <Clock size={15} aria-hidden="true" /> {Math.floor(elapsed / 60)}m {elapsed % 60}s
              </span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${(answeredCount / Math.max(1, totalQ)) * 100}%` }} />
            </div>
          </div>

          <div className="stack-md">
            {data.questions.map((q, idx) => (
              <fieldset
                key={q.id}
                className="card"
                style={{ border: '1px solid var(--border)', margin: 0 }}
              >
                <legend className="visually-hidden">
                  Question {idx + 1}: {q.prompt}
                </legend>
                <div className="row-between" style={{ marginBottom: '0.5rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--amber-hover)' }}>
                    QUESTION {idx + 1} OF {totalQ}
                  </span>
                  <span className="badge badge-beginner">{q.topic}</span>
                </div>
                <p style={{ margin: '0 0 1rem', fontWeight: 600, fontSize: '1.02rem', whiteSpace: 'pre-line' }}>
                  {q.prompt}
                </p>
                <div className="stack-sm">
                  {q.options.map((opt, oi) => {
                    const selected = answers[q.id] === oi;
                    return (
                      <button
                        key={oi}
                        type="button"
                        className={`option-btn ${selected ? 'selected' : ''}`}
                        aria-pressed={selected}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                      >
                        <span className="option-key">{String.fromCharCode(65 + oi)}</span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>

          <div className="row-between">
            <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              {answeredCount < totalQ
                ? `Answer all questions (${totalQ - answeredCount} remaining) or submit now.`
                : 'All questions answered — ready to score!'}
            </span>
            <button
              type="button"
              className="btn btn-accent"
              onClick={handleSubmit}
              disabled={submitting || answeredCount === 0}
            >
              {submitting ? 'Scoring attempt…' : 'Submit Quiz & View Feedback'}
            </button>
          </div>
        </>
      ) : (
        <div className="stack-md">
          <section className="card" style={{ borderTop: '5px solid var(--baby-blue)' }}>
            <div className="row-between">
              <div>
                <h2 style={{ margin: '0 0 0.25rem', color: 'var(--navy)' }}>Quiz Results</h2>
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                  You scored <strong>{result.correctCount}</strong> out of <strong>{result.totalQuestions}</strong> in{' '}
                  {result.durationSeconds}s.
                </p>
              </div>
              <div style={{ fontSize: '2.2rem', fontWeight: 800, color: result.scorePercent >= 70 ? 'var(--emerald)' : 'var(--crimson)' }}>
                {result.scorePercent}%
              </div>
            </div>

            {result.weakTopics.length > 0 && (
              <div className="alert alert-error" style={{ marginTop: '1rem', marginBottom: 0 }}>
                <strong>Weak topics flagged for review:</strong> {result.weakTopics.join(', ')}
              </div>
            )}

            <div style={{ marginTop: '1.15rem' }}>
              <TopicAccuracyBars topics={result.topicBreakdown} />
            </div>

            <div className="flex-wrap-gap" style={{ marginTop: '1.25rem' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setResult(null);
                  setAnswers({});
                  setElapsed(0);
                }}
              >
                <RotateCcw size={16} aria-hidden="true" /> Retake Quiz
              </button>
              <Link to="/progress" className="btn btn-secondary">
                View Full Progress History
              </Link>
            </div>
          </section>

          <section className="stack-sm" aria-label="Question by question review">
            <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--navy)' }}>Detailed Answer Explanations</h2>
            {result.review.map((item, idx) => (
              <article
                key={item.questionId}
                className="card"
                style={{
                  borderLeft: `4px solid ${item.isCorrect ? 'var(--baby-blue)' : 'var(--gray-accent)'}`,
                }}
              >
                <div className="row-between" style={{ marginBottom: '0.45rem' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
                    {item.isCorrect ? (
                      <CheckCircle2 size={18} color="var(--emerald)" aria-hidden="true" />
                    ) : (
                      <XCircle size={18} color="var(--crimson)" aria-hidden="true" />
                    )}
                    Question {idx + 1} · {item.isCorrect ? 'Correct' : 'Needs Review'}
                  </span>
                  <span className="badge badge-beginner">{item.topic}</span>
                </div>
                <p style={{ margin: '0 0 0.6rem', fontWeight: 600 }}>{item.prompt}</p>
                <div style={{ fontSize: '0.88rem', marginBottom: '0.45rem' }}>
                  Your answer:{' '}
                  <strong>
                    {item.selectedIndex >= 0 ? item.options[item.selectedIndex] : 'Not answered'}
                  </strong>
                  {!item.isCorrect && (
                    <>
                      {' · '}Correct answer:{' '}
                      <strong style={{ color: 'var(--emerald)' }}>{item.options[item.correctIndex]}</strong>
                    </>
                  )}
                </div>
                {item.explanation && (
                  <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                    <strong>Explanation:</strong> {item.explanation}
                  </p>
                )}
              </article>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
