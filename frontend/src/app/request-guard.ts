// A late reply must never replace a newer screen or another tab.
// Each new request or route change takes a new ticket; older tickets are stale.
export interface RequestGuard {
  begin: () => number;
  invalidate: () => void;
  isCurrent: (ticket: number) => boolean;
}

export function createRequestGuard(): RequestGuard {
  let generation = 0;
  return {
    begin: () => ++generation,
    invalidate: () => {
      generation += 1;
    },
    isCurrent: (ticket) => ticket === generation,
  };
}
