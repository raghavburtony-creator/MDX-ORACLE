// Screen-to-screen transitions (#185, D-46). The View Transitions API is used only where the
// browser has it and the farmer has not asked for reduced motion; otherwise the swap is instant,
// exactly as before. The CSS keeps the animation to opacity and transform, at most 250 ms.

interface ViewTransitionDocument {
  startViewTransition?: (update: () => void) => unknown;
}

type MatchMedia = (query: string) => { matches: boolean };

function browserMatchMedia(): MatchMedia | null {
  return typeof window.matchMedia === "function" ? window.matchMedia.bind(window) : null;
}

export function canAnimateScreens(
  doc: ViewTransitionDocument = document as unknown as ViewTransitionDocument,
  matchMediaFn: MatchMedia | null = browserMatchMedia(),
): boolean {
  if (typeof doc.startViewTransition !== "function") return false;
  // Without matchMedia we cannot know the farmer's preference, so play safe and do not animate.
  if (!matchMediaFn) return false;
  return !matchMediaFn("(prefers-reduced-motion: reduce)").matches;
}

/** Run `update` inside a view transition when allowed, else straight away. */
export function swapScreen(
  update: () => void,
  doc: ViewTransitionDocument = document as unknown as ViewTransitionDocument,
  matchMediaFn: MatchMedia | null = browserMatchMedia(),
): void {
  if (!canAnimateScreens(doc, matchMediaFn) || !doc.startViewTransition) {
    update();
    return;
  }
  try {
    doc.startViewTransition.call(doc, update);
  } catch {
    // A browser that throws (for example a document that is hidden) still gets the screen.
    update();
  }
}
