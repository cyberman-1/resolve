import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { B, p, S, serif, mono } from "./brand";
import type { CSSProperties } from "react";

const ink = "#14191e";
const center: CSSProperties = {
  alignItems: "center",
  justifyContent: "center",
};
export function Clock({ end = false }: { end?: boolean }) {
  const f = useCurrentFrame(),
    { width, height } = useVideoConfig();
  const social = width < height;
  const size = social ? 960 : 1210;
  const progress = end ? 1 - S(f, 54, 143) : S(f, -22, 72);
  return (
    <svg
      width={size}
      height={size}
      viewBox="-500 -500 1000 1000"
      style={{
        position: "absolute",
        top: (height - size) / 2,
        left: (width - size) / 2,
        rotate: (end ? 0 : 10 - 10 * S(f, 0, 135)) + "deg",
      }}
    >
      {Array.from({ length: 120 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${i * 3})`}
          d={`M0 -477V${i % 5 ? -459 : -437}`}
          strokeWidth={i % 5 ? 2 : 5}
          stroke={
            i < progress * (end ? 120 : 90)
              ? B.signal
              : end
                ? "#485056"
                : "#aaa596"
          }
        />
      ))}
    </svg>
  );
}
function Mark({ size }: { size: number }) {
  const f = useCurrentFrame();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      style={{ flexShrink: 0 }}
    >
      <path fill={B.signal} d="M1 2h34v32H1z" />
      <path
        fill="none"
        stroke={B.ink}
        strokeWidth="4"
        pathLength="1"
        strokeDasharray="1"
        strokeDashoffset={1 - p(f, 12, 50)}
        d="m7 17 8 8L30 9"
      />
    </svg>
  );
}

export function Hook() {
  const f = useCurrentFrame(),
    { width, height } = useVideoConfig(),
    s = width < height;
  const labels = [
    "Sam   How many readers can we invite?",
    "Leo   We have space for fifty.",
    "Nina   Let’s cap the beta at 50 readers.",
    "Sam   I’ll send the invites by Friday.",
    "Nina   Who will check the signup form?",
    "Leo   We need a second pair of eyes.",
  ];
  return (
    <AbsoluteFill style={{ ...center, background: B.paper, color: B.ink }}>
      <Clock />
      {labels.map((t, i) => {
        const side = i % 2 ? 1 : -1;
        const top = (i < 3 ? -1 : 1) * (s ? 405 : 339);
        const offset = ((i % 3) - 1) * (s ? 99 : 78);
        const x =
          side *
          (width * (s ? 0.09 : 0.285) +
            (1 - S(f, -20 + i * 4, 30 + i * 3)) * 560 +
            S(f, 86 + i * 3, 136 + i * 2) * 960);
        return (
          <div
            key={t}
            style={{
              ...mono,
              whiteSpace: "nowrap",
              position: "absolute",
              fontSize: s ? 26 : 25,
              padding: "12px 20px",
              background: i % 3 === 1 ? ink : B.sheet,
              color: i % 3 === 1 ? B.paper : B.ink,
              boxShadow: "0 5px 14px #12110f22",
              border: "1px solid #12110f55",
              translate: `${x}px ${top + offset}px`,
              rotate: ((i % 3) - 1) * 7 + side * 4 + "deg",
            }}
          >
            {t}
          </div>
        );
      })}
      <div
        style={{
          ...serif,
          fontSize: s ? 86 : 143,
          letterSpacing: "-.027em",
          wordSpacing: ".035em",
          textAlign: "center",
          scale: 1 + 0.045 * S(f, 0, 132),
        }}
      >
        <div style={{ translate: "0 " + (1 - p(f, -5, 24)) * 74 + "px" }}>
          45 minutes of talk.
        </div>
        <div
          style={{
            position: "relative",
            opacity: p(f, 23, 43),
            translate: "0 " + (1 - p(f, 22, 60)) * 88 + "px",
          }}
        >
          Zero follow-through.
          <svg
            width="100%"
            height="28"
            viewBox="0 0 1000 28"
            style={{ position: "absolute", left: 0, bottom: -6 }}
          >
            <path
              d="M4 24Q340 -4 987 12L611 20"
              pathLength="1"
              stroke={B.signal}
              strokeWidth="8"
              strokeDasharray="1"
              strokeDashoffset={1 - S(f, 55, 92)}
              fill="none"
            />
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
}

export function Local() {
  const f = useCurrentFrame(),
    { width, height } = useVideoConfig(),
    s = width < height;
  return (
    <AbsoluteFill style={{ ...center, background: ink, color: B.paper }}>
      <Clock end />
      <div
        style={{
          ...serif,
          textAlign: "center",
          fontSize: s ? 126 : 177,
          letterSpacing: "-.025em",
        }}
      >
        <div
          style={{
            opacity: p(f, 3, 22),
            translate: "0 " + (1 - p(f, 0, 42)) * 70 + "px",
          }}
        >
          100% Local.
        </div>
        <div
          style={{
            opacity: p(f, 73, 93),
            translate: "0 " + (1 - p(f, 70, 113)) * 74 + "px",
          }}
        >
          Zero Cloud.
        </div>
      </div>
      <div
        style={{
          ...mono,
          fontSize: s ? 27 : 34,
          opacity: p(f, 126, 157),
          marginTop: 32,
        }}
      >
        Ollama + SQLite
      </div>
    </AbsoluteFill>
  );
}
export function Close() {
  const f = useCurrentFrame(),
    { width, height } = useVideoConfig(),
    s = width < height;
  return (
    <AbsoluteFill style={{ ...center, background: B.paper, color: B.ink }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: s ? 22 : 34,
          scale: 0.91 + 0.09 * p(f, 0, 58),
        }}
      >
        <Mark size={s ? 124 : 172} />
        <div
          style={{
            ...serif,
            fontWeight: 610,
            fontSize: s ? 179 : 246,
            letterSpacing: "-.036em",
          }}
        >
          Resolve
        </div>
      </div>
      <div
        style={{
          ...serif,
          fontSize: s ? 52 : 72,
          letterSpacing: "-.035em",
          opacity: p(f, 22, 50),
        }}
      >
        Meetings end. Decisions stay.
      </div>
      <div
        style={{
          ...mono,
          textAlign: "center",
          marginTop: s ? 120 : 82,
          opacity: p(f, 56, 76),
          translate: "0 " + (1 - p(f, 52, 87)) * 24 + "px",
        }}
      >
        <div
          style={{
            fontFamily: B.ui,
            fontSize: s ? 37 : 42,
            letterSpacing: "-.02em",
          }}
        >
          1-Command Docker
        </div>
        <div
          style={{
            padding: "22px 34px",
            background: ink,
            color: B.paper,
            margin: "20px auto 16px",
            fontSize: s ? 42 : 53,
            letterSpacing: 0,
          }}
        >
          <span style={{ color: B.signal }}>$ </span>docker compose up -d
          --build
        </div>
        <div style={{ fontSize: s ? 26 : 28, letterSpacing: 0 }}>
          From the repo · Local model for analysis
        </div>
      </div>
    </AbsoluteFill>
  );
}
