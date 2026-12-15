import {
  AbsoluteFill,
  Img,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { B, p, S, serif, mono } from "./brand";
import type { Caption } from "@remotion/captions";
import subtitles from "./captions.json";
import capture from "./take.json";

type Rect = [number, number, number, number];
type Point = [number, number];
const data: Record<string, { path: string; box: Record<string, number[]> }> =
  capture;
const captions: Caption[] = subtitles;
const starts = [0, 150, 390, 660, 900, 1080, 1260, 1560, 1830, 2100, 2340];
const ink = "#14191e";
const at = (shot: string, id: string): Point => {
  const [x, y, w, h] = data[shot].box[id];
  return [x + w * 0.53, y + h * 0.55];
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = (a: Rect, b: Rect, t: number) =>
  a.map((n, i) => mix(n, b[i], t)) as Rect;

// Zoom and pointer have independent time curves. A still stands for every
// unchanged browser frame. The two live wipes advance through all 85 samples.
function shot(n: number, f: number, s: boolean) {
  let plate = "hero",
    box: Rect = [0, 0, 1200, 754],
    key = "",
    pulse = -100,
    pointer: Point | undefined;
  function move(
    to: Point,
    start: number,
    click: number,
    from: Point = [to[0] - 145, to[1] + 68],
  ) {
    const k = S(f, start, click - 8);
    pointer = [
      mix(from[0], to[0], k),
      mix(from[1], to[1], k) - Math.sin(k * Math.PI) * 19,
    ];
    pulse = f - click;
    if (f < start - 8 || f > click + 22) pointer = undefined;
  }
  switch (n) {
    case 1:
      plate = f < 164 ? "hero" : "trace";
      box = blend(
        s ? [36, 186, 595, 502] : [0, 0, 1200, 765],
        [632, 154, 568, 555],
        S(f, 57, 126),
      );
      move(at("hero", "source"), 123, 164);
      break;
    case 2:
      plate = f < 65 ? "before" : "wipe" + Math.min(84, f - 65);
      box = blend([40, 270, 1120, 574], [66, 291, 690, 465], S(f, 69, 118));
      move(at("before", "run"), 16, 65);
      break;
    case 3:
      plate = f < 160 ? "record" : "evidence";
      box = blend(
        s ? [37, 249, 646, 291] : [0, 75, 1200, 715],
        [37, 382, 646, 147],
        S(f, 17, 95),
      );
      move(at("record", "line"), 105, 160);
      break;
    case 4:
      plate = "evidence";
      box = blend([709, 250, 454, 603], [709, 389, 454, 297], S(f, 0, 55));
      break;
    case 5:
      plate = "evidence";
      box = blend([37, 535, 646, 364], [39, 767, 642, 124], S(f, 26, 79));
      move([358, 863], 87, 165, [555, 808]);
      break;
    case 6:
      plate =
        f < 32
          ? "editor"
          : f < 40
            ? "letterL"
            : f < 48
              ? "lettere"
              : f < 94
                ? "lettero"
                : f < 180
                  ? "filled"
                  : "saved";
      box = f < 180 ? [320, 233, 560, 494] : [37, 592, 646, 125];
      if (f < 130) move(at("editor", "due"), 47, 94, at("editor", "owner"));
      else if (f < 180)
        move(at("editor", "save"), 124, 178, at("editor", "due"));
      break;
    case 7: {
      const letters = Math.min(7, Math.max(0, Math.floor((f - 48) / 6)));
      plate =
        f < 22
          ? "ink"
          : f < 165
            ? letters
              ? "key" + letters
              : "palette"
            : "hit";
      box =
        f < 22
          ? [37, 535, 646, 364]
          : f < 165
            ? letters < 3
              ? [320, 154, 560, 311]
              : [320, 298, 560, 364]
            : [37, 526, 646, 255];
      if (f >= 17 && f < 101) key = "⌘ K";
      if (f >= 155 && f < 202) key = "Return";
      break;
    }
    case 8:
      plate = "dashboard";
      box = blend(
        s ? [753, 334, 447, 469] : [0, 0, 1200, 761],
        [792, 355, 390, 316],
        S(f, 75, 153),
      );
      move(at("dashboard", "first"), 166, 250, [1103, 655]);
      break;
    case 9: {
      const steps = [25, 66, 107, 149];
      const targets = ["md", "csv", "ics", "hook"].map((id) =>
        at("exports", id),
      );
      const i = steps.filter((t) => f >= t).length;
      plate = ["exports", "md", "csv", "ics", "webhook"][i];
      box = i === 4 ? [320, 202, 560, 172] : [629, 146, 553, 105];
      if (i < 4) {
        move(
          targets[i],
          i === 0 ? -8 : steps[i - 1] + 20,
          steps[i],
          i ? targets[i - 1] : [650, 215],
        );
        if (i && f - steps[i - 1] < 20) {
          pointer = targets[i - 1];
          pulse = f - steps[i - 1];
        }
      }
      break;
    }
    case 10:
      plate = f < 86 ? "offline" : "off" + Math.min(84, f - 86);
      box = blend(
        [890, 173, 292, 91],
        s ? [66, 291, 690, 465] : [42, 169, 1118, 670],
        S(f, 41, 85),
      );
      if (!s) move(at("offline", "run"), 66, 86);
      break;
  }
  return { plate, box, pointer, pulse, key };
}
function Cursor({ x, y, age }: { x: number; y: number; age: number }) {
  const t = p(age, 0, 27);
  return (
    <div style={{ position: "absolute", left: x, top: y }}>
      {age >= 0 && age < 27 ? (
        <div
          style={{
            position: "absolute",
            width: 118,
            height: 118,
            left: -59,
            top: -59,
            borderRadius: "50%",
            border: "5px solid " + B.signal,
            scale: 0.12 + t,
            opacity: 1 - t,
          }}
        />
      ) : null}
      <svg
        width="55"
        height="67"
        viewBox="0 0 50 60"
        style={{
          position: "absolute",
          top: -4,
          left: -4,
          scale: age >= 0 && age < 12 ? 0.84 + 0.16 * p(age, 0, 12) : 1,
          filter: "drop-shadow(0 3px 3px #0006)",
        }}
      >
        <path
          d="M4 4L8 48L19 36L29 56L38 52L28 32L45 31Z"
          stroke="white"
          strokeWidth="3"
          strokeLinejoin="round"
          fill="#14191e"
        />
      </svg>
    </div>
  );
}
export function Camera({ n }: { n: number }) {
  const f = useCurrentFrame(),
    { width: w, height: h, fps } = useVideoConfig(),
    s = w < h;
  const {
    plate,
    box: [x, y, width, height],
    pointer,
    pulse,
    key,
  } = shot(n, f, s);
  const dark = n >= 7 && n <= 9;
  const side = !s && [4, 6, 7, 8].includes(n);
  const large = n === 1 || n === 2 || n === 8 || n === 10;
  const opening = n === 8 && !s ? 1 - S(f, 61, 153) : 0;
  const scale = Math.min(
    (side ? 1050 + 660 * opening : w - (s ? 128 : large ? 136 : 218)) / width,
    (h - (s ? 480 : side ? 134 : n === 1 ? 96 : 284)) / height,
    s ? 2.5 : 2.95,
  );
  const aw = width * scale,
    ah = height * scale;
  const left = (side ? 1290 - 330 * opening : w / 2) - aw / 2,
    top = (h - ah) / 2 + (side || n === 1 ? 0 : s ? (n === 9 ? -80 : 102) : 86);
  const cap =
    captions.find(
      (c) =>
        c.startMs <= ((starts[n] + f) / fps) * 1000 + 0.01 &&
        c.endMs > ((starts[n] + f) / fps) * 1000 + 0.01,
    ) ?? captions[n - 1];
  const intro = p(f, 0, 25);
  const bg = dark ? "#101417" : B.paper;
  return (
    <AbsoluteFill style={{ background: bg, color: dark ? B.paper : B.ink }}>
      {n !== 1 ? (
        <div
          style={{
            position: "absolute",
            width: side ? 650 : w - 156,
            left: side ? 92 : 78,
            ...(side
              ? { top: 0, height: h }
              : { bottom: s ? h / 2 + 365 : h - top + 39 }),
            display: "flex",
            flexDirection: "column",
            alignItems: side ? "flex-start" : "center",
            justifyContent: "center",
            textAlign: side ? "left" : "center",
            ...serif,
            fontSize: side ? 121 : s ? 81 : 98,
            lineHeight: 1.05,
            letterSpacing: "-.025em",
            wordSpacing: ".018em",
            textWrap: "balance",
            opacity: intro * (1 - opening),
            translate: "0 " + (1 - intro) * 32 + "px",
          }}
        >
          <div>{cap.text}</div>
          {side ? (
            <svg
              width={320}
              height={44}
              viewBox="0 0 320 44"
              style={{ marginTop: 30 }}
            >
              <path
                d="M2 27Q117 3 307 17L154 31"
                fill="none"
                strokeWidth="7"
                stroke={B.signal}
                pathLength="1"
                strokeDasharray="1"
                strokeDashoffset={1 - S(f, 20, 59)}
              />
            </svg>
          ) : null}
        </div>
      ) : null}
      <div
        style={{
          position: "absolute",
          left,
          top,
          width: aw,
          height: ah,
          scale: 0.975 + 0.025 * intro,
          boxShadow: "0 3px 4px #100b0622,0 28px 60px -20px #08030046",
          borderRadius: 10,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            overflow: "hidden",
            borderRadius: 10,
            outline: "1px solid " + (dark ? "#ffffff52" : "#23160750"),
          }}
        >
          <Img
            src={staticFile(data[plate].path)}
            style={{
              position: "absolute",
              width: 1200 * scale,
              height: 960 * scale,
              left: -x * scale,
              top: -y * scale,
            }}
          />
        </div>
        {pointer &&
        pointer[0] > x &&
        pointer[0] < x + width - 12 &&
        pointer[1] > y &&
        pointer[1] < y + height - 12 ? (
          <Cursor
            x={(pointer[0] - x) * scale}
            y={(pointer[1] - y) * scale}
            age={pulse}
          />
        ) : null}
      </div>
      {key ? (
        <div
          style={{
            position: "absolute",
            left: side ? 92 : 0,
            width: side ? 300 : w,
            display: "flex",
            justifyContent: side ? "flex-start" : "center",
            bottom: side ? 180 : s ? h / 2 - 530 : 53,
            gap: 15,
          }}
        >
          {key.split(" ").map((k) => (
            <div
              key={k}
              style={{
                ...mono,
                background: B.sheet,
                color: ink,
                borderRadius: 12,
                boxShadow: "0 6px 0 #aea89f",
                fontSize: 43,
                padding: "10px 24px",
              }}
            >
              {k}
            </div>
          ))}
        </div>
      ) : null}
    </AbsoluteFill>
  );
}
