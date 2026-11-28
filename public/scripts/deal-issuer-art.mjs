// Below-fold, absolute-positioned issuer mark only. The merchant mark,
// eligibility and attribution text already exist and stay in place.
export function revealDealIssuerMarks(root, Observer = globalThis.IntersectionObserver) {
  const slots = [...root.querySelectorAll("[data-deal-issuer-art]")];
  const pending = new Set(slots);
  let observer;
  const reveal = slot => {
    if (!pending.has(slot)) return;
    const template = slot.querySelector(":scope > template[data-deal-issuer-template]");
    if (!template) return;
    pending.delete(slot);
    observer?.unobserve(slot);
    template.replaceWith(template.content);
  };
  if (!slots.length || !Observer) {
    slots.forEach(reveal);
    return;
  }
  observer = new Observer(entries => {
    for (const {target,isIntersecting,intersectionRatio} of entries) {
      if (isIntersecting && intersectionRatio >= 0.01) reveal(target);
    }
  }, {threshold:0.01});
  slots.forEach(slot => observer.observe(slot));
}

if (typeof document !== "undefined") revealDealIssuerMarks(document);
