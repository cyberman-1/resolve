import { AbsoluteFill, Img, staticFile, useVideoConfig } from "remotion";
import { B, S, p, mono, serif } from "./brand";
import type { Caption } from "@remotion/captions";
import labels from "./captions.json";
import take from "./take.json";
type Plate = {
  box: Record<string, number[]>;
  path: string;
  pointer?: number[];
};
type Point = [number, number];
type Rect = [number, number, number, number];
const captions: Caption[] = labels;
const mid = ([x, y, w, h]: number[]): Point => [x + w / 2, y + h / 2];
const interp = (from: number[], to: number[], t: number) =>
  from.map((n, i) => n + (to[i] - n) * t);
const pad = ([x, y, w, h]: number[], a = 10, b = a): Rect => [
  x - a,
  y - b,
  w + 2 * a,
  h + 2 * b,
];
const span = ([x, y, w, h]: number[], [a, b, c, d]: number[]): Rect => [
  Math.min(x, a),
  Math.min(y, b),
  Math.max(x + w, a + c) - Math.min(x, a),
  Math.max(y + h, b + d) - Math.min(y, b),
];
function Pointer({ x, y, age }: { x: number; y: number; age: number }) {
  const t = p(age, 0, 28);
  return (
    <svg
      width="140"
      height="140"
      viewBox="-70 -70 140 140"
      style={{
        position: "absolute",
        left: x - 70,
        top: y - 70,
        overflow: "visible",
      }}
    >
      {age >= 0 && (
        <circle
          r={9 + 42 * t}
          fill="none"
          stroke={B.signal}
          strokeWidth={6}
          opacity={1 - t}
        />
      )}
      <path
        transform={`scale(${age >= 0 ? 0.84 + 0.16 * p(age, 0, 11) : 1})`}
        d="M0 0L4 44L15 32L25 52L34 48L24 28L41 27Z"
        fill={B.ink}
        stroke={B.sheet}
        strokeWidth={3}
        strokeLinejoin="round"
      />
    </svg>
  );
}
function Keycaps() {
  return (
    <div style={{ display: "flex", gap: 12 }}>
      {["cmd", "K"].map((k) => (
        <div
          key={k}
          style={{
            ...mono,
            fontSize: 41,
            letterSpacing: 0,
            display: "grid",
            placeItems: "center",
            background: B.paper,
            color: B.ink,
            width: 70,
            height: 65,
            borderRadius: 9,
            boxShadow: "0 5px #aaa393",
          }}
        >
          {k === "K" ? (
            k
          ) : (
            <svg width="35" height="35" viewBox="0 0 36 36">
              <path
                d="M12 12H7A5 5 0 1 1 12 7V29A5 5 0 1 1 7 24H29A5 5 0 1 1 24 29V7A5 5 0 1 1 29 12Z"
                stroke={B.ink}
                strokeWidth={3}
                fill="none"
              />
            </svg>
          )}
        </div>
      ))}
    </div>
  );
}
export function Camera({ f }: { f: number }) {
  const { width: w, height: h, id } = useVideoConfig(),
    v = h > w;
  const data = v ? (h > 1500 ? take.tall : take.feed) : take.wide;
  const plates: Record<string, Plate> = data.plates,
    W = data.width,
    H = data.height;
  const box = (name: string) => plates[name].box;
  const cap = captions.find(
    (c) => f >= c.startMs * 0.06 && f < c.endMs * 0.06,
  )!;
  const start = Math.round(cap.startMs * 0.06),
    t = f - start,
    dark = f >= 1620 && f < 2040;
  let key = "hero",
    rect: Rect = [0, 0, W, H],
    age = -1,
    pointer: Point | undefined;
  function press(target: number[], at: number, from?: Point, lead = 30) {
    const end = mid(target),
      a = from ?? [end[0] - 100, end[1] + 42];
    const u = S(f, at - lead, at - 3);
    if (f < at - lead || f > at + 21) return;
    pointer = interp(a, end, u) as Point;
    pointer[1] -= Math.sin(Math.PI * u) * 12;
    age = f - at;
  }

  const top = (r: number[], height: number) =>
    [r[0], r[1], r[2], height] as Rect;
  const entry = box("record");
  const side = !v && [660, 1350, 1620, 1890].includes(start);
  if (start === 300) {
    const r = box("hero");
    rect = interp(
      [0, 0, W, r.gesture[1] + r.gesture[3]],
      pad(r.gesture, 10, 0),
      S(f, 365, 456),
    ) as Rect;
  } else if (start === 480) {
    key = f < 540 ? "paper" : "context";
    const b = box(key);
    if (f < 540) {
      rect = pad(b.gesture, 10, 0);
      press(b.press, 540);
    } else {
      const tight = v
        ? b.context
        : top([b.line[0], b.context[1], 572], b.context[3]);
      rect =
        f < 575 ? pad(span(b.gesture, b.context), 10, 0) : pad(tight, 8, 0);
    }
  } else if (start === 660) {
    key = "record";
    rect = pad(span(entry.summary, entry.decision), 15, 8);
  } else if (start === 840) {
    key = f < 870 ? "drag" : "drop";
    const { zone, submit } = box(key);
    rect = pad(span(zone, submit), 7, 2);
    if (f < 893) press(zone, 870, undefined, 28);
    else press([submit[0] + 10, submit[1] + 27, 8, 8], 923, mid(zone));
  } else if (start === 930) {
    const ramp = S(f, 910, 1080);
    key = ramp < 0.17 ? "Reader" : ramp < 0.68 ? "Analyst" : "Tracker";
    const b = box(key);
    rect = pad(b.steps, 5, 3);
  } else if (start === 1050) {
    key = "unsupported";
    const b = box(key);
    rect = pad(top(b.section, b.first[1] + b.first[3] - b.section[1]), 14, 0);
  } else if (start === 1140) {
    if (f < 1200) {
      key = "record";
      rect = pad(span(entry.summary, entry.actions), 14, 0);
      press(entry.ref, 1200, [entry.ref[0] + 155, entry.ref[1] + 24]);
    } else {
      key = "evidence";
      rect = pad(box(key).line, 10, 70);
    }
  } else if (start === 1260) {
    key = "flag";
    const b = box(key);
    rect = pad(b.task, 10, 1);
    press(b.flag, 1350);
  } else if (start === 1350) {
    key =
      f < 1374
        ? "edit"
        : f < 1382
          ? "typeL"
          : f < 1390
            ? "typee"
            : f < 1410
              ? "typeo"
              : f < 1470
                ? "filled"
                : "saved";
    const b = box(key);
    if (key === "saved") {
      rect = pad(b.task, 8, 1);
    } else {
      rect = pad(b.dialog, 0);
      if (v && h < 1500) rect = pad(span(b.owner, b.save), 8, 29);
      if (f < 1428) press(b.due, 1410, mid(b.owner), 18);
      else press(b.save, 1470, mid(b.due));
    }
  } else if (start === 1500) {
    key = f < 1560 ? "check" : "checked";
    const b = box(key);
    rect = pad(b.task, 10, 0);
    press(b.check, 1560, [b.check[0] + 120, b.check[1] + 18]);
  } else if (start === 1620) {
    key =
      f < 1660
        ? "palette"
        : f < 1670
          ? "query5"
          : f < 1740
            ? "query50"
            : "found";
    const b = box(key);
    rect = b.decision
      ? pad(b.decision)
      : top(
          b.panel,
          b.hit
            ? b.hit[1] + b.hit[3] - b.panel[1] + 2
            : b.input[1] + b.input[3] - b.panel[1] + 10,
        );
    if (b.hit) press(b.hit, 1740);
  } else if (start === 1770) {
    const taps = [1790, 1825, 1860, 1890],
      i = taps.filter((n) => n <= f).length;
    key = ["exports", "md", "csv", "ics"][i];
    if (i && f - taps[i - 1] > 13) key = "exports";
    const b = box(key),
      buttons = [b.md, b.csv, b.ics, b.hook];
    rect = pad(b.rail, 9, 22);
    if (i && f - taps[i - 1] < 14) press(buttons[i - 1], taps[i - 1]);
    else
      press(
        buttons[i],
        taps[i],
        i ? mid(buttons[i - 1]) : [b.md[0] + 72, b.md[1] + 21],
        i ? 22 : 20,
      );
  } else if (start === 1890) {
    key = f < 1966 ? "send" : "log";
    const b = box(key);
    if (key === "send") {
      rect = pad(b.dialog, 0);
      if (!v) rect[3] -= 20;
      press(
        [
          b.confirm[0] + b.confirm[2] - 12,
          b.confirm[1] + b.confirm[3] - 10,
          4,
          4,
        ],
        1965,
        [b.confirm[0] + 209, b.confirm[1] + 20],
      );
    } else {
      rect = pad(span(b.sign, b.attempt), 10, 2);
      if (!v) rect[2] = 505;
    }
  } else {
    const i = Math.min(72, Math.max(0, f - 2100));
    key = f < 2100 ? "offline" : f <= 2172 ? "slide" + i : "brief";
    const b = box("offline"),
      r = span(b.bar, b.spread);
    rect = f < 2096 ? pad(b.bar, 5, 3) : pad(r, 4);
    if (f >= 2190) rect = pad(box("brief").decision, v ? 22 : 8, 2);
    if (f >= 2100 && f <= 2172) pointer = plates[key].pointer as Point;
  }
  const [x, y, rw, rh] = rect;
  const capArea = side ? 665 : 0,
    available = w - capArea - (v ? 128 : 182);
  const scale = Math.min(
    available / rw,
    (h - (v ? 465 : side ? 178 : 388)) / rh,
    data.dsf,
  );
  const zoom =
    1 +
    (start === 300 || start === 1500 || start === 1620 ? 0 : 0.045) *
      S(t, 0, (cap.endMs - cap.startMs) * 0.06);
  const aw = rw * scale,
    ah = rh * scale;
  const left = capArea + (w - capArea - aw) / 2;
  const topY =
    start === 1620
      ? v
        ? h * 0.45
        : 340
      : (h - ah) / 2 + (side ? 0 : v ? 122 : 104);
  const counter = plates[f < 1560 ? "count" : "done"],
    stat = v ? pad(counter.box.stats, 12, 3) : counter.box.stats;
  const ratio = Math.min((w - 170) / stat[2], v ? 2.1 : 2.4);
  const bg = dark ? "#14191e" : B.paper,
    fg = dark ? B.paper : B.ink;
  const capY = side
    ? 360
    : v
      ? start === 1500
        ? h * 0.14
        : start === 1620
          ? h * 0.22
          : Math.max(94, topY - 296)
      : start === 300
        ? 94
        : Math.min(147, topY - 185);
  return (
    <AbsoluteFill style={{ background: bg, color: fg }}>
      <div
        style={{
          position: "absolute",
          left: v ? 80 : 94,
          top: capY,
          width: side ? 548 : w - (v ? 160 : 190),
          ...serif,
          fontSize: side ? 105 : v ? 73 : 92,
          lineHeight: 1.04,
          letterSpacing: "-.018em",
          wordSpacing: ".03em",
          textWrap: "balance",
          opacity: p(t, -9, 16),
          translate: `0 ${18 * (1 - p(t, 0, 22))}px`,
        }}
      >
        {id === "Short" && start === 1140 ? captions[0].text : cap.text}
        <div
          style={{
            height: 7,
            width: side ? 236 : 164,
            background: dark ? B.signal : B.rust,
            marginTop: 24,
            scale: `${S(t, -8, 24)} 1`,
            transformOrigin: "left",
          }}
        />
      </div>
      {start === 1500 && (
        <div
          style={{
            position: "absolute",
            width: stat[2] * ratio,
            height: stat[3] * ratio,
            left: (w - stat[2] * ratio) / 2,
            top: topY - ah / 2 - stat[3] * ratio + 74,
            overflow: "hidden",
          }}
        >
          <Img
            src={staticFile(counter.path)}
            style={{
              position: "absolute",
              width: W * ratio,
              height: H * ratio,
              left: -stat[0] * ratio,
              top: -stat[1] * ratio,
            }}
          />
        </div>
      )}
      {start === 1620 && f < 1740 && (
        <div
          style={{
            position: "absolute",
            top: v ? capY - 99 : 679,
            right: v ? 80 : undefined,
            left: v ? undefined : 98,
          }}
        >
          <Keycaps />
        </div>
      )}
      <div
        style={{
          position: "absolute",
          left,
          top: topY + (start === 1500 ? 124 : 0),
          width: aw,
          height: ah,
          scale: zoom,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            overflow: "hidden",
            outline: `1px solid ${dark ? "#f3efe677" : "#12110f55"}`,
            boxShadow: "0 20px 40px -23px #12110f60",
          }}
        >
          <Img
            src={staticFile(plates[key].path)}
            style={{
              position: "absolute",
              width: W * scale,
              height: H * scale,
              left: -x * scale,
              top: -y * scale,
            }}
          />
        </div>
        {pointer && (
          <Pointer
            x={(pointer[0] - x) * scale}
            y={(pointer[1] - y) * scale}
            age={age}
          />
        )}
      </div>
    </AbsoluteFill>
  );
}
