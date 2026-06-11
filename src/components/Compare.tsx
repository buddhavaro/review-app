import { useState } from 'react';
import { navigate } from '../router';
import { useStore } from '../store';
import type { Proof, Version } from '../types';
import { timeAgo } from '../utils';
import { TopbarActions } from './Layout';
import { EmptyState, Icon } from './ui';

function ComparePane({
  proof,
  versionId,
  onChange,
  commentCount,
}: {
  proof: Proof;
  versionId: string;
  onChange: (id: string) => void;
  commentCount: number;
}) {
  const version = proof.versions.find((v) => v.id === versionId) as Version;
  return (
    <div className="compare-pane">
      <div className="compare-pane-head">
        <select value={versionId} onChange={(e) => onChange(e.target.value)}>
          {[...proof.versions]
            .sort((a, b) => b.number - a.number)
            .map((v) => (
              <option key={v.id} value={v.id}>
                Version {v.number}
                {v.id === proof.currentVersionId ? ' (current)' : ''}
              </option>
            ))}
        </select>
        <small className="dim">
          {version.fileName} · {timeAgo(version.uploadedAt)} · {commentCount} comment
          {commentCount === 1 ? '' : 's'}
        </small>
      </div>
      <div className="compare-media">
        {version.mediaType === 'image' ? (
          <img src={version.src} alt={`Version ${version.number}`} />
        ) : (
          <video src={version.src} controls />
        )}
      </div>
    </div>
  );
}

export function ComparePage({ proofId }: { proofId: string }) {
  const { state } = useStore();
  const proof = state.proofs.find((p) => p.id === proofId);

  const [leftId, setLeftId] = useState<string | null>(null);
  const [rightId, setRightId] = useState<string | null>(null);

  if (!proof) {
    return (
      <div className="viewer-missing">
        <EmptyState
          icon="warn"
          title="Proof not found"
          action={
            <button className="btn btn-primary" onClick={() => navigate('/')}>
              Back to dashboard
            </button>
          }
        />
      </div>
    );
  }

  const sorted = [...proof.versions].sort((a, b) => b.number - a.number);
  const right = rightId ?? sorted[0].id;
  const left = leftId ?? (sorted[1]?.id ?? sorted[0].id);
  const countFor = (vid: string) =>
    state.comments.filter((c) => c.proofId === proof.id && c.versionId === vid).length;

  return (
    <div className="viewer compare-page">
      <header className="viewer-header">
        <button
          className="icon-btn"
          onClick={() => navigate(`/proof/${proof.id}`)}
          aria-label="Back to proof"
        >
          <Icon name="back" />
        </button>
        <div className="viewer-title">
          <h1>{proof.name}</h1>
          <div className="viewer-subtitle">
            <span className="dim">Comparing versions side by side</span>
          </div>
        </div>
        <div className="viewer-header-actions">
          <button className="btn btn-sm" onClick={() => navigate(`/proof/${proof.id}`)}>
            Open viewer
          </button>
          <TopbarActions />
        </div>
      </header>
      <div className="compare-body">
        <ComparePane proof={proof} versionId={left} onChange={setLeftId} commentCount={countFor(left)} />
        <div className="compare-divider" />
        <ComparePane proof={proof} versionId={right} onChange={setRightId} commentCount={countFor(right)} />
      </div>
    </div>
  );
}
