import { EXAMPLE_IMAGES } from "../example-images";
import { escapeHtml } from "../html";
import { t } from "../i18n";
import { stepProgressHtml } from "../components/step-progress";
import type { DiagnosisState, ProblemRecord, Suggestion, SuggestionOrigin } from "../types";

export function needsLowConfidenceWarning(suggestions: Suggestion[]): boolean {
  const score = suggestions[0]?.confidence;
  return score !== undefined && score < 0.75;
}

export type ConfidenceLevel = "high" | "medium" | "low";

/**
 * Confidence in words (#186). ASSUMPTION: "high" starts at the same 0.75 used for the low-confidence
 * warning; "medium" from 0.5. The words only describe the photo match, never the treatment.
 */
export function confidenceLevel(score: number): ConfidenceLevel {
  if (score >= 0.75) return "high";
  if (score >= 0.5) return "medium";
  return "low";
}

const CONFIDENCE_KEYS = {
  high: "confirm.matchHigh",
  medium: "confirm.matchMedium",
  low: "confirm.matchLow",
} as const;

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
  diagnosisState?: DiagnosisState,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "confirm-title");

  const isUnsupported = diagnosisState === "UNSUPPORTED";
  const isUncertain = diagnosisState === "LOW_CONFIDENCE" || diagnosisState === "AMBIGUOUS";
  const heading = diagnosisState === "SUPPORTED"
    ? t("confirm.possibleTitle")
    : isUncertain
      ? t("confirm.lowTitle")
      : isUnsupported
        ? t("confirm.unsupportedTitle")
        : t("confirm.title");
  const intro = diagnosisState === "SUPPORTED"
    ? t("confirm.possibleIntro")
    : t("confirm.intro");

  const headingBlock = document.createElement("div");
  const step = document.createElement("div");
  step.innerHTML = stepProgressHtml(3);
  const title = document.createElement("h2");
  title.id = "confirm-title";
  title.className = "section-title";
  title.textContent = heading;
  const description = document.createElement("p");
  description.className = "section-intro";
  description.textContent = isUnsupported ? t("confirm.unsupportedBody") : intro;
  if (isUnsupported) description.setAttribute("role", "alert");
  headingBlock.append(step, title, description);
  section.append(headingBlock);

  if (demo) {
    const banner = document.createElement("div");
    banner.className = "safety-banner safety-banner--warning";
    banner.setAttribute("role", "note");
    banner.setAttribute("data-demo", "");
    const icon = document.createElement("span");
    icon.className = "safety-banner__icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "!";
    const content = document.createElement("div");
    content.className = "safety-banner__content";
    const text = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = t("confirm.demo");
    text.append(strong);
    content.append(text);
    banner.append(icon, content);
    section.append(banner);
  }

  if (isUnsupported) {
    const actions = document.createElement("div");
    actions.className = "stack";
    actions.append(
      actionButton(t("photo.describe"), "button button--primary", handlers.onType),
      actionButton(t("confirm.retryPhoto"), "button button--secondary", handlers.onRetryPhoto),
    );
    section.append(actions);
    return section;
  }

  const needsWarning = isUncertain || (!diagnosisState && needsLowConfidenceWarning(suggestions));
  if (needsWarning) {
    const warning = document.createElement("div");
    warning.className = "safety-banner safety-banner--warning";
    warning.setAttribute("role", "alert");
    const icon = document.createElement("span");
    icon.className = "safety-banner__icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "!";
    const content = document.createElement("div");
    content.className = "safety-banner__content";
    const title = document.createElement("p");
    title.className = "banner-title";
    const strong = document.createElement("strong");
    strong.textContent = t("confirm.lowTitle");
    title.append(strong);
    const message = document.createElement("p");
    message.textContent = diagnosisState === "AMBIGUOUS"
      ? t("confirm.ambiguousBody")
      : t("confirm.lowBody");
    content.append(title, message);
    warning.append(icon, content);
    if (origin === "photo") {
      const actions = document.createElement("div");
      actions.className = "cluster warning-actions";
      actions.append(
        actionButton(t("confirm.retryPhoto"), "button button--secondary", handlers.onRetryPhoto),
        actionButton(t("photo.describe"), "button button--secondary", handlers.onType),
      );
      content.append(actions);
    }
    section.append(warning);
  }

  const list = document.createElement("div");
  list.className = "stack suggestion-list";
  list.setAttribute("aria-label", t("confirm.possibleProblems"));
  for (const suggestion of suggestions.slice(0, 3)) {
    list.append(renderSuggestion(suggestion, () => handlers.onChoose(suggestion)));
  }
  section.append(list);

  const actions = document.createElement("div");
  actions.className = "stack confirmation-actions";
  actions.append(
    actionButton(t("confirm.none"), "button button--secondary", handlers.onNone),
    actionButton(t("confirm.notSure"), "button button--secondary", handlers.onNotSure),
  );
  section.append(actions);
  return section;
}

function renderSuggestion(suggestion: Suggestion, onChoose?: () => void): HTMLElement {
  const article = document.createElement("article");
  article.className = "result-card suggestion-card";
  const image = EXAMPLE_IMAGES[suggestion.problemId];
  const level = suggestion.confidence === undefined ? null : confidenceLevel(suggestion.confidence);
  const score = suggestion.confidence === undefined || level === null
    ? ""
    : `<span class="confidence confidence--${level}" data-confidence="${level}"><span class="confidence__words">${t(CONFIDENCE_KEYS[level])}</span><span class="confidence__score">${t("confirm.photoMatch", { score: Math.round(suggestion.confidence * 100) })}</span></span>`;
  const safeName = escapeHtml(suggestion.name);
  const safeDescription = escapeHtml(suggestion.description);
  article.innerHTML = `
    <div class="suggestion-card__media" data-media></div>
    <div class="stack suggestion-card__content">
      <div class="result-card__header"><h3 class="card-title">${safeName}</h3>${score}</div>
      <p>${safeDescription}</p>
      ${onChoose ? `<button type="button" class="button button--primary suggestion-card__choose">${t("confirm.choose")}</button>` : ""}
    </div>
  `;
  const media = article.querySelector<HTMLElement>("[data-media]");
  if (media && image) {
    media.innerHTML = `
      <img src="${escapeHtml(image.url)}" alt="${t("confirm.exampleOf", { name: safeName })}" loading="lazy" referrerpolicy="no-referrer" />
      ${image.showCredit === false ? "" : `<small class="suggestion-card__credit">${t("confirm.examplePhoto")}: <a href="${escapeHtml(image.page)}" target="_blank" rel="noreferrer">${escapeHtml(image.credit)}, ${escapeHtml(image.license)}</a></small>`}
    `;
    media.querySelector("img")?.addEventListener("error", (event) => {
      (event.currentTarget as HTMLImageElement).hidden = true;
      media?.classList.add("image-unavailable");
      const fallback = document.createElement("span");
      fallback.textContent = t("confirm.photoUnavailable");
      media?.prepend(fallback);
    });
  } else if (media) {
    media.className += " suggestion-card__media--empty";
    media.textContent = t("confirm.noPhoto");
  }
  if (onChoose) article.querySelector("button")?.addEventListener("click", onChoose);
  return article;
}

/**
 * Step 4 (brief section 6): the farmer confirms the chosen problem before any treatment is
 * looked up. "Yes" is the only way forward to the treatment questions; "I'm not sure" never
 * leads to a pesticide.
 */
export function renderProblemCheckScreen(
  suggestion: Suggestion,
  handlers: { onYes: () => void; onBack: () => void; onNotSure: () => void },
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "problem-check-title");
  const heading = document.createElement("div");
  heading.innerHTML = `${stepProgressHtml(4)}<h2 id="problem-check-title" class="section-title">${t("problemCheck.title")}</h2><p class="section-intro">${t("problemCheck.intro")}</p>`;
  const card = renderSuggestion(suggestion);
  card.classList.add("suggestion-card--check");
  section.append(heading, card);
  const actions = document.createElement("div");
  actions.className = "stack confirmation-actions problem-check-actions";
  const yes = actionButton(t("problemCheck.yes"), "button button--primary", handlers.onYes);
  yes.setAttribute("data-yes", "");
  const back = actionButton(t("problemCheck.back"), "button button--secondary", handlers.onBack);
  back.setAttribute("data-other", "");
  const notSure = actionButton(t("problemCheck.notSure"), "button button--tonal", handlers.onNotSure);
  notSure.setAttribute("data-not-sure", "");
  notSure.setAttribute("aria-describedby", "problem-check-not-sure");
  const help = document.createElement("p");
  help.id = "problem-check-not-sure";
  help.className = "supporting-text";
  help.textContent = t("problemCheck.notSureHelp");
  actions.append(yes, back, notSure, help);
  section.append(actions);
  return section;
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
    button.className = "choice-card tap-list-card";
    button.innerHTML = `<span class="choice-card__mark" aria-hidden="true"></span><span><span class="choice-card__label">${escapeHtml(problem.name)}</span><span class="choice-card__detail">${escapeHtml(problem.description)}</span></span>`;
    button.addEventListener("click", () => onChoose(problem));
    list?.append(button);
  }
  section.append(actionButton(t("confirm.notSure"), "button button--secondary", onNotSure));
  section.querySelector<HTMLButtonElement>("[data-back]")?.addEventListener("click", onBack);
  return section;
}
