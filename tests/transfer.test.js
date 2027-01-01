import test from "node:test";
import assert from "node:assert/strict";
import { mergeChannels, exportChannels } from "../src/transfer.js";

const file = { version: 1, work: ["@Beta", "@Alpha"], fun: ["@Gamma"] };

test("channel backups preserve both orders without device metadata", () => {
  const { next } = mergeChannels([], file);
  const text = exportChannels(next.map(c => ({ ...c, image: "private" })));
  assert.ok(!text.includes("private"));
  assert.deepEqual(mergeChannels([], JSON.parse(text)).next, next);
  assert.deepEqual(mergeChannels(next, file), { next, skipped: 3 });
});

test("merge keeps existing categories and skips repeats within a file", () => {
  const { next, skipped } = mergeChannels([{ url: "https://www.youtube.com/@alpha" }],
    { ...file, fun: ["@beta", "@Gamma"] });
  assert.equal(skipped, 2);
  assert.equal(next.length, 3);
  assert.equal(next[2].category, "Fun");
});

test("invalid files fail atomically", () => {
  const existing = [];
  for (const bad of [null, {}, { ...file, version: 2 }, { ...file, fun: [42] },
    { ...file, fun: ["https://example.com/@Alpha"] }]) {
    assert.throws(() => mergeChannels(existing, bad));
    assert.deepEqual(existing, []);
  }
});
