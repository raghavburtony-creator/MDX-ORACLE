export function renderOfflineScreen(onRetry: () => void): HTMLElement {
  const section = document.createElement("section");
  section.className = "screen stack";
  section.setAttribute("aria-labelledby", "offline-title");
  section.innerHTML = `
    <div class="state-card state-card--offline" role="alert">
      <h2 id="offline-title" class="state-title">No signal</h2>
      <p>Advice needs the internet so it is always up to date.</p>
    </div>
    <button type="button" class="button button--primary">Try again</button>
  `;
  section.querySelector("button")?.addEventListener("click", onRetry);
  return section;
}
