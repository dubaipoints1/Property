// The same inert art/template protocol as the Cards tables. A guide can
// contain more than one comparison, so initialise every scoped table.
const slots = document.querySelectorAll("table[data-dp-guide-comparison-art] [data-finder-art-viewport]");
const reveal = slot => {
  const template = slot.querySelector("template[data-finder-art-template]");
  if (template) template.replaceWith(template.content.cloneNode(true));
};
if (slots.length && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting, intersectionRatio } of entries) {
      if (!isIntersecting || intersectionRatio < 0.1) continue;
      observer.unobserve(target);
      reveal(target);
    }
  }, { threshold: 0.1 });
  slots.forEach(slot => observer.observe(slot));
} else {
  slots.forEach(reveal);
}
