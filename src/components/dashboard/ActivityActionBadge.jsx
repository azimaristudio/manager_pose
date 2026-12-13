import React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Clock,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { getActivityActionMeta } from '../../services/auditLogService';

const ICON_BY_NAME = {
  Clock,
  Trash2,
  AlertTriangle,
  ArrowLeftRight,
  RotateCcw,
  Check,
  Plus,
  Pencil,
};

/**
 * Shared semantic activity badge pill with 12px Lucide micro-icon
 * for Dashboard feed, Ver log completo modal, and TalentOverviewModal Atividades tab.
 */
export default function ActivityActionBadge({
  action,
  label,
  className = '',
}) {
  const meta = getActivityActionMeta(action);
  const Icon = ICON_BY_NAME[meta.iconName] || Pencil;

  return (
    <span
      data-activity-badge={meta.variant}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${meta.badgeClass} ${className}`}
    >
      <Icon size={12} className="shrink-0" aria-hidden="true" />
      <span>{label || meta.label}</span>
    </span>
  );
}
