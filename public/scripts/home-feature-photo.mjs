// The homepage pictures must not compete with the hero on arrival.
const figures = document.querySelectorAll(":is(#home-quadrants, [data-home-editorial]) [data-home-quadrant-photo]");
const reveal = figure => {
  const template = figure.querySelector("template[data-home-quadrant-image]");
  if (!template) return;
  const content = template.content.cloneNode(true);
  const image = content.querySelector("img");
  if (!image) { figure.remove(); return; }
  image.addEventListener("error", () => figure.remove(), { once: true });
  template.replaceWith(content);
};
if (figures.length && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      reveal(target);
    }
  }, { rootMargin: "96px 0px" });
  figures.forEach(figure => observer.observe(figure));
} else {
  figures.forEach(reveal);
}
