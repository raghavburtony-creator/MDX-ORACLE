import "./styles/components.css";
import "./styles/app.css";
import { createApiClient } from "./api";
import { officerUrlFrom } from "./config";
import { renderBottomNav } from "./components/bottom-nav";
import { renderEmptyState } from "./components/empty-state";
import { renderPageHeader } from "./components/page-header";
import { CROPS, photoSuggestions, problemById, problemsForCrop, typedSuggestions } from "./data";
import { escapeHtml } from "./html";
import { language, t } from "./i18n";
import { canPromptInstall, initializePwa, isInstalled, promptInstall } from "./pwa";
import { recommendationReadyMessage, renderAdviceScreen, needsAdviceLookup } from "./screens/advice";
import { nextAfterNone, renderConfirmScreen, renderTapList } from "./screens/confirm";
import { renderCropScreen, renderPhotoScreen, renderProblemTypeScreen, renderTypingScreen } from "./screens/crop";
import { renderHomeScreen } from "./screens/home";
import { renderOfflineScreen } from "./screens/offline";
import { renderTapsScreen, requestWithoutTaps, shouldSkipTaps } from "./screens/taps";
import { createRouter, type TabRoute } from "./app/router";
import type {
  CropId,
  ProblemRecord,
  RecommendReply,
  Suggestion,
  SuggestionOrigin,
  TapAnswers,
} from "./types";

const app = document.querySelector<HTMLElement>("#app");
const headerMount = document.querySelector<HTMLElement>("#app-header");
const navMount = document.querySelector<HTMLElement>("#bottom-nav");
const officerFooter = document.querySelector<HTMLElement>("[data-officer-footer]");
const skipLink = document.querySelector<HTMLAnchorElement>(".skip-link");
if (!app || !headerMount || !navMount) throw new Error("The app shell is incomplete.");

const api = createApiClient();
let crop: CropId | null = null;
let lastOrigin: SuggestionOrigin = "typing";
let activeRoute: TabRoute = "home";
let currentRenderer: (() => HTMLElement) | null = null;
let router: ReturnType<typeof createRouter> | null = null;

function show(renderer: () => HTMLElement): void {
  currentRenderer = renderer;
  app.replaceChildren(renderer());
  app.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "instant" });
}

function renderHeader(): void {
  document.documentElement.lang = language();
  document.title = t("app.title");
  headerMount.replaceChildren(renderPageHeader());
  if (skipLink) skipLink.textContent = t("app.skip");
}

function renderNavigation(): void {
  navMount.replaceChildren(renderBottomNav(activeRoute, (route) => router?.navigate(route)));
}

function renderOfficerLink(): void {
  if (!officerFooter) return;
  const url = officerUrlFrom(import.meta.env.VITE_APEX_OFFICER_URL);
  const link = officerFooter.querySelector<HTMLAnchorElement>("[data-officer-link]");
  if (!url || !link) {
    officerFooter.hidden = true;
    return;
  }
  link.href = url;
  link.textContent = t("footer.officer");
  officerFooter.hidden = false;
}

function showHome(): void {
  show(() => renderHomeScreen(() => router?.navigate("report")));
}

function showMyReports(): void {
  show(() => {
    const section = document.createElement("section");
    section.className = "screen stack";
    section.setAttribute("aria-labelledby", "my-reports-title");
    const heading = document.createElement("h2");
    heading.id = "my-reports-title";
    heading.className = "section-title";
    heading.textContent = t("myReports.title");
    section.append(heading, renderEmptyState({
      title: t("myReports.title"),
      description: t("myReports.placeholder"),
    }));
    return section;
  });
}

function showHelp(): void {
  show(() => {
    const section = document.createElement("section");
    section.className = "screen stack";
    section.setAttribute("aria-labelledby", "help-title");
    const heading = document.createElement("h2");
    heading.id = "help-title";
    heading.className = "section-title";
    heading.textContent = t("help.title");
    section.append(heading, renderEmptyState({
      title: t("help.title"),
      description: t("help.placeholder"),
    }));
    return section;
  });
}

function showCrop(): void {
  if (!navigator.onLine) return showOffline(showCrop);
  const install = isInstalled()
    ? undefined
    : {
        canPrompt: canPromptInstall(),
        onInstall: () => void promptInstall(),
      };
  show(() => renderCropScreen((chosen) => {
    crop = chosen;
    showProblemType();
  }, install));
}

function showProblemType(): void {
  if (!crop) return showCrop();
  const cropName = CROPS.find((item) => item.id === crop)?.name ?? crop;
  show(() => renderProblemTypeScreen(cropName, showPhoto, showTyping, showCrop));
}

function showPhoto(): void {
  show(() => renderPhotoScreen(analysePhoto, showTyping, showProblemType));
}

async function analysePhoto(file: File): Promise<void> {
  if (!crop) return showCrop();
  showLoading("loading.photo");
  try {
    const reply = await api.diagnose(file, crop);
    const suggestions = photoSuggestions(reply.suggestions);
    if (suggestions.length === 0) return showTyping();
    showConfirmation(suggestions, "photo");
  } catch (error) {
    showError(error, showPhoto);
  }
}

function showTyping(): void {
  show(() => renderTypingScreen(searchSymptoms, showProblemType));
}

async function searchSymptoms(text: string): Promise<void> {
  if (!crop) return showCrop();
  showLoading("loading.symptoms");
  try {
    const reply = await api.symptoms(crop, text);
    if (reply.fallback === "tap_list" || reply.matches.length === 0) return showTapList();
    showConfirmation(typedSuggestions(reply.matches), "typing");
  } catch (error) {
    showError(error, showTyping);
  }
}

function showConfirmation(suggestions: Suggestion[], origin: SuggestionOrigin): void {
  lastOrigin = origin;
  show(() => renderConfirmScreen(suggestions, origin, {
    onChoose: showHandoff,
    onNone: () => (nextAfterNone(origin) === "typing" ? showTyping() : showTapList()),
    onNotSure: showContact,
    onRetryPhoto: showPhoto,
    onType: showTyping,
  }));
}

function showTapList(): void {
  if (!crop) return showCrop();
  show(() => renderTapList(problemsForCrop(crop as CropId), showHandoffFromProblem, showContact, showTyping));
}

function showHandoffFromProblem(problem: ProblemRecord): void {
  showHandoff({
    problemId: problem.id,
    name: problem.name,
    description: problem.description,
    kind: problem.kind,
  });
}

function showHandoff(suggestion: Suggestion): void {
  const problem = problemById(suggestion.problemId);
  if (!problem) {
    showContact();
    return;
  }
  if (shouldSkipTaps(problem)) {
    if (needsAdviceLookup(problem)) void requestAdviceOnly(problem);
    else showAdviceOnly(problem);
    return;
  }
  showTaps(problem);
}

function showTaps(problem: ProblemRecord): void {
  show(() => renderTapsScreen(
    problem.name,
    (answers) => requestRecommendation(problem, answers),
    () => (lastOrigin === "photo" ? showPhoto() : showTyping()),
  ));
}

async function requestRecommendation(problem: ProblemRecord, answers: TapAnswers): Promise<void> {
  showLoading("loading.treatments");
  try {
    const reply = await api.recommend({ problem_id: problem.id, ...answers });
    showRecommendationReady(problem, reply);
  } catch (error) {
    showError(error, () => showTaps(problem));
  }
}

function showRecommendationReady(problem: ProblemRecord, reply: RecommendReply): void {
  // ASSUMPTION: issue #11 will replace this acknowledgement with the full result screen.
  // Until then, use only response metadata and do not invent or partially render treatment facts.
  const responseNote = recommendationReadyMessage(reply);
  show(() => {
    const section = document.createElement("section");
    section.className = "screen stack";
    section.innerHTML = `
      <div class="state-card" role="status">
        <h2 class="state-title">${t("advice.ready")}</h2>
        <p><strong>${escapeHtml(problem.name)}</strong></p>
        <p>${escapeHtml(responseNote)}</p>
      </div>
      <button type="button" class="button button--secondary">${t("common.startAgain")}</button>
    `;
    section.querySelector("button")?.addEventListener("click", showCrop);
    return section;
  });
}

async function requestAdviceOnly(problem: ProblemRecord): Promise<void> {
  showLoading("loading.advice");
  try {
    // Virus advice is authoritative FAREI text from problems.non_chem_advice (Q-20).
    // Neutral required fields are sent only for this lookup, never to calculate a treatment.
    const reply = await api.recommend(requestWithoutTaps(problem.id));
    showAdviceOnly(problem, reply.advice);
  } catch {
    showAdviceOnly(problem, null);
  }
}

function showAdviceOnly(problem: ProblemRecord, databaseAdvice: string | null = null): void {
  show(() => renderAdviceScreen(problem, databaseAdvice, showCrop));
}

function showContact(): void {
  show(() => {
    const section = document.createElement("section");
    section.className = "screen stack";
    section.innerHTML = `
      <div class="safety-banner safety-banner--info" role="status">
        <span class="safety-banner__icon" aria-hidden="true">i</span>
        <div class="safety-banner__content">
          <h2 class="banner-title">${t("contact.title")}</h2>
          <p>${t("contact.body")}</p>
        </div>
      </div>
      <button type="button" class="button button--secondary">${t("common.startAgain")}</button>
    `;
    section.querySelector("button")?.addEventListener("click", showCrop);
    return section;
  });
}

function showLoading(messageKey: "loading.photo" | "loading.symptoms" | "loading.treatments" | "loading.advice"): void {
  show(() => {
    const section = document.createElement("section");
    section.className = "screen";
    section.setAttribute("aria-live", "polite");
    section.innerHTML = `<div class="state-card loading-row"><span class="spinner" aria-hidden="true"></span><div><h2 class="state-title">${t("loading.title")}</h2><p>${t(messageKey)}…</p></div></div>`;
    return section;
  });
}

function showError(error: unknown, retry: () => void): void {
  if (!navigator.onLine) {
    showOffline(retry);
    return;
  }
  const message = error instanceof Error ? error.message : t("error.generic");
  show(() => {
    const section = document.createElement("section");
    section.className = "screen stack";
    section.innerHTML = `
      <div class="state-card state-card--error" role="alert"><h2 class="state-title">${t("error.title")}</h2><p>${escapeHtml(message)}</p></div>
      <button type="button" class="button button--primary">${t("common.tryAgain")}</button>
    `;
    section.querySelector("button")?.addEventListener("click", retry);
    return section;
  });
}

function showOffline(retry: () => void): void {
  show(() => renderOfflineScreen(() => {
    if (navigator.onLine) retry();
    else window.location.reload();
  }));
}

function onRouteChange(route: TabRoute): void {
  activeRoute = route;
  renderNavigation();
  if (route === "home") showHome();
  else if (route === "report") showCrop();
  else if (route === "my-reports") showMyReports();
  else showHelp();
}

renderHeader();
renderOfficerLink();
initializePwa();
router = createRouter(onRouteChange);

window.addEventListener("language-change", () => {
  renderHeader();
  renderNavigation();
  renderOfficerLink();
  if (currentRenderer) show(currentRenderer);
});

window.addEventListener("pwa-install-state", () => {
  if (isInstalled()) document.querySelector("[data-install-hint]")?.remove();
  else if (activeRoute === "report" && document.querySelector("[data-crop-list]")) showCrop();
});

window.addEventListener("offline", () => {
  if (activeRoute === "report") showOffline(showCrop);
  else if (activeRoute === "home") showHome();
});
window.addEventListener("online", () => {
  if (activeRoute === "report") showCrop();
  else if (currentRenderer) show(currentRenderer);
});
