// The homepage pictures must not compete with the hero on arrival.
const figures = document.querySelectorAll(":is(#home-quadrants, [data-home-editorial]) [data-home-quadrant-photo]");
const programmeSlots = new Set(document.querySelectorAll("[data-home-photo-edition] [data-home-edition-deferred]"));
const slots = [...figures, ...programmeSlots];
const reveal = slot => {
  const isProgramme = programmeSlots.has(slot);
  const template = slot.querySelector(isProgramme ? "template[data-home-edition-picture]" : "template[data-home-quadrant-image]");
  if (!template) return;
  const content = template.content.cloneNode(true);
  const image = content.querySelector("img");
  if (!image) { if (!isProgramme) slot.remove(); return; }
  // Keep the edition's reserved frame and separate credit stable. The
  // legacy shelf keeps its original hide-on-error behaviour.
  if (!isProgramme) image.addEventListener("error", () => slot.remove(), { once: true });
  template.replaceWith(content);
};
if (slots.length && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      reveal(target);
    }
  }, { rootMargin: "96px 0px" });
  slots.forEach(slot => observer.observe(slot));
} else {
  slots.forEach(reveal);
}
