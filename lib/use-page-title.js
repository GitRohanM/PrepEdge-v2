import { useEffect } from 'react';

/**
 * Names the browser tab after a page that runs in the browser and so can't export its own title. Next.js puts the
 * site's title back a moment after every move to another page, so this one is set again whenever that happens.
 */
export function usePageTitle(page) {
  useEffect(() => {
    const title = page + ' | PrepEdge';
    const name = () => { if (document.title !== title) document.title = title; };
    name();
    const changes = new MutationObserver(name);
    changes.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => changes.disconnect();
  }, [page]);
}
