import { useEffect, useRef, useState, type ReactNode } from 'react';
import { canDecide } from '../logic/workflow';
import { navigate, type Route } from '../router';
import { useCurrentUser, useStore } from '../store';
import { timeAgo } from '../utils';
import { Avatar, Icon, Modal } from './ui';
import { useToast } from './toast';

const FOLDER_COLORS = ['#7C5CFC', '#0EA5E9', '#F59E0B', '#10B981', '#EF4444', '#EC4899'];

function useClickOutside(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);
  return ref;
}

export function Sidebar({
  route,
  onNewProof,
}: {
  route: Route;
  onNewProof: () => void;
}) {
  const { state, dispatch } = useStore();
  const user = useCurrentUser();
  const toast = useToast();
  const [addingFolder, setAddingFolder] = useState(false);
  const [folderName, setFolderName] = useState('');

  const awaitingCount = state.proofs.filter((p) => {
    if (p.archived || !canDecide(p, user.id)) return false;
    const stage = p.stages.find((s) => s.startedAt && !s.completedAt);
    return stage?.reviewers.some((r) => r.userId === user.id && r.decision === null) ?? false;
  }).length;

  const isDash = route.page === 'dashboard' && !route.folderId;
  const isReviewTab = isDash && route.tab === 'my_review';

  return (
    <aside className="sidebar">
      <a className="logo" href="#/" onClick={(e) => { e.preventDefault(); navigate('/'); }}>
        <span className="logo-mark">
          <Icon name="check" size={16} />
        </span>
        <span className="logo-text">Proofly</span>
      </a>

      <button className="btn btn-primary btn-block" onClick={onNewProof}>
        <Icon name="plus" size={16} /> New proof
      </button>

      <nav className="side-nav">
        <a className={`side-link ${isDash && !isReviewTab ? 'active' : ''}`} href="#/">
          <Icon name="grid" /> Dashboard
        </a>
        <a className={`side-link ${isReviewTab ? 'active' : ''}`} href="#/?tab=my_review">
          <Icon name="inbox" /> Awaiting my review
          {awaitingCount > 0 && <span className="count-pill">{awaitingCount}</span>}
        </a>
        <a className={`side-link ${route.page === 'people' ? 'active' : ''}`} href="#/people">
          <Icon name="users" /> People
        </a>
        <a className={`side-link ${route.page === 'archive' ? 'active' : ''}`} href="#/archive">
          <Icon name="archive" /> Archive
        </a>
      </nav>

      <div className="side-section">
        <div className="side-section-head">
          <span>Folders</span>
          <button className="icon-btn icon-btn-dim" onClick={() => setAddingFolder(true)} aria-label="New folder">
            <Icon name="plus" size={14} />
          </button>
        </div>
        {state.folders.map((f) => (
          <a
            key={f.id}
            className={`side-link ${route.page === 'dashboard' && route.folderId === f.id ? 'active' : ''}`}
            href={`#/folder/${f.id}`}
          >
            <span className="folder-dot" style={{ background: f.color }} />
            {f.name}
            <span className="side-count">
              {state.proofs.filter((p) => p.folderId === f.id && !p.archived).length}
            </span>
          </a>
        ))}
      </div>

      <div className="sidebar-footer">
        <button
          className="side-link side-link-button"
          onClick={() => {
            if (window.confirm('Reset all demo data? Your changes will be lost.')) {
              dispatch({ type: 'RESET_DEMO' });
              toast('Demo data restored', 'info');
              navigate('/');
            }
          }}
        >
          <Icon name="refresh" /> Reset demo data
        </button>
      </div>

      {addingFolder && (
        <Modal title="New folder" width={400} onClose={() => setAddingFolder(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!folderName.trim()) return;
              dispatch({
                type: 'CREATE_FOLDER',
                name: folderName,
                color: FOLDER_COLORS[state.folders.length % FOLDER_COLORS.length],
              });
              toast(`Folder "${folderName.trim()}" created`);
              setFolderName('');
              setAddingFolder(false);
            }}
          >
            <label className="field">
              <span>Folder name</span>
              <input
                autoFocus
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="e.g. Social media"
              />
            </label>
            <div className="form-actions">
              <button type="button" className="btn" onClick={() => setAddingFolder(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={!folderName.trim()}>
                Create folder
              </button>
            </div>
          </form>
        </Modal>
      )}
    </aside>
  );
}

/** Notification bell + acting-user switcher — shared by the topbar and the proof viewer. */
export function TopbarActions() {
  const { state, dispatch } = useStore();
  const user = useCurrentUser();
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const notifRef = useClickOutside(() => setNotifOpen(false));
  const userRef = useClickOutside(() => setUserOpen(false));

  const myNotifs = state.notifications
    .filter((n) => n.userId === user.id)
    .sort((a, b) => b.at - a.at);
  const unread = myNotifs.filter((n) => !n.read).length;

  return (
    <div className="topbar-actions">
        <div className="popover-anchor" ref={notifRef}>
          <button
            className={`icon-btn topbar-bell ${notifOpen ? 'is-open' : ''}`}
            onClick={() => setNotifOpen((o) => !o)}
            aria-label="Notifications"
          >
            <Icon name="bell" />
            {unread > 0 && <span className="bell-badge">{unread > 9 ? '9+' : unread}</span>}
          </button>
          {notifOpen && (
            <div className="popover notif-popover">
              <div className="popover-head">
                <strong>Notifications</strong>
                {unread > 0 && (
                  <button
                    className="link-btn"
                    onClick={() => dispatch({ type: 'MARK_ALL_NOTIFICATIONS_READ' })}
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="notif-list">
                {myNotifs.length === 0 && (
                  <div className="notif-empty">You’re all caught up 🎉</div>
                )}
                {myNotifs.slice(0, 30).map((n) => (
                  <button
                    key={n.id}
                    className={`notif-item ${n.read ? '' : 'unread'}`}
                    onClick={() => {
                      dispatch({ type: 'MARK_NOTIFICATION_READ', id: n.id });
                      setNotifOpen(false);
                      navigate(`/proof/${n.proofId}`);
                    }}
                  >
                    <span className="notif-text">{n.text}</span>
                    <span className="notif-time">{timeAgo(n.at)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="popover-anchor" ref={userRef}>
          <button className="user-switcher" onClick={() => setUserOpen((o) => !o)}>
            <Avatar user={user} size={30} />
            <span className="user-switcher-name">
              <strong>{user.name}</strong>
              <small>{user.title}</small>
            </span>
            <Icon name="chevronDown" size={14} />
          </button>
          {userOpen && (
            <div className="popover user-popover">
              <div className="popover-head">
                <strong>Viewing as</strong>
                <small className="dim">switch to simulate reviewers</small>
              </div>
              {state.users.map((u) => (
                <button
                  key={u.id}
                  className={`user-option ${u.id === user.id ? 'active' : ''}`}
                  onClick={() => {
                    dispatch({ type: 'SET_CURRENT_USER', userId: u.id });
                    setUserOpen(false);
                  }}
                >
                  <Avatar user={u} size={28} />
                  <span>
                    <strong>{u.name}</strong>
                    <small>{u.title}</small>
                  </span>
                  {u.id === user.id && <Icon name="check" size={14} />}
                </button>
              ))}
            </div>
          )}
        </div>
    </div>
  );
}

export function Topbar({ title, subtitle }: { title: string; subtitle?: ReactNode }) {
  return (
    <header className="topbar">
      <div className="topbar-titles">
        <h1>{title}</h1>
        {subtitle && <div className="topbar-subtitle">{subtitle}</div>}
      </div>
      <TopbarActions />
    </header>
  );
}
