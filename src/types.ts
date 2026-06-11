// ---------- Core domain types ----------

export type Decision =
  | 'approved'
  | 'approved_with_changes'
  | 'changes_required'
  | 'not_relevant';

export type StageStatus = 'pending' | 'in_review' | 'completed';

export type ProofStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'approved_with_changes'
  | 'changes_required'
  | 'archived';

export interface User {
  id: string;
  name: string;
  email: string;
  color: string; // avatar color
  title: string;
}

export interface ReviewerAssignment {
  userId: string;
  decision: Decision | null;
  decidedAt: number | null;
}

export interface Stage {
  id: string;
  name: string;
  reviewers: ReviewerAssignment[];
  deadline: number | null;
  startedAt: number | null;
  completedAt: number | null;
}

/** Snapshot of workflow state stored on a version when it is superseded. */
export interface StageSnapshot {
  stages: Stage[];
}

export type MediaType = 'image' | 'video';

export interface Version {
  id: string;
  number: number;
  fileName: string;
  mediaType: MediaType;
  /** data URL or bundled asset URL */
  src: string;
  uploadedBy: string;
  uploadedAt: number;
  /** workflow results frozen when a newer version was uploaded */
  stageSnapshot: StageSnapshot | null;
}

export type AnnotationTool = 'pin' | 'rect' | 'arrow' | 'freehand';

/** All coordinates are normalized to the media box: 0..1 on both axes. */
export interface Annotation {
  tool: AnnotationTool;
  /** pin: [x,y] — rect: [x1,y1,x2,y2] — arrow: [x1,y1,x2,y2] — freehand: [x1,y1,...] */
  points: number[];
  color: string;
}

export interface Comment {
  id: string;
  proofId: string;
  versionId: string;
  parentId: string | null;
  authorId: string;
  body: string;
  createdAt: number;
  resolved: boolean;
  annotation: Annotation | null;
  /** seconds into the video, for video proofs */
  timecode: number | null;
  mentions: string[];
}

export interface Folder {
  id: string;
  name: string;
  color: string;
}

export interface Proof {
  id: string;
  name: string;
  folderId: string | null;
  ownerId: string;
  createdAt: number;
  versions: Version[];
  currentVersionId: string;
  stages: Stage[];
  archived: boolean;
}

export type ActivityType =
  | 'proof_created'
  | 'version_added'
  | 'stage_started'
  | 'stage_completed'
  | 'decision_made'
  | 'decision_changed'
  | 'comment_added'
  | 'reply_added'
  | 'comment_resolved'
  | 'comment_reopened'
  | 'proof_archived'
  | 'proof_restored';

export interface ActivityEvent {
  id: string;
  proofId: string;
  type: ActivityType;
  actorId: string;
  at: number;
  /** human-readable detail, e.g. decision label or stage name */
  detail: string;
}

export interface Notification {
  id: string;
  userId: string;
  proofId: string;
  text: string;
  at: number;
  read: boolean;
}

export interface AppState {
  users: User[];
  currentUserId: string;
  folders: Folder[];
  proofs: Proof[];
  comments: Comment[];
  activity: ActivityEvent[];
  notifications: Notification[];
}
