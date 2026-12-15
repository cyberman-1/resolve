export const reduced = matchMedia("(prefers-reduced-motion: reduce)");

export function acknowledge(element) {
  if (reduced.matches) return;
  element.animate(
    [
      { transform: "translateY(3px)", opacity: 0.45 },
      { transform: "none", opacity: 1 },
    ],
    {
      duration: parseFloat(
        getComputedStyle(element).getPropertyValue("--fast"),
      ),
    },
  );
}
