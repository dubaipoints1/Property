// Secondary artwork starts when visible (including in a clipped rail) or
// explicitly keyboard-focused. Terms, links and filter state are separate.
export function initialiseDealListingArt(directory, Observer = globalThis.IntersectionObserver) {
  if (!directory) return;
  const slots = [...directory.querySelectorAll("[data-deal-art-slot]")];
  if (!slots.length) return;
  const inScope = new Set(slots);
  let observer;
  const reveal = slot => {
    if (!inScope.has(slot)) return;
    const template = slot.querySelector(":scope > template[data-deal-art]");
    if (!template) return;
    observer?.unobserve(slot);
    template.replaceWith(template.content);
    inScope.delete(slot);
  };
  if (!Observer) {
    slots.forEach(reveal);
    return;
  }
  const visibleFraction = 0.01;
  observer = new Observer(entries => {
    for (const {target,isIntersecting,intersectionRatio} of entries) {
      if (isIntersecting && intersectionRatio >= visibleFraction && !target.closest("[hidden]")) reveal(target);
    }
  }, { threshold: visibleFraction });
  for (const slot of slots) observer.observe(slot);
  directory.addEventListener("focusin", event => {
    const deal = event.target?.closest?.("[data-deal]");
    if (!deal || !directory.contains(deal) || deal.closest("[hidden]")) return;
    for (const slot of deal.querySelectorAll("[data-deal-art-slot]")) reveal(slot);
  });
}
