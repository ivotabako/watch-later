// The persisted v1 format uses "t" for the optional YouTube start time.
/** @typedef {{id: string, t: string}} Video */
const VIDEO_ID = /^[\w-]{11}$/;
const TIMESTAMP = /^[0-9hms]{0,20}$/;
const YOUTUBE_HOSTS = new Set(["youtube.com", "m.youtube.com", "music.youtube.com"]);
const VIDEO_PATHS = new Set(["shorts", "embed", "live"]);

export function isVideo(value) {
  return (
    typeof value?.id === "string" &&
    VIDEO_ID.test(value.id) &&
    typeof value.t === "string" &&
    TIMESTAMP.test(value.t)
  );
}

function extractId(url) {
  const host = url.hostname.replace(/^www\./, "");
  const [, route, id] = url.pathname.split("/");

  if (host === "youtu.be") return route;
  if (!YOUTUBE_HOSTS.has(host)) return null;
  if (route === "watch") return url.searchParams.get("v");
  return VIDEO_PATHS.has(route) ? id : null;
}

/** Keep only playback data. Discard tracking and playlist parameters.
 * @returns {Video | null}
 */
export function parseVideo(input) {
  const text = input.trim();
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : "https://" + text);
  } catch {
    return null;
  }

  const start = url.searchParams.get("t") || url.searchParams.get("start") || "";
  const video = { id: extractId(url), t: TIMESTAMP.test(start) ? start : "" };
  return isVideo(video) ? video : null;
}

export function playbackUrl({ id, t }) {
  return "https://youtu.be/" + id + (t ? "?t=" + t : "");
}

export function thumbnailUrl({ id }) {
  return "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg";
}
