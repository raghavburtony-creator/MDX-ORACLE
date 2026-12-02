import { t } from "../i18n";
import type { FarmRecord, FieldRecord, RegionalEnvironmentContext } from "../types";
import { renderRegionalContextCard } from "../components/regional-context-card";

export interface MyFieldsOptions {
  loadFarms: () => Promise<FarmRecord[]>;
  loadFields: (farmId: number) => Promise<FieldRecord[]>;
  createFarm: (request: { name: string; locality?: string | null }) => Promise<FarmRecord>;
  createField: (farmId: number, request: { name: string; locality?: string | null; location_precision: "LOCALITY" | "UNKNOWN" }) => Promise<FieldRecord>;
  onOpenField: (fieldId: number) => void;
  onBack: () => void;
  loadRegionalContext?: () => Promise<RegionalEnvironmentContext>;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function dateLabel(value: string | null | undefined): string {
  if (!value) return t("myFields.dateUnavailable");
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? t("myFields.dateUnavailable")
    : date.toLocaleDateString(undefined, { dateStyle: "medium" });
}

function labelledInput(id: string, labelText: string, required = false): { label: HTMLLabelElement; input: HTMLInputElement } {
  const label = el("label", "field-label", labelText);
  const input = el("input");
  input.id = id;
  input.name = id;
  input.type = "text";
  input.maxLength = 120;
  input.required = required;
  input.autocomplete = "off";
  label.htmlFor = id;
  return { label, input };
}

function farmCard(farm: FarmRecord, fields: FieldRecord[], options: MyFieldsOptions, refresh: () => void): HTMLElement {
  const card = el("article", "home-context-card my-fields-farm");
  card.setAttribute("aria-labelledby", `my-fields-farm-${farm.farm_id}`);
  const heading = el("h3", "section-title home-section__title", farm.name);
  heading.id = `my-fields-farm-${farm.farm_id}`;
  card.append(heading);
  if (farm.locality) card.append(el("p", "supporting-text", farm.locality));
  const list = el("div", "stack my-fields-list");
  if (!fields.length) list.append(el("p", "supporting-text", t("myFields.noFields")));
  for (const field of fields) {
    const item = el("article", "my-fields-field");
    const title = el("h4", "", field.name);
    item.append(title);
    if (field.locality) item.append(el("p", "supporting-text", field.locality));
    const open = el("button", "button button--secondary", t("myFields.openField"));
    open.type = "button";
    open.addEventListener("click", () => options.onOpenField(field.field_id));
    item.append(open);
    list.append(item);
  }
  card.append(list);

  const add = el("details", "my-fields-add-field");
  const summary = el("summary", "", t("myFields.addField"));
  const form = el("form", "stack");
  const name = labelledInput(`field-name-${farm.farm_id}`, t("myFields.fieldName"), true);
  const locality = labelledInput(`field-locality-${farm.farm_id}`, t("myFields.locality"));
  const error = el("p", "field-error");
  error.setAttribute("role", "alert");
  error.hidden = true;
  const submit = el("button", "button button--secondary", t("myFields.saveField"));
  submit.type = "submit";
  form.append(name.label, name.input, locality.label, locality.input, error, submit);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    error.hidden = true;
    const fieldName = name.input.value.trim();
    if (!fieldName) {
      error.textContent = t("myFields.nameRequired");
      error.hidden = false;
      name.input.focus();
      return;
    }
    submit.disabled = true;
    try {
      await options.createField(farm.farm_id, {
        name: fieldName,
        locality: locality.input.value.trim() || null,
        location_precision: locality.input.value.trim() ? "LOCALITY" : "UNKNOWN",
      });
      // Refresh through the authenticated list endpoint after the server confirms the write.
      refresh();
    } catch (cause) {
      error.textContent = cause instanceof Error ? cause.message : t("myFields.saveError");
      error.hidden = false;
    } finally {
      submit.disabled = false;
    }
  });
  add.append(summary, form);
  card.append(add);
  return card;
}

export function renderMyFieldsScreen(options: MyFieldsOptions): HTMLElement {
  const section = el("section", "screen stack my-fields-screen");
  section.setAttribute("aria-labelledby", "my-fields-title");
  const back = el("button", "back-button", `← ${t("common.back")}`);
  back.type = "button";
  back.addEventListener("click", options.onBack);
  const heading = el("div", "stack");
  const title = el("h2", "section-title", t("myFields.title"));
  title.id = "my-fields-title";
  heading.append(title, el("p", "section-intro", t("myFields.intro")));

  const create = el("section", "home-context-card my-fields-create");
  create.append(el("h3", "section-title home-section__title", t("myFields.addFarm")));
  const form = el("form", "stack");
  const name = labelledInput("my-fields-farm-name", t("myFields.farmName"), true);
  const locality = labelledInput("my-fields-farm-locality", t("myFields.locality"));
  const error = el("p", "field-error");
  error.setAttribute("role", "alert");
  error.hidden = true;
  const submit = el("button", "button button--primary", t("myFields.saveFarm"));
  submit.type = "submit";
  form.append(name.label, name.input, locality.label, locality.input, error, submit);
  create.append(form);

  const list = el("div", "stack my-fields-farms");
  const state = el("p", "supporting-text", t("myFields.loading"));
  state.setAttribute("role", "status");
  list.append(state);
  section.append(back, heading);
  if (options.loadRegionalContext) section.append(renderRegionalContextCard(options.loadRegionalContext));
  section.append(create, list);

  let generation = 0;
  const refresh = async () => {
    const current = ++generation;
    const loading = el("p", "supporting-text", t("myFields.loading"));
    loading.setAttribute("role", "status");
    list.replaceChildren(loading);
    try {
      const farms = await options.loadFarms();
      const groups = await Promise.all(farms.map(async (farm) => ({
        farm,
        fields: await options.loadFields(farm.farm_id),
      })));
      if (current !== generation) return;
      list.replaceChildren();
      if (!farms.length) {
        const empty = el("div", "state-card my-fields-empty", t("myFields.empty"));
        empty.setAttribute("role", "status");
        list.append(empty);
        return;
      }
      for (const group of groups) list.append(farmCard(group.farm, group.fields, options, () => void refresh()));
    } catch (cause) {
      if (current !== generation) return;
      list.replaceChildren();
      const failure = el("div", "state-card state-card--error");
      failure.setAttribute("role", "alert");
      failure.append(el("p", "", cause instanceof Error ? cause.message : t("myFields.loadError")));
      const retry = el("button", "button button--secondary", t("myFields.retry"));
      retry.type = "button";
      retry.addEventListener("click", () => void refresh());
      failure.append(retry);
      list.append(failure);
    }
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    error.hidden = true;
    const farmName = name.input.value.trim();
    if (!farmName) {
      error.textContent = t("myFields.nameRequired");
      error.hidden = false;
      name.input.focus();
      return;
    }
    submit.disabled = true;
    try {
      await options.createFarm({
        name: farmName,
        locality: locality.input.value.trim() || null,
      });
      name.input.value = "";
      locality.input.value = "";
      await refresh();
    } catch (cause) {
      error.textContent = cause instanceof Error ? cause.message : t("myFields.saveError");
      error.hidden = false;
    } finally {
      submit.disabled = false;
    }
  });

  void refresh();
  return section;
}
