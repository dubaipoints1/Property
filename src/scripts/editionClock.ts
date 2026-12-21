// Static editions can outlive a booking deadline. Only demote items:
// a clock change must not promote a new offer or declare a rate expired.
let timer: number | undefined;

function refresh() {
  window.clearTimeout(timer);
  const now = Date.now();
  let next = Infinity;
  for (const item of document.querySelectorAll<HTMLElement>("[data-edition-stop]")) {
    const stop = Number(item.dataset.editionStop);
    if (Number.isFinite(stop) && stop > now) {
      next = Math.min(next, stop);
      continue;
    }
    const focused = item.contains(document.activeElement);
    if (item.matches(".dp-photo-lead")) {
      const reserve = document.querySelector<HTMLTemplateElement>("[data-cover-reserve]");
      if (reserve) {
        const link = reserve.content.querySelector("h1 a") as HTMLAnchorElement;
        item.removeAttribute("data-edition-stop");
        item.replaceChildren(reserve.content);
        if (focused) link.focus();
      }
      continue;
    }
    const desk = item.closest(".dp-desk-body");
    const past = desk?.querySelector<HTMLElement>("[data-past-edition]");
    const heading = item.querySelector("h2, h3");
    const link = item.querySelector<HTMLAnchorElement>('a[href^="/news/"]');
    const date = item.querySelector("time");
    const template = past?.querySelector<HTMLTemplateElement>("[data-past-row]");
    if (past && template && link && heading && date) {
      const row = template.content.cloneNode(true) as DocumentFragment;
      const anchor = row.querySelector("a")!;
      anchor.href = link.href;
      anchor.querySelector("h3")!.textContent = heading.textContent;
      const stamp = anchor.querySelector("time")!;
      stamp.dateTime = date.dateTime;
      stamp.textContent = date.textContent;
      const list = past.querySelector("ol")!;
      const before = Array.from(list.children).find(other =>
        Date.parse(other.querySelector("time")!.dateTime) < Date.parse(date.dateTime));
      list.insertBefore(row, before ?? null);
      past.hidden = false;
      if (focused) anchor.focus();
    } else if (focused) {
      item.closest(".dp-photo-side")?.querySelector<HTMLAnchorElement>(".dp-photo-section-head a")?.focus();
    }
    if (item.matches("[data-news-feature]")) {
      desk?.classList.remove("with-feature");
      const label = desk?.querySelector("[data-news-latest] h2");
      if (label) label.textContent = "Recent reports";
    }
    const list = item.closest(".dp-news-latest, .dp-news-more");
    item.remove();
    if (list && !list.querySelector("li")) {
      list.remove();
      if (!desk?.querySelector("[data-news-latest]")) desk?.classList.remove("with-feature");
    }
  }
  if (Number.isFinite(next)) timer = window.setTimeout(refresh, Math.min(next - now, 2_147_483_647));
}

refresh();
window.addEventListener("pageshow", refresh);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
