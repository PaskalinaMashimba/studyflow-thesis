import { BookOpenCheck, Eye, EyeOff, Lock, Sparkles } from 'lucide-react';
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '3rem' }}>
            <div className="brand-mark">SF</div>
            <div>
              <div className="brand-title">StudyFlow</div>
              <div className="brand-sub">Personal Study Workspace</div>
            </div>
          </div>

          <h1 style={{ fontSize: '2.2rem', lineHeight: 1.2, margin: '0 0 1.25rem', fontWeight: 800 }}>
            Study smarter, in one calm space.
          </h1>
          <p style={{ color: '#46505b', fontSize: '1.02rem', maxWidth: '40ch', margin: '0 0 2.25rem' }}>
            Upload lecture notes, review clear summaries, test yourself with quizzes, and track your progress.
          </p>

          <div className="stack-md">
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <BookOpenCheck size={20} color="#545a64" aria-hidden="true" />
              <span>One workspace per course</span>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <Sparkles size={20} color="#545a64" aria-hidden="true" />
              <span>Instant summaries &amp; self-test quizzes</span>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <Lock size={20} color="#545a64" aria-hidden="true" />
              <span>Private notes with author credit</span>
            </div>
          </div>
        </div>

        <p style={{ fontSize: '0.88rem', color: '#55606c', marginTop: '2rem', marginBottom: 0 }}>
          StudyFlow · Kielce University of Technology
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

          <h2 style={{ margin: '0 0 1.25rem', color: 'var(--gray-dark)', fontSize: '1.4rem' }}>
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} method="POST">
            {mode === 'register' && (
              <div className="form-group">
                <label htmlFor="auth-fullname">Full name</label>
                <input
                  id="auth-fullname"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="auth-email">Email</label>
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
                placeholder="name@university.edu"
              />
            </div>

            <div className="form-group">
              <label htmlFor="auth-password">Password</label>
              <div className="password-wrap">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter password'}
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
            </div>

            <button type="submit" className="btn btn-accent" style={{ width: '100%' }} disabled={submitting}>
              {submitting ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>

          <div
            style={{
              marginTop: '1.35rem',
              paddingTop: '1rem',
              borderTop: '1px solid var(--border)',
            }}
          >
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
              Quick demo login:
            </div>
            <div className="flex-wrap-gap">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('student')}>
                Student Demo
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('admin')}>
                Admin Demo
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
