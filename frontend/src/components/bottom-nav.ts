import { t } from "../i18n";
import type { TabRoute } from "../app/router";

const TABS: ReadonlyArray<{ route: TabRoute; key: "nav.home" | "nav.report" | "nav.myReports" | "nav.help"; icon: string }> = [
  { route: "home", key: "nav.home", icon: "⌂" },
  { route: "report", key: "nav.report", icon: "+" },
  { route: "my-reports", key: "nav.myReports", icon: "▤" },
  { route: "help", key: "nav.help", icon: "?" },
];

export interface BottomNavOptions {
  /** A dot on My Reports: a report changed since the farmer last opened it (#80). */
  reportsBadge?: boolean;
}

export function renderBottomNav(
  activeRoute: TabRoute,
  onNavigate: (route: TabRoute) => void,
  options: BottomNavOptions = {},
): HTMLElement {
  const nav = document.createElement("nav");
  nav.className = "bottom-nav";
  nav.setAttribute("aria-label", t("nav.label"));
  nav.innerHTML = TABS.map(({ route, key, icon }) => {
    const active = route === activeRoute;
    return `
      <a class="bottom-nav__item${active ? " is-active" : ""}" href="#/${route}" data-route="${route}" ${active ? 'aria-current="page"' : ""}>
        <span class="bottom-nav__icon" aria-hidden="true">${icon}</span>
        <span class="bottom-nav__label">${t(key)}</span>
        ${route === "my-reports" && options.reportsBadge ? `<span class="bottom-nav__dot" aria-hidden="true"></span><span class="visually-hidden">${t("myReports.updateBadge")}</span>` : ""}
      </a>
    `;
  }).join("");
  nav.addEventListener("click", (event) => {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>("a[data-route]");
    const route = link?.dataset.route;
    if (route && TABS.some((tab) => tab.route === route)) {
      event.preventDefault();
      onNavigate(route as TabRoute);
    }
  });
  return nav;
}
