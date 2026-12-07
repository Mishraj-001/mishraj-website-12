import { CheckCircle2, Clock, CircleDot } from 'lucide-react';
import { DealStatus } from '../types';

interface StatusBadgeProps {
  status: DealStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  if (status === 'Paid & Delivered') {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-olive whitespace-nowrap"
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>Paid &amp; Delivered</span>
      </span>
    );
  }
  if (status === 'Balance Due') {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-gold whitespace-nowrap"
      >
        <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>Balance Due</span>
      </span>
    );
  }
  return (
    <span
      role="status"
      className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary whitespace-nowrap"
    >
      <CircleDot className="w-3.5 h-3.5 shrink-0 text-ink-muted" strokeWidth={2} aria-hidden="true" />
      <span>In Progress</span>
    </span>
  );
}
