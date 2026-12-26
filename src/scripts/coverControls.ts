const rail = document.getElementById("cover-stories");
const controls = document.querySelector<HTMLElement>(".dp-cover-nav");
if (rail && controls) {
  const count = rail.childElementCount;
  const index = () => Math.max(0, Math.min(count - 1, Math.round(rail.scrollLeft / rail.clientWidth)));
  const label = controls.querySelector<HTMLElement>("[role=status]")!;
  controls.hidden = false;
  controls.querySelectorAll("button").forEach((button, i) => {
    button.addEventListener("click", () => {
      const next = (index() + (i ? 1 : -1) + count) % count;
      rail.scrollTo({left: next * rail.clientWidth});
    });
  });
  const showPosition = () => {
    const text = `${index() + 1} / ${count}`;
    if (label.textContent !== text) label.textContent = text;
  };
  rail.addEventListener("scroll", showPosition, {passive:true});
  window.addEventListener("pageshow", showPosition);
}
export {};
