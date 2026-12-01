import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import type { IconComponent } from '../../utils/shared';
import './empty.css';

export interface EmptyStateProps {
  icon: IconComponent;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
  tone?: 'lavender' | 'sky' | 'peach' | 'mint' | 'lemon' | 'rose';
  compact?: boolean;
  className?: string;
}

const TONE: Record<NonNullable<EmptyStateProps['tone']>, [string, string]> = {
  lavender: ['var(--sm-tint-lavender)', 'var(--sm-violet-ink)'],
  sky: ['var(--sm-tint-sky)', 'var(--sm-sky-ink)'],
  peach: ['var(--sm-tint-peach)', 'var(--sm-peach-ink)'],
  mint: ['var(--sm-tint-mint)', 'var(--sm-mint-ink)'],
  lemon: ['var(--sm-tint-lemon)', 'var(--sm-lemon-ink)'],
  rose: ['var(--sm-tint-rose)', 'var(--sm-rose-ink)'],
};

export function EmptyState({ icon: Icon, title, body, action, tone = 'lavender', compact, className }: EmptyStateProps) {
  const [bg, fg] = TONE[tone];
  return (
    <div className={cx('sm-empty', compact && 'sm-empty--compact', className)}>
      <div className="sm-empty__art" style={{ background: bg, color: fg }}>
        <Icon size={compact ? 28 : 40} strokeWidth={1.75} aria-hidden />
        <span className="sm-empty__spark" aria-hidden />
      </div>
      <div className="sm-empty__title">{title}</div>
      {body && <p className="sm-empty__body">{body}</p>}
      {action && <div className="sm-empty__action">{action}</div>}
    </div>
  );
}
