import test from "node:test";
import assert from "node:assert/strict";
import { parseChannel, channelKey } from "../src/channel.js";

test("shared mobile links, Unicode handles and tabs resolve to the channel", () => {
  assert.deepEqual(parseChannel("https://m.youtube.com/@Caf%C3%A9/videos?si=123"), parseChannel("@Café"));
  assert.equal(parseChannel("youtube.com/c/Example/").name, "Example");
  assert.equal(parseChannel("youtube.com/user/Example").name, "Example");
  assert.equal(channelKey(parseChannel("@TED").url), channelKey(parseChannel("@ted").url));
  const id = "UC" + "Ab".repeat(11);
  assert.equal(channelKey(parseChannel("youtube.com/channel/" + id).url), "https://www.youtube.com/channel/" + id);
});

test("video URLs, lookalikes and malformed links are rejected", () => {
  for (const value of ["youtube.com/watch?v=abcdefghijk", "youtube.com.evil.test/@TED",
    "youtube.com/channel/invalid", "youtu.be/abcdefghijk", "@", "youtube.com/@%FF"]) {
    assert.equal(parseChannel(value), null);
  }
});
