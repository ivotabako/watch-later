import test from "node:test";
import assert from "node:assert/strict";
import { parseVideo, playbackUrl } from "../src/video.js";
import { loadQueue, saveQueue, prependLink, removeLink } from "../src/queue.js";

const first = { id: "abcdefghijk", t: "" };
const second = { id: "A12345678_-", t: "30" };

test("recognizes supported YouTube routes", () => {
  for (const link of [
    "https://youtu.be/abcdefghijk",
    "www.youtube.com/watch?v=abcdefghijk",
    "m.youtube.com/shorts/abcdefghijk",
    "music.youtube.com/watch?v=abcdefghijk",
    "youtube.com/embed/abcdefghijk",
    "youtube.com/live/abcdefghijk",
  ])
    assert.deepEqual(parseVideo(link), first, link);
});

test("keeps timestamps and drops sharing parameters", () => {
  const video = parseVideo(" https://youtu.be/abcdefghijk?si=secret&start=1m5s ");
  assert.equal(playbackUrl(video), "https://youtu.be/abcdefghijk?t=1m5s");
  assert.deepEqual(parseVideo("youtu.be/abcdefghijk?t=invalid"), first);
});

test("rejects malformed links, unrelated domains and invalid IDs", () => {
  for (const link of [
    "",
    "http://",
    "youtu.be/abc",
    "youtube.com/watch",
    "youtube.com.example.org/watch?v=abcdefghijk",
  ]) {
    assert.equal(parseVideo(link), null, link);
  }
});

test("duplicates and removals preserve the original snapshot for undo", () => {
  const previous = Object.freeze([first]);
  assert.equal(prependLink(previous, { ...first, t: "15" }), previous);
  const next = prependLink(previous, second);
  assert.deepEqual(next, [second, first]);
  assert.deepEqual(removeLink(next, first.id), [second]);
  assert.equal(next.length, 2);
});

test("reads and writes the original version 1 storage contract", () => {
  const raw = '[{"id":"abcdefghijk","t":""}]';
  const storage = {
    getItem(key) {
      assert.equal(key, "later.youtube.v1");
      return raw;
    },
    setItem(key, value) {
      assert.equal(key, "later.youtube.v1");
      assert.equal(value, raw);
    },
  };
  assert.deepEqual(loadQueue(storage), [first]);
  saveQueue(storage, [first]);
});

test("distinguishes missing data from unreadable data", () => {
  assert.deepEqual(loadQueue({ getItem: () => null }), []);
  for (const raw of ["{", "null", "[null]", '[{"id":"broken","t":""}]']) {
    assert.throws(() => loadQueue({ getItem: () => raw }));
  }
});

import { parseLink, isLink, destination } from "../src/link.js";

test("ordinary links keep the document, query and fragment", () => {
  const url = "https://example.org/report.pdf?q=a%20b#page=3";
  assert.deepEqual(parseLink(url.slice(8)), { url });
  assert.equal(destination(parseLink(url)), url);
  assert.deepEqual(parseLink("http://example.org/"), { url: "http://example.org/" });
  assert.deepEqual(parseLink("youtu.be/abcdefghijk"), first);
});

test("rejects executable URLs and invalid stored destinations", () => {
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,test",
    "file:///tmp/x",
    "not a link",
    "https://",
  ]) {
    assert.equal(parseLink(url), null);
    assert.equal(isLink({ url }), false);
  }
});

test("mixed queues preserve old videos, deduplicate and remove by destination", () => {
  const page = parseLink("example.org");
  const mixed = prependLink([first], page);
  assert.equal(prependLink(mixed, parseLink("https://example.org/")), mixed);
  assert.deepEqual(loadQueue({ getItem: () => JSON.stringify(mixed) }), mixed);
  assert.deepEqual(removeLink(mixed, page.url), [first]);
});
