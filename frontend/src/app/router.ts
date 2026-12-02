export type TabRoute = "home" | "report" | "my-reports" | "help";

const ROUTES: readonly TabRoute[] = ["home", "report", "my-reports", "help"];

export function routeFromHash(hash: string): TabRoute {
  const segment = hash.replace(/^#\/?/, "").split(/[/?]/, 1)[0] as TabRoute;
  return ROUTES.includes(segment) ? segment : "home";
}

/** The part after the tab, e.g. the report reference in `#/my-reports/R-2026-000123`. */
export function subPathFromHash(hash: string): string | null {
  const second = hash.replace(/^#\/?/, "").split("?", 1)[0]?.split("/")[1];
  if (!second) return null;
  try {
    return decodeURIComponent(second);
  } catch {
    return null;
  }
}

export function createRouter(onRoute: (route: TabRoute) => void): {
  navigate: (route: TabRoute) => void;
  destroy: () => void;
} {
  const readRoute = () => onRoute(routeFromHash(window.location.hash));
  window.addEventListener("hashchange", readRoute);
  if (!window.location.hash || (routeFromHash(window.location.hash) === "home" && window.location.hash !== "#/home")) {
    window.location.hash = "#/home";
  }
  readRoute();

  return {
    navigate(route) {
      const hash = `#/${route}`;
      if (window.location.hash === hash) onRoute(route);
      else window.location.hash = hash;
    },
    destroy() {
      window.removeEventListener("hashchange", readRoute);
    },
  };
}
