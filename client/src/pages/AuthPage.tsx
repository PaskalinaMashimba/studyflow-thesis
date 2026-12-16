import { BookOpenCheck, Eye, EyeOff, Lock, Sparkles, TrendingUp } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function AuthPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register(fullName.trim(), email.trim(), password);
      }
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (role: 'student' | 'admin') => {
    setMode('login');
    setError('');
    if (role === 'student') {
      setEmail('student@studyflow.edu');
      setPassword('StudyFlow2026!');
    } else {
      setEmail('admin@studyflow.edu');
      setPassword('AdminFlow2026!');
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-hero" aria-label="Platform overview">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '2.5rem' }}>
            <div className="brand-mark">SF</div>
            <div>
              <div className="brand-title">StudyFlow</div>
              <div className="brand-sub">Kielce University of Technology · CS Diploma System</div>
            </div>
          </div>

          <h1 style={{ fontSize: '2.35rem', lineHeight: 1.15, margin: '0 0 1.25rem', fontWeight: 800 }}>
            Turn passive reading into active, measurable mastery.
          </h1>
          <p style={{ color: '#46505b', fontSize: '1.02rem', maxWidth: '48ch', margin: '0 0 2rem' }}>
            Organize lecture PDFs by course workspace, generate structured AI summaries and topic-tagged quizzes,
            and track weak areas over time while preserving teachers&apos; authorship and privacy.
          </p>

          <div className="stack-md">
            <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
              <BookOpenCheck size={22} color="#545a64" aria-hidden="true" />
              <div>
                <strong>One workspace per course</strong>
                <div style={{ fontSize: '0.94rem', color: '#4a5460' }}>
                  Keep lecture materials, summaries, quizzes, and attempt history unified.
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
              <Sparkles size={22} color="#545a64" aria-hidden="true" />
              <div>
                <strong>Resilient AI pipeline</strong>
                <div style={{ fontSize: '0.94rem', color: '#4a5460' }}>
                  PDF extraction, sentence-aware chunking, Gemini JSON validation, and local NLP fallback.
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
              <TrendingUp size={22} color="#545a64" aria-hidden="true" />
              <div>
                <strong>Weak-topic &amp; mastery tracking</strong>
                <div style={{ fontSize: '0.94rem', color: '#4a5460' }}>
                  Automatic Beginner → Medium → Expert progression plus opt-in peer quiz challenges.
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
              <Lock size={22} color="#545a64" aria-hidden="true" />
              <div>
                <strong>Private by default &amp; author attribution</strong>
                <div style={{ fontSize: '0.94rem', color: '#4a5460' }}>
                  Materials stay private to the owner, cite the original lecturer, and support instant cascade deletion.
                </div>
              </div>
            </div>
          </div>
        </div>

        <p style={{ fontSize: '0.88rem', color: '#55606c', marginTop: '2rem', marginBottom: 0 }}>
          Diploma Thesis Implementation · Design and Implementation of a System to Manage Students&apos; Learning Process
        </p>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
            <button
              type="button"
              className={`btn ${mode === 'login' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`btn ${mode === 'register' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1 }}
              onClick={() => {
                setMode('register');
                setError('');
              }}
            >
              Create Account
            </button>
          </div>

          <h2 style={{ margin: '0 0 0.35rem', color: 'var(--navy)', fontSize: '1.45rem' }}>
            {mode === 'login' ? 'Welcome back' : 'Create your student workspace'}
          </h2>
          <p style={{ margin: '0 0 1.25rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            {mode === 'login'
              ? 'Sign in with your university email and password.'
              : 'All uploaded study materials remain strictly private to your account.'}
          </p>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} method="POST">
            {mode === 'register' && (
              <div className="form-group">
                <label htmlFor="auth-fullname">Full name *</label>
                <input
                  id="auth-fullname"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Paskalina Mashimba"
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="auth-email">Email address *</label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@studyflow.edu"
              />
            </div>

            <div className="form-group">
              <label htmlFor="auth-password">Password *</label>
              <div className="password-wrap">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  aria-describedby="password-hint"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
              <span id="password-hint" className="form-hint">
                {mode === 'register' ? 'Minimum 8 characters. Stored using bcrypt hashing.' : 'Passwords are verified securely on the server.'}
              </span>
            </div>

            <button type="submit" className="btn btn-accent" style={{ width: '100%' }} disabled={submitting}>
              {submitting ? 'Please wait…' : mode === 'login' ? 'Sign In to StudyFlow' : 'Register Student Account'}
            </button>
          </form>

          <div
            style={{
              marginTop: '1.4rem',
              paddingTop: '1.1rem',
              borderTop: '1px solid var(--border)',
            }}
          >
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
              Demo accounts for evaluation:
            </div>
            <div className="flex-wrap-gap">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('student')}>
                Fill Student Demo
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('admin')}>
                Fill Admin Demo
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
