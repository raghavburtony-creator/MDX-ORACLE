import { renderEmptyState } from "../components/empty-state";
import { renderNetworkStatus } from "../components/network-status";
import { renderWeatherCard } from "../components/weather-card";
import { t } from "../i18n";

export function renderHomeScreen(onReport: () => void): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack home-screen";
  section.setAttribute("aria-labelledby", "home-title");
  section.append(renderNetworkStatus());
  const intro = document.createElement("div");
  intro.className = "stack home-intro";
  intro.innerHTML = `
    <div>
      <h2 id="home-title" class="section-title">${t("home.title")}</h2>
      <p class="section-intro">${t("home.intro")}</p>
    </div>
    <button type="button" class="button button--primary home-report-action">${t("home.reportAction")}</button>
  `;
  intro.querySelector("button")?.addEventListener("click", onReport);
  section.append(intro);

  const latest = document.createElement("section");
  latest.className = "home-section stack";
  const latestHeading = document.createElement("h3");
  latestHeading.className = "section-title home-section__title";
  latestHeading.textContent = t("home.latestReport");
  latest.append(latestHeading);
  latest.append(renderEmptyState({
    title: t("home.noReports"),
    description: t("home.noReportsMessage"),
  }));
  section.append(latest);

  const context = document.createElement("div");
  context.className = "home-context-grid";
  context.append(renderWeatherCard());
  const notices = document.createElement("section");
  notices.className = "home-context-card";
  const noticesHeading = document.createElement("h3");
  noticesHeading.textContent = t("home.notices");
  const noticesMessage = document.createElement("p");
  noticesMessage.textContent = t("home.noticesPlaceholder");
  notices.append(noticesHeading, noticesMessage);
  context.append(notices);
  section.append(context);
  return section;
}
