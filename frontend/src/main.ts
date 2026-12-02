import "./styles/components.css";
import "./styles/app.css";
import {
  createApiClient,
  createMyCropsClient,
  createMyFieldsClient,
  createReportsClient,
  fetchRegionalEnvironmentContext,
} from "./api";
import { createFarmerFetch } from "./farmer-session";
import { shrinkPhoto } from "./photo";
import { officerUrlFrom } from "./config";
import { renderBottomNav } from "./components/bottom-nav";
import { renderPageHeader } from "./components/page-header";
import { CROPS, photoSuggestions, problemById, problemsForCrop, typedSuggestions } from "./data";
import { escapeHtml } from "./html";
import { language, startupLanguage, t } from "./i18n";
import { canPromptInstall, initializePwa, isInstalled, promptInstall } from "./pwa";
import { renderAdviceScreen, needsAdviceLookup } from "./screens/advice";
import { nextAfterNone, renderConfirmScreen, renderProblemCheckScreen, renderTapList } from "./screens/confirm";
import {
  renderCropScreen,
  renderPhotoPreviewScreen,
  renderPhotoScreen,
  renderProblemTypeScreen,
  renderTypingScreen,
} from "./screens/crop";
import { renderHelpScreen } from "./screens/help";
import { renderHomeScreen } from "./screens/home";
import { renderMyCropsScreen } from "./screens/my-crops";
import { renderMyFieldsScreen } from "./screens/my-fields";
import { renderFieldDetailScreen } from "./screens/field-detail";
import { renderCheckProductScreen } from "./screens/check-product";
import { renderOfflineScreen } from "./screens/offline";
import { renderResultScreen } from "./screens/result";
import { renderTapsScreen, requestWithoutTaps, shouldSkipTaps } from "./screens/taps";
import { captureTyped, focusLanguageSelect, restoreTyped } from "./app/rerender";
import { createRequestGuard } from "./app/request-guard";
import { isDemoReply } from "./app/demo";
import { canReachSameOriginApi } from "./app/network";
import {
  createRouter,
  isMyCropsHash,
  isMyFieldsHash,
  subPathFromHash,
  type TabRoute,
} from "./app/router";
import { anyUpdate, markSeen } from "./app/seen-reports";
import { renderReportDetailScreen } from "./screens/report-detail";
import { renderReportListScreen } from "./screens/report-list";
import { renderReportScreen } from "./screens/report";
import { getFarmerKey } from "./storage/farmer-key";
import { createSubmissionId, deleteDraft, listDrafts, saveDraft, updateDraftState } from "./storage/drafts";
import type { DraftState, ReportDraft } from "./storage/drafts";
import type {
  CropId,
  DiagnosisState,
  ProblemRecord,
  RecommendReply,
  SaveScanRequest,
  Suggestion,
  SuggestionOrigin,
  TapAnswers,
} from "./types";

const appElement = document.querySelector<HTMLElement>("#app");
const headerElement = document.querySelector<HTMLElement>("#app-header");
const navElement = document.querySelector<HTMLElement>("#bottom-nav");
const officerFooter = document.querySelector<HTMLElement>("[data-officer-footer]");
const skipLink = document.querySelector<HTMLAnchorElement>(".skip-link");
if (!appElement || !headerElement || !navElement) throw new Error("The app shell is incomplete.");
// Typed constants keep the narrowing inside the function declarations below.
const app: HTMLElement = appElement;
const headerMount: HTMLElement = headerElement;
const navMount: HTMLElement = navElement;

const api = createApiClient();
// Farmer routes (#77, #78): the signed-in fetch adds the token. No mock rows (#80).
const farmerFetch = createFarmerFetch();
const reports = createReportsClient(farmerFetch);
const myCrops = createMyCropsClient(farmerFetch);
const myFields = createMyFieldsClient(farmerFetch);
let reportsBadge = false;
let crop: CropId | null = null;
let pendingCropSelection: CropId | null = null;
let lastOrigin: SuggestionOrigin = "typing";
let activeRoute: TabRoute = "home";
let currentRenderer: (() => HTMLElement) | null = null;
let router: ReturnType<typeof createRouter> | null = null;
const requests = createRequestGuard();
let offlineRetry: (() => void) | null = null;
let pendingScan: (Omit<SaveScanRequest, "crop" | "chosen_problem_id" | "water_nearby"> & {
  saved: boolean;
}) | null = null;
let reportAiCandidate: string | null = null;
let reportAiConfidence: number | null = null;
let draftAwaitingProblemConfirmation: ReportDraft | null = null;

function savePendingScan(chosenProblemId: string | null): void {
  if (!crop || !pendingScan || pendingScan.saved) return;
  pendingScan.saved = true;
  const request: SaveScanRequest = {
    crop,
    chosen_problem_id: chosenProblemId,
    model_name: pendingScan.model_name,
    photo_guess: pendingScan.photo_guess,
    photo_confidence: pendingScan.photo_confidence,
    // Q-08 saves at the farmer's choice, before the later water question is asked.
    water_nearby: null,
  };
  // Dashboard telemetry is best-effort and must never interrupt the farmer's flow.
  void api.saveScan(request).catch(() => undefined);
}

function show(renderer: () => HTMLElement, options: { keepPosition?: boolean } = {}): void {
  currentRenderer = renderer;
  offlineRetry = null;
  app.replaceChildren(renderer());
  if (options.keepPosition) return;
  app.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "instant" });
}

function rerenderForLanguage(): void {
  const before = captureTyped(app);
  const retry = offlineRetry;
  renderHeader();
  renderNavigation();
  renderOfficerLink();
  if (currentRenderer) {
    show(currentRenderer, { keepPosition: true });
    offlineRetry = retry;
    restoreTyped(app, before);
  }
  focusLanguageSelect(headerMount);
}

function renderHeader(): void {
  document.documentElement.lang = language();
  document.title = t("app.title");
  headerMount.replaceChildren(renderPageHeader());
  if (skipLink) skipLink.textContent = t("app.skip");
}

function renderNavigation(): void {
  navMount.replaceChildren(
    renderBottomNav(activeRoute, (route) => router?.navigate(route), { reportsBadge }),
  );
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
  show(() =>
    renderHomeScreen(() => router?.navigate("report"), {
      loadReports: () => reports.list(),
      onOpenReport: (ref) => {
        window.location.hash = `#/my-reports/${encodeURIComponent(ref)}`;
      },
      onAllReports: () => router?.navigate("my-reports"),
      onMyCrops: () => { window.location.hash = "#/my-crops"; },
      onMyFields: () => { window.location.hash = "#/my-fields"; },
      loadDrafts: async () => {
        const drafts = await listDrafts();
        return Promise.all(drafts.map(async (draft) => {
          // A page closed while sending cannot know whether the response arrived. Keep the draft
          // and let the same idempotency key safely resolve the outcome on the next explicit send.
          if (draft.state !== "Sending") return draft;
          return (await updateDraftState(draft.submission_id, "Needs attention"))
            ?? { ...draft, state: "Needs attention" as const };
        }));
      },
      onResumeDraft: resumeDraft,
    }),
  );
}

function resumeDraft(draft: ReportDraft): void {
  const restore = () => {
    if (window.location.hash !== "#/report") return;
    requests.invalidate();
    crop = draft.crop;
    const state: DraftState = navigator.onLine ? "Ready" : "Needs attention";
    const restored: ReportDraft = { ...draft, state };
    void updateDraftState(draft.submission_id, state).catch(() => undefined);

    const problem = draft.problem_id ? problemById(draft.problem_id) : undefined;
    if (problem && problem.cropId === draft.crop) {
      showReportSubmission(problem, () => router?.navigate("home"), restored);
      return;
    }

    // Part 1 drafts did not retain the confirmed problem; keep their text and require a fresh check.
    draftAwaitingProblemConfirmation = restored;
    showProblemType();
  };

  // Keep the browser route and selected tab aligned with the resumed screen. The router's
  // hashchange handler renders its default Report step first; this callback then restores the draft.
  if (router && window.location.hash !== "#/report") {
    window.addEventListener("hashchange", restore, { once: true });
    router.navigate("report");
    return;
  }
  router?.navigate("report");
  restore();
}

function setReportsBadge(next: boolean): void {
  if (next === reportsBadge) return;
  reportsBadge = next;
  renderNavigation();
}

// A failed check just shows no dot: the badge is a hint, never an error.
let badgeChecks = 0;
function refreshReportsBadge(): void {
  const mine = ++badgeChecks; // an older reply must not overwrite a newer one
  void reports.list().then(
    (reply) => {
      if (mine === badgeChecks) setReportsBadge(anyUpdate(reply.reports));
    },
    () => undefined,
  );
}

function showMyReports(): void {
  const ref = subPathFromHash(window.location.hash);
  if (ref) return showReport(ref);
  show(() =>
    renderReportListScreen({
      load: () => reports.list(),
      onOpen: (opened) => {
        window.location.hash = `#/my-reports/${encodeURIComponent(opened)}`;
      },
      onLoaded: (rows) => setReportsBadge(anyUpdate(rows)),
    }),
  );
}

function showReport(ref: string): void {
  show(() =>
    renderReportDetailScreen({
      load: () => reports.detail(ref),
      send: (body) => reports.reply(ref, body),
      onBack: () => router?.navigate("my-reports"),
      // May run after the farmer has left the screen: it then only marks the report as seen.
      onOpened: (opened, lastUpdate) => {
        markSeen(opened, lastUpdate);
        refreshReportsBadge();
      },
    }),
  );
}

function showHelp(): void {
  show(() => renderHelpScreen(() => router?.navigate("report")));
}

function showMyCrops(): void {
  show(() => renderMyCropsScreen({
    load: () => myCrops.list(),
    loadFarms: () => myCrops.farms(),
    create: (request) => myCrops.create(request),
    addNote: (profileId, noteText) => myCrops.addNote(profileId, noteText),
    onBack: () => router?.navigate("home"),
    onStartReport: (cropId) => startReportForCrop(cropId),
  }));
}

function showMyFields(): void {
  const child = subPathFromHash(window.location.hash);
  if (child !== null) {
    const fieldId = Number(child);
    if (Number.isSafeInteger(fieldId) && fieldId > 0) {
      show(() => renderFieldDetailScreen(fieldId, {
        loadField: (id) => myFields.field(id),
        loadHistory: (id) => myFields.history(id),
        loadFarm: (id) => myFields.farm(id),
        onBack: () => { window.location.hash = "#/my-fields"; },
      }));
      return;
    }
  }
  show(() => renderMyFieldsScreen({
    loadFarms: () => myFields.farms(),
    loadRegionalContext: () => fetchRegionalEnvironmentContext(),
    loadFields: (farmId) => myFields.fields(farmId),
    createFarm: (request) => myFields.createFarm(request),
    createField: (farmId, request) => myFields.createField(farmId, request),
    onOpenField: (fieldId) => { window.location.hash = `#/my-fields/${fieldId}`; },
    onBack: () => router?.navigate("home"),
  }));
}

function startReportForCrop(cropId: CropId): void {
  pendingCropSelection = cropId;
  router?.navigate("report");
}

function showCrop(): void {
  draftAwaitingProblemConfirmation = null;
  pendingScan = null;
  reportAiCandidate = null;
  reportAiConfidence = null;
  requests.invalidate();
  const selectedCrop = pendingCropSelection;
  if (!canReachSameOriginApi(navigator.onLine, window.location.hostname)) {
    return showOffline(() => {
      pendingCropSelection = selectedCrop;
      showCrop();
    });
  }
  pendingCropSelection = null;
  if (selectedCrop) {
    crop = selectedCrop;
    return showProblemType();
  }
  crop = null;
  const install = isInstalled()
    ? undefined
    : {
        canPrompt: canPromptInstall(),
        onInstall: () => void promptInstall(),
      };
  show(() =>
    renderCropScreen((chosen) => {
      crop = chosen;
      showProblemType();
    }, install, showCheckProduct),
  );
}

function showCheckProduct(): void {
  requests.invalidate();
  if (activeRoute !== "report") {
    activeRoute = "report";
    renderNavigation();
  }
  if (!canReachSameOriginApi(navigator.onLine, window.location.hostname)) return showOffline(showCheckProduct);
  show(() => renderCheckProductScreen((query) => api.checkProduct(query), showCrop));
}

function showProblemType(): void {
  if (!crop) return showCrop();
  const cropName = CROPS.find((item) => item.id === crop)?.name ?? crop;
  show(() => renderProblemTypeScreen(cropName, showPhoto, showTyping, showCrop));
}

function showPhoto(): void {
  pendingScan = null;
  reportAiCandidate = null;
  reportAiConfidence = null;
  show(() => renderPhotoScreen(showPhotoPreview, showTyping, showProblemType));
}

function showPhotoPreview(file: File): void {
  // Re-rendering for a language change keeps the same file, so the farmer does not lose it.
  show(() => renderPhotoPreviewScreen(file, (chosen) => void analysePhoto(chosen), showPhoto));
}

async function analysePhoto(file: File): Promise<void> {
  if (!crop) return showCrop();
  const ticket = requests.begin();
  showLoading("loading.photo");
  try {
    const upload = await shrinkPhoto(file);
    const reply = await api.diagnose(upload, crop);
    if (!requests.isCurrent(ticket)) return;
    pendingScan = {
      model_name: reply.model_name ?? null,
      photo_guess: reply.suggestions[0]?.problem_id ?? null,
      photo_confidence: reply.suggestions[0]?.confidence ?? null,
      saved: false,
    };
    const suggestions = photoSuggestions(reply.suggestions);
    if (reply.state === "UNSUPPORTED") {
      showConfirmation(suggestions, "photo", isDemoReply(reply), reply.state);
      return;
    }
    if (suggestions.length === 0) return showTyping();
    showConfirmation(suggestions, "photo", isDemoReply(reply), reply.state);
  } catch (error) {
    if (requests.isCurrent(ticket)) showError(error, showPhoto);
  }
}

function showTyping(): void {
  show(() => renderTypingScreen(searchSymptoms, showProblemType));
}

async function searchSymptoms(text: string): Promise<void> {
  if (!crop) return showCrop();
  const ticket = requests.begin();
  showLoading("loading.symptoms");
  try {
    const reply = await api.symptoms(crop, text);
    if (!requests.isCurrent(ticket)) return;
    if (reply.fallback === "tap_list" || reply.matches.length === 0) return showTapList();
    showConfirmation(typedSuggestions(reply.matches), "typing", isDemoReply(reply));
  } catch (error) {
    if (requests.isCurrent(ticket)) showError(error, showTyping);
  }
}

function showConfirmation(
  suggestions: Suggestion[],
  origin: SuggestionOrigin,
  demo = false,
  diagnosisState?: DiagnosisState,
): void {
  lastOrigin = origin;
  show(() => renderConfirmScreen(suggestions, origin, {
    // Step 4 asks again before treatment; the scan is saved only at that final answer (Q-08).
    onChoose: (suggestion) => showProblemCheck(suggestion, () => showConfirmation(suggestions, origin, demo, diagnosisState)),
    onNone: () => {
      savePendingScan(null);
      return nextAfterNone(origin) === "typing" ? showTyping() : showTapList();
    },
    onNotSure: () => {
      savePendingScan(null);
      showContact();
    },
    onRetryPhoto: showPhoto,
    onType: showTyping,
  }, demo, diagnosisState));
}

function showProblemCheck(suggestion: Suggestion, onBack: () => void): void {
  show(() => renderProblemCheckScreen(suggestion, {
    onYes: () => {
      savePendingScan(suggestion.problemId);
      showHandoff(suggestion);
    },
    onBack,
    onNotSure: () => {
      savePendingScan(null);
      showContact();
    },
  }));
}

function showTapList(): void {
  if (!crop) return showCrop();
  show(() => renderTapList(
    problemsForCrop(crop as CropId),
    (problem) => {
      savePendingScan(problem.id);
      showHandoffFromProblem(problem);
    },
    () => {
      savePendingScan(null);
      showContact();
    },
    showTyping,
  ));
}

function showHandoffFromProblem(problem: ProblemRecord): void {
  reportAiCandidate = null;
  reportAiConfidence = null;
  showHandoff({
    problemId: problem.id,
    name: problem.name,
    description: problem.description,
    kind: problem.kind,
  });
}

function showHandoff(suggestion: Suggestion): void {
  reportAiCandidate = lastOrigin === "photo" ? pendingScan?.photo_guess ?? null : null;
  reportAiConfidence = reportAiCandidate ? pendingScan?.photo_confidence ?? null : null;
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
  const ticket = requests.begin();
  showLoading("loading.treatments");
  try {
    const reply = await api.recommend({ problem_id: problem.id, ...answers });
    if (!requests.isCurrent(ticket)) return;
    showResult(problem, reply, answers);
  } catch (error) {
    if (requests.isCurrent(ticket)) showError(error, () => showTaps(problem));
  }
}

function showResult(problem: ProblemRecord, reply: RecommendReply, answers: TapAnswers): void {
  show(() => renderResultScreen(
    problem, reply, answers, showCrop,
    () => continueReportSubmission(problem, () => showResult(problem, reply, answers)),
  ));
}

function continueReportSubmission(problem: ProblemRecord, onBack: () => void): void {
  const recovered = draftAwaitingProblemConfirmation;
  draftAwaitingProblemConfirmation = null;
  showReportSubmission(problem, onBack, recovered ?? undefined);
}

function showReportSubmission(problem: ProblemRecord, onBack: () => void, recovered?: ReportDraft): void {
  if (!crop) return showCrop();
  const reportCrop = crop;
  // Keep one stable ID across reloads and retries; the draft stores text only, never the photo.
  const draftId = recovered?.submission_id ?? createSubmissionId();
  const createdAt = recovered?.created_at ?? new Date().toISOString();
  const local = {
    submissionId: draftId,
    save: async (description: string, locality: string | null, state: DraftState) => {
      await saveDraft({
        submission_id: draftId,
        crop: reportCrop,
        problem_id: problem.id,
        description,
        locality_choice: locality,
        step_reached: "report",
        created_at: createdAt,
        state,
      });
    },
    setState: async (state: DraftState) => { await updateDraftState(draftId, state); },
    clear: () => deleteDraft(draftId),
  };
  show(() => renderReportScreen(
    problem.name,
    (form) => reports.submit({
      crop: reportCrop,
      problem_id: problem.id,
      description: form.description,
      farmer_confirmed: true,
      photo: form.photo,
      ai_candidate: reportAiCandidate,
      ai_confidence: reportAiConfidence,
      locality: form.locality,
      location_precision: form.locality ? "LOCALITY" : "UNKNOWN",
      idempotency_key: form.idempotency_key,
    }),
    onBack,
    () => router?.navigate("my-reports"),
    local,
    recovered ? {
      description: recovered.description,
      locality_choice: recovered.locality_choice,
      state: recovered.state,
    } : undefined,
  ));
}

async function requestAdviceOnly(problem: ProblemRecord): Promise<void> {
  const ticket = requests.begin();
  showLoading("loading.advice");
  try {
    // Virus advice is authoritative FAREI text from problems.non_chem_advice (Q-20).
    // Neutral required fields are sent only for this lookup, never to calculate a treatment.
    const reply = await api.recommend(requestWithoutTaps(problem.id));
    if (requests.isCurrent(ticket)) showAdviceOnly(problem, reply.advice);
  } catch {
    if (requests.isCurrent(ticket)) showAdviceOnly(problem, null);
  }
}

function showAdviceOnly(problem: ProblemRecord, databaseAdvice: string | null = null): void {
  show(() => renderAdviceScreen(
    problem, databaseAdvice, showCrop,
    problem.kind === "healthy"
      ? undefined
      : () => continueReportSubmission(problem, () => showAdviceOnly(problem, databaseAdvice)),
  ));
}

function showContact(): void {
  draftAwaitingProblemConfirmation = null;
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
  if (!canReachSameOriginApi(navigator.onLine, window.location.hostname)) {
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
  const onRetry = () => {
    if (canReachSameOriginApi(navigator.onLine, window.location.hostname)) retry();
    else window.location.reload();
  };
  show(() => renderOfflineScreen(onRetry));
  offlineRetry = retry;
}

function onRouteChange(route: TabRoute): void {
  requests.invalidate();
  activeRoute = route;
  if (route !== "report") {
    draftAwaitingProblemConfirmation = null;
    pendingCropSelection = null;
  }
  renderNavigation();
  if (route === "home" && isMyFieldsHash(window.location.hash)) {
    showMyFields();
    refreshReportsBadge();
    return;
  }
  if (route === "home" && isMyCropsHash(window.location.hash)) {
    showMyCrops();
    refreshReportsBadge();
    return;
  }
  if (route === "home") showHome();
  else if (route === "report") showCrop();
  else if (route === "my-reports") showMyReports();
  else showHelp();
  if (route !== "my-reports") refreshReportsBadge();
}

// D-36 and D-43: a saved French choice resets to English at startup; Kreol is kept.
startupLanguage();
renderHeader();
renderOfficerLink();
initializePwa();
// The farmer key is made on first open (#77). A phone that can't store it can still use the
// rest of the app, and a farmer request tries again and reports the failure.
void getFarmerKey().catch(() => undefined);
router = createRouter(onRouteChange);

window.addEventListener("language-change", () => {
  rerenderForLanguage();
});

window.addEventListener("pwa-install-state", () => {
  if (isInstalled()) document.querySelector("[data-install-hint]")?.remove();
  else if (activeRoute === "report" && document.querySelector("[data-crop-list]")) showCrop();
});

window.addEventListener("offline", () => {
  // A local Uvicorn server is still reachable over loopback without Wi-Fi.
  if (canReachSameOriginApi(false, window.location.hostname)) {
    if (activeRoute === "home") showHome();
    return;
  }
  if (activeRoute === "report") showOffline(showCrop);
  else if (activeRoute === "home") showHome();
});
window.addEventListener("online", () => {
  // Only the offline screen is replaced; a screen mid-flow is left alone.
  if (offlineRetry) offlineRetry();
});
