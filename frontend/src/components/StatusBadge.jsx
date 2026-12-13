import { Clock, CheckCircle2, XCircle, RotateCcw } from 'lucide-react';

const STATUS_MAP = {
  PENDING: {
    label: 'Pending Verification',
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: Clock,
  },
  APPROVED: {
    label: 'Approved',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  REJECTED: {
    label: 'Rejected',
    cls: 'bg-rose-50 text-rose-800 border-rose-200',
    Icon: XCircle,
  },
  RESUBMISSION_REQUIRED: {
    label: 'Resubmission Required',
    cls: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    Icon: RotateCcw,
  },
};

export default function StatusBadge({ status }) {
  const cfg = STATUS_MAP[status] || STATUS_MAP.PENDING;
  const Icon = cfg.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.cls}`}>
      <Icon className="w-3.5 h-3.5" />
      {cfg.label}
    </span>
  );
}
