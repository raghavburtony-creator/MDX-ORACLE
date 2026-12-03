import { t } from "../i18n";
import type { TabRoute } from "../app/router";
import { ICONS, type IconName } from "./icons";

const TABS: ReadonlyArray<{ route: TabRoute; key: "nav.home" | "nav.report" | "nav.myReports" | "nav.help"; icon: IconName }> = [
  { route: "home", key: "nav.home", icon: "home" },
  { route: "report", key: "nav.report", icon: "report" },
  { route: "my-reports", key: "nav.myReports", icon: "reports" },
  { route: "help", key: "nav.help", icon: "help" },
];

export interface BottomNavOptions {
  /** A dot on My Reports: a report changed since the farmer last opened it (#80). */
  reportsBadge?: boolean;
}

/**
 * M3 navigation bar (#185): an icon inside an active-indicator pill with an always-visible label.
 * The current tab carries aria-current="page"; the update dot always has words beside it.
 */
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
    const badge = route === "my-reports" && options.reportsBadge;
    return `
      <a class="bottom-nav__item${active ? " is-active" : ""}" href="#/${route}" data-route="${route}" ${active ? 'aria-current="page"' : ""}>
        <span class="bottom-nav__indicator" aria-hidden="true">${ICONS[icon]}${badge ? '<span class="bottom-nav__dot"></span>' : ""}</span>
        <span class="bottom-nav__label">${t(key)}</span>
        ${badge ? `<span class="visually-hidden">${t("myReports.updateBadge")}</span>` : ""}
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
