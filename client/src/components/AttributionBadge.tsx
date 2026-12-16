import { BookOpen, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';

interface AttributionBadgeProps {
  authorName?: string | null;
  sourceReference?: string | null;
  materialId?: number | null;
  materialTitle?: string | null;
}

/**
 * Teachers' Rights & Responsible Use Attribution Banner (Slide 9):
 * Keeps original author and source visible on every generated summary and quiz,
 * confirms private-by-default ownership, and links back to the original material.
 */
export function AttributionBadge({
  authorName,
  sourceReference,
  materialId,
  materialTitle,
}: AttributionBadgeProps) {
  return (
    <div className="attribution-bar">
      <div className="flex-wrap-gap">
        <BookOpen size={16} color="var(--navy)" aria-hidden="true" />
        <span>
          Original Author: <strong>{authorName || 'Student Author'}</strong>
          {sourceReference ? ` · Source: ${sourceReference}` : ''}
        </span>
      </div>
      <div className="flex-wrap-gap">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.8rem' }}>
          <Lock size={14} aria-hidden="true" /> Private study copy
        </span>
        {materialId && (
          <Link to={`/materials/${materialId}`} className="btn btn-secondary btn-sm">
            Open Original{materialTitle ? `: ${materialTitle.slice(0, 26)}${materialTitle.length > 26 ? '…' : ''}` : ''}
          </Link>
        )}
      </div>
    </div>
  );
}
