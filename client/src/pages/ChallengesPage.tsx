import { CheckCircle2, Play, Swords, Users } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

interface ChallengeSummary {
  id: number;
  shareCode: string;
  courseName: string;
  quizTitle: string;
  mode: 'challenge' | 'pair';
  status: string;
  createdAt: string;
  participants: Array<{
    userId: number;
    displayName: string;
    scorePercent: number | null;
    correctCount: number | null;
    totalQuestions: number | null;
    durationSeconds: number | null;
    completedAt: string | null;
  }>;
}

interface ActiveChallenge {
  challenge: {
    id: number;
    shareCode: string;
    courseName: string;
    quizTitle: string;
    mode: string;
  };
  questions: Array<{
    id: number;
    order: number;
    topic: string;
    prompt: string;
    options: string[];
  }>;
}

export function ChallengesPage() {
  const [challenges, setChallenges] = useState<ChallengeSummary[]>([]);
  const [quizzes, setQuizzes] = useState<Array<{ id: number; title: string; courseName: string }>>([]);
  const [selectedQuizId, setSelectedQuizId] = useState('');
  const [createMode, setCreateMode] = useState<'challenge' | 'pair'>('challenge');
  const [joinCode, setJoinCode] = useState('');
  const [active, setActive] = useState<ActiveChallenge | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [resultMsg, setResultMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [cRes, qRes] = await Promise.all([
        apiRequest<{ challenges: ChallengeSummary[] }>('/challenges'),
        apiRequest<{ quizzes: Array<{ id: number; title: string; courseName: string }> }>('/quizzes'),
      ]);
      setChallenges(cRes.challenges);
      setQuizzes(qRes.quizzes);
      if (!selectedQuizId && qRes.quizzes.length > 0) {
        setSelectedQuizId(String(qRes.quizzes[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load peer challenges.');
    }
  }, [selectedQuizId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setResultMsg('');
    try {
      const res = await apiRequest<{ challenge: { shareCode: string } }>('/challenges', {
        method: 'POST',
        body: JSON.stringify({ quizId: Number(selectedQuizId), mode: createMode }),
      });
      setResultMsg(`Invite code created: ${res.challenge.shareCode}. Share it with a classmate to compete or study together.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create session.');
    }
  };

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setResultMsg('');
    try {
      const res = await apiRequest<{ challenge: { id: number; quizTitle: string } }>('/challenges/join', {
        method: 'POST',
        body: JSON.stringify({ shareCode: joinCode }),
      });
      setJoinCode('');
      setResultMsg(`Joined "${res.challenge.quizTitle}". Click Play Session to submit your answers.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join invite code.');
    }
  };

  const openSession = async (challengeId: number) => {
    setError('');
    setAnswers({});
    try {
      const res = await apiRequest<ActiveChallenge>(`/challenges/${challengeId}`);
      setActive(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open challenge.');
    }
  };

  const submitSession = async () => {
    if (!active) return;
    try {
      const res = await apiRequest<{ result: { scorePercent: number; correctCount: number; totalQuestions: number } }>(
        `/challenges/${active.challenge.id}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({
            answers: active.questions.map((q) => ({
              questionId: q.id,
              selectedIndex: answers[q.id] ?? -1,
            })),
            durationSeconds: 60,
          }),
        }
      );
      setResultMsg(
        `Session submitted! Your score: ${res.result.scorePercent}% (${res.result.correctCount}/${res.result.totalQuestions}).`
      );
      setActive(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed.');
    }
  };

  return (
    <div className="stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Peer Challenges &amp; Pair Quizzes</h1>
          <p className="page-subtitle">
            Social learning extension: challenge a classmate on the same quiz or take a quiz together as a pair using
            opt-in invite codes — private teacher PDFs are never shared.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {resultMsg && (
        <div className="alert alert-success" role="status" aria-live="polite">
          {resultMsg}
        </div>
      )}

      {active ? (
        <section className="card stack-md">
          <div className="row-between">
            <div>
              <h2 className="card-title" style={{ margin: 0 }}>
                {active.challenge.quizTitle}
              </h2>
              <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Code: {active.challenge.shareCode} · Mode: {active.challenge.mode}
              </span>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActive(null)}>
              Exit Session
            </button>
          </div>

          {active.questions.map((q, idx) => (
            <div key={q.id} style={{ borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
              <p style={{ fontWeight: 600, margin: '0 0 0.65rem' }}>
                {idx + 1}. {q.prompt}
              </p>
              <div className="stack-sm">
                {q.options.map((opt, oi) => (
                  <button
                    key={oi}
                    type="button"
                    className={`option-btn ${answers[q.id] === oi ? 'selected' : ''}`}
                    onClick={() => setAnswers((p) => ({ ...p, [q.id]: oi }))}
                  >
                    <span className="option-key">{String.fromCharCode(65 + oi)}</span>
                    <span>{opt}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}

          <button type="button" className="btn btn-accent" onClick={submitSession}>
            <CheckCircle2 size={17} aria-hidden="true" /> Submit Answers to Leaderboard
          </button>
        </section>
      ) : (
        <>
          <div className="grid-2">
            <section className="card">
              <h2 className="card-title">Create Peer Challenge or Pair Quiz</h2>
              <form onSubmit={handleCreate}>
                <div className="form-group">
                  <label htmlFor="ch-quiz">Select Your Quiz</label>
                  <select
                    id="ch-quiz"
                    value={selectedQuizId}
                    onChange={(e) => setSelectedQuizId(e.target.value)}
                    required
                  >
                    {quizzes.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.title} ({q.courseName})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="ch-mode">Collaboration Mode</label>
                  <select
                    id="ch-mode"
                    value={createMode}
                    onChange={(e) => setCreateMode(e.target.value as 'challenge' | 'pair')}
                  >
                    <option value="challenge">Peer Challenge (Compare scores on same quiz)</option>
                    <option value="pair">Pair Quiz (Study session for 2 students)</option>
                  </select>
                </div>

                <button type="submit" className="btn btn-primary" disabled={quizzes.length === 0}>
                  <Swords size={16} aria-hidden="true" /> Generate Invite Code
                </button>
              </form>
            </section>

            <section className="card">
              <h2 className="card-title">Join a Classmate&apos;s Session</h2>
              <form onSubmit={handleJoin}>
                <div className="form-group">
                  <label htmlFor="join-code">Invite Code *</label>
                  <input
                    id="join-code"
                    type="text"
                    required
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="e.g. SF-DB2026"
                    autoCapitalize="characters"
                    spellCheck={false}
                  />
                  <span className="form-hint">Enter the share code provided by your study partner.</span>
                </div>
                <button type="submit" className="btn btn-accent">
                  <Users size={16} aria-hidden="true" /> Join Session
                </button>
              </form>
            </section>
          </div>

          <section className="stack-sm">
            <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--navy)' }}>
              Active &amp; Completed Sessions ({challenges.length})
            </h2>
            {challenges.length === 0 ? (
              <div className="card" style={{ color: 'var(--text-muted)' }}>
                No peer challenges yet. Create an invite code above or join a classmate&apos;s code.
              </div>
            ) : (
              challenges.map((ch) => (
                <article key={ch.id} className="card">
                  <div className="row-between" style={{ marginBottom: '0.75rem' }}>
                    <div>
                      <div className="flex-wrap-gap">
                        <strong style={{ color: 'var(--navy)', fontSize: '1.05rem' }}>{ch.quizTitle}</strong>
                        <span className="badge badge-ai mono">{ch.shareCode}</span>
                        <span className="badge badge-beginner">{ch.mode === 'pair' ? 'Pair Quiz' : 'Peer Challenge'}</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                        {ch.courseName} · Status: {ch.status}
                      </div>
                    </div>
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => openSession(ch.id)}>
                      <Play size={14} aria-hidden="true" /> Play Session
                    </button>
                  </div>

                  <div className="stack-sm">
                    {ch.participants.map((p, idx) => (
                      <div
                        key={p.userId}
                        className="row-between"
                        style={{
                          padding: '0.55rem 0.8rem',
                          background: 'var(--cream)',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <span>
                          <strong>#{idx + 1}</strong> {p.displayName}
                        </span>
                        <span style={{ fontSize: '0.88rem' }}>
                          {p.scorePercent !== null
                            ? `${p.scorePercent}% (${p.correctCount}/${p.totalQuestions}) · ${p.durationSeconds}s`
                            : 'Joined — awaiting submission'}
                        </span>
                      </div>
                    ))}
                  </div>
                </article>
              ))
            )}
          </section>
        </>
      )}
    </div>
  );
}
