import {
  BarChart3,
  BookOpen,
  FileText,
  FileUp,
  LogOut,
  Menu,
  Plus,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { apiRequest, type CourseCard } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';

export function Layout() {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [subjects, setSubjects] = useState<CourseCard[]>([]);
  const [sidebarSearch, setSidebarSearch] = useState('');

  const fetchSubjects = useCallback(async () => {
    try {
      const res = await apiRequest<{ courses: CourseCard[] }>('/courses');
      setSubjects(res.courses);
    } catch {
      // Ignore silent sidebar refresh errors
    }
  }, []);

  useEffect(() => {
    void fetchSubjects();
    const handler = () => void fetchSubjects();
    window.addEventListener('studyflow:courses-changed', handler);
    return () => window.removeEventListener('studyflow:courses-changed', handler);
  }, [fetchSubjects]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const filteredSubjects = subjects.filter((s) =>
    s.name.toLowerCase().includes(sidebarSearch.trim().toLowerCase()) ||
    s.code.toLowerCase().includes(sidebarSearch.trim().toLowerCase())
  );

  return (
    <div className="app-shell">
      <header className="mobile-topbar">
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'inherit' }}>
          <span className="brand-mark" style={{ width: 32, height: 32, fontSize: '0.9rem' }}>
            SF
          </span>
          <strong>StudyFlow</strong>
        </Link>
        <button
          type="button"
          className="btn btn-ghost"
          aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen((v) => !v)}
        >
          {drawerOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      {drawerOpen && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <aside className={`sidebar ${drawerOpen ? 'open' : ''}`} aria-label="Subjects navigation">
        <Link
          to="/"
          className="brand"
          style={{ textDecoration: 'none' }}
          onClick={() => setDrawerOpen(false)}
        >
          <div className="brand-mark" aria-hidden="true">
            SF
          </div>
          <div>
            <div className="brand-title">StudyFlow</div>
          </div>
        </Link>

        <div className="stack-sm" style={{ marginBottom: '0.9rem', gap: '0.45rem' }}>
          <button
            type="button"
            className="btn btn-accent"
            style={{ width: '100%' }}
            onClick={() => {
              setDrawerOpen(false);
              navigate('/?new=1');
            }}
          >
            <Plus size={17} aria-hidden="true" /> {t('newSubject')}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ width: '100%' }}
            onClick={() => {
              setDrawerOpen(false);
              navigate('/materials?new=1');
            }}
          >
            <FileUp size={16} aria-hidden="true" /> {t('newMaterial')}
          </button>
        </div>

        {subjects.length > 3 && (
          <div style={{ marginBottom: '0.75rem' }}>
            <input
              type="search"
              aria-label={t('findSubject')}
              placeholder={t('findSubject')}
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
              style={{
                minHeight: 38,
                padding: '0.4rem 0.7rem',
                fontSize: '0.88rem',
                background: 'rgba(255,255,255,0.85)',
                borderColor: '#b3d6ec',
              }}
            />
          </div>
        )}

        <div className="sidebar-section-label">{t('mySubjects')}</div>

        <nav style={{ flex: 1, overflowY: 'auto' }}>
          <ul className="nav-list">
            <li>
              <NavLink
                to="/"
                end
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setDrawerOpen(false)}
              >
                <BookOpen size={17} aria-hidden="true" />
                <span>{t('allSubjects')}</span>
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/materials"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setDrawerOpen(false)}
              >
                <FileText size={17} aria-hidden="true" />
                <span>{t('materials')}</span>
              </NavLink>
            </li>
            {filteredSubjects.map((sub) => (
              <li key={sub.id}>
                <NavLink
                  to={`/courses/${sub.id}`}
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  onClick={() => setDrawerOpen(false)}
                >
                  <span className="subject-dot" aria-hidden="true" />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {sub.name}
                  </span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <ul className="nav-list" style={{ marginBottom: '0.75rem' }}>
            <li>
              <NavLink
                to="/progress"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setDrawerOpen(false)}
              >
                <BarChart3 size={17} aria-hidden="true" />
                <span>{t('allProgress')}</span>
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/challenges"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setDrawerOpen(false)}
              >
                <Users size={17} aria-hidden="true" />
                <span>{t('studyTogether')}</span>
              </NavLink>
            </li>
            {user?.role === 'admin' && (
              <li>
                <NavLink
                  to="/admin"
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  onClick={() => setDrawerOpen(false)}
                >
                  <Shield size={17} aria-hidden="true" />
                  <span>{t('admin')}</span>
                </NavLink>
              </li>
            )}
          </ul>

          <div className="row-between" style={{ marginBottom: '0.55rem' }}>
            <div className="user-chip" style={{ marginBottom: 0 }}>
              <div className="user-chip-name">{user?.fullName}</div>
            </div>
            <LanguageSwitcher compact />
          </div>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ width: '100%', justifyContent: 'flex-start', color: 'var(--gray-dark)' }}
            onClick={handleLogout}
          >
            <LogOut size={17} aria-hidden="true" /> {t('signOut')}
          </button>
        </div>
      </aside>

      <div className="main-area">
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
