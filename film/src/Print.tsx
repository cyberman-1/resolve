import { AbsoluteFill, random, spring, useVideoConfig } from "remotion";
import { B, S, p, mono, serif } from "./brand";
import take from "./take.json";
import type { CSSProperties, ComponentType } from "react";

const accent = "#ff4a1c",
  midnight = "#14191e";
const type = (size: number, t = 1): CSSProperties => ({
  ...serif,
  fontSize: size,
  lineHeight: 1.02,
  letterSpacing: "-.026em",
  wordSpacing: ".025em",
  fontVariationSettings: `"opsz" ${96 + 24 * t}, "SOFT" ${35 + 15 * t}, "WONK" 1, "wght" ${510 + 42 * t}`,
});
const xy = (left: number, top: number): CSSProperties => ({
  position: "absolute",
  left,
  top,
});
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
type Scene = { f: number };
const knots = Array.from({ length: 92 }, (_, i) => {
  const t = i * 0.817,
    r = 9 + 6 * random("r" + i);
  return [
    18 + Math.cos(t + 0.8 * Math.sin(t * 0.31)) * r + 1.2 * Math.sin(t * 4),
    18 + Math.sin(t * 1.34) * (r + 1),
  ];
});
// The path retains its topology from run-on handwriting to the three logo vertices.
export function Proof({
  unwind,
  fold,
  stamp = 0,
  size,
}: {
  unwind: number;
  fold: number;
  stamp?: number;
  size: number;
}) {
  const points = knots.map(([x, y], i) => {
    const u = i / (knots.length - 1),
      t = Math.min(1, Math.max(0, (unwind - 0.24 * u) / 0.76));
    const j = u < 0.34 ? u / 0.34 : (u - 0.34) / 0.66;
    const a = u < 0.34 ? 7 + 8 * j : 15 + 15 * j,
      b = u < 0.34 ? 17 + 8 * j : 25 - 16 * j;
    return [mix(x, mix(-2 + 40 * u, a, fold), t), mix(y, mix(18, b, fold), t)];
  });
  const d = points
    .map(([x, y], i) => {
      if (i === 0) return `M${x} ${y}`;
      const [a, b] = points[i - 1],
        [c, d] = points[Math.max(0, i - 2)],
        [e, g] = points[Math.min(points.length - 1, i + 1)];
      return `C${a + (x - c) / 6} ${b + (y - d) / 6} ${x - (e - a) / 6} ${y - (g - b) / 6} ${x} ${y}`;
    })
    .join("");
  return (
    <svg
      viewBox="0 0 36 36"
      width={size}
      height={size}
      style={{ overflow: "visible", display: "block" }}
    >
      <path fill={accent} opacity={stamp} d="M1 2h34v32H1z" />
      <path
        d={fold > 0.999 ? "M7 17L15 25L30 9" : d}
        fill="none"
        stroke={fold < 0.18 || stamp > 0.4 ? B.ink : B.rust}
        strokeWidth={0.163 + unwind * 0.27 + fold * 3.567}
        strokeLinecap={fold > 0.88 ? "butt" : "round"}
      />
    </svg>
  );
}
export function Hook({ f }: Scene) {
  const { width: w, height: h } = useVideoConfig(),
    v = h > w;
  const snap = S(f, 97, 141),
    fold = S(f, 149, 195),
    settle = spring({
      frame: Math.max(0, f - 195),
      fps: 60,
      config: { mass: 1, stiffness: 500, damping: 40 },
    });
  const size = (v ? 510 : 590) * (1 - 0.45 * fold) * (0.94 + 0.06 * settle);
  const cx = v ? w * 0.5 : w * 0.763,
    cy = v ? h * 0.665 : h * 0.49;
  const change = f >= 150,
    enter = p(f, 146, 183);
  const labels = [
    "How many readers can we invite?",
    "We have space for fifty.",
    "Who will check the signup form?",
    "I’ll send the invites by Friday.",
  ];
  return (
    <AbsoluteFill style={{ background: B.paper, color: B.ink }}>
      <div
        style={{
          ...xy(v ? 80 : 98, v ? h * 0.09 : 123),
          ...mono,
          fontSize: v ? 32 : 36,
          letterSpacing: 0,
          display: "flex",
          gap: 20,
          alignItems: "center",
        }}
      >
        <div
          style={{
            width: 56,
            height: 6,
            background: accent,
            scale: `${p(f, -12, 24)} 1`,
            transformOrigin: "left",
          }}
        />
        Resolve
      </div>
      <div
        style={{
          ...xy(v ? 80 : 94, v ? h * 0.175 : h * 0.316),
          ...type(
            change ? (v ? 123 : 157) : v ? 88 : 116,
            change ? enter : p(f, 0, 130),
          ),
          whiteSpace: "nowrap",
          opacity: change ? enter : 1 - S(f, 132, 158),
          translate: `0 ${change ? 62 * (1 - enter) : -45 * S(f, 111, 150)}px`,
        }}
      >
        <div>{change ? "Meetings end." : "45 minutes of talk."}</div>
        <div
          style={{
            marginTop: 12,
            opacity: change ? p(f, 165, 195) : p(f, 20, 49),
            translate: `0 ${(1 - p(f, change ? 165 : 20, change ? 200 : 61)) * 42}px`,
          }}
        >
          {change ? "Decisions stay." : "Zero follow-through."}
        </div>
      </div>
      <div
        style={{
          ...xy(cx - size / 2, cy - size / 2),
          rotate: `${-24 * (1 - snap) + 18 * S(f, 0, 123) * (1 - snap)}deg`,
        }}
      >
        <Proof unwind={snap} fold={fold} size={size} />
      </div>
      {labels.map((text, i) => {
        const sign = i % 2 ? -1 : 1,
          t = p(f, -10 + i * 6, 50 + i * 5),
          end = S(f, 80 + i * 4, 123 + i * 3);
        return (
          <div
            key={text}
            style={{
              ...xy(cx, cy),
              ...mono,
              fontSize: v ? 26 : 27,
              letterSpacing: 0,
              padding: "6px 13px",
              background: B.paper,
              whiteSpace: "nowrap",
              opacity: (1 - end) * t,
              translate: `calc(-50% + ${sign * (70 + 210 * (1 - t))}px) calc(-50% + ${(i - 1.5) * (v ? 94 : 121) * (1 - end)}px)`,
              rotate: `${sign * (6 + (1 - t) * 9)}deg`,
            }}
          >
            {text}
          </div>
        );
      })}
      <svg
        width={v ? 750 : 960}
        height={46}
        viewBox="0 0 960 46"
        style={xy(v ? 80 : 94, v ? h * 0.175 + 272 : h * 0.316 + 355)}
      >
        <path
          d="M4 29 Q254 2 933 19 Q971 22 902 24 L628 32"
          stroke={B.rust}
          strokeWidth={7}
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - S(f, 192, 264)}
          fill="none"
        />
      </svg>
    </AbsoluteFill>
  );
}
const command = "docker compose up -d --build";
export function Pathway({ f }: Scene) {
  const { width: w, height: h } = useVideoConfig(),
    v = w < h;
  const health = f >= 2430;
  const labels = health
    ? ["Docker Compose", command, take.health]
    : ["Transcript", "Ollama", "SQLite"];
  const margin = v ? 86 : 114;
  return (
    <AbsoluteFill style={{ background: midnight, color: B.paper }}>
      <div
        style={{
          ...xy(margin, h * 0.11),
          ...type(v ? 92 : 128),
          whiteSpace: "nowrap",
        }}
      >
        {health ? "Resolve" : "On this machine"}
      </div>
      <div style={{ ...xy(margin, h * 0.34), width: w - 2 * margin }}>
        {labels.map((text, i) => {
          const t = p(
            f,
            (health ? 2424 : 2240) + i * 31,
            (health ? 2460 : 2280) + i * 31,
          );
          const ruled = S(
            f,
            health ? 2422 + i * 25 : 2242 + i * 25,
            health ? 2480 + i * 25 : 2300 + i * 25,
          );
          return (
            <div
              key={text}
              style={{
                height: h * 0.165,
                display: "flex",
                alignItems: "center",
                position: "relative",
                gap: v ? 20 : 56,
              }}
            >
              <div
                style={{
                  ...xy(0, 0),
                  height: 2,
                  left: health ? 0 : v ? 78 : 147,
                  width: health
                    ? "100%"
                    : v
                      ? "calc(100% - 78px)"
                      : "calc(100% - 147px)",
                  background: B.paper,
                  scale: `${ruled} 1`,
                  transformOrigin: "left",
                }}
              />
              <svg
                width={v ? 54 : 104}
                height={98}
                viewBox="0 0 72 70"
                fill="none"
                stroke={accent}
                strokeWidth={4}
              >
                <path
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1 - t}
                  d={
                    health
                      ? "M6 10L33 35 6 60 M36 60H67"
                      : i === 0
                        ? "M7 10H50L64 24V60H7Z M17 27H42 M17 38H54 M17 49H35"
                        : i === 1
                          ? "M35 5L66 22V50L35 66 4 50V22Z M4 22L35 38 66 22M35 38V66"
                          : "M7 15C7 1 65 1 65 15C65 30 7 30 7 15V54C7 69 65 69 65 54V15 M7 35C7 49 65 49 65 35"
                  }
                />
              </svg>
              <div
                style={{
                  ...(health && i === 1
                    ? { ...mono, fontSize: v ? 44 : 75, letterSpacing: 0 }
                    : type(v ? 79 : 101)),
                  opacity: t,
                  translate: `${34 * (1 - t)}px 0`,
                  color: health && i === 2 ? accent : B.paper,
                }}
              >
                {text}
              </div>
              {!health && i < 2 && (
                <svg
                  height={h * 0.081}
                  width="60"
                  viewBox="0 0 60 130"
                  style={{ ...xy(v ? -3 : 22, h * 0.125), zIndex: 1 }}
                >
                  <path
                    pathLength={1}
                    stroke={accent}
                    strokeWidth={4}
                    fill="none"
                    strokeDasharray={1}
                    strokeDashoffset={1 - S(f, 2268 + i * 35, 2304 + i * 35)}
                    d="M30 2V123M15 108L30 123L45 108"
                  />
                </svg>
              )}
              {!health && (
                <div
                  style={{
                    marginLeft: "auto",
                    fontFamily: B.ui,
                    fontSize: v ? 37 : 46,
                    opacity: t,
                  }}
                >
                  {["Input", "Analysis", "Storage"][i]}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div
        style={{
          ...xy(margin, h * 0.84),
          width: w - 2 * margin,
          height: 8,
          background: accent,
          scale: `${S(f, health ? 2484 : 2335, health ? 2578 : 2420)} 1`,
          transformOrigin: "left",
        }}
      />
    </AbsoluteFill>
  );
}
export type EndCardDownload = ComponentType<{ f: number; destination: string }>;
export function EndCardDocker({ f }: Scene) {
  const { width: w, height: h } = useVideoConfig(),
    v = w < h;
  const line = S(f, -70, 0),
    stamp = p(f, 14, 31),
    title = p(f, 19, 68),
    cta = p(f, 68, 114);
  const size = v ? 161 : 212;
  return (
    <AbsoluteFill style={{ background: B.paper, color: B.ink }}>
      <div
        style={{
          ...xy(w * 0.081, h * 0.5),
          width: w * 0.84,
          translate: "0 -50%",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: v ? 24 : 40,
            ...type(v ? 201 : 282, title),
          }}
        >
          <div
            style={{
              scale:
                1 -
                0.06 *
                  (1 -
                    spring({
                      frame: Math.max(0, f - 28),
                      fps: 60,
                      config: { mass: 1, stiffness: 500, damping: 40 },
                    })),
            }}
          >
            <Proof unwind={1} fold={line} stamp={stamp} size={size} />
          </div>
          <span
            style={{ opacity: title, translate: `${50 * (1 - title)}px 0` }}
          >
            Resolve
          </span>
        </div>
        <div
          style={{ ...type(v ? 65 : 98), marginTop: 22, opacity: p(f, 39, 81) }}
        >
          Meetings end. Decisions stay.
        </div>
        <div
          style={{
            marginTop: v ? 125 : 100,
            height: 4,
            background: B.ink,
            scale: `${S(f, 60, 126)} 1`,
            transformOrigin: "left",
          }}
        />
        <div
          style={{
            ...mono,
            fontSize: v ? 49 : 68,
            letterSpacing: 0,
            opacity: cta,
            marginTop: 34,
            whiteSpace: "nowrap",
          }}
        >
          {command}
        </div>
        <div
          style={{
            marginTop: 32,
            fontSize: v ? 36 : 41,
            opacity: p(f, 104, 150),
          }}
        >
          README.md · Docker and local Ollama
        </div>
      </div>
    </AbsoluteFill>
  );
}
export function Close({ f }: Scene) {
  const { width: w, height: h } = useVideoConfig(),
    v = w < h;
  const turn = S(f, 2675, 2760);
  return f >= 2760 ? (
    <EndCardDocker f={f - 2760} />
  ) : (
    <AbsoluteFill style={{ background: B.paper, color: B.ink }}>
      <div
        style={{
          ...xy(w * 0.08, h * 0.24),
          ...type(v ? 112 : 170),
          opacity: 1 - S(f, 2674, 2716),
        }}
      >
        <div>Local analysis.</div>
        <div style={{ opacity: p(f, 2610, 2640) }}>Local storage.</div>
      </div>
      <div
        style={{
          ...xy(
            mix(w * 0.08, w * 0.081, turn),
            mix(h * 0.7, v ? h * 0.5 - 262 : h * 0.5 - 324, turn),
          ),
          width: 180,
          transformOrigin: "left center",
          scale: `${mix(1 + 5 * S(f, 2580, 2680), 1, turn)} 1`,
          translate: `0 0`,
        }}
      >
        <Proof size={v ? 161 : 212} unwind={1} fold={turn} />
      </div>
    </AbsoluteFill>
  );
}
