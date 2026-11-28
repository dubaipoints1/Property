// These slots are the directory's existing licensed photos, not the lead,
// duplicate first image or the visible attribution and card copy.
const grid = document.querySelector("[data-hotel-directory-art]");
if (grid) {
  const slots = grid.querySelectorAll("[data-hotel-tile-art]");
  const reveal = slot => {
    const template = slot.querySelector("template[data-hotel-tile-photo]");
    if (template) template.replaceWith(template.content.cloneNode(true));
  };
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        reveal(target);
      }
    });
    slots.forEach(slot => observer.observe(slot));
  } else slots.forEach(reveal);
}
