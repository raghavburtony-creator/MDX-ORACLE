import { t } from "../i18n";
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
  save: (description: string, locality: string | null) => Promise<void>;
  clear: () => Promise<void>;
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
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "report-form-title");

  const heading = document.createElement("div");
  const title = document.createElement("h2");
  title.id = "report-form-title";
  title.className = "section-title";
  title.textContent = t("report.formTitle");
  const intro = document.createElement("p");
  intro.className = "section-intro";
  intro.textContent = t("report.formIntro");
  const confirmed = document.createElement("p");
  confirmed.className = "supporting-text";
  confirmed.textContent = problemName;
  heading.append(title, intro, confirmed);

  const form = document.createElement("form");
  form.className = "stack";
  form.noValidate = true;

  const photoField = document.createElement("div");
  photoField.className = "stack";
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
  descriptionField.className = "stack";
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
  const descriptionHelp = document.createElement("p");
  descriptionHelp.id = "report-description-help";
  descriptionHelp.className = "supporting-text";
  descriptionHelp.textContent = t("report.descriptionHelp");
  descriptionField.append(descriptionLabel, description, descriptionHelp);

  const localityField = document.createElement("div");
  localityField.className = "stack";
  const localityLabel = document.createElement("label");
  localityLabel.htmlFor = "report-locality";
  localityLabel.textContent = t("report.localityLabel");
  const locality = document.createElement("input");
  locality.id = "report-locality";
  locality.name = "locality";
  locality.type = "text";
  locality.maxLength = 120;
  locality.autocomplete = "address-level2";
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
  const savedContent = document.createElement("div");
  savedContent.className = "safety-banner__content";
  const savedTitle = document.createElement("p");
  const savedStrong = document.createElement("strong");
  savedTitle.append(savedStrong);
  const savedBody = document.createElement("p");
  savedContent.append(savedTitle, savedBody);
  saved.append(savedContent);

  function showNotSent(offline: boolean): void {
    savedStrong.textContent = offline ? t("report.offlineNotSent") : t("report.submitError");
    savedBody.textContent = t("report.savedLocal");
    saved.hidden = false;
  }

  async function keepLocalCopy(): Promise<boolean> {
    if (!local) return false;
    try {
      await local.save(description.value.trim(), locality.value.trim() || null);
      return true;
    } catch {
      return false;
    }
  }

  const onOnline = () => {
    if (!section.isConnected) return window.removeEventListener("online", onOnline);
    if (saved.hidden) return;
    savedStrong.textContent = t("report.backOnline");
  };
  window.addEventListener("online", onOnline);

  const actions = document.createElement("div");
  actions.className = "stack";
  const submitButton = document.createElement("button");
  submitButton.type = "submit";
  submitButton.className = "button button--primary";
  submitButton.textContent = t("report.submit");
  const backButton = document.createElement("button");
  backButton.type = "button";
  backButton.className = "button button--secondary";
  backButton.textContent = t("report.backToResult");
  backButton.addEventListener("click", onBack);
  actions.append(submitButton, backButton);

  form.append(photoField, descriptionField, localityField, error, saved, actions);
  section.append(heading, form);

  const idempotencyKey = createSubmissionId();
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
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
      // Do not pretend to send: keep the words here and say plainly that nothing left the phone.
      if (await keepLocalCopy()) showNotSent(true);
      else {
        error.textContent = t("report.submitError");
        error.hidden = false;
      }
      return;
    }

    saved.hidden = true;
    submitButton.disabled = true;
    submitButton.textContent = t("report.sending");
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

      void local?.clear().catch(() => undefined);
      window.removeEventListener("online", onOnline);
      const success = document.createElement("div");
      success.className = "safety-banner safety-banner--info";
      success.setAttribute("role", "status");
      success.setAttribute("data-report-sent", "");
      const content = document.createElement("div");
      content.className = "safety-banner__content";
      const successTitle = document.createElement("h3");
      successTitle.className = "banner-title";
      successTitle.textContent = t("report.submitSuccess");
      const successBody = document.createElement("p");
      successBody.textContent = t("report.submitSuccessBody");
      const reference = document.createElement("p");
      reference.textContent = t("report.reference", { ref: reply.ref });
      content.append(successTitle, successBody, reference);
      success.append(content);

      const viewButton = document.createElement("button");
      viewButton.type = "button";
      viewButton.className = "button button--primary";
      viewButton.textContent = t("report.viewMyReports");
      viewButton.addEventListener("click", onViewMyReports);
      section.replaceChildren(heading, success, viewButton);
    } catch {
      if (await keepLocalCopy()) showNotSent(!navigator.onLine);
      else {
        error.textContent = t("report.submitError");
        error.hidden = false;
      }
      submitButton.disabled = false;
      submitButton.textContent = t("report.submit");
    }
  });

  return section;
}
