import type { MessageKey } from "../i18n/en";
import { escapeHtml } from "../html";
import { t } from "../i18n";
import type { ProblemRecord, RecommendRequest, TapAnswers } from "../types";

type DaysToHarvest = RecommendRequest["days_to_harvest"];
type WaterNearby = RecommendRequest["water_nearby"];

// The labels change with the language (D-43); the values sent are always the lower ends.
const DAYS_CHOICES: ReadonlyArray<{ label: MessageKey; value: DaysToHarvest }> = [
  { label: "taps.daysToday", value: 0 },
  { label: "taps.days1to2", value: 1 },
  { label: "taps.days3to6", value: 3 },
  { label: "taps.days7to13", value: 7 },
  { label: "taps.days14plus", value: 14 },
];

const WATER_CHOICES: ReadonlyArray<{ key: "taps.yes" | "taps.no" | "taps.notSure"; value: WaterNearby }> = [
  { key: "taps.yes", value: "yes" },
  { key: "taps.no", value: "no" },
  { key: "taps.notSure", value: "not_sure" },
];

export function parseOtherTank(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const litres = Number(trimmed);
  return Number.isInteger(litres) && litres >= 1 && litres <= 50 ? litres : null;
}

export function shouldSkipTaps(problem: Pick<ProblemRecord, "sprayable">): boolean {
  return !problem.sprayable;
}

export function requestWithoutTaps(problemId: string): RecommendRequest {
  return {
    problem_id: problemId,
    tank_litres: 16,
    days_to_harvest: 0,
    water_nearby: "not_sure",
  };
}

export function renderTapsScreen(
  problemName: string,
  onSubmit: (answers: TapAnswers) => void,
  onBack: () => void,
): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "taps-title");
  section.innerHTML = `
    <button type="button" class="back-button" data-back>← ${t("common.back")}</button>
    <div>
      <p class="supporting-text" data-problem-name>${escapeHtml(problemName)}</p>
      <h2 id="taps-title" class="section-title">${t("taps.title")}</h2>
      <p class="section-intro">${t("taps.intro")}</p>
    </div>
    <form class="stack taps-form" data-form novalidate>
      <fieldset class="question-group">
        <legend>${t("taps.tankQuestion")}</legend>
        <div class="choice-grid choice-grid--compact choice-segmented" data-tank-choices>
          <button type="button" class="choice-card choice-chip" data-tank="16" aria-pressed="false"><span class="choice-card__mark" aria-hidden="true"></span><span class="choice-card__label">${t("taps.tank16")}</span></button>
          <button type="button" class="choice-card choice-chip" data-tank="20" aria-pressed="false"><span class="choice-card__mark" aria-hidden="true"></span><span class="choice-card__label">${t("taps.tank20")}</span></button>
          <button type="button" class="choice-card choice-chip" data-tank="other" aria-pressed="false"><span class="choice-card__mark" aria-hidden="true"></span><span class="choice-card__label">${t("taps.tankOther")}</span></button>
        </div>
        <div class="other-tank motion-reveal" data-other-field hidden>
          <label class="field-label" for="other-tank">${t("taps.tankLitres")}</label>
          <input id="other-tank" name="other-tank" type="text" inputmode="numeric" autocomplete="off" aria-describedby="other-tank-help other-tank-error" />
          <p id="other-tank-help" class="supporting-text">${t("taps.tankHelp")}</p>
          <p id="other-tank-error" class="field-error" role="alert" hidden>${t("taps.tankError")}</p>
        </div>
      </fieldset>

      <fieldset class="question-group">
        <legend>${t("taps.daysQuestion")}</legend>
        <p class="supporting-text">${t("taps.daysHelp")}</p>
        <div class="choice-grid choice-grid--compact choice-chips" data-days-choices></div>
      </fieldset>

      <fieldset class="question-group">
        <legend>${t("taps.waterQuestion")}</legend>
        <p class="supporting-text">${t("taps.waterHelp")}</p>
        <div class="choice-grid choice-grid--compact choice-segmented" data-water-choices></div>
      </fieldset>

      <div class="primary-action-area">
        <button class="button button--primary" type="submit" disabled>${t("taps.submit")}</button>
      </div>
    </form>
  `;

  let tankLitres: number | null = null;
  let tankChoice: "16" | "20" | "other" | null = null;
  let daysToHarvest: DaysToHarvest | null = null;
  let waterNearby: WaterNearby | null = null;

  const form = section.querySelector<HTMLFormElement>("[data-form]");
  const submit = form?.querySelector<HTMLButtonElement>('button[type="submit"]');
  const otherField = section.querySelector<HTMLElement>("[data-other-field]");
  const otherInput = section.querySelector<HTMLInputElement>("#other-tank");
  const otherError = section.querySelector<HTMLElement>("#other-tank-error");

  const updateSubmit = () => {
    if (submit) submit.disabled = tankLitres === null || daysToHarvest === null || waterNearby === null;
  };

  const selectButton = (container: Element, selected: HTMLButtonElement) => {
    for (const button of container.querySelectorAll<HTMLButtonElement>("button")) {
      const isSelected = button === selected;
      button.setAttribute("aria-pressed", String(isSelected));
      const mark = button.querySelector<HTMLElement>(".choice-card__mark");
      if (mark) mark.textContent = isSelected ? "✓" : "";
    }
  };

  const validateOther = () => {
    if (tankChoice !== "other" || !otherInput || !otherError) return;
    tankLitres = parseOtherTank(otherInput.value);
    const invalid = otherInput.value.length > 0 && tankLitres === null;
    otherInput.setAttribute("aria-invalid", String(invalid));
    otherError.hidden = !invalid;
    updateSubmit();
  };

  const tankChoices = section.querySelector<HTMLElement>("[data-tank-choices]");
  tankChoices?.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-tank]");
    if (!button) return;
    selectButton(tankChoices, button);
    tankChoice = button.dataset.tank as "16" | "20" | "other";
    const isOther = tankChoice === "other";
    if (otherField) otherField.hidden = !isOther;
    tankLitres = isOther ? parseOtherTank(otherInput?.value ?? "") : Number(tankChoice);
    if (isOther) otherInput?.focus();
    if (!isOther && otherInput && otherError) {
      otherInput.setAttribute("aria-invalid", "false");
      otherError.hidden = true;
    }
    updateSubmit();
  });
  otherInput?.addEventListener("input", validateOther);

  const daysContainer = section.querySelector<HTMLElement>("[data-days-choices]");
  for (const choice of DAYS_CHOICES) {
    const button = choiceButton(t(choice.label), `days-${choice.value}`);
    button.addEventListener("click", () => {
      if (daysContainer) selectButton(daysContainer, button);
      daysToHarvest = choice.value;
      updateSubmit();
    });
    daysContainer?.append(button);
  }

  const waterContainer = section.querySelector<HTMLElement>("[data-water-choices]");
  for (const choice of WATER_CHOICES) {
    const button = choiceButton(t(choice.key), `water-${choice.value}`);
    button.addEventListener("click", () => {
      if (waterContainer) selectButton(waterContainer, button);
      waterNearby = choice.value;
      updateSubmit();
    });
    waterContainer?.append(button);
  }

  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (tankChoice === "other") validateOther();
    if (tankLitres === null || daysToHarvest === null || waterNearby === null) return;
    onSubmit({
      tank_litres: tankLitres,
      days_to_harvest: daysToHarvest,
      water_nearby: waterNearby,
    });
  });
  section.querySelector<HTMLButtonElement>("[data-back]")?.addEventListener("click", onBack);
  return section;
}

function choiceButton(label: string, testId: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "choice-card choice-chip";
  button.dataset.choice = testId;
  button.setAttribute("aria-pressed", "false");
  button.innerHTML = `<span class="choice-card__mark" aria-hidden="true"></span><span class="choice-card__label">${escapeHtml(label)}</span>`;
  return button;
}
