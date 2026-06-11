import { describe, expect, it } from 'vitest';
import { buildSeedState } from './data/seed';
import { proofStatus, stageStatus } from './logic/workflow';
import { reducer, type Action, type NewProofInput } from './store';
import type { AppState as State } from './types';

function run(state: State, ...actions: Action[]): State {
  return actions.reduce(reducer, state);
}

const proofInput: NewProofInput = {
  name: 'Test proof',
  folderId: null,
  fileName: 'test.png',
  mediaType: 'image',
  src: 'data:image/png;base64,x',
  stages: [
    { name: 'Stage one', reviewerIds: ['u_ben', 'u_chloe'], deadline: null },
    { name: 'Stage two', reviewerIds: ['u_emma'], deadline: null },
  ],
};

describe('store reducer — full proof lifecycle', () => {
  it('creates a proof, starts stage 1 and notifies its reviewers', () => {
    const s0 = buildSeedState(); // current user u_ava
    const before = s0.notifications.length;
    const s1 = run(s0, { type: 'CREATE_PROOF', input: proofInput, proofId: 'p_test' });
    const proof = s1.proofs.find((p) => p.id === 'p_test')!;
    expect(proof.stages).toHaveLength(2);
    expect(stageStatus(proof.stages[0])).toBe('in_review');
    expect(stageStatus(proof.stages[1])).toBe('pending');
    expect(proofStatus(proof)).toBe('in_review');
    const fresh = s1.notifications.slice(before);
    expect(fresh.map((n) => n.userId).sort()).toEqual(['u_ben', 'u_chloe']);
  });

  it('advances stage 1 -> stage 2 when all reviewers approve, then completes the proof', () => {
    let s = run(buildSeedState(), { type: 'CREATE_PROOF', input: proofInput, proofId: 'p_test' });
    s = run(
      s,
      { type: 'SET_CURRENT_USER', userId: 'u_ben' },
      { type: 'MAKE_DECISION', proofId: 'p_test', decision: 'approved' },
    );
    let proof = s.proofs.find((p) => p.id === 'p_test')!;
    expect(stageStatus(proof.stages[0])).toBe('in_review'); // chloe pending

    s = run(
      s,
      { type: 'SET_CURRENT_USER', userId: 'u_chloe' },
      { type: 'MAKE_DECISION', proofId: 'p_test', decision: 'approved' },
    );
    proof = s.proofs.find((p) => p.id === 'p_test')!;
    expect(stageStatus(proof.stages[0])).toBe('completed');
    expect(stageStatus(proof.stages[1])).toBe('in_review');
    // owner notified of stage completion + emma notified of being a reviewer
    expect(
      s.notifications.some((n) => n.userId === 'u_emma' && n.text.includes('Stage two')),
    ).toBe(true);
    expect(
      s.notifications.some((n) => n.userId === 'u_ava' && n.text.includes('finished')),
    ).toBe(true);

    s = run(
      s,
      { type: 'SET_CURRENT_USER', userId: 'u_emma' },
      { type: 'MAKE_DECISION', proofId: 'p_test', decision: 'approved' },
    );
    proof = s.proofs.find((p) => p.id === 'p_test')!;
    expect(proofStatus(proof)).toBe('approved');
  });

  it('changes_required halts the workflow; a new version restarts it', () => {
    let s = run(buildSeedState(), { type: 'CREATE_PROOF', input: proofInput, proofId: 'p_test' });
    s = run(
      s,
      { type: 'SET_CURRENT_USER', userId: 'u_ben' },
      { type: 'MAKE_DECISION', proofId: 'p_test', decision: 'changes_required' },
      { type: 'SET_CURRENT_USER', userId: 'u_chloe' },
      { type: 'MAKE_DECISION', proofId: 'p_test', decision: 'approved' },
    );
    let proof = s.proofs.find((p) => p.id === 'p_test')!;
    expect(proofStatus(proof)).toBe('changes_required');
    expect(stageStatus(proof.stages[1])).toBe('pending'); // stage 2 never starts

    s = run(
      s,
      { type: 'SET_CURRENT_USER', userId: 'u_ava' },
      { type: 'ADD_VERSION', proofId: 'p_test', fileName: 'test-v2.png', mediaType: 'image', src: 'data:image/png;base64,y' },
    );
    proof = s.proofs.find((p) => p.id === 'p_test')!;
    expect(proof.versions).toHaveLength(2);
    expect(proof.versions[1].number).toBe(2);
    expect(proof.currentVersionId).toBe(proof.versions[1].id);
    // old version got a snapshot of decided stages
    expect(proof.versions[0].stageSnapshot?.stages[0].reviewers[0].decision).toBe('changes_required');
    // workflow reset: stage 1 in review again with cleared decisions
    expect(stageStatus(proof.stages[0])).toBe('in_review');
    expect(proof.stages[0].reviewers.every((r) => r.decision === null)).toBe(true);
    expect(proofStatus(proof)).toBe('in_review');
  });

  it('a reviewer can change their decision before the stage completes', () => {
    let s = run(buildSeedState(), { type: 'CREATE_PROOF', input: proofInput, proofId: 'p_test' });
    s = run(
      s,
      { type: 'SET_CURRENT_USER', userId: 'u_ben' },
      { type: 'MAKE_DECISION', proofId: 'p_test', decision: 'changes_required' },
      { type: 'MAKE_DECISION', proofId: 'p_test', decision: 'approved' },
    );
    const proof = s.proofs.find((p) => p.id === 'p_test')!;
    expect(proof.stages[0].reviewers.find((r) => r.userId === 'u_ben')?.decision).toBe('approved');
    expect(s.activity.some((a) => a.type === 'decision_changed')).toBe(true);
  });

  it('non-reviewers cannot decide', () => {
    let s = run(buildSeedState(), { type: 'CREATE_PROOF', input: proofInput, proofId: 'p_test' });
    s = run(
      s,
      { type: 'SET_CURRENT_USER', userId: 'u_diego' }, // not assigned
      { type: 'MAKE_DECISION', proofId: 'p_test', decision: 'approved' },
    );
    const proof = s.proofs.find((p) => p.id === 'p_test')!;
    expect(proof.stages[0].reviewers.every((r) => r.decision === null)).toBe(true);
  });
});

describe('store reducer — comments & mentions', () => {
  it('adds an annotated comment and notifies mentioned users + owner', () => {
    const s0 = buildSeedState();
    const proof = s0.proofs.find((p) => p.id === 'p_hero')!; // owned by u_ava
    let s = run(s0, { type: 'SET_CURRENT_USER', userId: 'u_ben' });
    const before = s.notifications.length;
    s = run(s, {
      type: 'ADD_COMMENT',
      proofId: proof.id,
      versionId: proof.currentVersionId,
      parentId: null,
      body: 'Hey @Chloe can you check this headline?',
      annotation: { tool: 'pin', points: [0.4, 0.3], color: '#EF4444' },
      timecode: null,
    });
    const comment = s.comments[s.comments.length - 1];
    expect(comment.mentions).toEqual(['u_chloe']);
    expect(comment.annotation?.tool).toBe('pin');
    const fresh = s.notifications.slice(before);
    expect(fresh.some((n) => n.userId === 'u_chloe' && n.text.includes('mentioned'))).toBe(true);
    expect(fresh.some((n) => n.userId === 'u_ava' && n.text.includes('commented'))).toBe(true);
  });

  it('replies notify thread participants and strip annotations', () => {
    let s = run(buildSeedState(), { type: 'SET_CURRENT_USER', userId: 'u_ben' });
    const top = s.comments.find((c) => c.id === 'c_poster_4')!; // by u_emma
    const before = s.notifications.length;
    s = run(s, {
      type: 'ADD_COMMENT',
      proofId: top.proofId,
      versionId: top.versionId,
      parentId: top.id,
      body: 'Venue confirmed parking in writing today.',
      annotation: { tool: 'pin', points: [0.1, 0.1], color: '#fff' },
      timecode: null,
    });
    const reply = s.comments[s.comments.length - 1];
    expect(reply.annotation).toBeNull();
    const fresh = s.notifications.slice(before);
    expect(fresh.some((n) => n.userId === 'u_emma' && n.text.includes('replied'))).toBe(true);
  });

  it('resolve toggles and delete removes thread, only for the author', () => {
    let s = run(buildSeedState(), { type: 'SET_CURRENT_USER', userId: 'u_ava' });
    s = run(s, { type: 'TOGGLE_RESOLVE', commentId: 'c_poster_4' });
    expect(s.comments.find((c) => c.id === 'c_poster_4')?.resolved).toBe(true);

    // u_ava cannot delete emma's comment
    s = run(s, { type: 'DELETE_COMMENT', commentId: 'c_poster_4' });
    expect(s.comments.some((c) => c.id === 'c_poster_4')).toBe(true);

    // emma can delete her own; the reply thread goes with it
    s = run(
      s,
      { type: 'SET_CURRENT_USER', userId: 'u_emma' },
      { type: 'DELETE_COMMENT', commentId: 'c_poster_4' },
    );
    expect(s.comments.some((c) => c.id === 'c_poster_4' || c.parentId === 'c_poster_4')).toBe(false);
  });
});

describe('store reducer — misc', () => {
  it('archive and restore', () => {
    let s = run(buildSeedState(), { type: 'SET_ARCHIVED', proofId: 'p_logo', archived: true });
    expect(proofStatus(s.proofs.find((p) => p.id === 'p_logo')!)).toBe('archived');
    s = run(s, { type: 'SET_ARCHIVED', proofId: 'p_logo', archived: false });
    expect(proofStatus(s.proofs.find((p) => p.id === 'p_logo')!)).toBe('approved');
  });

  it('folders and users with duplicate-email guard', () => {
    let s = run(buildSeedState(), { type: 'CREATE_FOLDER', name: 'Print', color: '#123456' });
    expect(s.folders.some((f) => f.name === 'Print')).toBe(true);
    const count = s.users.length;
    s = run(s, { type: 'ADD_USER', name: 'New Person', email: 'ava@studio.example', title: '', color: '' });
    expect(s.users.length).toBe(count); // duplicate email rejected
    s = run(s, { type: 'ADD_USER', name: 'New Person', email: 'new@studio.example', title: 'QA', color: '' });
    expect(s.users.length).toBe(count + 1);
  });

  it('notification read state is per-user', () => {
    const s0 = buildSeedState();
    const s = run(s0, { type: 'SET_CURRENT_USER', userId: 'u_ben' }, { type: 'MARK_ALL_NOTIFICATIONS_READ' });
    expect(s.notifications.filter((n) => n.userId === 'u_ben').every((n) => n.read)).toBe(true);
    expect(s.notifications.filter((n) => n.userId === 'u_diego').some((n) => !n.read)).toBe(true);
  });
});
