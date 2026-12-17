import { Eye, EyeOff } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

export function AuthPage() {
  const { login, register } = useAuth();
  const { t } = useLanguage();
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
    <main className="auth-page">
      <div className="auth-card">
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.4rem' }}>
          <LanguageSwitcher compact />
        </div>
        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <div className="brand-mark" style={{ margin: '0 auto 0.75rem', width: 46, height: 46, fontSize: '1.1rem' }}>
            SF
          </div>
          <h1 style={{ margin: 0, fontSize: '1.55rem', fontWeight: 800, color: 'var(--gray-dark)' }}>StudyFlow</h1>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.94rem', color: 'var(--text-muted)' }}>
            {t('appSubtitle')}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.4rem' }}>
          <button
            type="button"
            className={`btn ${mode === 'login' ? 'btn-primary' : 'btn-secondary'}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            {t('signIn')}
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
            {t('createAccount')}
          </button>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} method="POST">
          {mode === 'register' && (
            <div className="form-group">
              <label htmlFor="auth-fullname">{t('fullName')}</label>
              <input
                id="auth-fullname"
                name="fullName"
                type="text"
                autoComplete="name"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('yourName')}
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="auth-email">{t('email')}</label>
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
            <label htmlFor="auth-password">{t('password')}</label>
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
                placeholder={mode === 'register' ? t('passwordMin') : t('password')}
              />
              <button
                type="button"
                className="password-toggle"
                aria-pressed={showPassword}
                aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-accent" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? t('pleaseWait') : mode === 'login' ? t('signIn') : t('createAccount')}
          </button>
        </form>

        <div
          style={{
            marginTop: '1.35rem',
            paddingTop: '1rem',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'center',
            gap: '0.6rem',
            flexWrap: 'wrap',
          }}
        >
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('student')}>
            {t('studentDemo')}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => fillDemo('admin')}>
            {t('adminDemo')}
          </button>
        </div>
      </div>
    </main>
  );
}
