import { describe, expect, it } from 'vitest';
import type { Proof, Stage, Version } from '../types';
import {
  activeStage,
  advanceStages,
  canDecide,
  proofStatus,
  resetStages,
  reviewProgress,
  stageAllDecided,
  stageDecision,
  stageStatus,
} from './workflow';

function mkStage(partial: Partial<Stage> & { id: string }): Stage {
  return {
    name: partial.id,
    reviewers: [],
    deadline: null,
    startedAt: null,
    completedAt: null,
    ...partial,
  };
}

function reviewer(userId: string, decision: Stage['reviewers'][number]['decision'] = null) {
  return { userId, decision, decidedAt: decision ? 1000 : null };
}

const v: Version = {
  id: 'v1',
  number: 1,
  fileName: 'a.png',
  mediaType: 'image',
  src: '',
  uploadedBy: 'u1',
  uploadedAt: 0,
  stageSnapshot: null,
};

function mkProof(stages: Stage[], archived = false): Proof {
  return {
    id: 'p1',
    name: 'Proof',
    folderId: null,
    ownerId: 'u1',
    createdAt: 0,
    versions: [v],
    currentVersionId: 'v1',
    stages,
    archived,
  };
}

describe('stageDecision rollup (Ziflow rules)', () => {
  it('returns null with no decisions', () => {
    const s = mkStage({ id: 's1', reviewers: [reviewer('a'), reviewer('b')] });
    expect(stageDecision(s)).toBeNull();
  });

  it('changes_required wins over everything', () => {
    const s = mkStage({
      id: 's1',
      reviewers: [reviewer('a', 'approved'), reviewer('b', 'changes_required'), reviewer('c', 'approved_with_changes')],
    });
    expect(stageDecision(s)).toBe('changes_required');
  });

  it('approved_with_changes wins over approved', () => {
    const s = mkStage({
      id: 's1',
      reviewers: [reviewer('a', 'approved'), reviewer('b', 'approved_with_changes')],
    });
    expect(stageDecision(s)).toBe('approved_with_changes');
  });

  it('all approved -> approved', () => {
    const s = mkStage({
      id: 's1',
      reviewers: [reviewer('a', 'approved'), reviewer('b', 'approved')],
    });
    expect(stageDecision(s)).toBe('approved');
  });

  it('approved + not_relevant -> approved', () => {
    const s = mkStage({
      id: 's1',
      reviewers: [reviewer('a', 'approved'), reviewer('b', 'not_relevant')],
    });
    expect(stageDecision(s)).toBe('approved');
  });

  it('all not_relevant -> not_relevant', () => {
    const s = mkStage({ id: 's1', reviewers: [reviewer('a', 'not_relevant')] });
    expect(stageDecision(s)).toBe('not_relevant');
  });
});

describe('stage lifecycle', () => {
  it('stageStatus reflects timestamps', () => {
    expect(stageStatus(mkStage({ id: 's' }))).toBe('pending');
    expect(stageStatus(mkStage({ id: 's', startedAt: 1 }))).toBe('in_review');
    expect(stageStatus(mkStage({ id: 's', startedAt: 1, completedAt: 2 }))).toBe('completed');
  });

  it('stageAllDecided requires every reviewer', () => {
    expect(stageAllDecided(mkStage({ id: 's', reviewers: [] }))).toBe(false);
    expect(
      stageAllDecided(mkStage({ id: 's', reviewers: [reviewer('a', 'approved'), reviewer('b')] })),
    ).toBe(false);
    expect(
      stageAllDecided(
        mkStage({ id: 's', reviewers: [reviewer('a', 'approved'), reviewer('b', 'not_relevant')] }),
      ),
    ).toBe(true);
  });
});

describe('advanceStages', () => {
  it('completes a fully-decided stage and starts the next', () => {
    const s1 = mkStage({ id: 's1', startedAt: 1, reviewers: [reviewer('a', 'approved')] });
    const s2 = mkStage({ id: 's2', reviewers: [reviewer('b')] });
    const { stages, completed, started } = advanceStages([s1, s2], 100);
    expect(completed.map((s) => s.id)).toEqual(['s1']);
    expect(started.map((s) => s.id)).toEqual(['s2']);
    expect(stages[0].completedAt).toBe(100);
    expect(stages[1].startedAt).toBe(100);
  });

  it('does not start next stage when changes are required', () => {
    const s1 = mkStage({ id: 's1', startedAt: 1, reviewers: [reviewer('a', 'changes_required')] });
    const s2 = mkStage({ id: 's2', reviewers: [reviewer('b')] });
    const { stages, completed, started } = advanceStages([s1, s2], 100);
    expect(completed.map((s) => s.id)).toEqual(['s1']);
    expect(started).toEqual([]);
    expect(stages[1].startedAt).toBeNull();
  });

  it('does nothing while reviewers are still pending', () => {
    const s1 = mkStage({
      id: 's1',
      startedAt: 1,
      reviewers: [reviewer('a', 'approved'), reviewer('b')],
    });
    const { stages, completed, started } = advanceStages([s1], 100);
    expect(completed).toEqual([]);
    expect(started).toEqual([]);
    expect(stages[0].completedAt).toBeNull();
  });

  it('chains through multiple stages over successive calls', () => {
    let stages = [
      mkStage({ id: 's1', startedAt: 1, reviewers: [reviewer('a', 'approved')] }),
      mkStage({ id: 's2', reviewers: [reviewer('b')] }),
      mkStage({ id: 's3', reviewers: [reviewer('c')] }),
    ];
    ({ stages } = advanceStages(stages, 10));
    expect(stageStatus(stages[1])).toBe('in_review');
    stages[1] = { ...stages[1], reviewers: [reviewer('b', 'approved_with_changes')] };
    ({ stages } = advanceStages(stages, 20));
    expect(stageStatus(stages[1])).toBe('completed');
    expect(stageStatus(stages[2])).toBe('in_review');
  });
});

describe('proofStatus', () => {
  it('archived wins', () => {
    expect(proofStatus(mkProof([], true))).toBe('archived');
  });

  it('draft when nothing started', () => {
    expect(proofStatus(mkProof([mkStage({ id: 's1', reviewers: [reviewer('a')] })]))).toBe('draft');
  });

  it('in_review while a stage is open', () => {
    expect(
      proofStatus(mkProof([mkStage({ id: 's1', startedAt: 1, reviewers: [reviewer('a')] })])),
    ).toBe('in_review');
  });

  it('changes_required as soon as a completed stage demands it', () => {
    const p = mkProof([
      mkStage({ id: 's1', startedAt: 1, completedAt: 2, reviewers: [reviewer('a', 'changes_required')] }),
      mkStage({ id: 's2', reviewers: [reviewer('b')] }),
    ]);
    expect(proofStatus(p)).toBe('changes_required');
  });

  it('approved when all stages complete cleanly', () => {
    const p = mkProof([
      mkStage({ id: 's1', startedAt: 1, completedAt: 2, reviewers: [reviewer('a', 'approved')] }),
      mkStage({ id: 's2', startedAt: 2, completedAt: 3, reviewers: [reviewer('b', 'approved')] }),
    ]);
    expect(proofStatus(p)).toBe('approved');
  });

  it('approved_with_changes when any stage ends that way', () => {
    const p = mkProof([
      mkStage({ id: 's1', startedAt: 1, completedAt: 2, reviewers: [reviewer('a', 'approved_with_changes')] }),
      mkStage({ id: 's2', startedAt: 2, completedAt: 3, reviewers: [reviewer('b', 'approved')] }),
    ]);
    expect(proofStatus(p)).toBe('approved_with_changes');
  });
});

describe('permissions & helpers', () => {
  it('canDecide only for reviewers of the active stage', () => {
    const p = mkProof([
      mkStage({ id: 's1', startedAt: 1, reviewers: [reviewer('a')] }),
      mkStage({ id: 's2', reviewers: [reviewer('b')] }),
    ]);
    expect(canDecide(p, 'a')).toBe(true);
    expect(canDecide(p, 'b')).toBe(false);
    expect(activeStage(p)?.id).toBe('s1');
  });

  it('resetStages clears decisions and restarts stage 1', () => {
    const stages = resetStages(
      [
        mkStage({ id: 's1', startedAt: 1, completedAt: 2, reviewers: [reviewer('a', 'changes_required')] }),
        mkStage({ id: 's2', startedAt: 2, reviewers: [reviewer('b', 'approved')] }),
      ],
      500,
    );
    expect(stages[0].startedAt).toBe(500);
    expect(stages[0].completedAt).toBeNull();
    expect(stages[0].reviewers[0].decision).toBeNull();
    expect(stages[1].startedAt).toBeNull();
    expect(stages[1].reviewers[0].decision).toBeNull();
  });

  it('reviewProgress counts across stages', () => {
    const p = mkProof([
      mkStage({ id: 's1', reviewers: [reviewer('a', 'approved'), reviewer('b')] }),
      mkStage({ id: 's2', reviewers: [reviewer('c')] }),
    ]);
    expect(reviewProgress(p)).toEqual({ decided: 1, total: 3 });
  });
});
