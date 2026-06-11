import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { useToast } from './toast';
import { Avatar, Icon, Modal } from './ui';

export function PeoplePage() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');

  const stats = useMemo(() => {
    const map = new Map<string, { reviews: number; pending: number; comments: number }>();
    for (const u of state.users) map.set(u.id, { reviews: 0, pending: 0, comments: 0 });
    for (const p of state.proofs) {
      if (p.archived) continue;
      for (const s of p.stages) {
        for (const r of s.reviewers) {
          const entry = map.get(r.userId);
          if (!entry) continue;
          entry.reviews += 1;
          if (s.startedAt && !s.completedAt && r.decision === null) entry.pending += 1;
        }
      }
    }
    for (const c of state.comments) {
      const entry = map.get(c.authorId);
      if (entry) entry.comments += 1;
    }
    return map;
  }, [state]);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const duplicate = state.users.some(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase(),
  );

  function submit() {
    if (!name.trim() || !emailValid || duplicate) return;
    dispatch({ type: 'ADD_USER', name, email, title, color: '' });
    toast(`${name.trim()} added to the team`);
    setName('');
    setEmail('');
    setTitle('');
    setAdding(false);
  }

  return (
    <div className="page">
      <div className="page-head-row">
        <p className="hint">
          Everyone here can be assigned as a reviewer. Use the switcher in the top-right corner to
          act as any team member and walk a proof through its review stages.
        </p>
        <button className="btn btn-primary" onClick={() => setAdding(true)}>
          <Icon name="plus" size={16} /> Add person
        </button>
      </div>

      <div className="people-grid">
        {state.users.map((u) => {
          const s = stats.get(u.id) ?? { reviews: 0, pending: 0, comments: 0 };
          return (
            <div className="person-card" key={u.id}>
              <Avatar user={u} size={44} />
              <div className="person-info">
                <strong>{u.name}</strong>
                <small>{u.title}</small>
                <small className="dim">{u.email}</small>
              </div>
              <div className="person-stats">
                <span>
                  <strong>{s.reviews}</strong> review{s.reviews === 1 ? '' : 's'}
                </span>
                <span className={s.pending > 0 ? 'pending' : ''}>
                  <strong>{s.pending}</strong> pending
                </span>
                <span>
                  <strong>{s.comments}</strong> comment{s.comments === 1 ? '' : 's'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {adding && (
        <Modal title="Add a team member" width={440} onClose={() => setAdding(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <label className="field">
              <span>Full name</span>
              <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Jordan Lee" />
            </label>
            <label className="field">
              <span>Email</span>
              <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jordan@studio.example" />
              {email && !emailValid && <small className="field-error">Enter a valid email address</small>}
              {duplicate && <small className="field-error">That email is already on the team</small>}
            </label>
            <label className="field">
              <span>Role / title (optional)</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Art Director" />
            </label>
            <div className="form-actions">
              <button type="button" className="btn" onClick={() => setAdding(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={!name.trim() || !emailValid || duplicate}>
                Add person
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
