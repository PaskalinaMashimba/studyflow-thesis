import { ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

interface AdminOverview {
  stats: {
    totalUsers: number;
    activeUsers: number;
    totalCourses: number;
    totalMaterials: number;
    totalSummaries: number;
    totalQuizzes: number;
    totalAttempts: number;
    totalChallenges: number;
  };
  users: Array<{
    id: number;
    fullName: string;
    email: string;
    role: 'student' | 'admin';
    isActive: boolean;
    courseCount: number;
    materialCount: number;
    attemptCount: number;
    createdAt: string;
  }>;
  auditLogs?: Array<{
    id: number;
    eventType: string;
    outcome: string;
    ipAddress: string;
    detail: string;
    createdAt: string;
  }>;
}

export function AdminPage() {
  const { user: currentUser } = useAuth();
  const { t } = useLanguage();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<AdminOverview>('/admin/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  const toggleActive = async (targetId: number, currentActive: boolean) => {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/admin/users/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !currentActive }),
      });
      setNotice(`Account status updated successfully.`);
      await loadAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  if (loading) return <div className="card">Loading administration console…</div>;
  if (!data) return <div className="alert alert-error">{error || 'Admin access required.'}</div>;

  return (
    <div className="stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">{t('adminTitle')}</h1>
          <p className="page-subtitle">{t('adminSubtitle')}</p>
        </div>
        <span className="badge badge-medium">
          <ShieldCheck size={15} aria-hidden="true" /> {t('privacyAdminBadge')}
        </span>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="alert alert-success" role="status">
          {notice}
        </div>
      )}

      <section className="grid-kpi" aria-label="System aggregate counts">
        <div className="kpi-card">
          <div className="kpi-label">Registered Users</div>
          <div className="kpi-value">{data.stats.totalUsers}</div>
          <div className="kpi-note">{data.stats.activeUsers} active</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Course Workspaces</div>
          <div className="kpi-value">{data.stats.totalCourses}</div>
          <div className="kpi-note">{data.stats.totalMaterials} private materials</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">AI Outputs</div>
          <div className="kpi-value">{data.stats.totalSummaries + data.stats.totalQuizzes}</div>
          <div className="kpi-note">
            {data.stats.totalSummaries} summaries · {data.stats.totalQuizzes} quizzes
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Quiz Attempts</div>
          <div className="kpi-value">{data.stats.totalAttempts}</div>
          <div className="kpi-note">{data.stats.totalChallenges} peer challenges</div>
        </div>
      </section>

      <div tabIndex={0} role="region" aria-labelledby="admin-users-caption" className="table-wrapper">
        <table className="sf-table">
          <caption id="admin-users-caption">{t('userAccountsTitle')} ({data.users.length})</caption>
          <thead>
            <tr>
              <th>Full Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Activity</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {data.users.map((u) => (
              <tr key={u.id}>
                <th>{u.fullName}</th>
                <td data-label="Email" className="mono" style={{ fontSize: '0.84rem' }}>
                  {u.email}
                </td>
                <td data-label="Role">
                  <span className={`badge ${u.role === 'admin' ? 'badge-expert' : 'badge-beginner'}`}>{u.role}</span>
                </td>
                <td data-label="Status">
                  <span className={`badge ${u.isActive ? 'badge-medium' : 'badge-weak'}`}>
                    {u.isActive ? 'Active' : 'Suspended'}
                  </span>
                </td>
                <td data-label="Activity">
                  {u.courseCount} courses · {u.materialCount} materials · {u.attemptCount} attempts
                </td>
                <td data-label="Action">
                  {u.id === currentUser?.id ? (
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Current Admin</span>
                  ) : (
                    <button
                      type="button"
                      className={`btn btn-sm ${u.isActive ? 'btn-secondary' : 'btn-primary'}`}
                      onClick={() => toggleActive(u.id, u.isActive)}
                    >
                      {u.isActive ? (
                        <>
                          <UserX size={14} aria-hidden="true" /> Suspend
                        </>
                      ) : (
                        <>
                          <UserCheck size={14} aria-hidden="true" /> Activate
                        </>
                      )}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data.auditLogs && data.auditLogs.length > 0 && (
        <div tabIndex={0} role="region" aria-labelledby="admin-audit-caption" className="table-wrapper">
          <table className="sf-table">
            <caption id="admin-audit-caption">{t('securityAuditTitle')} ({data.auditLogs.length})</caption>
            <thead>
              <tr>
                <th>Event</th>
                <th>Outcome</th>
                <th>Detail</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {data.auditLogs.map((log) => (
                <tr key={log.id}>
                  <th className="mono" style={{ fontSize: '0.84rem' }}>{log.eventType}</th>
                  <td data-label="Outcome">
                    <span className={`badge ${log.outcome === 'success' ? 'badge-medium' : 'badge-weak'}`}>
                      {log.outcome}
                    </span>
                  </td>
                  <td data-label="Detail">{log.detail}</td>
                  <td data-label="Time">{new Date(log.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
