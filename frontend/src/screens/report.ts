import { ApiError } from "../api";
import { t } from "../i18n";
import type { DraftState } from "../storage/drafts";
import type { ReportSubmissionReply } from "../types";

export interface ReportFormValues {
  description: string;
  photo: File;
  locality: string | null;
  idempotency_key: string;
}

export type SubmitFarmerReport = (values: ReportFormValues) => Promise<ReportSubmissionReply>;

/**
 * Keeps the farmer's words on this phone while a report is not sent (brief section 10).
 * Only text is kept: the photo never goes into local storage (storage/drafts.ts).
 */
export interface LocalReportCopy {
  /** The same ID is persisted in IndexedDB and sent as the server Idempotency-Key. */
  submissionId?: string;
  save: (description: string, locality: string | null, state: DraftState) => Promise<void>;
  setState?: (state: DraftState) => Promise<unknown>;
  clear: () => Promise<void>;
}

export interface RestoredReportCopy {
  description: string;
  locality_choice: string | null;
  state: DraftState;
}

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function createSubmissionId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function renderReportScreen(
  problemName: string,
  submit: SubmitFarmerReport,
  onBack: () => void,
  onViewMyReports: () => void,
  local?: LocalReportCopy,
  restored?: RestoredReportCopy,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack report-screen";
  section.setAttribute("aria-labelledby", "report-form-title");

  const heading = document.createElement("div");
  heading.className = "report-form__heading";
  const title = document.createElement("h2");
  title.id = "report-form-title";
  title.className = "section-title";
  title.textContent = t("report.formTitle");
  const intro = document.createElement("p");
  intro.className = "section-intro";
  intro.textContent = t("report.formIntro");
  const confirmed = document.createElement("p");
  confirmed.className = "report-form__problem";
  confirmed.textContent = problemName;
  heading.append(title, intro, confirmed);

  const form = document.createElement("form");
  form.className = "stack report-form";
  form.noValidate = true;

  const photoField = document.createElement("div");
  photoField.className = "stack report-field report-field--photo";
  const photoLabel = document.createElement("label");
  photoLabel.htmlFor = "report-photo";
  photoLabel.textContent = t("report.photoLabel");
  const photoInput = document.createElement("input");
  photoInput.id = "report-photo";
  photoInput.name = "photo";
  photoInput.type = "file";
  photoInput.accept = "image/jpeg,image/png,image/webp";
  photoInput.required = true;
  photoInput.setAttribute("aria-describedby", "report-photo-help");
  const photoHelp = document.createElement("p");
  photoHelp.id = "report-photo-help";
  photoHelp.className = "supporting-text";
  photoHelp.textContent = t("report.photoHelp");
  photoField.append(photoLabel, photoInput, photoHelp);

  const descriptionField = document.createElement("div");
  descriptionField.className = "stack report-field";
  const descriptionLabel = document.createElement("label");
  descriptionLabel.htmlFor = "report-description";
  descriptionLabel.textContent = t("report.descriptionLabel");
  const description = document.createElement("textarea");
  description.id = "report-description";
  description.name = "description";
  description.required = true;
  description.maxLength = 1000;
  description.rows = 4;
  description.setAttribute("aria-describedby", "report-description-help");
  description.value = restored?.description ?? "";
  const descriptionHelp = document.createElement("p");
  descriptionHelp.id = "report-description-help";
  descriptionHelp.className = "supporting-text";
  descriptionHelp.textContent = t("report.descriptionHelp");
  descriptionField.append(descriptionLabel, description, descriptionHelp);

  const localityField = document.createElement("div");
  localityField.className = "stack report-field";
  const localityLabel = document.createElement("label");
  localityLabel.htmlFor = "report-locality";
  localityLabel.textContent = t("report.localityLabel");
  const locality = document.createElement("input");
  locality.id = "report-locality";
  locality.name = "locality";
  locality.type = "text";
  locality.maxLength = 120;
  locality.autocomplete = "address-level2";
  locality.value = restored?.locality_choice ?? "";
  locality.setAttribute("aria-describedby", "report-locality-help");
  const localityHelp = document.createElement("p");
  localityHelp.id = "report-locality-help";
  localityHelp.className = "supporting-text";
  localityHelp.textContent = t("report.localityHelp");
  localityField.append(localityLabel, locality, localityHelp);

  const error = document.createElement("p");
  error.className = "state-card state-card--error";
  error.setAttribute("role", "alert");
  error.hidden = true;

  // "Saved on this device" is a different state from "Sent": it never says the server has it.
  const saved = document.createElement("div");
  saved.className = "safety-banner safety-banner--warning";
  saved.setAttribute("role", "status");
  saved.setAttribute("data-saved-local", "");
  saved.hidden = true;
  const savedIcon = document.createElement("span");
  savedIcon.className = "safety-banner__icon";
  savedIcon.setAttribute("aria-hidden", "true");
  savedIcon.textContent = "!";
  const savedContent = document.createElement("div");
  savedContent.className = "safety-banner__content";
  const savedTitle = document.createElement("p");
  const savedStrong = document.createElement("strong");
  savedTitle.append(savedStrong);
  const savedBody = document.createElement("p");
  savedContent.append(savedTitle, savedBody);
  saved.append(savedIcon, savedContent);

  function showNotSent(offline: boolean): void {
    savedStrong.textContent = offline ? t("report.offlineNotSent") : t("report.submitError");
    savedBody.textContent = t("report.savedLocal");
    saved.hidden = false;
  }

  function showLocalSaved(state: DraftState): void {
    savedStrong.textContent = t("report.localSaved");
    let body = t("report.savedLocal");
    if (state === "Draft") body = t("report.localDraft");
    else if (state === "Ready") body = t("report.localReady");
    savedBody.textContent = body;
    saved.hidden = false;
  }

  function showLocalSaveError(): void {
    savedStrong.textContent = t("report.localSaveError");
    savedBody.textContent = t("report.savedLocal");
    saved.hidden = false;
  }

  let saveQueue: Promise<void> = Promise.resolve();
  let hasLocalDraft = Boolean(restored);
  let sending = false;

  async function keepLocalCopy(state: DraftState): Promise<boolean> {
    if (!local) return false;
    const descriptionText = description.value.trim();
    const localityText = locality.value.trim() || null;
    // Serialise keystroke saves so an older, slower write cannot overwrite newer text or state.
    const operation = saveQueue.catch(() => undefined).then(() =>
      local.save(descriptionText, localityText, state),
    );
    saveQueue = operation;
    try {
      await operation;
      hasLocalDraft = true;
      return true;
    } catch {
      return false;
    }
  }

  function scheduleAutosave(): void {
    if (!local || sending || (!description.value.trim() && !locality.value.trim() && !hasLocalDraft)) return;
    const state: DraftState = navigator.onLine ? "Ready" : "Draft";
    void keepLocalCopy(state).then((savedOk) => {
      if (!section.isConnected || sending) return;
      if (savedOk) showLocalSaved(state);
      else showLocalSaveError();
    });
  }

  // Persist text and locality as they are edited. The photo is deliberately not persisted.
  description.addEventListener("input", scheduleAutosave);
  locality.addEventListener("input", scheduleAutosave);
  if (restored) showLocalSaved(restored.state);

  const onOnline = () => {
    if (!section.isConnected) return removeNetworkListeners();
    if (!local || !hasLocalDraft || sending) return;
    void keepLocalCopy("Ready").then((savedOk) => {
      if (!section.isConnected || sending) return;
      if (!savedOk) return showLocalSaveError();
      savedStrong.textContent = t("report.backOnline");
      savedBody.textContent = t("report.savedLocal");
      saved.hidden = false;
    });
  };
  const onOffline = () => {
    if (!section.isConnected) return removeNetworkListeners();
    if (!local || !hasLocalDraft || sending) return;
    void keepLocalCopy("Draft").then((savedOk) => {
      if (!section.isConnected || sending) return;
      if (savedOk) showNotSent(true);
      else showLocalSaveError();
    });
  };
  function removeNetworkListeners(): void {
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
  }
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);

  const actions = document.createElement("div");
  actions.className = "stack report-actions";
  const submitButton = document.createElement("button");
  submitButton.type = "submit";
  submitButton.className = "button button--primary";
  submitButton.setAttribute("data-report-send", "");
  submitButton.textContent = t("report.submit");
  const backButton = document.createElement("button");
  backButton.type = "button";
  backButton.className = "button button--secondary";
  backButton.textContent = t("report.backToResult");
  backButton.addEventListener("click", onBack);
  actions.append(submitButton, backButton);

  form.append(photoField, descriptionField, localityField, error, saved, actions);
  section.append(heading, form);

  const idempotencyKey = local?.submissionId ?? createSubmissionId();
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending) return;
    error.hidden = true;
    const photo = photoInput.files?.[0];
    const descriptionText = description.value.trim();
    if (!photo || !PHOTO_TYPES.has(photo.type) || photo.size > MAX_PHOTO_BYTES) {
      error.textContent = t("report.photoError");
      error.hidden = false;
      photoInput.focus();
      return;
    }
    if (!descriptionText) {
      error.textContent = t("report.descriptionRequired");
      error.hidden = false;
      description.focus();
      return;
    }

    if (!navigator.onLine) {
      // Offline is a local save only. The report is never sent automatically on reconnect.
      if (await keepLocalCopy("Draft")) showNotSent(true);
      else {
        error.textContent = t("report.localSaveError");
        error.hidden = false;
      }
      return;
    }

    sending = true;
    saved.hidden = true;
    submitButton.disabled = true;
    submitButton.textContent = t("report.sending");
    photoInput.disabled = true;
    description.disabled = true;
    locality.disabled = true;

    // Do not send unless the latest text and stable id are safely persisted first.
    if (local && !(await keepLocalCopy("Sending"))) {
      sending = false;
      submitButton.disabled = false;
      submitButton.textContent = t("report.submit");
      photoInput.disabled = false;
      description.disabled = false;
      locality.disabled = false;
      showLocalSaveError();
      return;
    }

    try {
      const reply = await submit({
        description: descriptionText,
        photo,
        locality: locality.value.trim() || null,
        idempotency_key: idempotencyKey,
      });
      if (!reply || typeof reply.ref !== "string" || !reply.ref.trim()) {
        throw new Error("The server did not confirm a report reference.");
      }

      // Remove the local copy only after the server has confirmed the report reference.
      try {
        await local?.clear();
      } catch {
        // Retain the same idempotency key if cleanup fails; a retry cannot duplicate the report.
        try { await local?.setState?.("Needs attention"); } catch { /* Server confirmation stands. */ }
      }
      removeNetworkListeners();
      const success = document.createElement("div");
      success.className = "safety-banner safety-banner--info report-success";
      success.setAttribute("role", "status");
      success.setAttribute("data-report-sent", "");
      const successIcon = document.createElement("span");
      successIcon.className = "safety-banner__icon";
      successIcon.setAttribute("aria-hidden", "true");
      successIcon.textContent = "✓";
      const content = document.createElement("div");
      content.className = "safety-banner__content";
      const successTitle = document.createElement("h3");
      successTitle.className = "banner-title";
      successTitle.textContent = t("report.submitSuccess");
      const successBody = document.createElement("p");
      successBody.textContent = t("report.submitSuccessBody");
      const reference = document.createElement("p");
      reference.className = "report-success__reference";
      reference.textContent = t("report.reference", { ref: reply.ref });
      content.append(successTitle, successBody, reference);
      success.append(successIcon, content);

      const viewButton = document.createElement("button");
      viewButton.type = "button";
      viewButton.className = "button button--primary";
      viewButton.textContent = t("report.viewMyReports");
      viewButton.addEventListener("click", onViewMyReports);
      section.replaceChildren(heading, success, viewButton);
    } catch (caught) {
      const validationMessage = caught instanceof ApiError && caught.status === 422
        ? caught.message
        : null;
      const savedOk = local ? await keepLocalCopy("Needs attention") : false;
      if (savedOk) showNotSent(!navigator.onLine);
      else if (local) showLocalSaveError();
      if (validationMessage) {
        // ApiError.message is the server's fixed validation detail; render it as text, never HTML.
        error.textContent = validationMessage;
        error.hidden = false;
      } else if (!savedOk) {
        error.textContent = t("report.submitError");
        error.hidden = false;
      }
      sending = false;
      submitButton.disabled = false;
      submitButton.textContent = t("report.submit");
      photoInput.disabled = false;
      description.disabled = false;
      locality.disabled = false;
    }
  });

  return section;
}
