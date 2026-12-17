// Rebuild just the camera metadata from three real, locally retained take logs.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const read = (name) => fs.readFileSync("review/logs/film/" + name, "utf8");
const health = read("health.txt").trim();
assert.equal(health, "healthy");
const take = { health };
for (const name of ["wide", "feed", "tall"]) {
  const result = JSON.parse(read(name + "-draft.json"));
  const first = result.notes.unsupported?.[0];
  assert.equal(
    first?.kind,
    "decision",
    "Review the new model result before editing",
  );
  assert.match(first.title, /50 readers/i);
  const { width, height, dsf, plates } = JSON.parse(read(name + ".json"));
  assert(plates.unsupported && plates.checked && plates.log);
  for (const { path } of Object.values(plates)) {
    assert(path.startsWith(name + "/"));
    assert(fs.statSync("out/line03/" + path).size > 0);
  }
  take[name] = { width, height, dsf, plates };
}
// One line per shot keeps new framing measurements easy to diff.
const lines = Object.entries(take).map(([key, value]) => {
  const label = "  " + JSON.stringify(key) + ": ";
  if (key === "health") return label + JSON.stringify(value);
  const { plates, ...size } = value;
  const shots = Object.entries(plates).map(
    ([id, data]) => "    " + JSON.stringify(id) + ": " + JSON.stringify(data),
  );
  return (
    label +
    JSON.stringify(size).slice(0, -1) +
    ',"plates":{\n' +
    shots.join(",\n") +
    "\n  }}"
  );
});
const text = "{\n" + lines.join(",\n") + "\n}\n";
assert.deepEqual(JSON.parse(text), take);
fs.writeFileSync("film/src/take.json", text);
