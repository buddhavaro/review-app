/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from 'react';
import { buildSeedState } from './data/seed';
import {
  advanceStages,
  DECISION_LABELS,
  resetStages,
} from './logic/workflow';
import type {
  Annotation,
  AppState,
  Comment,
  Decision,
  MediaType,
  Notification,
  Proof,
  Stage,
} from './types';
import { extractMentions, uid } from './utils';

const STORAGE_KEY = 'proofly_state_v1';

// ---------- Actions ----------

export interface NewStageInput {
  name: string;
  reviewerIds: string[];
  deadline: number | null;
}

export interface NewProofInput {
  name: string;
  folderId: string | null;
  fileName: string;
  mediaType: MediaType;
  src: string;
  stages: NewStageInput[];
}

export type Action =
  | { type: 'SET_CURRENT_USER'; userId: string }
  | { type: 'CREATE_PROOF'; input: NewProofInput; proofId: string }
  | { type: 'ADD_VERSION'; proofId: string; fileName: string; mediaType: MediaType; src: string }
  | { type: 'MAKE_DECISION'; proofId: string; decision: Decision }
  | {
      type: 'ADD_COMMENT';
      proofId: string;
      versionId: string;
      parentId: string | null;
      body: string;
      annotation: Annotation | null;
      timecode: number | null;
    }
  | { type: 'TOGGLE_RESOLVE'; commentId: string }
  | { type: 'DELETE_COMMENT'; commentId: string }
  | { type: 'SET_ARCHIVED'; proofId: string; archived: boolean }
  | { type: 'CREATE_FOLDER'; name: string; color: string }
  | { type: 'ADD_USER'; name: string; email: string; title: string; color: string }
  | { type: 'MARK_NOTIFICATION_READ'; id: string }
  | { type: 'MARK_ALL_NOTIFICATIONS_READ' }
  | { type: 'RESET_DEMO' };

// ---------- Reducer helpers ----------

function notify(
  state: AppState,
  userIds: string[],
  proofId: string,
  text: string,
  at: number,
): Notification[] {
  const targets = [...new Set(userIds)].filter((id) => id !== state.currentUserId);
  return targets.map((userId) => ({
    id: uid('n'),
    userId,
    proofId,
    text,
    at,
    read: false,
  }));
}

function logEvent(
  proofId: string,
  type: AppState['activity'][number]['type'],
  actorId: string,
  at: number,
  detail: string,
) {
  return { id: uid('act'), proofId, type, actorId, at, detail };
}

function actorName(state: AppState): string {
  return state.users.find((u) => u.id === state.currentUserId)?.name ?? 'Someone';
}

/** Apply stage advancement to a proof, emitting activity + notifications. */
function applyAdvance(
  state: AppState,
  proof: Proof,
  now: number,
): { proof: Proof; activity: AppState['activity']; notifications: Notification[] } {
  const { stages, completed, started } = advanceStages(proof.stages, now);
  const activity: AppState['activity'] = [];
  const notifications: Notification[] = [];
  for (const s of completed) {
    const decision = s.reviewers.every((r) => r.decision === 'not_relevant')
      ? 'Not relevant'
      : DECISION_LABELS[
          (['changes_required', 'approved_with_changes', 'approved'] as const).find((d) =>
            s.reviewers.some((r) => r.decision === d),
          ) ?? 'not_relevant'
        ];
    activity.push(
      logEvent(proof.id, 'stage_completed', state.currentUserId, now, `${s.name} · ${decision}`),
    );
    notifications.push(
      ...notify(
        state,
        [proof.ownerId],
        proof.id,
        `Stage "${s.name}" finished on "${proof.name}": ${decision}`,
        now,
      ),
    );
  }
  for (const s of started) {
    activity.push(logEvent(proof.id, 'stage_started', state.currentUserId, now, s.name));
    notifications.push(
      ...notify(
        state,
        s.reviewers.map((r) => r.userId),
        proof.id,
        `You were added as a reviewer on "${proof.name}" (${s.name})`,
        now,
      ),
    );
  }
  return { proof: { ...proof, stages }, activity, notifications };
}

const AVATAR_COLORS = ['#7C5CFC', '#0EA5E9', '#F59E0B', '#10B981', '#EF4444', '#EC4899', '#8B5CF6', '#14B8A6'];

// ---------- Reducer ----------

export function reducer(state: AppState, action: Action): AppState {
  const now = Date.now();
  switch (action.type) {
    case 'SET_CURRENT_USER':
      return { ...state, currentUserId: action.userId };

    case 'CREATE_PROOF': {
      const { input } = action;
      const versionId = uid('v');
      const stages: Stage[] = input.stages.map((s, i) => ({
        id: uid('s'),
        name: s.name.trim() || `Stage ${i + 1}`,
        deadline: s.deadline,
        startedAt: i === 0 ? now : null,
        completedAt: null,
        reviewers: s.reviewerIds.map((userId) => ({ userId, decision: null, decidedAt: null })),
      }));
      const proof: Proof = {
        id: action.proofId,
        name: input.name.trim(),
        folderId: input.folderId,
        ownerId: state.currentUserId,
        createdAt: now,
        versions: [
          {
            id: versionId,
            number: 1,
            fileName: input.fileName,
            mediaType: input.mediaType,
            src: input.src,
            uploadedBy: state.currentUserId,
            uploadedAt: now,
            stageSnapshot: null,
          },
        ],
        currentVersionId: versionId,
        stages,
        archived: false,
      };
      const activity = [
        logEvent(proof.id, 'proof_created', state.currentUserId, now, proof.name),
      ];
      const notifications: Notification[] = [];
      if (stages[0]) {
        activity.push(logEvent(proof.id, 'stage_started', state.currentUserId, now, stages[0].name));
        notifications.push(
          ...notify(
            state,
            stages[0].reviewers.map((r) => r.userId),
            proof.id,
            `You were added as a reviewer on "${proof.name}" (${stages[0].name})`,
            now,
          ),
        );
      }
      return {
        ...state,
        proofs: [proof, ...state.proofs],
        activity: [...state.activity, ...activity],
        notifications: [...state.notifications, ...notifications],
      };
    }

    case 'ADD_VERSION': {
      const proof = state.proofs.find((p) => p.id === action.proofId);
      if (!proof) return state;
      const versionId = uid('v');
      const maxNumber = Math.max(...proof.versions.map((v) => v.number));
      const versions = proof.versions.map((v) =>
        v.id === proof.currentVersionId && !v.stageSnapshot
          ? { ...v, stageSnapshot: { stages: proof.stages } }
          : v,
      );
      versions.push({
        id: versionId,
        number: maxNumber + 1,
        fileName: action.fileName,
        mediaType: action.mediaType,
        src: action.src,
        uploadedBy: state.currentUserId,
        uploadedAt: now,
        stageSnapshot: null,
      });
      const stages = resetStages(proof.stages, now);
      const updated: Proof = { ...proof, versions, currentVersionId: versionId, stages };
      const reviewerIds = stages.flatMap((s) => s.reviewers.map((r) => r.userId));
      return {
        ...state,
        proofs: state.proofs.map((p) => (p.id === proof.id ? updated : p)),
        activity: [
          ...state.activity,
          logEvent(proof.id, 'version_added', state.currentUserId, now, `Version ${maxNumber + 1}`),
          ...(stages[0]
            ? [logEvent(proof.id, 'stage_started', state.currentUserId, now, stages[0].name)]
            : []),
        ],
        notifications: [
          ...state.notifications,
          ...notify(
            state,
            reviewerIds,
            proof.id,
            `${actorName(state)} uploaded version ${maxNumber + 1} of "${proof.name}" — review restarted`,
            now,
          ),
        ],
      };
    }

    case 'MAKE_DECISION': {
      const proof = state.proofs.find((p) => p.id === action.proofId);
      if (!proof) return state;
      const stage = proof.stages.find((s) => s.startedAt && !s.completedAt);
      if (!stage) return state;
      const assignment = stage.reviewers.find((r) => r.userId === state.currentUserId);
      if (!assignment) return state;
      const isChange = assignment.decision !== null;
      const stages = proof.stages.map((s) =>
        s.id === stage.id
          ? {
              ...s,
              reviewers: s.reviewers.map((r) =>
                r.userId === state.currentUserId
                  ? { ...r, decision: action.decision, decidedAt: now }
                  : r,
              ),
            }
          : s,
      );
      const withDecision: Proof = { ...proof, stages };
      const decided = applyAdvance(state, withDecision, now);
      const decisionActivity = logEvent(
        proof.id,
        isChange ? 'decision_changed' : 'decision_made',
        state.currentUserId,
        now,
        DECISION_LABELS[action.decision],
      );
      return {
        ...state,
        proofs: state.proofs.map((p) => (p.id === proof.id ? decided.proof : p)),
        activity: [...state.activity, decisionActivity, ...decided.activity],
        notifications: [
          ...state.notifications,
          ...notify(
            state,
            [proof.ownerId],
            proof.id,
            `${actorName(state)} decided "${DECISION_LABELS[action.decision]}" on "${proof.name}"`,
            now,
          ),
          ...decided.notifications,
        ],
      };
    }

    case 'ADD_COMMENT': {
      const proof = state.proofs.find((p) => p.id === action.proofId);
      if (!proof || !action.body.trim()) return state;
      const mentions = extractMentions(action.body, state.users);
      const comment: Comment = {
        id: uid('c'),
        proofId: action.proofId,
        versionId: action.versionId,
        parentId: action.parentId,
        authorId: state.currentUserId,
        body: action.body.trim(),
        createdAt: now,
        resolved: false,
        annotation: action.parentId ? null : action.annotation,
        timecode: action.timecode,
        mentions,
      };
      const notifications: Notification[] = [];
      const snippet = comment.body.length > 70 ? `${comment.body.slice(0, 70)}…` : comment.body;
      notifications.push(
        ...notify(
          state,
          mentions,
          proof.id,
          `${actorName(state)} mentioned you on "${proof.name}": ${snippet}`,
          now,
        ),
      );
      if (action.parentId) {
        const thread = state.comments.filter(
          (c) => c.id === action.parentId || c.parentId === action.parentId,
        );
        notifications.push(
          ...notify(
            state,
            thread.map((c) => c.authorId).filter((id) => !mentions.includes(id)),
            proof.id,
            `${actorName(state)} replied on "${proof.name}": ${snippet}`,
            now,
          ),
        );
      } else {
        notifications.push(
          ...notify(
            state,
            [proof.ownerId].filter((id) => !mentions.includes(id)),
            proof.id,
            `${actorName(state)} commented on "${proof.name}": ${snippet}`,
            now,
          ),
        );
      }
      return {
        ...state,
        comments: [...state.comments, comment],
        activity: [
          ...state.activity,
          logEvent(
            proof.id,
            action.parentId ? 'reply_added' : 'comment_added',
            state.currentUserId,
            now,
            snippet,
          ),
        ],
        notifications: [...state.notifications, ...notifications],
      };
    }

    case 'TOGGLE_RESOLVE': {
      const comment = state.comments.find((c) => c.id === action.commentId);
      if (!comment) return state;
      const resolved = !comment.resolved;
      return {
        ...state,
        comments: state.comments.map((c) =>
          c.id === comment.id ? { ...c, resolved } : c,
        ),
        activity: [
          ...state.activity,
          logEvent(
            comment.proofId,
            resolved ? 'comment_resolved' : 'comment_reopened',
            state.currentUserId,
            now,
            comment.body.length > 70 ? `${comment.body.slice(0, 70)}…` : comment.body,
          ),
        ],
      };
    }

    case 'DELETE_COMMENT': {
      const comment = state.comments.find((c) => c.id === action.commentId);
      if (!comment || comment.authorId !== state.currentUserId) return state;
      return {
        ...state,
        comments: state.comments.filter(
          (c) => c.id !== action.commentId && c.parentId !== action.commentId,
        ),
      };
    }

    case 'SET_ARCHIVED': {
      const proof = state.proofs.find((p) => p.id === action.proofId);
      if (!proof) return state;
      return {
        ...state,
        proofs: state.proofs.map((p) =>
          p.id === proof.id ? { ...p, archived: action.archived } : p,
        ),
        activity: [
          ...state.activity,
          logEvent(
            proof.id,
            action.archived ? 'proof_archived' : 'proof_restored',
            state.currentUserId,
            now,
            proof.name,
          ),
        ],
      };
    }

    case 'CREATE_FOLDER': {
      const name = action.name.trim();
      if (!name) return state;
      return {
        ...state,
        folders: [...state.folders, { id: uid('f'), name, color: action.color }],
      };
    }

    case 'ADD_USER': {
      const name = action.name.trim();
      const email = action.email.trim();
      if (!name || !email) return state;
      if (state.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) return state;
      return {
        ...state,
        users: [
          ...state.users,
          {
            id: uid('u'),
            name,
            email,
            title: action.title.trim() || 'Reviewer',
            color: action.color || AVATAR_COLORS[state.users.length % AVATAR_COLORS.length],
          },
        ],
      };
    }

    case 'MARK_NOTIFICATION_READ':
      return {
        ...state,
        notifications: state.notifications.map((n) =>
          n.id === action.id ? { ...n, read: true } : n,
        ),
      };

    case 'MARK_ALL_NOTIFICATIONS_READ':
      return {
        ...state,
        notifications: state.notifications.map((n) =>
          n.userId === state.currentUserId ? { ...n, read: true } : n,
        ),
      };

    case 'RESET_DEMO':
      return buildSeedState();

    default:
      return state;
  }
}

// ---------- Persistence ----------

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.proofs) && Array.isArray(parsed.users)) {
        return parsed;
      }
    }
  } catch {
    // corrupted storage — fall through to seed
  }
  return buildSeedState();
}

function saveState(state: AppState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false; // quota exceeded — app keeps working in memory
  }
}

// ---------- Context ----------

interface StoreValue {
  state: AppState;
  dispatch: React.Dispatch<Action>;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);

  useEffect(() => {
    saveState(state);
  }, [state]);

  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

export function useCurrentUser() {
  const { state } = useStore();
  return state.users.find((u) => u.id === state.currentUserId) ?? state.users[0];
}
