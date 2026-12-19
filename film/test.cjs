const assert = require("node:assert/strict"),
  fs = require("node:fs");
const { test } = require("node:test");
const cues = require("./cues.json"),
  captions = require("./src/captions.json"),
  take = require("./src/take.json");
test("60 Hz timeline, cut and cue boundaries", () => {
  assert.equal(cues.frames, 52 * cues.fps);
  assert.equal(cues.fps, 60);
  assert.equal(
    cues.cut.reduce((n, [a, b]) => n + b - a, 0),
    900,
  );
  for (const k of ["stamp", "paper", "keys", "gestures"])
    for (const f of cues[k]) assert(f >= 0 && f < 3120 && Number.isInteger(f));
  for (const [i, c] of captions.entries()) {
    assert(cues.shots.some(([at]) => at === Math.round(c.startMs * 0.06)));
    assert(c.endMs > c.startMs);
    if (i > 0) assert.equal(captions[i - 1].endMs, c.startMs);
    assert.doesNotMatch(
      c.text,
      /accuracy|never|zero cloud|100%|notarized|signed|https?:/i,
    );
  }
});
test("different real capture formats, continuous slider, checked row and report", () => {
  assert.equal(take.health, "healthy");
  for (const [name, width] of [
    ["wide", 1180],
    ["feed", 486],
    ["tall", 412],
  ]) {
    const { plates, dsf, width: w } = take[name];
    assert.equal(w, width);
    assert(dsf >= 2);
    for (const p of Object.values(plates)) {
      assert(p.path.startsWith(name + "/"));
      assert(fs.statSync("out/line03/" + p.path).size > 0);
    }
    for (const key of [
      "check",
      "checked",
      "count",
      "done",
      "send",
      "log",
      "flag",
      "evidence",
      "Reader",
      "Analyst",
      "Tracker",
      "draft",
      "unsupported",
      "ink",
    ])
      assert(plates[key], key);
    for (let i = 1; i <= 72; i++)
      assert(
        plates["slide" + i].pointer[0] > plates["slide" + (i - 1)].pointer[0],
      );
  }
});
test("rendered command matches project setup", () => {
  const readme = fs.readFileSync("README.md", "utf8");
  const [command] = readme.match(/^docker compose up .*$/m);
  const [, heading] = readme.match(/^### (Docker and local Ollama)$/m);
  const art = fs.readFileSync("film/src/Print.tsx", "utf8");
  assert(art.includes(command));
  assert(art.includes("README.md · " + heading));
});
