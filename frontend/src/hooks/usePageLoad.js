import { useEffect, useEffectEvent } from "react";

// Skip obsolete mounts (including the first StrictMode pass) before issuing requests.
// The key is the session token or a memoized loader tied to the current filters.
export function usePageLoad(load, key) {
  const run = useEffectEvent(load);
  useEffect(() => {
    let current = true;
    queueMicrotask(() => { if (current) run(); });
    return () => { current = false; };
  }, [key]);
}
