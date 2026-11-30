import { t } from "../i18n";

export interface EmptyStateOptions {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function renderEmptyState(options: EmptyStateOptions): HTMLElement {
  const card = document.createElement("section");
  card.className = "empty-state state-card";
  card.setAttribute("aria-label", options.title);
  const title = document.createElement("h3");
  title.className = "state-title";
  title.textContent = options.title;
  const description = document.createElement("p");
  description.textContent = options.description;
  card.append(title, description);
  if (options.actionLabel && options.onAction) {
    const action = document.createElement("button");
    action.type = "button";
    action.className = "button button--primary";
    action.textContent = options.actionLabel;
    action.addEventListener("click", options.onAction);
    card.append(action);
  }
  return card;
}

export function renderPlaceholderState(title: string, description: string): HTMLElement {
  return renderEmptyState({ title, description });
}

export function comingSoonText(): string {
  return t("common.comingSoon");
}
