export type TabRoute = "home" | "report" | "my-reports" | "help";

const ROUTES: readonly TabRoute[] = ["home", "report", "my-reports", "help"];

/** Home child screens are nested routes, not additional bottom-navigation tabs. */
export function isMyCropsHash(hash: string): boolean {
  return hash === "#/my-crops" || hash.startsWith("#/my-crops?");
}

export function isMyFieldsHash(hash: string): boolean {
  return hash === "#/my-fields" || hash.startsWith("#/my-fields/") || hash.startsWith("#/my-fields?");
}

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
  if (!window.location.hash || (routeFromHash(window.location.hash) === "home" && window.location.hash !== "#/home" && !isMyCropsHash(window.location.hash) && !isMyFieldsHash(window.location.hash))) {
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
