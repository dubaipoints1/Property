// Keep the optional news photograph out of the hero's opening transfer.
const figure = document.querySelector("[data-home-feature-photo]");
const template = figure?.querySelector("template[data-home-feature-image]");
if (figure && template) {
  const reveal = () => {
    const content = template.content.cloneNode(true);
    const image = content.querySelector("img");
    if (!image) { figure.remove(); return; }
    image.addEventListener("error", () => figure.remove(), { once: true });
    template.replaceWith(content);
  };
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      reveal();
    }, { rootMargin: "96px 0px" });
    observer.observe(figure);
  } else {
    reveal();
  }
}
