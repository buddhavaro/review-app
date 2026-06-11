import { useMemo, useState } from 'react';
import {
  activeStage,
  canDecide,
  proofStatus,
  reviewProgress,
} from '../logic/workflow';
import { navigate } from '../router';
import { useCurrentUser, useStore } from '../store';
import type { Proof, ProofStatus } from '../types';
import { isPast, timeAgo } from '../utils';
import { useToast } from './toast';
import {
  Avatar,
  AvatarStack,
  EmptyState,
  Icon,
  ProgressBar,
  StatusBadge,
} from './ui';

type Tab = 'all' | 'my_review' | 'in_review' | 'approved' | 'changes';

const TABS: { id: Tab; label: string }[] = [
  { id: 'all', label: 'All proofs' },
  { id: 'my_review', label: 'Awaiting my review' },
  { id: 'in_review', label: 'In review' },
  { id: 'changes', label: 'Changes required' },
  { id: 'approved', label: 'Approved' },
];

function matchesTab(proof: Proof, status: ProofStatus, tab: Tab, userId: string): boolean {
  switch (tab) {
    case 'all':
      return true;
    case 'my_review': {
      if (!canDecide(proof, userId)) return false;
      const stage = activeStage(proof);
      return stage?.reviewers.some((r) => r.userId === userId && r.decision === null) ?? false;
    }
    case 'in_review':
      return status === 'in_review' || status === 'draft';
    case 'approved':
      return status === 'approved' || status === 'approved_with_changes';
    case 'changes':
      return status === 'changes_required';
  }
}

export function Dashboard({
  folderId,
  initialTab,
  archiveView = false,
  onNewProof,
}: {
  folderId: string | null;
  initialTab: string | null;
  archiveView?: boolean;
  onNewProof: () => void;
}) {
  const { state, dispatch } = useStore();
  const user = useCurrentUser();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const validTab = TABS.some((t) => t.id === initialTab) ? (initialTab as Tab) : 'all';
  const [tab, setTab] = useState<Tab>(validTab);

  const folder = folderId ? state.folders.find((f) => f.id === folderId) : null;

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.proofs
      .filter((p) => p.archived === archiveView)
      .filter((p) => !folderId || p.folderId === folderId)
      .filter((p) => {
        if (archiveView) return true;
        return matchesTab(p, proofStatus(p), tab, user.id);
      })
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .map((p) => {
        const status = proofStatus(p);
        const stage = activeStage(p);
        const version = p.versions.find((v) => v.id === p.currentVersionId)!;
        const commentCount = state.comments.filter(
          (c) => c.proofId === p.id && c.versionId === p.currentVersionId,
        ).length;
        const lastActivity = state.activity
          .filter((a) => a.proofId === p.id)
          .reduce((m, a) => Math.max(m, a.at), p.createdAt);
        return { proof: p, status, stage, version, commentCount, lastActivity };
      })
      .sort((a, b) => b.lastActivity - a.lastActivity);
  }, [state, folderId, tab, search, user.id, archiveView]);

  const counts = useMemo(() => {
    const base = state.proofs
      .filter((p) => !p.archived)
      .filter((p) => !folderId || p.folderId === folderId);
    const result = {} as Record<Tab, number>;
    for (const t of TABS) {
      result[t.id] = base.filter((p) => matchesTab(p, proofStatus(p), t.id, user.id)).length;
    }
    return result;
  }, [state.proofs, folderId, user.id]);

  return (
    <div className="page">
      <div className="dash-controls">
        {!archiveView && (
          <div className="tabs">
            {TABS.map((t) => (
              <button
                key={t.id}
                className={`tab ${tab === t.id ? 'active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
                <span className="tab-count">{counts[t.id]}</span>
              </button>
            ))}
          </div>
        )}
        <div className="search-box">
          <Icon name="search" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${archiveView ? 'archive' : folder ? folder.name : 'proofs'}…`}
          />
        </div>
      </div>

      {rows.length === 0 ? (
        archiveView ? (
          <EmptyState icon="archive" title="Archive is empty" body="Archived proofs will appear here." />
        ) : tab === 'my_review' ? (
          <EmptyState
            icon="check"
            title="Nothing waiting on you"
            body="When you’re added to an active review stage, proofs will show up here."
          />
        ) : (
          <EmptyState
            icon="folder"
            title={search ? 'No proofs match your search' : 'No proofs here yet'}
            body={search ? 'Try a different name.' : 'Upload a file and route it through a review workflow.'}
            action={
              !search && (
                <button className="btn btn-primary" onClick={onNewProof}>
                  <Icon name="plus" size={16} /> New proof
                </button>
              )
            }
          />
        )
      ) : (
        <div className="proof-table">
          <div className="proof-row proof-row-head">
            <span>Proof</span>
            <span>Status</span>
            <span>Stage</span>
            <span>Progress</span>
            <span>Due</span>
            <span>Reviewers</span>
            <span />
          </div>
          {rows.map(({ proof, status, stage, version, commentCount, lastActivity }) => {
            const overdue = stage?.deadline != null && isPast(stage.deadline);
            const reviewers = stage
              ? stage.reviewers.map((r) => state.users.find((u) => u.id === r.userId))
              : [];
            const progress = reviewProgress(proof);
            return (
              <div
                key={proof.id}
                className="proof-row"
                role="link"
                tabIndex={0}
                onClick={() => navigate(`/proof/${proof.id}`)}
                onKeyDown={(e) => e.key === 'Enter' && navigate(`/proof/${proof.id}`)}
              >
                <span className="proof-cell-main">
                  <span className="proof-thumb">
                    {version.mediaType === 'image' ? (
                      <img src={version.src} alt="" loading="lazy" />
                    ) : (
                      <span className="proof-thumb-video">
                        <Icon name="play" size={16} />
                      </span>
                    )}
                  </span>
                  <span className="proof-name-wrap">
                    <span className="proof-name">{proof.name}</span>
                    <span className="proof-meta">
                      v{version.number}
                      {' · '}
                      <Icon name="comment" size={11} /> {commentCount}
                      {' · '}
                      updated {timeAgo(lastActivity)}
                    </span>
                  </span>
                </span>
                <span>
                  <StatusBadge status={status} />
                </span>
                <span className="proof-stage">
                  {stage ? stage.name : status === 'changes_required' ? 'Awaiting new version' : '—'}
                </span>
                <span>
                  <ProgressBar value={progress.decided} total={progress.total} />
                </span>
                <span className={`proof-due ${overdue ? 'overdue' : ''}`}>
                  {stage?.deadline ? (
                    <>
                      <Icon name="clock" size={13} /> {timeAgo(stage.deadline).replace(' ago', '')}
                      {overdue ? ' overdue' : ''}
                    </>
                  ) : (
                    '—'
                  )}
                </span>
                <span>
                  {reviewers.length > 0 ? (
                    <AvatarStack users={reviewers} />
                  ) : (
                    <Avatar user={state.users.find((u) => u.id === proof.ownerId)} size={26} />
                  )}
                </span>
                <span className="proof-row-actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    className="icon-btn icon-btn-dim"
                    title={archiveView ? 'Restore proof' : 'Archive proof'}
                    onClick={() => {
                      dispatch({ type: 'SET_ARCHIVED', proofId: proof.id, archived: !archiveView });
                      toast(archiveView ? `"${proof.name}" restored` : `"${proof.name}" archived`, 'info');
                    }}
                  >
                    <Icon name={archiveView ? 'refresh' : 'archive'} size={16} />
                  </button>
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
