// Stereo original score and foley. Every event starts at an integral 48 kHz sample.
const fs = require("node:fs"),
  { execFileSync } = require("node:child_process");
const cues = require("./cues.json"),
  sr = 48000,
  F = sr / cues.fps,
  N = F * cues.frames;
const out = "out/stems/",
  assets = "out/line03/",
  tau = Math.PI * 2;
fs.mkdirSync(out, { recursive: true });
fs.mkdirSync(assets, { recursive: true });
let seed = 503;
const random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const mix = new Float32Array(N * 2);
function layer(name, play) {
  const data = new Float32Array(N * 2);
  function voice(frame, len, amp, pan, attack, decay, low, high, synth) {
    let lo = 0,
      hi = 0,
      body = 0;
    const filter = (hz) => 1 - Math.exp((-tau * hz) / sr),
      l = filter(low),
      h = filter(high);
    const start = frame * F,
      end = Math.min(N - start, Math.round(len * sr));
    for (let i = 0; i < end; i++) {
      const t = i / sr,
        f = i / end,
        x = synth(t, f, 2 * random() - 1);
      lo += (x - lo) * l;
      body += (lo - body) * l;
      hi += (body - hi) * h;
      const env =
        Math.sin((Math.min(1, t / attack) * Math.PI) / 2) ** 2 *
        Math.exp(-decay * t) *
        Math.min(1, (1 - f) * 14) ** 2;
      const a = (body - hi) * amp * env;
      data[2 * (i + start)] += a * (1 - pan);
      data[2 * (i + start) + 1] += a * (1 + pan);
    }
  }
  play(voice);
  const [a, b] = cues.silence;
  for (let i = 0; i < N; i++) {
    const gain = Math.min(
      1,
      Math.max(0, (a * F - i) / (sr * 0.023), (i - b * F) / (sr * 0.003)),
      (N - 1 - i) / (sr * 0.27),
    );
    for (let j = 0; j < 2; j++) {
      let k = 2 * i + j;
      data[k] *= gain;
      mix[k] += data[k];
    }
  }
  write(out + name + ".wav", data);
}
const sin = Math.sin,
  note = (f) => (t) => sin(tau * f * t);
function write(path, data) {
  execFileSync(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-y",
      "-f",
      "f32le",
      "-ar",
      "48000",
      "-ac",
      "2",
      "-i",
      "-",
      "-c:a",
      "pcm_f32le",
      path,
    ],
    { input: Buffer.from(data.buffer) },
  );
}
layer("pen", (v) => {
  for (const [at, length] of cues.ink) {
    const d = length / 60;
    v(
      at,
      d,
      0.108,
      -0.14,
      0.028,
      0.65,
      3980,
      1190,
      (t, f, n) =>
        n *
        (0.52 + 0.31 * sin(47 * t + 5 * sin(t * 6)) + 0.17 * sin(157 * t)) *
        sin(Math.PI * f) ** 0.6,
    );
    v(
      at,
      d,
      0.007,
      0.19,
      0.023,
      2,
      2550,
      490,
      (t, f) => sin(7900 * t + sin(t * 45) * 4) * sin(Math.PI * f) ** 2,
    );
  }
});
layer("paper", (v) => {
  for (const at of cues.paper)
    for (let i = 0; i < 4; i++) {
      v(
        at + 2 * i,
        0.21 + random() * 0.2,
        0.054,
        (i - 2) * 0.21,
        0.064,
        9,
        1100 + random() * 1350,
        470,
        (t, f, n) => n * (1 + 0.2 * sin(187 * t)),
      );
    }
});
layer("stamp", (v) => {
  for (const at of cues.stamp) {
    v(at, 0.46, 0.29, 0.03, 0.006, 13, 260, 32, (t) =>
      sin(tau * (75 * t - 20 * t * t) + 1.8 * (1 - Math.exp(-85 * t))),
    );
    v(
      at,
      0.24,
      0.49,
      -0.03,
      0.003,
      32,
      1200,
      120,
      (t, f, n) => n + 0.4 * sin(tau * 238 * t),
    );
    v(at + 2, 0.3, 0.14, 0.08, 0.007, 21, 1950, 600, (t, f, n) => n);
  }
});
layer("keycaps", (v) => {
  for (const at of cues.keys) {
    const hz = 380 + random() * 170,
      pan = random() * 0.36 - 0.18;
    for (const offset of [0, 4]) {
      v(
        at + offset,
        0.13,
        offset ? 0.09 : 0.22,
        pan,
        0.002,
        42,
        2900,
        240,
        (t, f, n) =>
          n + 0.45 * sin(tau * hz * t) + 0.21 * sin(tau * hz * 2.71 * t),
      );
    }
  }
});
layer("pulse", (v) => {
  const chord = [1, 1.5, 2, 2.5, 3, 4],
    line = [2, 4, 1, 3, 5, 4, 2, 1, 4, 3, 5, 2, 1, 3, 4, 1];
  for (const [at, hz] of cues.harmony) {
    for (const [i, k] of [1, 1.5, 2, 3].entries()) {
      v(
        at + i * 2,
        3.6,
        0.083 / (1 + i * 0.5),
        i % 2 ? 0.36 : -0.31,
        0.14,
        1,
        980,
        55,
        (t) =>
          sin(tau * hz * k * t + 0.1 * sin(6 * t)) +
          0.34 * sin(tau * (hz * k + 0.55) * t),
      );
    }
  }
  for (const [a, b, step] of cues.pulse)
    for (let at = a, j = 0; at < b; at += step, j++) {
      const root = cues.harmony.filter(([f]) => f <= at).at(-1)[1],
        f = root * chord[line[j % 16]];
      const gain =
        (j % 4 === 0 ? 1 : 0.55) * (at >= 840 && at < 1080 ? 1.26 : 1);
      v(
        at,
        1.42,
        0.071 * gain,
        j % 2 ? 0.23 : -0.21,
        0.014,
        3.8,
        1620,
        87,
        (t) =>
          sin(tau * f * t + 0.09 * sin(t * 20)) +
          0.29 * sin(tau * f * 2.005 * t) * Math.exp(-7 * t) +
          0.11 * sin(tau * f * 3.01 * t),
      );
      if (j % 2 === 0)
        v(at, 0.54, 0.16 * gain, 0, 0.014, 7, 260, 28, note(root / 2));
      if (step < 30)
        v(at, 0.16, 0.042, 0.32, 0.005, 20, 4800, 2500, (t, f, n) => n);
    }
});
layer("resolve", (v) => {
  [73.416, 146.83, 220, 293.66, 369.99, 440, 659.26, 880].forEach((f, i) => {
    for (const side of [-1, 1])
      v(
        cues.resolve + i,
        5.5,
        0.078 / (1 + 0.23 * i),
        0.36 * side,
        0.023 + i * 0.006,
        0.65 + 0.09 * i,
        2350,
        36,
        (t) =>
          sin(tau * f * (1 + side * 0.00086) * t) +
          0.26 * sin(tau * f * 2 * t) * Math.exp(-1.2 * t),
      );
  });
});
// Cross-channel early reflections, cut before the offline gap.
for (const delay of [1777, 2641, 4561, 7277]) {
  for (let i = delay; i < N; i++) {
    if (i >= cues.silence[0] * F && i < cues.silence[1] * F) continue;
    const gain =
      0.13 *
      Math.min(1, Math.abs(i - cues.silence[0] * F) / 1500, (N - i) / 8000);
    for (const j of [0, 1])
      mix[2 * i + j] += mix[(i - delay) * 2 + 1 - j] * gain;
  }
}
write(out + "mix.wav", mix);
const short = new Float32Array(900 * F * 2);
let k = 0;
for (const [a, b] of cues.cut)
  for (let i = a * F; i < b * F; i++) {
    const fade = Math.min(1, (i - a * F) / 380, (b * F - i - 1) / 740);
    for (const j of [0, 1]) short[k++] = mix[i * 2 + j] * fade;
  }
write(out + "cut.wav", short);
for (const name of ["mix", "cut"]) {
  const file = out + name + ".wav";
  const filter = "loudnorm=I=-14:TP=-1.8:LRA=9";
  const info = require("node:child_process").spawnSync(
    "ffmpeg",
    [
      "-hide_banner",
      "-i",
      file,
      "-af",
      filter + ":print_format=json",
      "-f",
      "null",
      "-",
    ],
    { encoding: "utf8" },
  ).stderr;
  const m = JSON.parse(
    info.slice(info.lastIndexOf("{"), info.lastIndexOf("}") + 1),
  );
  console.log(name, m);
  const pass =
    filter +
    `:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`;
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-y",
    "-i",
    file,
    "-af",
    pass,
    "-ar",
    "48000",
    "-c:a",
    "pcm_s24le",
    assets + name + ".wav",
  ]);
}
