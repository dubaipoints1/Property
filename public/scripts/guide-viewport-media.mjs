// Preserve article flow and the attribution markup that ships with the same
// artwork. The exact compiled candidate opted in after search indexing.
export function initialiseGuideViewportMedia(root, Observer = globalThis.IntersectionObserver) {
  const pending = new Set(root.querySelectorAll("[data-dp-guide-media-slot]"));
  if (!pending.size) return;
  let observer;
  const reveal = slot => {
    if (!pending.has(slot)) return;
    const t = slot.querySelector(":scope > template[data-dp-guide-media-template]");
    if (!t) return;
    pending.delete(slot);
    observer?.unobserve(slot);
    t.replaceWith(t.content);
  };
  if (!Observer) {
    [...pending].forEach(reveal);
    return;
  }
  const threshold = 0.01;
  observer = new Observer(entries => {
    for (const {target,isIntersecting,intersectionRatio} of entries) {
      if (isIntersecting && intersectionRatio >= threshold && !target.closest("[hidden]")) reveal(target);
    }
  },{threshold});
  for (const slot of pending) observer.observe(slot);
  root.addEventListener("focusin",event => {
    const link = event.target?.closest?.("a[href^='/cards/']");
    if (link) link.querySelectorAll("[data-dp-guide-media-slot]").forEach(reveal);
  });
}

if (typeof document !== "undefined") initialiseGuideViewportMedia(document);
