import type { TopicStat } from '../api/client';

export interface ScorePoint {
  attemptId: number;
  date: string;
  quizTitle: string;
  courseName: string;
  scorePercent: number;
}

export function ScoreTrendChart({ data }: { data: ScorePoint[] }) {
  if (data.length === 0) {
    return (
      <p style={{ color: 'var(--text-muted)', margin: '0.5rem 0' }}>
        Take your first quiz to visualize your learning progression over time.
      </p>
    );
  }

  const width = 560;
  const height = 210;
  const padL = 42;
  const padR = 18;
  const padT = 16;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const points = data.map((d, i) => {
    const x = data.length === 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW;
    const y = padT + plotH - (Math.min(100, Math.max(0, d.scorePercent)) / 100) * plotH;
    return { ...d, x, y };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
  const area = `${padL},${padT + plotH} ${polyline} ${points[points.length - 1].x},${padT + plotH}`;

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Quiz score progression line chart"
        style={{ width: '100%', height: 'auto', display: 'block' }}
      >
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padT + plotH - (tick / 100) * plotH;
          return (
            <g key={tick}>
              <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#e3ebf6" strokeWidth="1" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#52627a">
                {tick}%
              </text>
            </g>
          );
        })}

        {/* 70% weak-topic threshold guide */}
        <line
          x1={padL}
          y1={padT + plotH * 0.3}
          x2={width - padR}
          y2={padT + plotH * 0.3}
          stroke="#d96b27"
          strokeDasharray="4 4"
          strokeWidth="1.2"
        />

        {points.length > 1 && <polygon points={area} fill="rgba(27, 42, 74, 0.08)" />}
        {points.length > 1 && (
          <polyline fill="none" stroke="#1b2a4a" strokeWidth="2.8" strokeLinejoin="round" points={polyline} />
        )}

        {points.map((p, idx) => (
          <g key={p.attemptId}>
            <circle cx={p.x} cy={p.y} r="5" fill="#d96b27" stroke="#ffffff" strokeWidth="2">
              <title>
                {p.quizTitle} ({p.courseName}): {p.scorePercent}%
              </title>
            </circle>
            <text x={p.x} y={height - 8} textAnchor="middle" fontSize="10" fill="#52627a">
              #{idx + 1}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function TopicAccuracyBars({ topics }: { topics: TopicStat[] }) {
  if (topics.length === 0) {
    return (
      <p style={{ color: 'var(--text-muted)', margin: '0.5rem 0' }}>
        No topic accuracy data yet. Complete a quiz to pinpoint strong and weak topics.
      </p>
    );
  }

  return (
    <div className="stack-sm">
      {topics.slice(0, 8).map((t) => (
        <div key={t.topic}>
          <div className="row-between" style={{ fontSize: '0.86rem', marginBottom: '0.25rem' }}>
            <span style={{ fontWeight: 600, color: 'var(--navy)' }}>
              {t.topic}{' '}
              {t.isWeak && (
                <span className="badge badge-weak" style={{ marginInlineStart: '0.35rem', fontSize: '0.7rem' }}>
                  Review Needed
                </span>
              )}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              {t.accuracyPercent}% ({t.correct}/{t.total})
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${Math.max(4, t.accuracyPercent)}%`,
                background: t.isWeak ? 'var(--crimson)' : t.accuracyPercent >= 85 ? 'var(--emerald)' : 'var(--amber)',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
