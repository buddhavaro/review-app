import { useState } from 'react';
import { ComparePage } from './components/Compare';
import { Dashboard } from './components/Dashboard';
import { Sidebar, Topbar } from './components/Layout';
import { NewProofModal } from './components/NewProofModal';
import { PeoplePage } from './components/People';
import { ToastProvider } from './components/toast';
import { ProofViewerPage } from './components/Viewer';
import { useRoute } from './router';
import { StoreProvider, useStore } from './store';

function AppRoutes() {
  const route = useRoute();
  const { state } = useStore();
  const [newProofOpen, setNewProofOpen] = useState(false);

  // Full-bleed pages without the sidebar chrome
  if (route.page === 'proof') {
    return <ProofViewerPage key={route.proofId} proofId={route.proofId} />;
  }
  if (route.page === 'compare') {
    return <ComparePage key={route.proofId} proofId={route.proofId} />;
  }

  let title = 'Dashboard';
  let subtitle: string | undefined = 'Every proof, every stage, in one place';
  if (route.page === 'people') {
    title = 'People';
    subtitle = `${state.users.length} team members`;
  } else if (route.page === 'archive') {
    title = 'Archive';
    subtitle = undefined;
  } else if (route.page === 'dashboard' && route.folderId) {
    const folder = state.folders.find((f) => f.id === route.folderId);
    title = folder ? folder.name : 'Folder';
    subtitle = folder
      ? `${state.proofs.filter((p) => p.folderId === folder.id && !p.archived).length} proofs`
      : undefined;
  }

  return (
    <div className="app-shell">
      <Sidebar route={route} onNewProof={() => setNewProofOpen(true)} />
      <div className="app-main">
        <Topbar title={title} subtitle={subtitle} />
        {route.page === 'people' ? (
          <PeoplePage />
        ) : route.page === 'archive' ? (
          <Dashboard folderId={null} initialTab={null} archiveView onNewProof={() => setNewProofOpen(true)} />
        ) : (
          <Dashboard
            key={`${route.folderId ?? 'all'}:${route.tab ?? 'all'}`}
            folderId={route.folderId}
            initialTab={route.tab}
            onNewProof={() => setNewProofOpen(true)}
          />
        )}
      </div>
      {newProofOpen && <NewProofModal onClose={() => setNewProofOpen(false)} />}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <AppRoutes />
      </ToastProvider>
    </StoreProvider>
  );
}
