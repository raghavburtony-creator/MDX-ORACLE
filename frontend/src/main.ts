import "./styles/components.css";
import "./styles/app.css";
import { createApiClient } from "./api";
import { CROPS, photoSuggestions, problemsForCrop, typedSuggestions } from "./data";
import { escapeHtml } from "./html";
import { nextAfterNone, renderConfirmScreen, renderTapList } from "./screens/confirm";
import {
  renderCropScreen,
  renderPhotoScreen,
  renderProblemTypeScreen,
  renderTypingScreen,
} from "./screens/crop";
import type { CropId, ProblemRecord, Suggestion, SuggestionOrigin } from "./types";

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
  show(
    renderCropScreen((chosen) => {
      crop = chosen;
      showProblemType();
    }),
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
  const section = document.createElement("section");
  section.className = "screen stack";
  section.innerHTML = `
    <div class="state-card" role="status">
      <h2 class="state-title">Problem confirmed</h2>
      <p><strong>${escapeHtml(suggestion.name)}</strong></p>
      <p>The next screen will ask the three safety questions before the database checks treatments.</p>
    </div>
    <button type="button" class="button button--secondary" data-back>Choose again</button>
  `;
  // ASSUMPTION: issue #10 owns the three-tap screen, so this ticket stops at a typed handoff.
  section.dataset.confirmedProblemId = suggestion.problemId;
  section.querySelector("button")?.addEventListener("click", () =>
    lastOrigin === "photo" ? showPhoto() : showTyping(),
  );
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

showCrop();
