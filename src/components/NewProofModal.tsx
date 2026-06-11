import { useRef, useState } from 'react';
import { navigate } from '../router';
import { useStore, type NewStageInput } from '../store';
import type { MediaType } from '../types';
import { readFileAsDataURL, uid } from '../utils';
import { useToast } from './toast';
import { Avatar, Icon, Modal } from './ui';

const MAX_FILE_BYTES = 8 * 1024 * 1024; // keeps localStorage persistence realistic

interface PickedFile {
  fileName: string;
  mediaType: MediaType;
  src: string;
}

export function FileDrop({
  picked,
  onPick,
  compact = false,
}: {
  picked: PickedFile | null;
  onPick: (f: PickedFile | null) => void;
  compact?: boolean;
}) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    const mediaType: MediaType | null = file.type.startsWith('image/')
      ? 'image'
      : file.type.startsWith('video/')
        ? 'video'
        : null;
    if (!mediaType) {
      toast('Only image and video files are supported in this demo.', 'error');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast('File is too large for the demo (max 8 MB).', 'error');
      return;
    }
    try {
      const src = await readFileAsDataURL(file);
      onPick({ fileName: file.name, mediaType, src });
    } catch {
      toast('Could not read that file. Please try another.', 'error');
    }
  }

  return (
    <div
      className={`file-drop ${dragOver ? 'drag-over' : ''} ${picked ? 'has-file' : ''} ${compact ? 'compact' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        void handleFile(e.dataTransfer.files?.[0]);
      }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*,video/*"
        hidden
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {picked ? (
        <div className="file-picked">
          {picked.mediaType === 'image' ? (
            <img src={picked.src} alt="" />
          ) : (
            <span className="proof-thumb-video big">
              <Icon name="play" size={22} />
            </span>
          )}
          <div>
            <strong>{picked.fileName}</strong>
            <small>{picked.mediaType === 'image' ? 'Image' : 'Video'} · click to replace</small>
          </div>
          <button
            className="icon-btn"
            onClick={(e) => {
              e.stopPropagation();
              onPick(null);
            }}
            aria-label="Remove file"
          >
            <Icon name="x" size={16} />
          </button>
        </div>
      ) : (
        <>
          <span className="file-drop-icon">
            <Icon name="upload" size={22} />
          </span>
          <strong>Drop a file here or click to browse</strong>
          <small>Images and videos, up to 8 MB</small>
        </>
      )}
    </div>
  );
}

interface StageDraft extends NewStageInput {
  key: string;
  deadlineDate: string; // yyyy-mm-dd for the input
}

function newStageDraft(name: string): StageDraft {
  return { key: uid('sd'), name, reviewerIds: [], deadline: null, deadlineDate: '' };
}

export function NewProofModal({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [folderId, setFolderId] = useState<string>('');
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [stages, setStages] = useState<StageDraft[]>([newStageDraft('Review')]);

  const step1Valid = !!picked && name.trim().length > 0;
  const step2Valid = stages.length > 0 && stages.every((s) => s.reviewerIds.length > 0);

  function updateStage(key: string, patch: Partial<StageDraft>) {
    setStages((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  }

  function toggleReviewer(key: string, userId: string) {
    setStages((prev) =>
      prev.map((s) => {
        if (s.key !== key) return s;
        const has = s.reviewerIds.includes(userId);
        return {
          ...s,
          reviewerIds: has ? s.reviewerIds.filter((id) => id !== userId) : [...s.reviewerIds, userId],
        };
      }),
    );
  }

  function submit() {
    if (!picked || !step1Valid || !step2Valid) return;
    const proofId = uid('p');
    dispatch({
      type: 'CREATE_PROOF',
      proofId,
      input: {
        name,
        folderId: folderId || null,
        fileName: picked.fileName,
        mediaType: picked.mediaType,
        src: picked.src,
        stages: stages.map((s) => ({
          name: s.name,
          reviewerIds: s.reviewerIds,
          deadline: s.deadlineDate ? new Date(`${s.deadlineDate}T17:00:00`).getTime() : null,
        })),
      },
    });
    toast(`Proof "${name.trim()}" created — stage 1 is now in review`);
    onClose();
    navigate(`/proof/${proofId}`);
  }

  return (
    <Modal
      title={
        <span className="wizard-title">
          New proof
          <span className="wizard-steps">
            <span className={step === 1 ? 'on' : 'done'}>1 · File & details</span>
            <span className={step === 2 ? 'on' : ''}>2 · Review workflow</span>
          </span>
        </span>
      }
      width={640}
      onClose={onClose}
      footer={
        <div className="form-actions space-between">
          <button className="btn" onClick={step === 1 ? onClose : () => setStep(1)}>
            {step === 1 ? 'Cancel' : 'Back'}
          </button>
          {step === 1 ? (
            <button className="btn btn-primary" disabled={!step1Valid} onClick={() => setStep(2)}>
              Next: workflow
            </button>
          ) : (
            <button className="btn btn-primary" disabled={!step2Valid} onClick={submit}>
              <Icon name="check" size={16} /> Create proof & start review
            </button>
          )}
        </div>
      }
    >
      {step === 1 ? (
        <div className="wizard-step">
          <FileDrop picked={picked} onPick={setPicked} />
          <label className="field">
            <span>Proof name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Spring campaign — Hero banner"
              autoFocus
            />
          </label>
          <label className="field">
            <span>Folder</span>
            <select value={folderId} onChange={(e) => setFolderId(e.target.value)}>
              <option value="">No folder</option>
              {state.folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <div className="wizard-step">
          <p className="hint">
            Stages run one after another. A stage finishes when every reviewer submits a decision;
            if anyone selects <strong>Changes required</strong>, the workflow pauses until a new
            version is uploaded.
          </p>
          {stages.map((s, i) => (
            <div className="stage-card" key={s.key}>
              <div className="stage-card-head">
                <span className="stage-num">{i + 1}</span>
                <input
                  className="stage-name-input"
                  value={s.name}
                  onChange={(e) => updateStage(s.key, { name: e.target.value })}
                  placeholder={`Stage ${i + 1} name`}
                />
                <input
                  type="date"
                  className="stage-date-input"
                  value={s.deadlineDate}
                  onChange={(e) => updateStage(s.key, { deadlineDate: e.target.value })}
                  title="Deadline (optional)"
                />
                {stages.length > 1 && (
                  <button
                    className="icon-btn icon-btn-dim"
                    onClick={() => setStages((prev) => prev.filter((x) => x.key !== s.key))}
                    aria-label="Remove stage"
                  >
                    <Icon name="trash" size={15} />
                  </button>
                )}
              </div>
              <div className="reviewer-picker">
                {state.users.map((u) => {
                  const on = s.reviewerIds.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      className={`reviewer-chip ${on ? 'on' : ''}`}
                      onClick={() => toggleReviewer(s.key, u.id)}
                      type="button"
                    >
                      <Avatar user={u} size={20} />
                      {u.name.split(' ')[0]}
                      {on && <Icon name="check" size={12} />}
                    </button>
                  );
                })}
              </div>
              {s.reviewerIds.length === 0 && (
                <small className="stage-warning">Pick at least one reviewer</small>
              )}
            </div>
          ))}
          <button
            className="btn btn-ghost btn-block"
            onClick={() => setStages((prev) => [...prev, newStageDraft(`Stage ${prev.length + 1}`)])}
          >
            <Icon name="plus" size={15} /> Add stage
          </button>
        </div>
      )}
    </Modal>
  );
}
