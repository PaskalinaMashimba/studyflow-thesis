import { Award, ShieldCheck, Sprout } from 'lucide-react';

export function MasteryBadge({ level }: { level: 'Beginner' | 'Medium' | 'Expert' }) {
  if (level === 'Expert') {
    return (
      <span className="badge badge-expert" title="High, consistent quiz performance across attempts">
        <Award size={14} aria-hidden="true" /> Expert
      </span>
    );
  }
  if (level === 'Medium') {
    return (
      <span className="badge badge-medium" title="Steady quiz performance">
        <ShieldCheck size={14} aria-hidden="true" /> Medium
      </span>
    );
  }
  return (
    <span className="badge badge-beginner" title="Building foundational mastery">
      <Sprout size={14} aria-hidden="true" /> Beginner
    </span>
  );
}
