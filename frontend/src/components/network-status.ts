import { t } from "../i18n";
import { ICONS } from "./icons";

/** One line saying whether the phone is online. The words carry the meaning; the icon is decoration. */
export function renderNetworkStatus(online = navigator.onLine): HTMLElement {
  const status = document.createElement("p");
  status.className = `network-status ${online ? "network-status--online" : "network-status--offline"}`;
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.innerHTML = `<span class="network-status__icon" aria-hidden="true">${online ? ICONS.online : ICONS.offline}</span><span>${t(online ? "network.online" : "network.offline")}</span>`;
  return status;
}
