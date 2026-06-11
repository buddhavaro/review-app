/* eslint-disable react-refresh/only-export-components */
import { useEffect, type CSSProperties, type ReactNode } from 'react';
import type { Decision, ProofStatus, User } from '../types';
import { DECISION_LABELS, PROOF_STATUS_LABELS } from '../logic/workflow';
import { initials } from '../utils';

// ---------- Avatar ----------

export function Avatar({
  user,
  size = 28,
  title,
}: {
  user: User | undefined;
  size?: number;
  title?: string;
}) {
  const style: CSSProperties = {
    width: size,
    height: size,
    background: user?.color ?? '#94A3B8',
    fontSize: Math.max(10, Math.round(size * 0.38)),
  };
  return (
    <span className="avatar" style={style} title={title ?? user?.name ?? 'Unknown'}>
      {user ? initials(user.name) : '?'}
    </span>
  );
}

export function AvatarStack({ users, max = 4 }: { users: (User | undefined)[]; max?: number }) {
  const shown = users.slice(0, max);
  const extra = users.length - shown.length;
  return (
    <span className="avatar-stack">
      {shown.map((u, i) => (
        <Avatar key={u?.id ?? i} user={u} size={26} />
      ))}
      {extra > 0 && (
        <span className="avatar avatar-extra" style={{ width: 26, height: 26, fontSize: 10 }}>
          +{extra}
        </span>
      )}
    </span>
  );
}

// ---------- Status & decision badges ----------

const STATUS_CLASS: Record<ProofStatus, string> = {
  draft: 'badge-gray',
  in_review: 'badge-blue',
  approved: 'badge-green',
  approved_with_changes: 'badge-amber',
  changes_required: 'badge-red',
  archived: 'badge-gray',
};

export function StatusBadge({ status }: { status: ProofStatus }) {
  return (
    <span className={`badge ${STATUS_CLASS[status]}`}>
      <span className="badge-dot" />
      {PROOF_STATUS_LABELS[status]}
    </span>
  );
}

const DECISION_CLASS: Record<Decision, string> = {
  approved: 'badge-green',
  approved_with_changes: 'badge-amber',
  changes_required: 'badge-red',
  not_relevant: 'badge-gray',
};

export function DecisionBadge({ decision }: { decision: Decision | null }) {
  if (!decision) {
    return <span className="badge badge-outline">Pending</span>;
  }
  return (
    <span className={`badge ${DECISION_CLASS[decision]}`}>
      <span className="badge-dot" />
      {DECISION_LABELS[decision]}
    </span>
  );
}

// ---------- Modal ----------

export function Modal({
  title,
  onClose,
  children,
  width = 560,
  footer,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  width?: number;
  footer?: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ width, maxWidth: 'calc(100vw - 32px)' }} role="dialog" aria-modal>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

// ---------- Progress ----------

export function ProgressBar({ value, total }: { value: number; total: number }) {
  const pct = total === 0 ? 0 : Math.round((value / total) * 100);
  return (
    <div className="progress-wrap" title={`${value} of ${total} decisions in`}>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="progress-label">
        {value}/{total}
      </span>
    </div>
  );
}

// ---------- Icons (inline, stroke-based) ----------

const ICON_PATHS: Record<string, ReactNode> = {
  x: <path d="M5 5l10 10M15 5L5 15" />,
  search: (
    <>
      <circle cx="9" cy="9" r="5.5" />
      <path d="M13.2 13.2L17 17" />
    </>
  ),
  bell: (
    <>
      <path d="M10 3a5 5 0 0 0-5 5v3l-1.5 2.5h13L15 11V8a5 5 0 0 0-5-5z" />
      <path d="M8.5 16a1.5 1.5 0 0 0 3 0" />
    </>
  ),
  plus: <path d="M10 4v12M4 10h12" />,
  folder: <path d="M3 5.5A1.5 1.5 0 0 1 4.5 4h3l2 2h6A1.5 1.5 0 0 1 17 7.5v7A1.5 1.5 0 0 1 15.5 16h-11A1.5 1.5 0 0 1 3 14.5v-9z" />,
  grid: (
    <>
      <rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1" />
      <rect x="11" y="3.5" width="5.5" height="5.5" rx="1" />
      <rect x="3.5" y="11" width="5.5" height="5.5" rx="1" />
      <rect x="11" y="11" width="5.5" height="5.5" rx="1" />
    </>
  ),
  inbox: (
    <>
      <path d="M3 11l2.2-6A1.5 1.5 0 0 1 6.6 4h6.8a1.5 1.5 0 0 1 1.4 1l2.2 6v3.5A1.5 1.5 0 0 1 15.5 16h-11A1.5 1.5 0 0 1 3 14.5V11z" />
      <path d="M3 11h4.5a2.5 2.5 0 0 0 5 0H17" />
    </>
  ),
  users: (
    <>
      <circle cx="7.5" cy="7" r="3" />
      <path d="M2.5 16c.6-2.8 2.6-4.3 5-4.3s4.4 1.5 5 4.3" />
      <circle cx="14" cy="7.5" r="2.3" />
      <path d="M13.5 11.8c2 .2 3.5 1.5 4 3.7" />
    </>
  ),
  archive: (
    <>
      <rect x="3" y="4" width="14" height="3.5" rx="0.8" />
      <path d="M4.5 7.5v7A1.5 1.5 0 0 0 6 16h8a1.5 1.5 0 0 0 1.5-1.5v-7M8 11h4" />
    </>
  ),
  back: <path d="M12 4l-6 6 6 6" />,
  cursor: <path d="M5 3l11 5.5-4.8 1.6L9.5 15z" />,
  pin: (
    <>
      <path d="M10 17s-5.5-5-5.5-9a5.5 5.5 0 0 1 11 0c0 4-5.5 9-5.5 9z" />
      <circle cx="10" cy="8" r="2" />
    </>
  ),
  rect: <rect x="3.5" y="5" width="13" height="10" rx="1" />,
  arrow: <path d="M4 16L15 5M15 5h-5M15 5v5" />,
  pen: <path d="M3 16c2-6 5-9 8-11 1.5-1 3 .5 2 2-2 3-5 6-10 9z" />,
  zoomIn: (
    <>
      <circle cx="9" cy="9" r="5.5" />
      <path d="M13.2 13.2L17 17M9 6.8v4.4M6.8 9h4.4" />
    </>
  ),
  zoomOut: (
    <>
      <circle cx="9" cy="9" r="5.5" />
      <path d="M13.2 13.2L17 17M6.8 9h4.4" />
    </>
  ),
  fit: (
    <>
      <path d="M7 3.5H4.5A1 1 0 0 0 3.5 4.5V7M13 3.5h2.5a1 1 0 0 1 1 1V7M7 16.5H4.5a1 1 0 0 1-1-1V13M13 16.5h2.5a1 1 0 0 0 1-1V13" />
    </>
  ),
  check: <path d="M4 10.5l4 4L16 6" />,
  checkDouble: <path d="M2.5 10.5l3.5 3.5L12 8M9 13l2 1.5L17.5 8" />,
  warn: (
    <>
      <path d="M10 3.5L17.5 16h-15L10 3.5z" />
      <path d="M10 8.5v3.5M10 14.2v.3" />
    </>
  ),
  slash: (
    <>
      <circle cx="10" cy="10" r="6.5" />
      <path d="M5.5 5.5l9 9" />
    </>
  ),
  chevronDown: <path d="M5 8l5 5 5-5" />,
  compare: (
    <>
      <rect x="3" y="4" width="6" height="12" rx="1" />
      <rect x="11" y="4" width="6" height="12" rx="1" />
    </>
  ),
  upload: <path d="M10 13V4M6.5 7.5L10 4l3.5 3.5M4 16h12" />,
  trash: <path d="M4 6h12M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6M8.4 9v4M11.6 9v4" />,
  reply: <path d="M8 5L4 9l4 4M4 9h7a5 5 0 0 1 5 5v1" />,
  clock: (
    <>
      <circle cx="10" cy="10" r="6.5" />
      <path d="M10 6.5V10l2.5 2" />
    </>
  ),
  activity: <path d="M3 10h3l2-5 4 10 2-5h3" />,
  comment: <path d="M3.5 5.5A1.5 1.5 0 0 1 5 4h10a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 15 13H8l-4.5 3.5V5.5z" />,
  workflow: (
    <>
      <circle cx="5" cy="10" r="2" />
      <circle cx="15" cy="5" r="2" />
      <circle cx="15" cy="15" r="2" />
      <path d="M7 9.3L13 5.6M7 10.7l6 3.7" />
    </>
  ),
  play: <path d="M6 4.5l9 5.5-9 5.5z" />,
  refresh: (
    <>
      <path d="M16 8A6.5 6.5 0 0 0 4.7 6.2M4 12a6.5 6.5 0 0 0 11.3 1.8" />
      <path d="M16 3.5V8h-4.5M4 16.5V12h4.5" />
    </>
  ),
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {ICON_PATHS[name] ?? <circle cx="10" cy="10" r="6" />}
    </svg>
  );
}

// ---------- Decision metadata for pickers ----------

export const DECISION_META: {
  id: Decision;
  label: string;
  icon: string;
  className: string;
  description: string;
}[] = [
  {
    id: 'approved',
    label: 'Approved',
    icon: 'check',
    className: 'decision-approved',
    description: 'This version is good to go as-is.',
  },
  {
    id: 'approved_with_changes',
    label: 'Approved with changes',
    icon: 'checkDouble',
    className: 'decision-awc',
    description: 'Minor edits needed — no new review round required.',
  },
  {
    id: 'changes_required',
    label: 'Changes required',
    icon: 'warn',
    className: 'decision-changes',
    description: 'Needs rework. A new version must be reviewed.',
  },
  {
    id: 'not_relevant',
    label: 'Not relevant',
    icon: 'slash',
    className: 'decision-nr',
    description: 'This review doesn’t apply to you.',
  },
];

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: string;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Icon name={icon} size={28} />
      </div>
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {action}
    </div>
  );
}
