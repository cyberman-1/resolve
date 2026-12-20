import { reduced } from "./motion.js";

// Each strand starts as a wandering loop and ends on one of three rules.
// Coordinates are normalized to the drawing area; no paths are retained.
export function backdrop() {
  const canvas = document.querySelector("canvas"),
    ctx = canvas.getContext("2d");
  const css = getComputedStyle(document.documentElement);
  let ink = css.getPropertyValue("--ink"),
    signal = css.getPropertyValue("--signal");
  let w,
    h,
    scale,
    strands,
    frame = 0,
    visible = false,
    previous = 0,
    clock = 0;
  let x = -500,
    y = -500,
    tx = -500,
    ty = -500;
  function paint(now) {
    frame = 0;
    const dt = Math.min(50, now - previous);
    previous = now;
    clock += dt * 0.00055;
    x += (tx - x) * dt * 0.019;
    y += (ty - y) * dt * 0.019;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate((w - 550 * scale) / 2, h * (w > h * 1.4 ? 0.51 : 0.44));
    ctx.scale(scale, scale);
    ctx.strokeStyle = ink;
    ctx.lineCap = "round";
    ctx.globalAlpha = 0.87;
    const time = reduced.matches ? 0 : clock;
    for (let i = 0; i < strands; i++) {
      const group = i % 3,
        base = (group - 1) * 75;
      const seed = i * 5.39;
      ctx.beginPath();
      ctx.lineWidth = i % 4 === 0 ? 1.65 : 0.86;
      const drift = Math.sin(time + seed);
      for (let j = 0; j <= 120; j++) {
        const u = j / 120,
          phase = seed + u * (12 + (i % 5)) + drift * 0.65;
        const radius = Math.sin(Math.PI * u) ** 1.2;
        const a =
          145 +
          u * 112 +
          radius *
            (112 * Math.cos(phase) + 44 * Math.sin(phase * 1.8 + time * 0.37));
        const b =
          base * (0.3 + u * 0.35) +
          radius * (136 * Math.sin(phase) + 37 * Math.cos(phase * 2.3 + seed));
        const dx = a - x,
          dy = b - y;
        const pull = reduced.matches
          ? 0
          : Math.max(0, 1 - (dx * dx + dy * dy) / 36000);
        ctx.lineTo(
          a + (260 * u - a) * pull * 0.82,
          b + (base - b) * pull * 0.95,
        );
      }
      ctx.bezierCurveTo(300, base * 0.66 + drift * 45, 309, base, 375, base);
      ctx.lineTo(492 - group * 14, base + ((i % 4) - 2) * 0.18);
      ctx.stroke();
    }
    ctx.strokeStyle = signal;
    ctx.globalAlpha = 1;
    ctx.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      const a = 513 - i * 14,
        b = (i - 1) * 75;
      ctx.beginPath();
      ctx.moveTo(a, b - 3);
      ctx.lineTo(a + 9, b + 9);
      ctx.quadraticCurveTo(a + 19, b - 6, a + 33, b - 19);
      ctx.stroke();
    }
    ctx.restore();
    if (visible && !document.hidden && !reduced.matches)
      frame = requestAnimationFrame(paint);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || !w) return;
    previous = performance.now();
    paint(previous);
  }
  new ResizeObserver(() => {
    const dpr = Math.min(2, devicePixelRatio);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scale = Math.min(w / 610, h / 504);
    strands = Math.min(
      (navigator.hardwareConcurrency || 4) * 4,
      w < 480 ? 11 : 17,
    );
    refresh();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(canvas);
  new MutationObserver(() => {
    ink = css.getPropertyValue("--ink");
    refresh();
  }).observe(document.documentElement, { attributeFilter: ["data-theme"] });
  document.addEventListener("visibilitychange", refresh);
  reduced.addEventListener("change", refresh);
  canvas.onpointerdown = canvas.onpointermove = (e) => {
    tx = (e.offsetX - (w - 550 * scale) / 2) / scale;
    ty = (e.offsetY - h * (w > h * 1.4 ? 0.51 : 0.44)) / scale;
  };
  canvas.onpointerleave = () => {
    tx = ty = -500;
  };
}
