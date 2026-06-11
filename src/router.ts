import { useEffect, useState } from 'react';

export type Route =
  | { page: 'dashboard'; tab: string | null; folderId: string | null }
  | { page: 'proof'; proofId: string }
  | { page: 'compare'; proofId: string }
  | { page: 'people' }
  | { page: 'archive' };

export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = clean.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  const query = new URLSearchParams(queryPart ?? '');

  if (segments[0] === 'proof' && segments[1]) {
    if (segments[2] === 'compare') return { page: 'compare', proofId: segments[1] };
    return { page: 'proof', proofId: segments[1] };
  }
  if (segments[0] === 'people') return { page: 'people' };
  if (segments[0] === 'archive') return { page: 'archive' };
  if (segments[0] === 'folder' && segments[1]) {
    return { page: 'dashboard', tab: query.get('tab'), folderId: segments[1] };
  }
  return { page: 'dashboard', tab: query.get('tab'), folderId: null };
}

export function navigate(to: string) {
  window.location.hash = to;
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
