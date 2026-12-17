import { Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t('language')}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.25rem',
        background: 'rgba(255,255,255,0.75)',
        border: '1px solid var(--border)',
        borderRadius: 999,
        padding: compact ? '0.18rem 0.25rem' : '0.22rem 0.3rem',
      }}
    >
      <Globe size={14} color="var(--gray-accent)" aria-hidden="true" style={{ marginInlineStart: '0.35rem' }} />
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        style={{
          border: 'none',
          borderRadius: 999,
          padding: '0.22rem 0.6rem',
          fontSize: '0.78rem',
          fontWeight: 700,
          cursor: 'pointer',
          background: lang === 'en' ? 'var(--gray-accent)' : 'transparent',
          color: lang === 'en' ? '#ffffff' : 'var(--gray-dark)',
        }}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('pl')}
        aria-pressed={lang === 'pl'}
        style={{
          border: 'none',
          borderRadius: 999,
          padding: '0.22rem 0.6rem',
          fontSize: '0.78rem',
          fontWeight: 700,
          cursor: 'pointer',
          background: lang === 'pl' ? 'var(--gray-accent)' : 'transparent',
          color: lang === 'pl' ? '#ffffff' : 'var(--gray-dark)',
        }}
      >
        PL
      </button>
    </div>
  );
}
