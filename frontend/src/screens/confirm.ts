import { EXAMPLE_IMAGES } from "../example-images";
import { escapeHtml } from "../html";
import { t } from "../i18n";
import type { ProblemRecord, Suggestion, SuggestionOrigin } from "../types";

export function needsLowConfidenceWarning(suggestions: Suggestion[]): boolean {
  const score = suggestions[0]?.confidence;
  return score !== undefined && score < 0.75;
}

export function nextAfterNone(origin: SuggestionOrigin): "typing" | "tap_list" {
  return origin === "photo" ? "typing" : "tap_list";
}

export function renderConfirmScreen(
  suggestions: Suggestion[],
  origin: SuggestionOrigin,
  handlers: {
    onChoose: (suggestion: Suggestion) => void;
    onNone: () => void;
    onNotSure: () => void;
    onRetryPhoto: () => void;
    onType: () => void;
  },
  demo = false,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "confirm-title");
  section.innerHTML = `
    <div>
      <p class="step-label">${t("common.stepThree")}</p>
      <h2 id="confirm-title" class="section-title">${t("confirm.title")}</h2>
      <p class="section-intro">${t("confirm.intro")}</p>
    </div>
  `;

  if (demo) {
    const banner = document.createElement("div");
    banner.className = "safety-banner safety-banner--warning";
    banner.setAttribute("role", "note");
    banner.setAttribute("data-demo", "");
    banner.innerHTML = `
      <span class="safety-banner__icon" aria-hidden="true">!</span>
      <div class="safety-banner__content"><p><strong>Demo output. Not a verified diagnosis.</strong></p></div>
    `;
    section.append(banner);
  }

  if (needsLowConfidenceWarning(suggestions)) {
    const warning = document.createElement("div");
    warning.className = "safety-banner safety-banner--warning";
    warning.setAttribute("role", "alert");
    warning.innerHTML = `
      <span class="safety-banner__icon" aria-hidden="true">!</span>
      <div class="safety-banner__content">
        <p class="banner-title"><strong>${t("confirm.lowTitle")}</strong></p>
        <p>${t("confirm.lowBody")}</p>
      </div>
    `;
    const actions = document.createElement("div");
    actions.className = "cluster warning-actions";
    const retry = actionButton(t("confirm.retryPhoto"), "button button--secondary", handlers.onRetryPhoto);
    const type = actionButton(t("photo.describe"), "button button--secondary", handlers.onType);
    actions.append(retry, type);
    warning.querySelector(".safety-banner__content")?.append(actions);
    section.append(warning);
  }

  const list = document.createElement("div");
  list.className = "stack";
  list.setAttribute("aria-label", t("confirm.possibleProblems"));
  for (const suggestion of suggestions.slice(0, 3)) {
    list.append(renderSuggestion(suggestion, () => handlers.onChoose(suggestion)));
  }
  section.append(list);

  const none = actionButton(t("confirm.none"), "button button--secondary", handlers.onNone);
  const unsure = actionButton(t("confirm.notSure"), "button button--secondary", handlers.onNotSure);
  const actions = document.createElement("div");
  actions.className = "stack confirmation-actions";
  actions.append(none, unsure);
  section.append(actions);
  return section;
}

function renderSuggestion(suggestion: Suggestion, onChoose: () => void): HTMLElement {
  const article = document.createElement("article");
  article.className = "result-card suggestion-card";
  const image = EXAMPLE_IMAGES[suggestion.problemId];
  const score = suggestion.confidence === undefined ? "" : `<span class="confidence">${t("confirm.photoMatch", { score: Math.round(suggestion.confidence * 100) })}</span>`;
  const safeName = escapeHtml(suggestion.name);
  const safeDescription = escapeHtml(suggestion.description);
  article.innerHTML = `
    <div class="suggestion-card__media" data-media></div>
    <div class="stack suggestion-card__content">
      <div class="result-card__header"><h3 class="card-title">${safeName}</h3>${score}</div>
      <p>${safeDescription}</p>
      <button type="button" class="button button--primary">${t("confirm.choose")}</button>
    </div>
  `;
  const media = article.querySelector<HTMLElement>("[data-media]");
  if (media && image) {
    media.innerHTML = `
      <img src="${escapeHtml(image.url)}" alt="${t("confirm.exampleOf", { name: safeName })}" loading="lazy" referrerpolicy="no-referrer" />
      <small>${t("confirm.examplePhoto")}: <a href="${escapeHtml(image.page)}" target="_blank" rel="noreferrer">${escapeHtml(image.credit)}, ${escapeHtml(image.license)}</a></small>
    `;
    media.querySelector("img")?.addEventListener("error", (event) => {
      (event.currentTarget as HTMLImageElement).hidden = true;
      media?.classList.add("image-unavailable");
      const fallback = document.createElement("span");
      fallback.textContent = t("confirm.photoUnavailable");
      media?.prepend(fallback);
    });
  } else if (media) {
    media.className += " image-unavailable";
    media.textContent = t("confirm.noPhoto");
  }
  article.querySelector("button")?.addEventListener("click", onChoose);
  return article;
}

function actionButton(text: string, className: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = text;
  button.addEventListener("click", onClick);
  return button;
}

export function renderTapList(
  problems: ProblemRecord[],
  onChoose: (problem: ProblemRecord) => void,
  onNotSure: () => void,
  onBack: () => void,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "tap-list-title");
  section.innerHTML = `
    <button type="button" class="back-button" data-back>← ${t("common.back")}</button>
    <div>
      <h2 id="tap-list-title" class="section-title">${t("tapList.title")}</h2>
      <p class="section-intro">${t("tapList.intro")}</p>
    </div>
    <div class="choice-grid" data-list></div>
  `;
  const list = section.querySelector<HTMLElement>("[data-list]");
  for (const problem of problems) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-card";
    button.innerHTML = `<span class="choice-card__mark" aria-hidden="true">●</span><span><span class="choice-card__label">${escapeHtml(problem.name)}</span><span class="choice-card__detail">${escapeHtml(problem.description)}</span></span>`;
    button.addEventListener("click", () => onChoose(problem));
    list?.append(button);
  }
  section.append(actionButton(t("confirm.notSure"), "button button--secondary", onNotSure));
  section.querySelector<HTMLButtonElement>("[data-back]")?.addEventListener("click", onBack);
  return section;
}
