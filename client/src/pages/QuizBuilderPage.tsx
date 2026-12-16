import { Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest, type CourseCard } from '../api/client';

interface DraftQuestion {
  topic: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

const emptyQuestion = (): DraftQuestion => ({
  topic: 'Core Concept',
  prompt: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  explanation: '',
});

export function QuizBuilderPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [courses, setCourses] = useState<CourseCard[]>([]);
  const [courseId, setCourseId] = useState(searchParams.get('courseId') || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [difficulty, setDifficulty] = useState<'beginner' | 'medium' | 'expert'>('medium');
  const [questions, setQuestions] = useState<DraftQuestion[]>([emptyQuestion()]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<{ courses: CourseCard[] }>('/courses')
      .then((res) => {
        setCourses(res.courses);
        if (!courseId && res.courses.length > 0) {
          setCourseId(String(res.courses[0].id));
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load courses.'));
  }, [courseId]);

  const updateQuestion = (idx: number, patch: Partial<DraftQuestion>) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const updateOption = (qIdx: number, optIdx: number, value: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options] as [string, string, string, string];
        nextOpts[optIdx] = value;
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await apiRequest<{ quiz: { id: number } }>('/quizzes', {
        method: 'POST',
        body: JSON.stringify({
          courseId: Number(courseId),
          title,
          description,
          difficulty,
          questions,
        }),
      });
      navigate(`/quizzes/${res.quiz.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create quiz.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Create Manual Quiz</h1>
          <p className="page-subtitle">
            Author custom exam practice questions with topic tags and explanations inside any course workspace.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="stack-md">
        <section className="card">
          <h2 className="card-title">Quiz Details</h2>
          <div className="grid-2">
            <div className="form-group">
              <label htmlFor="qb-course">Course Workspace *</label>
              <select
                id="qb-course"
                required
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.code ? `(${c.code})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="qb-diff">Difficulty</label>
              <select
                id="qb-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as 'beginner' | 'medium' | 'expert')}
              >
                <option value="beginner">Beginner</option>
                <option value="medium">Medium</option>
                <option value="expert">Expert</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="qb-title">Quiz Title *</label>
            <input
              id="qb-title"
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Midterm Review — SQL Joins & Subqueries"
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="qb-desc">Description</label>
            <input
              id="qb-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of what this quiz tests"
            />
          </div>
        </section>

        {questions.map((q, qIdx) => (
          <section key={qIdx} className="card">
            <div className="row-between" style={{ marginBottom: '0.85rem' }}>
              <h2 className="card-title" style={{ margin: 0 }}>
                Question {qIdx + 1}
              </h2>
              {questions.length > 1 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qIdx))}
                >
                  <Trash2 size={14} aria-hidden="true" /> Remove
                </button>
              )}
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label htmlFor={`q-topic-${qIdx}`}>Topic Tag (for weak-topic analytics) *</label>
                <input
                  id={`q-topic-${qIdx}`}
                  type="text"
                  required
                  value={q.topic}
                  onChange={(e) => updateQuestion(qIdx, { topic: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label htmlFor={`q-correct-${qIdx}`}>Correct Option *</label>
                <select
                  id={`q-correct-${qIdx}`}
                  value={q.correctIndex}
                  onChange={(e) => updateQuestion(qIdx, { correctIndex: Number(e.target.value) })}
                >
                  <option value={0}>Option A</option>
                  <option value={1}>Option B</option>
                  <option value={2}>Option C</option>
                  <option value={3}>Option D</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor={`q-prompt-${qIdx}`}>Question Prompt *</label>
              <textarea
                id={`q-prompt-${qIdx}`}
                required
                minLength={5}
                style={{ minHeight: 75 }}
                value={q.prompt}
                onChange={(e) => updateQuestion(qIdx, { prompt: e.target.value })}
              />
            </div>

            <div className="grid-2">
              {q.options.map((opt, oi) => (
                <div key={oi} className="form-group">
                  <label htmlFor={`q-${qIdx}-opt-${oi}`}>Option {String.fromCharCode(65 + oi)} *</label>
                  <input
                    id={`q-${qIdx}-opt-${oi}`}
                    type="text"
                    required
                    value={opt}
                    onChange={(e) => updateOption(qIdx, oi, e.target.value)}
                  />
                </div>
              ))}
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor={`q-exp-${qIdx}`}>Explanation (shown after submission)</label>
              <input
                id={`q-exp-${qIdx}`}
                type="text"
                value={q.explanation}
                onChange={(e) => updateQuestion(qIdx, { explanation: e.target.value })}
                placeholder="Explain why the correct answer holds"
              />
            </div>
          </section>
        ))}

        <div className="row-between">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
          >
            <Plus size={16} aria-hidden="true" /> Add Another Question
          </button>
          <button type="submit" className="btn btn-accent" disabled={saving || courses.length === 0}>
            {saving ? 'Saving quiz…' : 'Save & Start Quiz'}
          </button>
        </div>
      </form>
    </div>
  );
}
