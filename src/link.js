import { isVideo, parseVideo, playbackUrl } from "./video.js";

// Keep the original video records intact. Ordinary links retain the full
// destination, including query parameters and document fragments.
function webAddress(text) {
  try {
    const url = new URL(text);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    if (url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function parseLink(input) {
  const text = input.trim();
  const explicit = /^https?:\/\//i.test(text);
  // Accept pasted bare domains, but don't treat arbitrary words as hosts.
  if (!explicit && !/^[^\s:/?#]+\.[^\s:/?#]+(?::\d+)?(?:[/?#]|$)/.test(text)) return null;
  const url = webAddress(explicit ? text : "https://" + text);
  if (!url) return null;
  return parseVideo(url) ?? { url };
}

// Validate stored URLs too, before they can become clickable anchors.
export function isLink(item) {
  if (typeof item?.url === "string") {
    return item.id === undefined && webAddress(item.url) === item.url;
  }
  return isVideo(item) && item.url === undefined;
}

export function destination(item) {
  return item.url ?? playbackUrl(item);
}

export function linkKey(item) {
  return item.url ?? item.id;
}
