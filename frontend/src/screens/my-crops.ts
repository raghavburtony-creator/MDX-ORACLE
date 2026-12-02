import { CROPS } from "../data";
import { t } from "../i18n";
import type { CropId, CropNote, CropProfile, FarmListItem } from "../types";

export interface MyCropsOptions {
  load: () => Promise<CropProfile[]>;
  loadFarms: () => Promise<FarmListItem[]>;
  create: (request: { crop_id: CropId; nickname?: string | null; locality?: string | null; farm_id?: number | null }) => Promise<CropProfile>;
  addNote: (profileId: number, noteText: string) => Promise<CropNote>;
  onBack: () => void;
  onStartReport: (cropId: CropId) => void;
}

function dateLabel(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? t("myCrops.dateUnknown")
    : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : t("myCrops.saveError");
}

function renderNote(note: CropNote): HTMLElement {
  const item = element("li", "my-crops-note");
  const body = element("p", "my-crops-note__text", note.note_text);
  const date = element("time", "supporting-text", dateLabel(note.noted_at));
  const parsed = new Date(note.noted_at);
  if (!Number.isNaN(parsed.getTime())) date.dateTime = parsed.toISOString();
  item.append(body, date);
  return item;
}

function renderProfile(profile: CropProfile, options: MyCropsOptions): HTMLElement {
  const card = element("article", "home-context-card my-crops-card");
  card.setAttribute("aria-labelledby", `my-crop-${profile.profile_id}`);
  const heading = element("div", "my-crops-card__heading");
  const title = element("h3", "section-title home-section__title", profile.nickname?.trim() || profile.crop_name);
  title.id = `my-crop-${profile.profile_id}`;
  const cropName = profile.nickname?.trim()
    ? element("p", "supporting-text", profile.crop_name)
    : null;
  heading.append(title);
  if (cropName) heading.append(cropName);
  card.append(heading);

  const metadata = element("dl", "my-crops-meta");
  const locality = profile.locality || profile.farm_locality;
  const farm = profile.farm_name;
  const addMeta = (label: string, value: string | null | undefined) => {
    if (!value) return;
    const group = element("div", "my-crops-meta__item");
    group.append(element("dt", "supporting-text", label), element("dd", "", value));
    metadata.append(group);
  };
  addMeta(t("myCrops.farm"), farm);
  addMeta(t("myCrops.locality"), locality);
  addMeta(t("myCrops.dateAdded"), dateLabel(profile.date_added));
  if (metadata.childElementCount) card.append(metadata);

  const notesHeading = element("h4", "my-crops-subheading", t("myCrops.notes"));
  card.append(notesHeading);
  if (profile.notes.length) {
    const notes = element("ol", "my-crops-notes");
    for (const note of profile.notes) notes.append(renderNote(note));
    card.append(notes);
  } else {
    card.append(element("p", "supporting-text", t("myCrops.noNotes")));
  }

  const noteForm = element("form", "stack my-crops-note-form");
  const noteLabel = element("label", "field-label", t("myCrops.noteLabel"));
  const noteId = `crop-note-${profile.profile_id}`;
  const noteInput = element("textarea");
  noteInput.id = noteId;
  noteInput.name = "note";
  noteInput.rows = 3;
  noteInput.maxLength = 2000;
  noteInput.required = true;
  noteInput.setAttribute("aria-describedby", `${noteId}-help`);
  noteLabel.htmlFor = noteId;
  const noteHelp = element("p", "supporting-text", t("myCrops.noteHelp"));
  noteHelp.id = `${noteId}-help`;
  const noteError = element("p", "state-card state-card--error");
  noteError.setAttribute("role", "alert");
  noteError.hidden = true;
  const saveNote = element("button", "button button--secondary", t("myCrops.addNote"));
  saveNote.type = "submit";
  noteForm.append(noteLabel, noteInput, noteHelp, noteError, saveNote);
  noteForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = noteInput.value.trim();
    if (!value) {
      noteError.textContent = t("myCrops.noteRequired");
      noteError.hidden = false;
      noteInput.focus();
      return;
    }
    noteError.hidden = true;
    saveNote.disabled = true;
    try {
      const savedNote = await options.addNote(profile.profile_id, value);
      // Use the server's saved timestamp immediately; a future visit reloads from Oracle.
      card.replaceWith(renderProfile({ ...profile, notes: [savedNote, ...profile.notes] }, options));
    } catch (error) {
      noteError.textContent = errorMessage(error);
      noteError.hidden = false;
    } finally {
      saveNote.disabled = false;
    }
  });

  const startReport = element("button", "button button--primary", t("myCrops.startReport"));
  startReport.type = "button";
  startReport.addEventListener("click", () => options.onStartReport(profile.crop_id));
  card.append(noteForm, startReport);
  return card;
}

function renderProfilesList(container: HTMLElement, profiles: CropProfile[], options: MyCropsOptions): void {
  container.replaceChildren();
  if (!profiles.length) {
    const empty = element("div", "state-card my-crops-empty");
    empty.append(
      element("h3", "state-title", t("myCrops.emptyTitle")),
      element("p", "", t("myCrops.emptyBody")),
    );
    container.append(empty);
    return;
  }
  for (const profile of profiles) container.append(renderProfile(profile, options));
}

export function renderMyCropsScreen(options: MyCropsOptions): HTMLElement {
  const section = element("section", "screen stack my-crops-screen");
  section.setAttribute("aria-labelledby", "my-crops-title");
  const back = element("button", "back-button", `← ${t("common.back")}`);
  back.type = "button";
  back.addEventListener("click", options.onBack);
  const heading = element("div");
  heading.append(
    element("h2", "section-title", t("myCrops.title")),
    element("p", "section-intro", t("myCrops.intro")),
  );
  const title = heading.querySelector("h2");
  if (title) title.id = "my-crops-title";

  const create = element("section", "home-context-card my-crops-create");
  create.setAttribute("aria-labelledby", "my-crops-create-title");
  const createTitle = element("h3", "section-title home-section__title", t("myCrops.addTitle"));
  createTitle.id = "my-crops-create-title";
  create.append(createTitle);
  const form = element("form", "stack");
  const cropLabel = element("label", "field-label", t("myCrops.crop"));
  const crop = element("select");
  crop.name = "crop_id";
  crop.required = true;
  cropLabel.htmlFor = "my-crops-crop";
  crop.id = "my-crops-crop";
  const cropPlaceholder = element("option", "", t("myCrops.chooseCrop"));
  cropPlaceholder.value = "";
  cropPlaceholder.disabled = true;
  cropPlaceholder.selected = true;
  crop.append(cropPlaceholder);
  for (const item of CROPS) {
    const option = element("option", "", item.name);
    option.value = item.id;
    crop.append(option);
  }

  const nicknameLabel = element("label", "field-label", t("myCrops.nickname"));
  const nickname = element("input");
  nickname.id = "my-crops-nickname";
  nickname.name = "nickname";
  nickname.type = "text";
  nickname.maxLength = 100;
  nickname.autocomplete = "off";
  nicknameLabel.htmlFor = nickname.id;

  const localityLabel = element("label", "field-label", t("myCrops.locality"));
  const locality = element("input");
  locality.id = "my-crops-locality";
  locality.name = "locality";
  locality.type = "text";
  locality.maxLength = 120;
  locality.autocomplete = "address-level2";
  localityLabel.htmlFor = locality.id;

  const farmField = element("div", "stack");
  const farmLabel = element("label", "field-label", t("myCrops.farm"));
  const farm = element("select");
  farm.id = "my-crops-farm";
  farm.name = "farm_id";
  farmLabel.htmlFor = farm.id;
  const noFarm = element("option", "", t("myCrops.noFarm"));
  noFarm.value = "";
  farm.append(noFarm);
  const farmHelp = element("p", "supporting-text", t("myCrops.farmHelp"));
  const farmState = element("p", "supporting-text");
  farmState.setAttribute("role", "status");
  farmField.append(farmLabel, farm, farmHelp, farmState);

  const error = element("p", "state-card state-card--error");
  error.setAttribute("role", "alert");
  error.hidden = true;
  const submit = element("button", "button button--primary", t("myCrops.saveCrop"));
  submit.type = "submit";
  form.append(cropLabel, crop, nicknameLabel, nickname, localityLabel, locality, farmField, error, submit);
  create.append(form);

  const listSection = element("section", "stack");
  listSection.append(element("h3", "section-title home-section__title", t("myCrops.listTitle")));
  const list = element("div", "stack");
  const loading = element("p", "supporting-text", t("myCrops.loading"));
  loading.setAttribute("role", "status");
  list.append(loading);
  listSection.append(list);

  const screenError = element("p", "state-card state-card--error");
  screenError.setAttribute("role", "alert");
  screenError.hidden = true;
  section.append(back, heading, create, screenError, listSection);

  let farmsLoaded = false;
  void options.loadFarms().then(
    (farms) => {
      farmsLoaded = true;
      for (const item of farms) {
        const option = element("option", "", item.locality ? `${item.name} — ${item.locality}` : item.name);
        option.value = String(item.farm_id);
        farm.append(option);
      }
      farmState.textContent = farms.length ? "" : t("myCrops.noFarms");
    },
    () => {
      // Crop profiles remain usable without the optional farm association lookup.
      farmsLoaded = true;
      farmField.hidden = true;
    },
  );

  const refresh = async () => {
    list.replaceChildren(element("p", "supporting-text", t("myCrops.loading")));
    try {
      const profiles = await options.load();
      screenError.hidden = true;
      renderProfilesList(list, profiles, options);
    } catch (loadError) {
      list.replaceChildren();
      screenError.textContent = errorMessage(loadError);
      screenError.hidden = false;
      const retry = element("button", "button button--secondary", t("myCrops.retry"));
      retry.type = "button";
      retry.addEventListener("click", () => void refresh());
      list.append(retry);
    }
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    error.hidden = true;
    submit.disabled = true;
    try {
      const selectedFarm = farm.value;
      await options.create({
        crop_id: crop.value as CropId,
        nickname: nickname.value.trim() || null,
        locality: locality.value.trim() || null,
        farm_id: farmsLoaded && selectedFarm ? Number(selectedFarm) : null,
      });
      nickname.value = "";
      locality.value = "";
      farm.value = "";
      await refresh();
    } catch (saveError) {
      error.textContent = errorMessage(saveError);
      error.hidden = false;
    } finally {
      submit.disabled = false;
    }
  });

  void refresh();
  return section;
}
