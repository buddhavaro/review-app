import type { Decision, Proof, ProofStatus, Stage, StageStatus } from '../types';

export const DECISION_LABELS: Record<Decision, string> = {
  approved: 'Approved',
  approved_with_changes: 'Approved with changes',
  changes_required: 'Changes required',
  not_relevant: 'Not relevant',
};

export const PROOF_STATUS_LABELS: Record<ProofStatus, string> = {
  draft: 'Draft',
  in_review: 'In review',
  approved: 'Approved',
  approved_with_changes: 'Approved with changes',
  changes_required: 'Changes required',
  archived: 'Archived',
};

export function stageStatus(stage: Stage): StageStatus {
  if (stage.completedAt) return 'completed';
  if (stage.startedAt) return 'in_review';
  return 'pending';
}

/** Every reviewer in the stage has submitted a decision. */
export function stageAllDecided(stage: Stage): boolean {
  return stage.reviewers.length > 0 && stage.reviewers.every((r) => r.decision !== null);
}

/**
 * Ziflow's stage decision rollup:
 *  - any "changes required"        -> changes required
 *  - else any "approved w/ changes"-> approved with changes
 *  - else any "approved"           -> approved
 *  - else (all "not relevant")     -> not relevant
 * Returns null while no decision exists yet.
 */
export function stageDecision(stage: Stage): Decision | null {
  const decisions = stage.reviewers
    .map((r) => r.decision)
    .filter((d): d is Decision => d !== null);
  if (decisions.length === 0) return null;
  if (decisions.includes('changes_required')) return 'changes_required';
  if (decisions.includes('approved_with_changes')) return 'approved_with_changes';
  if (decisions.includes('approved')) return 'approved';
  return 'not_relevant';
}

/**
 * Advance the workflow: complete any in-review stage where everyone has
 * decided, then start the first pending stage if nothing is in review.
 * Pure: returns new stage array plus what changed (for activity/notifications).
 */
export function advanceStages(
  stages: Stage[],
  now: number,
): { stages: Stage[]; completed: Stage[]; started: Stage[] } {
  const completed: Stage[] = [];
  const started: Stage[] = [];
  let next = stages.map((s) => {
    if (s.startedAt && !s.completedAt && stageAllDecided(s)) {
      const done = { ...s, completedAt: now };
      completed.push(done);
      return done;
    }
    return s;
  });

  const anyInReview = next.some((s) => s.startedAt && !s.completedAt);
  if (!anyInReview) {
    const idx = next.findIndex((s) => !s.startedAt);
    // Don't start the next stage if a completed stage demands changes —
    // the proof goes back for a new version instead (Ziflow behaviour).
    const blocked = next.some(
      (s) => s.completedAt && stageDecision(s) === 'changes_required',
    );
    if (idx !== -1 && !blocked) {
      const startedStage = { ...next[idx], startedAt: now };
      started.push(startedStage);
      next = next.map((s, i) => (i === idx ? startedStage : s));
    }
  }
  return { stages: next, completed, started };
}

/** Overall proof status derived from its workflow. */
export function proofStatus(proof: Proof): ProofStatus {
  if (proof.archived) return 'archived';
  const { stages } = proof;
  if (stages.length === 0 || stages.every((s) => !s.startedAt)) return 'draft';
  // Any completed stage demanding changes locks the proof status.
  for (const s of stages) {
    if (s.completedAt && stageDecision(s) === 'changes_required') {
      return 'changes_required';
    }
  }
  if (stages.every((s) => s.completedAt)) {
    const decisions = stages.map((s) => stageDecision(s));
    if (decisions.includes('approved_with_changes')) return 'approved_with_changes';
    if (decisions.includes('approved')) return 'approved';
    return 'approved'; // all "not relevant" — nothing objected
  }
  return 'in_review';
}

/** The stage currently open for review, if any. */
export function activeStage(proof: Proof): Stage | null {
  return proof.stages.find((s) => s.startedAt && !s.completedAt) ?? null;
}

/** Can this user submit/change a decision right now? */
export function canDecide(proof: Proof, userId: string): boolean {
  const stage = activeStage(proof);
  if (!stage) return false;
  return stage.reviewers.some((r) => r.userId === userId);
}

/** Fresh copy of stages with all decisions cleared (new version uploaded). */
export function resetStages(stages: Stage[], now: number): Stage[] {
  return stages.map((s, i) => ({
    ...s,
    startedAt: i === 0 ? now : null,
    completedAt: null,
    reviewers: s.reviewers.map((r) => ({ ...r, decision: null, decidedAt: null })),
  }));
}

/** % of reviewers across all stages who have decided. */
export function reviewProgress(proof: Proof): { decided: number; total: number } {
  let decided = 0;
  let total = 0;
  for (const s of proof.stages) {
    for (const r of s.reviewers) {
      total += 1;
      if (r.decision !== null) decided += 1;
    }
  }
  return { decided, total };
}
