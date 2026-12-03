import { t } from "../i18n";

export const DASHBOARD_URL = "https://gda7e0d2c9925f8-cropdbscratch.adb.uk-london-1.oraclecloudapps.com/ords/r/analytics_ro/pesticide-residue-results111/home";

/** Link card to the public APEX residue dashboard. Cross-origin, so the service worker never caches it. */
export function renderDashboardCard(): HTMLElement {
  const section = document.createElement("section");
  section.className = "home-context-card home-dashboard stack";
  const heading = document.createElement("h3");
  heading.className = "section-title home-section__title";
  heading.textContent = t("dashboard.title");
  const body = document.createElement("p");
  body.textContent = t("dashboard.body");
  const link = document.createElement("a");
  link.className = "button button--secondary";
  link.href = DASHBOARD_URL;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = t("dashboard.open");
  const offline = document.createElement("p");
  offline.className = "supporting-text";
  offline.setAttribute("role", "status");
  offline.textContent = t("dashboard.needsConnection");
  const sync = () => {
    const off = navigator.onLine === false;
    offline.hidden = !off;
    if (off) { link.setAttribute("aria-disabled", "true"); link.style.opacity = "0.5"; link.style.pointerEvents = "none"; link.tabIndex = -1; }
    else { link.removeAttribute("aria-disabled"); link.style.opacity = ""; link.style.pointerEvents = ""; link.removeAttribute("tabindex"); }
  };
  const onChange = () => { if (!section.isConnected) { window.removeEventListener("online", onChange); window.removeEventListener("offline", onChange); return; } sync(); };
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  sync();
  section.append(heading, body, link, offline);
  return section;
}
