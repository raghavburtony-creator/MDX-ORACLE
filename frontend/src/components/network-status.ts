import { t } from "../i18n";

export function renderNetworkStatus(online = navigator.onLine): HTMLElement {
  const status = document.createElement("p");
  status.className = `network-status ${online ? "network-status--online" : "network-status--offline"}`;
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.textContent = t(online ? "network.online" : "network.offline");
  return status;
}
