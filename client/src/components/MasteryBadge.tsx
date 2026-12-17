import { Award, ShieldCheck, Sprout } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function MasteryBadge({ level }: { level: 'Beginner' | 'Medium' | 'Expert' }) {
  const { formatLevel } = useLanguage();
  if (level === 'Expert') {
    return (
      <span className="badge badge-expert" title="High, consistent quiz performance across attempts">
        <Award size={14} aria-hidden="true" /> {formatLevel(level)}
      </span>
    );
  }
  if (level === 'Medium') {
    return (
      <span className="badge badge-medium" title="Steady quiz performance">
        <ShieldCheck size={14} aria-hidden="true" /> {formatLevel(level)}
      </span>
    );
  }
  return (
    <span className="badge badge-beginner" title="Building foundational mastery">
      <Sprout size={14} aria-hidden="true" /> {formatLevel(level)}
    </span>
  );
}
