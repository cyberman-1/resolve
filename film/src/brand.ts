import { Easing, interpolate, staticFile } from "remotion";
import { loadFont } from "@remotion/fonts";
export const B = {
  paper: "#f3efe6",
  ink: "#12110f",
  signal: "#ff4a1c",
  sheet: "#fffdf5",
  darkSheet: "#1e1d19",
  chip: "#eeeae0",
  darkChip: "#34322a",
  muted: "#605e56",
  darkMuted: "#bcb8ab",
  line: "#12110f40",
  darkLine: "#f3efe644",
  rust: "#ad2e09",
  space: [8, 16, 24, 32, 40, 48, 64, 80],
  radius: 0,
  statusRadius: 32,
  rule: 1,
  display: "Fraunces",
  ui: "Geist",
  mono: "Geist Mono",
};
for (const [family, file] of [
  [B.display, "fraunces"],
  [B.ui, "geist"],
  [B.mono, "geist-mono"],
])
  void loadFont({
    family,
    url: staticFile("fonts/" + file + ".woff2"),
    weight: "100 900",
  });
export const out = Easing.bezier(0.2, 0.8, 0.2, 1),
  smooth = Easing.bezier(0.65, 0, 0.35, 1);
export const p = (frame: number, a: number, b: number, easing = out) =>
  interpolate(frame, [a, b], [0, 1], {
    easing,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
export const S = (frame: number, a: number, b: number) =>
  p(frame, a, b, smooth);
export const serif: React.CSSProperties = {
  fontFamily: B.display,
  fontVariationSettings: '"opsz" 110, "SOFT" 38, "WONK" 1',
  letterSpacing: "-.018em",
  fontWeight: 520,
  lineHeight: 1.2,
};
export const mono: React.CSSProperties = {
  fontFamily: B.mono,
  fontWeight: 500,
  lineHeight: 1.3,
  letterSpacing: ".04em",
};
