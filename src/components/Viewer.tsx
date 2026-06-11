import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  activeStage,
  canDecide,
  DECISION_LABELS,
  proofStatus,
  stageDecision,
  stageStatus,
} from '../logic/workflow';
import { navigate } from '../router';
import { useCurrentUser, useStore } from '../store';
import type {
  Annotation,
  AnnotationTool,
  Comment,
  Decision,
  Proof,
  Stage,
  Version,
} from '../types';
import { clamp, formatDate, formatTimecode, isPast, timeAgo } from '../utils';
import { TopbarActions } from './Layout';
import { FileDrop } from './NewProofModal';
import { useToast } from './toast';
import {
  Avatar,
  DECISION_META,
  DecisionBadge,
  EmptyState,
  Icon,
  Modal,
  StatusBadge,
} from './ui';

type ViewTool = 'select' | AnnotationTool;

interface ViewBox {
  scale: number;
  tx: number;
  ty: number;
}

interface DraftAnnotation extends Annotation {
  timecode: number | null;
}

const TOOLS: { id: ViewTool; icon: string; label: string; shortcut: string }[] = [
  { id: 'select', icon: 'cursor', label: 'Select & pan', shortcut: 'V' },
  { id: 'pin', icon: 'pin', label: 'Pin comment', shortcut: 'P' },
  { id: 'rect', icon: 'rect', label: 'Box', shortcut: 'B' },
  { id: 'arrow', icon: 'arrow', label: 'Arrow', shortcut: 'A' },
  { id: 'freehand', icon: 'pen', label: 'Draw', shortcut: 'D' },
];

// ---------- annotation shape rendering ----------

function ShapeSvg({
  annotation,
  w,
  h,
  selected,
}: {
  annotation: Annotation;
  w: number;
  h: number;
  selected: boolean;
}) {
  const { tool, points, color } = annotation;
  const cls = `anno-shape ${selected ? 'selected' : ''}`;
  const common = {
    stroke: color,
    fill: 'none',
    strokeWidth: selected ? 3.5 : 2.5,
    vectorEffect: 'non-scaling-stroke' as const,
  };
  if (tool === 'rect' && points.length >= 4) {
    const x = Math.min(points[0], points[2]) * w;
    const y = Math.min(points[1], points[3]) * h;
    const rw = Math.abs(points[2] - points[0]) * w;
    const rh = Math.abs(points[3] - points[1]) * h;
    return <rect className={cls} x={x} y={y} width={rw} height={rh} rx={3} {...common} />;
  }
  if (tool === 'arrow' && points.length >= 4) {
    const [x1, y1, x2, y2] = [points[0] * w, points[1] * h, points[2] * w, points[3] * h];
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = Math.max(10, Math.min(w, h) * 0.02);
    const a1 = angle + Math.PI * 0.85;
    const a2 = angle - Math.PI * 0.85;
    return (
      <g className={cls}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} {...common} />
        <line x1={x2} y1={y2} x2={x2 + Math.cos(a1) * headLen} y2={y2 + Math.sin(a1) * headLen} {...common} />
        <line x1={x2} y1={y2} x2={x2 + Math.cos(a2) * headLen} y2={y2 + Math.sin(a2) * headLen} {...common} />
      </g>
    );
  }
  if (tool === 'freehand' && points.length >= 4) {
    const pts = [];
    for (let i = 0; i + 1 < points.length; i += 2) {
      pts.push(`${points[i] * w},${points[i + 1] * h}`);
    }
    return <polyline className={cls} points={pts.join(' ')} {...common} strokeLinecap="round" strokeLinejoin="round" />;
  }
  return null;
}

function annotationAnchor(a: Annotation): [number, number] {
  switch (a.tool) {
    case 'pin':
      return [a.points[0], a.points[1]];
    case 'rect':
      return [Math.min(a.points[0], a.points[2]), Math.min(a.points[1], a.points[3])];
    case 'arrow':
      return [a.points[2], a.points[3]];
    case 'freehand':
      return [a.points[0], a.points[1]];
  }
}

// ---------- mention-aware comment body ----------

function CommentBody({ body, users }: { body: string; users: { name: string }[] }) {
  const parts = useMemo(() => {
    const names = users
      .flatMap((u) => [u.name, u.name.split(' ')[0]])
      .sort((a, b) => b.length - a.length)
      .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    if (names.length === 0) return [body];
    const re = new RegExp(`@(?:${names.join('|')})`, 'gi');
    const out: (string | { mention: string })[] = [];
    let last = 0;
    for (const m of body.matchAll(re)) {
      if (m.index! > last) out.push(body.slice(last, m.index));
      out.push({ mention: m[0] });
      last = m.index! + m[0].length;
    }
    if (last < body.length) out.push(body.slice(last));
    return out;
  }, [body, users]);

  return (
    <p className="comment-body">
      {parts.map((p, i) =>
        typeof p === 'string' ? p : <span key={i} className="mention">{p.mention}</span>,
      )}
    </p>
  );
}

// ---------- composer with @mention autocomplete ----------

function Composer({
  placeholder,
  draft,
  onCancelDraft,
  onSubmit,
  autoFocus = false,
  compact = false,
}: {
  placeholder: string;
  draft?: DraftAnnotation | null;
  onCancelDraft?: () => void;
  onSubmit: (body: string) => void;
  autoFocus?: boolean;
  compact?: boolean;
}) {
  const { state } = useStore();
  const [body, setBody] = useState('');
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (draft || autoFocus) taRef.current?.focus();
  }, [draft, autoFocus]);

  const matches = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return state.users.filter((u) => u.name.toLowerCase().includes(q)).slice(0, 5);
  }, [mentionQuery, state.users]);

  function updateMentionState(value: string, caret: number) {
    const before = value.slice(0, caret);
    const m = /(?:^|\s)@([\w]*)$/.exec(before);
    setMentionQuery(m ? m[1] : null);
  }

  function insertMention(name: string) {
    const ta = taRef.current;
    if (!ta) return;
    const caret = ta.selectionStart;
    const before = body.slice(0, caret).replace(/@[\w]*$/, `@${name} `);
    const after = body.slice(caret);
    setBody(before + after);
    setMentionQuery(null);
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(before.length, before.length);
    });
  }

  function submit() {
    if (!body.trim()) return;
    onSubmit(body);
    setBody('');
    setMentionQuery(null);
  }

  return (
    <div className={`composer ${compact ? 'compact' : ''}`}>
      {draft && (
        <div className="composer-chip" style={{ borderColor: draft.color }}>
          <span className="composer-chip-dot" style={{ background: draft.color }} />
          {draft.tool === 'pin' ? 'Pin' : draft.tool === 'rect' ? 'Box' : draft.tool === 'arrow' ? 'Arrow' : 'Drawing'}
          {draft.timecode != null && ` @ ${formatTimecode(draft.timecode)}`}
          <button className="link-btn" onClick={onCancelDraft}>
            discard
          </button>
        </div>
      )}
      <div className="composer-box">
        <textarea
          ref={taRef}
          value={body}
          rows={compact ? 1 : 2}
          placeholder={placeholder}
          onChange={(e) => {
            setBody(e.target.value);
            updateMentionState(e.target.value, e.target.selectionStart);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && mentionQuery === null) {
              e.preventDefault();
              submit();
            }
            if (e.key === 'Escape' && draft && onCancelDraft) onCancelDraft();
          }}
        />
        {matches.length > 0 && (
          <div className="mention-menu">
            {matches.map((u) => (
              <button key={u.id} onMouseDown={(e) => { e.preventDefault(); insertMention(u.name); }}>
                <Avatar user={u} size={20} /> {u.name}
              </button>
            ))}
          </div>
        )}
        <div className="composer-actions">
          <small className="dim">@ to mention · Enter to send</small>
          <button className="btn btn-primary btn-sm" disabled={!body.trim()} onClick={submit}>
            Comment
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- comment thread card ----------

function ThreadCard({
  comment,
  replies,
  number,
  selected,
  onSelect,
  onReply,
  onResolve,
  onDelete,
  onSeek,
}: {
  comment: Comment;
  replies: Comment[];
  number: number | null;
  selected: boolean;
  onSelect: () => void;
  onReply: (body: string) => void;
  onResolve: () => void;
  onDelete: () => void;
  onSeek: (() => void) | null;
  }) {
  const { state } = useStore();
  const me = useCurrentUser();
  const [replying, setReplying] = useState(false);
  const author = state.users.find((u) => u.id === comment.authorId);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selected]);

  return (
    <div
      ref={ref}
      className={`thread-card ${selected ? 'selected' : ''} ${comment.resolved ? 'resolved' : ''}`}
      onClick={onSelect}
    >
      <div className="thread-head">
        {number !== null && (
          <span
            className="comment-number"
            style={{ background: comment.annotation?.color ?? '#64748B' }}
          >
            {number}
          </span>
        )}
        <Avatar user={author} size={26} />
        <div className="thread-author">
          <strong>{author?.name ?? 'Unknown'}</strong>
          <small>{timeAgo(comment.createdAt)}</small>
        </div>
        <div className="thread-tools" onClick={(e) => e.stopPropagation()}>
          {comment.timecode != null && onSeek && (
            <button className="timecode-chip" onClick={onSeek} title="Jump to time">
              <Icon name="play" size={10} /> {formatTimecode(comment.timecode)}
            </button>
          )}
          <button
            className={`icon-btn icon-btn-dim ${comment.resolved ? 'resolved-on' : ''}`}
            title={comment.resolved ? 'Reopen' : 'Resolve'}
            onClick={onResolve}
          >
            <Icon name="check" size={15} />
          </button>
          {comment.authorId === me.id && (
            <button className="icon-btn icon-btn-dim" title="Delete" onClick={onDelete}>
              <Icon name="trash" size={15} />
            </button>
          )}
        </div>
      </div>
      <CommentBody body={comment.body} users={state.users} />
      {replies.map((r) => {
        const ra = state.users.find((u) => u.id === r.authorId);
        return (
          <div className="reply" key={r.id}>
            <Avatar user={ra} size={20} />
            <div>
              <div className="reply-head">
                <strong>{ra?.name ?? 'Unknown'}</strong>
                <small>{timeAgo(r.createdAt)}</small>
              </div>
              <CommentBody body={r.body} users={state.users} />
            </div>
          </div>
        );
      })}
      <div onClick={(e) => e.stopPropagation()}>
        {replying ? (
          <Composer
            compact
            autoFocus
            placeholder="Reply…"
            onSubmit={(b) => {
              onReply(b);
              setReplying(false);
            }}
          />
        ) : (
          <button className="link-btn reply-btn" onClick={() => setReplying(true)}>
            <Icon name="reply" size={13} /> Reply
          </button>
        )}
      </div>
    </div>
  );
}

// ---------- workflow panel ----------

function WorkflowPanel({ proof, stages, note }: { proof: Proof; stages: Stage[]; note?: string }) {
  const { state } = useStore();
  return (
    <div className="workflow-panel">
      {note && <div className="panel-note">{note}</div>}
      {stages.map((s, i) => {
        const status = stageStatus(s);
        const rollup = stageDecision(s);
        return (
          <div key={s.id} className={`stage-block ${status}`}>
            <div className="stage-block-head">
              <span className={`stage-status-icon ${status}`}>
                {status === 'completed' ? (
                  <Icon name="check" size={13} />
                ) : (
                  <span className="stage-status-num">{i + 1}</span>
                )}
              </span>
              <div className="stage-block-title">
                <strong>{s.name}</strong>
                <small>
                  {status === 'pending' && 'Not started'}
                  {status === 'in_review' && 'In review now'}
                  {status === 'completed' && `Completed ${timeAgo(s.completedAt!)}`}
                  {s.deadline && status !== 'completed' && (
                    <span className={isPast(s.deadline) ? 'overdue' : ''}>
                      {' '}· due {formatDate(s.deadline)}
                    </span>
                  )}
                </small>
              </div>
              {rollup && status === 'completed' && <DecisionBadge decision={rollup} />}
            </div>
            <div className="stage-block-reviewers">
              {s.reviewers.map((r) => {
                const u = state.users.find((x) => x.id === r.userId);
                return (
                  <div key={r.userId} className="stage-reviewer">
                    <Avatar user={u} size={24} />
                    <span className="stage-reviewer-name">{u?.name ?? 'Unknown'}</span>
                    <DecisionBadge decision={r.decision} />
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <div className="panel-footnote">
        Owner: {state.users.find((u) => u.id === proof.ownerId)?.name ?? '—'} · created{' '}
        {formatDate(proof.createdAt)}
      </div>
    </div>
  );
}

// ---------- activity panel ----------

const ACTIVITY_ICONS: Record<string, string> = {
  proof_created: 'plus',
  version_added: 'upload',
  stage_started: 'play',
  stage_completed: 'check',
  decision_made: 'check',
  decision_changed: 'refresh',
  comment_added: 'comment',
  reply_added: 'reply',
  comment_resolved: 'check',
  comment_reopened: 'refresh',
  proof_archived: 'archive',
  proof_restored: 'refresh',
};

const ACTIVITY_VERBS: Record<string, string> = {
  proof_created: 'created the proof',
  version_added: 'uploaded',
  stage_started: 'started stage',
  stage_completed: 'stage completed:',
  decision_made: 'decided',
  decision_changed: 'changed decision to',
  comment_added: 'commented:',
  reply_added: 'replied:',
  comment_resolved: 'resolved:',
  comment_reopened: 'reopened:',
  proof_archived: 'archived the proof',
  proof_restored: 'restored the proof',
};

function ActivityPanel({ proofId }: { proofId: string }) {
  const { state } = useStore();
  const events = state.activity
    .filter((a) => a.proofId === proofId)
    .sort((a, b) => b.at - a.at);
  if (events.length === 0) {
    return <EmptyState icon="activity" title="No activity yet" />;
  }
  return (
    <div className="activity-list">
      {events.map((e) => {
        const actor = state.users.find((u) => u.id === e.actorId);
        return (
          <div className="activity-item" key={e.id}>
            <span className={`activity-icon ai-${e.type}`}>
              <Icon name={ACTIVITY_ICONS[e.type] ?? 'activity'} size={13} />
            </span>
            <div className="activity-text">
              <span>
                <strong>{actor?.name ?? 'Someone'}</strong> {ACTIVITY_VERBS[e.type] ?? e.type}{' '}
                {e.type !== 'proof_created' && e.type !== 'proof_archived' && e.type !== 'proof_restored' && (
                  <em>{e.detail}</em>
                )}
              </span>
              <small>{timeAgo(e.at)}</small>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------- decision modal ----------

function DecisionModal({
  proof,
  current,
  onClose,
}: {
  proof: Proof;
  current: Decision | null;
  onClose: () => void;
}) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [choice, setChoice] = useState<Decision | null>(current);
  const [note, setNote] = useState('');
  const stage = activeStage(proof);

  function submit() {
    if (!choice) return;
    if (note.trim()) {
      dispatch({
        type: 'ADD_COMMENT',
        proofId: proof.id,
        versionId: proof.currentVersionId,
        parentId: null,
        body: note,
        annotation: null,
        timecode: null,
      });
    }
    dispatch({ type: 'MAKE_DECISION', proofId: proof.id, decision: choice });
    toast(`Decision submitted: ${DECISION_LABELS[choice]}`);
    onClose();
  }

  return (
    <Modal
      title={`Submit your decision${stage ? ` — ${stage.name}` : ''}`}
      width={520}
      onClose={onClose}
      footer={
        <div className="form-actions space-between">
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={!choice} onClick={submit}>
            <Icon name="check" size={16} />
            {current ? 'Update decision' : 'Submit decision'}
          </button>
        </div>
      }
    >
      <div className="decision-grid">
        {DECISION_META.map((d) => (
          <button
            key={d.id}
            className={`decision-option ${d.className} ${choice === d.id ? 'on' : ''}`}
            onClick={() => setChoice(d.id)}
          >
            <span className="decision-option-icon">
              <Icon name={d.icon} size={18} />
            </span>
            <span className="decision-option-text">
              <strong>{d.label}</strong>
              <small>{d.description}</small>
            </span>
          </button>
        ))}
      </div>
      <label className="field" style={{ marginTop: 14 }}>
        <span>Add a note (optional — posted as a comment)</span>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Anything the team should know about your decision…"
        />
      </label>
    </Modal>
  );
}

// ---------- the viewer page ----------

export function ProofViewerPage({ proofId }: { proofId: string }) {
  const { state, dispatch } = useStore();
  const me = useCurrentUser();
  const toast = useToast();

  const proof = state.proofs.find((p) => p.id === proofId);

  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  const [tool, setTool] = useState<ViewTool>('select');
  const [view, setView] = useState<ViewBox>({ scale: 1, tx: 0, ty: 0 });
  const [mediaSize, setMediaSize] = useState<{ w: number; h: number } | null>(null);
  const [draft, setDraft] = useState<DraftAnnotation | null>(null);
  const [drawing, setDrawing] = useState<number[] | null>(null);
  const [panning, setPanning] = useState(false);
  const [selectedCommentId, setSelectedCommentId] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [panelTab, setPanelTab] = useState<'comments' | 'workflow' | 'activity'>('comments');
  const [decisionOpen, setDecisionOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  const [versionMenuOpen, setVersionMenuOpen] = useState(false);
  const [addVersionFile, setAddVersionFile] = useState<{ fileName: string; mediaType: 'image' | 'video'; src: string } | null>(null);
  const [videoTime, setVideoTime] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const mediaBoxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const panState = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const fittedFor = useRef<string | null>(null);

  const version: Version | undefined =
    proof?.versions.find((v) => v.id === (selectedVersionId ?? proof.currentVersionId)) ??
    proof?.versions[proof.versions.length - 1];
  const isCurrentVersion = !!proof && version?.id === proof.currentVersionId;

  // All version switches go through here so transient viewer state resets
  // (the whole page remounts per proof via its key, so proofId is covered).
  function switchVersion(id: string | null) {
    setSelectedVersionId(id);
    setMediaSize(null);
    setDraft(null);
    setDrawing(null);
    setPanning(false);
    setSelectedCommentId(null);
    setVideoTime(0);
  }

  const fit = useCallback(() => {
    const c = containerRef.current;
    if (!c || !mediaSize) return;
    const pad = 48;
    const scale = clamp(
      Math.min((c.clientWidth - pad) / mediaSize.w, (c.clientHeight - pad) / mediaSize.h),
      0.02,
      3,
    );
    setView({
      scale,
      tx: (c.clientWidth - mediaSize.w * scale) / 2,
      ty: (c.clientHeight - mediaSize.h * scale) / 2,
    });
  }, [mediaSize]);

  // fit once per loaded media
  useEffect(() => {
    if (mediaSize && version && fittedFor.current !== version.id) {
      fittedFor.current = version.id;
      fit();
    }
  }, [mediaSize, version, fit]);

  // wheel zoom (non-passive so we can preventDefault)
  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setView((v) => {
        const factor = Math.exp(-e.deltaY * 0.0015);
        const scale = clamp(v.scale * factor, 0.02, 8);
        const rect = c.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        const k = scale / v.scale;
        return { scale, tx: cx - (cx - v.tx) * k, ty: cy - (cy - v.ty) * k };
      });
    };
    c.addEventListener('wheel', onWheel, { passive: false });
    return () => c.removeEventListener('wheel', onWheel);
  }, [version?.id]);

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.tagName === 'SELECT') return;
      const key = e.key.toLowerCase();
      if (key === 'v') setTool('select');
      if (key === 'p') setTool('pin');
      if (key === 'b') setTool('rect');
      if (key === 'a') setTool('arrow');
      if (key === 'd') setTool('freehand');
      if (key === 'f') fit();
      if (key === 'escape') {
        setDraft(null);
        setDrawing(null);
        setSelectedCommentId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fit]);

  const versionId = version?.id;
  const versionComments = state.comments
    .filter((c) => c.proofId === proofId && c.versionId === versionId && !c.parentId)
    .sort((a, b) => a.createdAt - b.createdAt);
  const visibleThreads = versionComments.filter((c) => showResolved || !c.resolved);
  const resolvedCount = versionComments.filter((c) => c.resolved).length;
  const numberOf = new Map<string, number>();
  versionComments.forEach((c, i) => numberOf.set(c.id, i + 1));

  if (!proof || !version) {
    return (
      <div className="viewer-missing">
        <EmptyState
          icon="warn"
          title="Proof not found"
          body="It may have been removed or the link is wrong."
          action={
            <button className="btn btn-primary" onClick={() => navigate('/')}>
              Back to dashboard
            </button>
          }
        />
      </div>
    );
  }

  const status = proofStatus(proof);
  const stage = activeStage(proof);
  const myAssignment = stage?.reviewers.find((r) => r.userId === me.id) ?? null;
  const iCanDecide = canDecide(proof, me.id);
  const isVideo = version.mediaType === 'video';

  function toNorm(e: ReactPointerEvent): [number, number] {
    const box = mediaBoxRef.current!.getBoundingClientRect();
    return [
      clamp((e.clientX - box.left) / box.width, 0, 1),
      clamp((e.clientY - box.top) / box.height, 0, 1),
    ];
  }

  function currentTimecode(): number | null {
    return isVideo && videoRef.current ? videoRef.current.currentTime : null;
  }

  function onCanvasPointerDown(e: ReactPointerEvent) {
    if (e.button !== 0) return;
    const c = containerRef.current!;
    if (tool === 'select') {
      panState.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty };
      setPanning(true);
      c.setPointerCapture(e.pointerId);
      return;
    }
    if (!isCurrentVersion || !mediaBoxRef.current) return;
    const [x, y] = toNorm(e);
    if (tool === 'pin') {
      setDraft({ tool: 'pin', points: [x, y], color: me.color, timecode: currentTimecode() });
      setSelectedCommentId(null);
      setTool('select');
      return;
    }
    setDrawing([x, y, x, y]);
    c.setPointerCapture(e.pointerId);
  }

  function onCanvasPointerMove(e: ReactPointerEvent) {
    if (panState.current) {
      setView((v) => ({
        ...v,
        tx: panState.current!.tx + (e.clientX - panState.current!.x),
        ty: panState.current!.ty + (e.clientY - panState.current!.y),
      }));
      return;
    }
    if (drawing && mediaBoxRef.current) {
      const [x, y] = toNorm(e);
      setDrawing((d) => {
        if (!d) return d;
        if (tool === 'freehand') {
          const lx = d[d.length - 2];
          const ly = d[d.length - 1];
          if (Math.hypot(x - lx, y - ly) > 0.004) return [...d, x, y];
          return d;
        }
        return [d[0], d[1], x, y];
      });
    }
  }

  function onCanvasPointerUp() {
    if (panState.current) {
      panState.current = null;
      setPanning(false);
      return;
    }
    if (drawing && (tool === 'rect' || tool === 'arrow' || tool === 'freehand')) {
      const tooSmall =
        tool !== 'freehand'
          ? Math.hypot(drawing[2] - drawing[0], drawing[3] - drawing[1]) < 0.008
          : drawing.length < 8;
      if (!tooSmall) {
        setDraft({ tool, points: drawing, color: me.color, timecode: currentTimecode() });
        setSelectedCommentId(null);
        setTool('select');
      }
      setDrawing(null);
    }
  }

  function selectComment(c: Comment) {
    setSelectedCommentId((id) => (id === c.id ? null : c.id));
    setPanelTab('comments');
    if (c.timecode != null && videoRef.current) {
      videoRef.current.currentTime = c.timecode;
      videoRef.current.pause();
    }
  }

  function submitComment(body: string) {
    dispatch({
      type: 'ADD_COMMENT',
      proofId: proof!.id,
      versionId: version!.id,
      parentId: null,
      body,
      annotation: draft ? { tool: draft.tool, points: draft.points, color: draft.color } : null,
      timecode: draft ? draft.timecode : null,
    });
    setDraft(null);
  }

  const drawingCursor = tool === 'select' ? (panning ? 'grabbing' : 'grab') : 'crosshair';
  const snapshotStages = !isCurrentVersion ? version.stageSnapshot?.stages : null;

  const markerVisible = (c: Comment) =>
    !isVideo || c.timecode == null || Math.abs(c.timecode - videoTime) < 1.0;

  return (
    <div className="viewer">
      {/* header */}
      <header className="viewer-header">
        <button className="icon-btn" onClick={() => navigate('/')} aria-label="Back to dashboard">
          <Icon name="back" />
        </button>
        <div className="viewer-title">
          <h1>{proof.name}</h1>
          <div className="viewer-subtitle">
            <StatusBadge status={status} />
            {stage && <span className="dim">· {stage.name}</span>}
          </div>
        </div>

        <div className="popover-anchor">
          <button className="btn btn-sm version-btn" onClick={() => setVersionMenuOpen((o) => !o)}>
            v{version.number}
            {!isCurrentVersion && ' (old)'}
            <Icon name="chevronDown" size={13} />
          </button>
          {versionMenuOpen && (
            <div className="popover version-popover" onMouseLeave={() => setVersionMenuOpen(false)}>
              {[...proof.versions].sort((a, b) => b.number - a.number).map((v) => (
                <button
                  key={v.id}
                  className={`version-option ${v.id === version.id ? 'active' : ''}`}
                  onClick={() => {
                    switchVersion(v.id);
                    setVersionMenuOpen(false);
                  }}
                >
                  <strong>Version {v.number}</strong>
                  <small>
                    {v.fileName} · {timeAgo(v.uploadedAt)}
                    {v.id === proof.currentVersionId && ' · current'}
                  </small>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="viewer-header-actions">
          {proof.versions.length > 1 && (
            <button className="btn btn-sm" onClick={() => navigate(`/proof/${proof.id}/compare`)}>
              <Icon name="compare" size={15} /> Compare
            </button>
          )}
          <button className="btn btn-sm" onClick={() => setVersionOpen(true)}>
            <Icon name="upload" size={15} /> New version
          </button>
          {iCanDecide ? (
            myAssignment?.decision ? (
              <button className="btn btn-sm decision-made-btn" onClick={() => setDecisionOpen(true)}>
                <DecisionBadge decision={myAssignment.decision} />
                <span className="dim">change</span>
              </button>
            ) : (
              <button className="btn btn-primary" onClick={() => setDecisionOpen(true)}>
                <Icon name="check" size={16} /> Make decision
              </button>
            )
          ) : (
            myAssignment === null &&
            stage && <span className="dim viewer-observer">You’re not a reviewer on this stage</span>
          )}
          <TopbarActions />
        </div>
      </header>

      <div className="viewer-main">
        {/* tool rail */}
        <div className="tool-rail">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              className={`tool-btn ${tool === t.id ? 'active' : ''}`}
              title={`${t.label} (${t.shortcut})${!isCurrentVersion && t.id !== 'select' ? ' — switch to the current version to annotate' : ''}`}
              disabled={t.id !== 'select' && !isCurrentVersion}
              onClick={() => setTool(t.id)}
            >
              <Icon name={t.icon} size={18} />
            </button>
          ))}
          <div className="tool-rail-divider" />
          <button className="tool-btn" title="Zoom in" onClick={() => setView((v) => ({ ...v, scale: clamp(v.scale * 1.25, 0.02, 8) }))}>
            <Icon name="zoomIn" size={18} />
          </button>
          <button className="tool-btn" title="Zoom out" onClick={() => setView((v) => ({ ...v, scale: clamp(v.scale / 1.25, 0.02, 8) }))}>
            <Icon name="zoomOut" size={18} />
          </button>
          <button className="tool-btn" title="Fit to screen (F)" onClick={fit}>
            <Icon name="fit" size={18} />
          </button>
          <span className="zoom-readout">{Math.round(view.scale * 100)}%</span>
        </div>

        {/* canvas */}
        <div
          ref={containerRef}
          className="viewer-canvas"
          style={{ cursor: drawingCursor }}
          onPointerDown={onCanvasPointerDown}
          onPointerMove={onCanvasPointerMove}
          onPointerUp={onCanvasPointerUp}
          onPointerCancel={onCanvasPointerUp}
        >
          {!isCurrentVersion && (
            <div className="old-version-banner">
              Viewing version {version.number} (read-only) —{' '}
              <button
                className="link-btn light"
                onClick={() => switchVersion(proof.currentVersionId)}
              >
                jump to current version
              </button>
            </div>
          )}
          <div
            ref={mediaBoxRef}
            className="media-box"
            style={
              mediaSize
                ? {
                    width: mediaSize.w,
                    height: mediaSize.h,
                    transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})`,
                  }
                : { visibility: 'hidden' }
            }
          >
            {isVideo ? (
              <video
                ref={videoRef}
                src={version.src}
                controls={tool === 'select'}
                onLoadedMetadata={(e) =>
                  setMediaSize({ w: e.currentTarget.videoWidth || 640, h: e.currentTarget.videoHeight || 360 })
                }
                onTimeUpdate={(e) => setVideoTime(e.currentTarget.currentTime)}
              />
            ) : (
              <img
                src={version.src}
                alt={proof.name}
                draggable={false}
                onLoad={(e) =>
                  setMediaSize({ w: e.currentTarget.naturalWidth || 800, h: e.currentTarget.naturalHeight || 600 })
                }
              />
            )}

            {mediaSize && (
              <svg
                className="anno-layer"
                viewBox={`0 0 ${mediaSize.w} ${mediaSize.h}`}
                preserveAspectRatio="none"
              >
                {visibleThreads.map(
                  (c) =>
                    c.annotation &&
                    c.annotation.tool !== 'pin' &&
                    markerVisible(c) && (
                      <ShapeSvg
                        key={c.id}
                        annotation={c.annotation}
                        w={mediaSize.w}
                        h={mediaSize.h}
                        selected={c.id === selectedCommentId}
                      />
                    ),
                )}
                {draft && draft.tool !== 'pin' && (
                  <ShapeSvg annotation={draft} w={mediaSize.w} h={mediaSize.h} selected />
                )}
                {drawing && tool !== 'pin' && tool !== 'select' && (
                  <ShapeSvg
                    annotation={{ tool, points: drawing, color: me.color }}
                    w={mediaSize.w}
                    h={mediaSize.h}
                    selected
                  />
                )}
              </svg>
            )}

            {/* numbered markers (counter-scaled so they stay readable) */}
            {mediaSize &&
              visibleThreads.map((c) => {
                if (!c.annotation || !markerVisible(c)) return null;
                const [ax, ay] = annotationAnchor(c.annotation);
                return (
                  <button
                    key={c.id}
                    className={`anno-marker ${c.id === selectedCommentId ? 'selected' : ''}`}
                    style={{
                      left: `${ax * 100}%`,
                      top: `${ay * 100}%`,
                      background: c.annotation.color,
                      transform: `translate(-50%, -50%) scale(${1 / view.scale})`,
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      selectComment(c);
                    }}
                  >
                    {numberOf.get(c.id)}
                  </button>
                );
              })}
            {mediaSize && draft && (
              <span
                className="anno-marker draft"
                style={{
                  left: `${annotationAnchor(draft)[0] * 100}%`,
                  top: `${annotationAnchor(draft)[1] * 100}%`,
                  background: draft.color,
                  transform: `translate(-50%, -50%) scale(${1 / view.scale})`,
                }}
              >
                +
              </span>
            )}
          </div>

          {tool !== 'select' && isCurrentVersion && (
            <div className="canvas-hint">
              {tool === 'pin' && 'Click anywhere to drop a pin'}
              {tool === 'rect' && 'Drag to draw a box'}
              {tool === 'arrow' && 'Drag to draw an arrow'}
              {tool === 'freehand' && 'Click and drag to draw'}
              {' · Esc to cancel'}
            </div>
          )}
        </div>

        {/* side panel */}
        <aside className="viewer-panel">
          <div className="panel-tabs">
            <button
              className={panelTab === 'comments' ? 'active' : ''}
              onClick={() => setPanelTab('comments')}
            >
              <Icon name="comment" size={15} /> Comments
              <span className="tab-count">{versionComments.length}</span>
            </button>
            <button
              className={panelTab === 'workflow' ? 'active' : ''}
              onClick={() => setPanelTab('workflow')}
            >
              <Icon name="workflow" size={15} /> Workflow
            </button>
            <button
              className={panelTab === 'activity' ? 'active' : ''}
              onClick={() => setPanelTab('activity')}
            >
              <Icon name="activity" size={15} /> Activity
            </button>
          </div>

          {panelTab === 'comments' && (
            <div className="panel-comments">
              {isCurrentVersion ? (
                <Composer
                  placeholder={
                    draft
                      ? 'Describe what needs to change…'
                      : 'Add a general comment, or pick a tool to annotate…'
                  }
                  draft={draft}
                  onCancelDraft={() => setDraft(null)}
                  onSubmit={submitComment}
                />
              ) : (
                <div className="panel-note">
                  Comments are read-only on old versions.
                </div>
              )}

              <div className="thread-list">
                {visibleThreads.length === 0 && (
                  <EmptyState
                    icon="comment"
                    title="No comments yet"
                    body={isCurrentVersion ? 'Drop a pin or draw on the proof to start a thread.' : undefined}
                  />
                )}
                {visibleThreads.map((c) => (
                  <ThreadCard
                    key={c.id}
                    comment={c}
                    replies={state.comments
                      .filter((r) => r.parentId === c.id)
                      .sort((a, b) => a.createdAt - b.createdAt)}
                    number={c.annotation ? numberOf.get(c.id)! : null}
                    selected={c.id === selectedCommentId}
                    onSelect={() => selectComment(c)}
                    onReply={(body) =>
                      dispatch({
                        type: 'ADD_COMMENT',
                        proofId: proof.id,
                        versionId: version.id,
                        parentId: c.id,
                        body,
                        annotation: null,
                        timecode: null,
                      })
                    }
                    onResolve={() => dispatch({ type: 'TOGGLE_RESOLVE', commentId: c.id })}
                    onDelete={() => {
                      if (window.confirm('Delete this comment and its replies?')) {
                        dispatch({ type: 'DELETE_COMMENT', commentId: c.id });
                      }
                    }}
                    onSeek={
                      c.timecode != null
                        ? () => {
                            if (videoRef.current) {
                              videoRef.current.currentTime = c.timecode!;
                              videoRef.current.pause();
                            }
                          }
                        : null
                    }
                  />
                ))}
                {resolvedCount > 0 && (
                  <button className="link-btn show-resolved" onClick={() => setShowResolved((s) => !s)}>
                    {showResolved ? 'Hide' : 'Show'} {resolvedCount} resolved
                  </button>
                )}
              </div>
            </div>
          )}

          {panelTab === 'workflow' && (
            <WorkflowPanel
              proof={proof}
              stages={snapshotStages ?? proof.stages}
              note={
                snapshotStages
                  ? `Showing the review results for version ${version.number}.`
                  : status === 'changes_required'
                    ? 'Changes required — upload a new version to restart the review.'
                    : undefined
              }
            />
          )}

          {panelTab === 'activity' && <ActivityPanel proofId={proof.id} />}
        </aside>
      </div>

      {decisionOpen && (
        <DecisionModal
          proof={proof}
          current={myAssignment?.decision ?? null}
          onClose={() => setDecisionOpen(false)}
        />
      )}

      {versionOpen && (
        <Modal
          title={`Upload version ${Math.max(...proof.versions.map((v) => v.number)) + 1}`}
          width={520}
          onClose={() => {
            setVersionOpen(false);
            setAddVersionFile(null);
          }}
          footer={
            <div className="form-actions space-between">
              <button
                className="btn"
                onClick={() => {
                  setVersionOpen(false);
                  setAddVersionFile(null);
                }}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                disabled={!addVersionFile}
                onClick={() => {
                  if (!addVersionFile) return;
                  dispatch({
                    type: 'ADD_VERSION',
                    proofId: proof.id,
                    fileName: addVersionFile.fileName,
                    mediaType: addVersionFile.mediaType,
                    src: addVersionFile.src,
                  });
                  toast('New version uploaded — review restarted from stage 1');
                  setVersionOpen(false);
                  setAddVersionFile(null);
                  switchVersion(null);
                }}
              >
                <Icon name="upload" size={15} /> Upload & restart review
              </button>
            </div>
          }
        >
          <p className="hint">
            Uploading a new version snapshots the current review results and restarts the workflow
            from stage 1. All reviewers will be notified.
          </p>
          <FileDrop compact picked={addVersionFile} onPick={setAddVersionFile} />
        </Modal>
      )}
    </div>
  );
}
