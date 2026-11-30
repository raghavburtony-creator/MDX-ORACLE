import "./styles/components.css";
import "./styles/app.css";
import { createApiClient } from "./api";
import { officerUrlFrom } from "./config";
import { CROPS, photoSuggestions, problemById, problemsForCrop, typedSuggestions } from "./data";
import { escapeHtml } from "./html";
import { canPromptInstall, initializePwa, isInstalled, promptInstall } from "./pwa";
import { nextAfterNone, renderConfirmScreen, renderTapList } from "./screens/confirm";
import {
  renderCropScreen,
  renderPhotoScreen,
  renderProblemTypeScreen,
  renderTypingScreen,
} from "./screens/crop";
import { renderOfflineScreen } from "./screens/offline";
import { renderTapsScreen, requestWithoutTaps, shouldSkipTaps } from "./screens/taps";
import type {
  CropId,
  ProblemRecord,
  RecommendReply,
  Suggestion,
  SuggestionOrigin,
  TapAnswers,
} from "./types";

const appElement = document.querySelector<HTMLElement>("#app");
if (!appElement) throw new Error("The app container is missing.");
const app: HTMLElement = appElement;

const api = createApiClient();
let crop: CropId | null = null;
let lastOrigin: SuggestionOrigin = "typing";

function show(content: HTMLElement): void {
  app.replaceChildren(content);
  app.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "instant" });
}

function showCrop(): void {
  const install = isInstalled()
    ? undefined
    : {
        canPrompt: canPromptInstall(),
        onInstall: () => void promptInstall(),
      };
  show(
    renderCropScreen((chosen) => {
      crop = chosen;
      showProblemType();
    }, install),
  );
}

function showProblemType(): void {
  if (!crop) return showCrop();
  const cropName = CROPS.find((item) => item.id === crop)?.name ?? crop;
  show(renderProblemTypeScreen(cropName, showPhoto, showTyping, showCrop));
}

function showPhoto(): void {
  show(renderPhotoScreen(analysePhoto, showTyping, showProblemType));
}

async function analysePhoto(file: File): Promise<void> {
  if (!crop) return showCrop();
  showLoading("Checking the photo");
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
  show(renderTypingScreen(searchSymptoms, showProblemType));
}

async function searchSymptoms(text: string): Promise<void> {
  if (!crop) return showCrop();
  showLoading("Looking for possible problems");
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
  show(
    renderConfirmScreen(suggestions, origin, {
      onChoose: showHandoff,
      onNone: () => (nextAfterNone(origin) === "typing" ? showTyping() : showTapList()),
      onNotSure: showContact,
      onRetryPhoto: showPhoto,
      onType: showTyping,
    }),
  );
}

function showTapList(): void {
  if (!crop) return showCrop();
  show(renderTapList(problemsForCrop(crop), showHandoffFromProblem, showContact, showTyping));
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
  if (!problem || shouldSkipTaps(problem)) {
    void requestAdviceOnly(problem ?? suggestion, suggestion.problemId);
    return;
  }
  showTaps(problem);
}

function showTaps(problem: ProblemRecord): void {
  show(
    renderTapsScreen(
      problem.name,
      (answers) => requestRecommendation(problem, answers),
      () => (lastOrigin === "photo" ? showPhoto() : showTyping()),
    ),
  );
}

async function requestRecommendation(problem: ProblemRecord, answers: TapAnswers): Promise<void> {
  showLoading("Checking suitable treatments");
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
  const responseNote = reply.mock
    ? "Demo treatment data is ready for the result screen."
    : `${reply.treatments.length} treatment option${reply.treatments.length === 1 ? "" : "s"} returned for the result screen.`;
  const section = document.createElement("section");
  section.className = "screen stack";
  section.innerHTML = `
    <div class="state-card" role="status">
      <h2 class="state-title">Advice ready</h2>
      <p><strong>${escapeHtml(problem.name)}</strong></p>
      <p>${escapeHtml(responseNote)}</p>
    </div>
    <button type="button" class="button button--secondary">Start again</button>
  `;
  section.querySelector("button")?.addEventListener("click", showCrop);
  show(section);
}

async function requestAdviceOnly(
  problem: { name: string; kind: string },
  problemId: string,
): Promise<void> {
  showLoading("Loading non-pesticide advice");
  try {
    // Non-sprayable problems cannot return treatment rows. The required A8 fields are neutral
    // placeholders used only so /api/recommend can return problems.non_chem_advice (Q-20).
    const reply = await api.recommend(requestWithoutTaps(problemId));
    showAdviceOnly(problem, reply);
  } catch (error) {
    showError(error, () => void requestAdviceOnly(problem, problemId));
  }
}

function showAdviceOnly(problem: { name: string; kind: string }, reply: RecommendReply): void {
  const healthy = problem.kind === "healthy";
  const fallback = healthy
    ? "No spray needed."
    : "No pesticide advice is available in this demo. Contact FAREI for non-chemical steps.";
  const message = reply.advice?.trim() || fallback;
  const section = document.createElement("section");
  section.className = "screen stack";
  section.innerHTML = `
    <div class="safety-banner safety-banner--info" role="status">
      <span class="safety-banner__icon" aria-hidden="true">i</span>
      <div class="safety-banner__content">
        <h2 class="banner-title">${escapeHtml(problem.name)}</h2>
        <p><strong>Advice only. No spray.</strong></p>
        <p>${escapeHtml(message)}</p>
        <p>The three treatment questions were skipped because there is no pesticide amount to calculate.</p>
      </div>
    </div>
    <button type="button" class="button button--secondary">Start again</button>
  `;
  section.querySelector("button")?.addEventListener("click", showCrop);
  show(section);
}

function showContact(): void {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.innerHTML = `
    <div class="safety-banner safety-banner--info" role="status">
      <span class="safety-banner__icon" aria-hidden="true">i</span>
      <div class="safety-banner__content">
        <h2 class="banner-title">Contact FAREI</h2>
        <p>Do not choose a pesticide from this result. Ask FAREI to identify the problem.</p>
      </div>
    </div>
    <button type="button" class="button button--secondary">Start again</button>
  `;
  section.querySelector("button")?.addEventListener("click", showCrop);
  show(section);
}

function showLoading(message: string): void {
  const section = document.createElement("section");
  section.className = "screen";
  section.setAttribute("aria-live", "polite");
  section.innerHTML = `<div class="state-card loading-row"><span class="spinner" aria-hidden="true"></span><div><h2 class="state-title">Loading</h2><p>${escapeHtml(message)}…</p></div></div>`;
  show(section);
}

function showError(error: unknown, retry: () => void): void {
  if (!navigator.onLine) {
    showOffline(retry);
    return;
  }
  const message = error instanceof Error ? error.message : "Please try again.";
  const section = document.createElement("section");
  section.className = "screen stack";
  section.innerHTML = `
    <div class="state-card state-card--error" role="alert"><h2 class="state-title">Something went wrong</h2><p>${escapeHtml(message)}</p></div>
    <button type="button" class="button button--primary">Try again</button>
  `;
  section.querySelector("button")?.addEventListener("click", retry);
  show(section);
}

function showOffline(retry: () => void): void {
  show(
    renderOfflineScreen(() => {
      if (navigator.onLine) retry();
      else window.location.reload();
    }),
  );
}

function configureOfficerLink(): void {
  const url = officerUrlFrom(import.meta.env.VITE_APEX_OFFICER_URL);
  if (!url) return;
  const footer = document.querySelector<HTMLElement>("[data-officer-footer]");
  const link = footer?.querySelector<HTMLAnchorElement>("[data-officer-link]");
  if (!footer || !link) return;
  link.href = url;
  footer.hidden = false;
}

initializePwa();
configureOfficerLink();
window.addEventListener("pwa-install-state", () => {
  if (isInstalled()) document.querySelector("[data-install-hint]")?.remove();
  // The event can arrive after beforeinstallprompt. Re-render only the crop
  // screen so its optional Install button reflects the newly available prompt.
  else if (document.querySelector("[data-crop-list]")) showCrop();
});
window.addEventListener("offline", () => showOffline(showCrop));

if (navigator.onLine) showCrop();
else showOffline(showCrop);
