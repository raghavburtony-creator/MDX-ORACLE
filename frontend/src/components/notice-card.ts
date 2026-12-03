import { fetchNotices, type FarmerNotice } from "../api";
import { t } from "../i18n";

function dateLabel(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}
function renderNotice(notice: FarmerNotice): HTMLElement {
  const card = document.createElement("article");
  card.className = "notice-card stack";
  const title = document.createElement("h4"); title.className = "notice-card__title"; title.textContent = notice.title;
  const body = document.createElement("p"); body.textContent = notice.body;
  card.append(title, body);
  const targets = [notice.crop ? t("notices.crop", { crop: notice.crop }) : null,
    notice.locality ? t("notices.locality", { locality: notice.locality }) : null].filter(Boolean);
  if (targets.length) { const p=document.createElement("p"); p.className="supporting-text notice-card__targets"; p.textContent=targets.join(" · "); card.append(p); }
  const source = document.createElement("div"); source.className="supporting-text notice-card__source";
  const published=dateLabel(notice.source.publication_date);
  const meta=[notice.source.title, notice.source.publisher, published].filter(Boolean);
  if(meta.length){const p=document.createElement("p");p.textContent=meta.join(" · ");source.append(p);}
  const key=notice.source.verification_status==="VERIFIED"?"notices.verified":
    notice.source.verification_status==="UNDER_REVIEW"?"notices.underReview":
    notice.source.verification_status==="UNVERIFIED"?"notices.unverified":"notices.unknown";
  const status=document.createElement("p");status.className="notice-card__verification";status.textContent=t(key);status.dataset.verification=notice.source.verification_status;source.append(status);
  if(notice.source.url && (notice.source.url.startsWith("https://") || notice.source.url.startsWith("http://"))){const a=document.createElement("a");a.href=notice.source.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=t("notices.source");source.append(a);}
  card.append(source); return card;
}
// Fixed spraying-safety notice (#189): no source exists, so no source/verification line. English in every language (D-36).
function renderSprayNotice(): HTMLElement {
  const card = document.createElement("article");
  card.className = "notice-card stack";
  const title = document.createElement("h4"); title.className = "notice-card__title"; title.textContent = t("notices.sprayTitle");
  const body = document.createElement("p"); body.textContent = t("notices.sprayBody");
  card.append(title, body); return card;
}
export function renderNoticeFeed(): HTMLElement {
  const section=document.createElement("section");section.className="home-context-card home-notices stack";
  const heading=document.createElement("h3");heading.className="section-title home-section__title";heading.textContent=t("notices.title");
  const content=document.createElement("div");content.className="stack notice-feed";
  const state=document.createElement("p");state.setAttribute("role","status");state.textContent=t("notices.loading");content.append(renderSprayNotice(),state);
  section.append(heading,content);
  void fetchNotices().then(reply=>{
    if(!reply.notices.length){const empty=document.createElement("p");empty.textContent=t("notices.empty");content.replaceChildren(renderSprayNotice(),empty);}
    else content.replaceChildren(renderSprayNotice(),...reply.notices.map(renderNotice));
  },()=>{const error=document.createElement("p");error.setAttribute("role","status");error.textContent=t("notices.unavailable");content.replaceChildren(renderSprayNotice(),error);});
  return section;
}
