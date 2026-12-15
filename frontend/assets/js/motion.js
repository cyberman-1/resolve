export const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const fine = matchMedia("(pointer:fine)");
export function motion() {
  const header = document.querySelector("header"),
    trust = document.querySelector(".trust h2");
  const observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          e.target.classList.remove("waiting");
          observer.unobserve(e.target);
        }
    },
    { rootMargin: "0px 0px 40px" },
  );
  document.querySelectorAll("[data-reveal]").forEach((el) => {
    if (el.closest(".cards"))
      el.style.setProperty(
        "--i",
        Array.from(el.parentNode.children).indexOf(el),
      );
    if (!reduced.matches) {
      el.classList.add("waiting");
      observer.observe(el);
    }
  });
  let last = scrollY,
    queued = false;
  function scroll() {
    queued = false;
    hide();
    const y = scrollY;
    const rect = trust.getBoundingClientRect();
    if (Math.abs(y - last) > 5 || y < 80) {
      header.classList.toggle("away", y > last && y > 80);
      last = y;
    }
    if (!reduced.matches && rect.top < innerHeight && rect.bottom > 0) {
      trust.style.transform = `translateX(${(rect.top / innerHeight - 0.5) * 6}vw)`;
    }
  }
  addEventListener(
    "scroll",
    () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(scroll);
      }
    },
    { passive: true },
  );
  const cursor = document.querySelector("#cursor"),
    magnet = document.querySelector(".final a");
  const cards = document.querySelectorAll(".cards article");
  function hide() {
    document.body.classList.remove("pointer");
  }
  function reset() {
    hide();
    trust.style.transform = "";
    magnet.style.transform = "";
    cards.forEach((el) => (el.style.transform = ""));
  }
  reduced.addEventListener("change", reset);
  fine.addEventListener("change", reset);
  document.addEventListener("pointerleave", hide);
  document.addEventListener("pointermove", (e) => {
    if (
      reduced.matches ||
      !fine.matches ||
      e.pointerType !== "mouse" ||
      (e.clientX === 0 && e.clientY === 0) ||
      e.target.closest("input,textarea,select,.check,pre")
    )
      return hide();
    const target = e.target.closest("a,button");
    const label = target
      ? target.dataset.cursor ||
        (target.matches(".copy")
          ? "Copy"
          : target.matches("[data-link]")
            ? "Find"
            : "Open")
      : "";
    if (cursor.textContent !== label) cursor.textContent = label;
    cursor.style.transform = `translate(${e.clientX + (label ? 30 : 0)}px,${e.clientY + (label ? 26 : 0)}px)`;
    document.body.classList.add("pointer");
  });
  for (const el of [...cards, magnet]) {
    el.onpointermove = (e) => {
      if (!fine.matches || reduced.matches || e.pointerType !== "mouse") return;
      const rect = el.getBoundingClientRect();
      const x = Math.max(
        -0.5,
        Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5),
      );
      const y = Math.max(
        -0.5,
        Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5),
      );
      el.style.transform =
        el === magnet
          ? `translate(${x * 24}px,${y * 16}px)`
          : `perspective(950px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg)`;
    };
    el.onpointerleave = () => (el.style.transform = "");
  }
}

// Use for short acknowledgements on both surfaces, without initializing landing effects.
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
