export const CHANNEL_KEY = "later.channels.v1";

export function parseChannel(value) {
  try {
    let text = value.trim();
    if (text.startsWith("@")) text = "youtube.com/" + text;
    const url = new URL(/^https?:\/\//i.test(text) ? text : "https://" + text);
    if (!/^(www\.|m\.)?youtube\.com$/.test(url.host) || url.username || url.password) return null;
    const path = decodeURIComponent(url.pathname);
    const match = path.match(/^\/(@[^/]+|(?:channel|user|c)\/[^/]+)(?:\/(?:videos|shorts|featured|streams|playlists|community|about|live|podcasts|releases|posts))?\/?$/u);
    if (!match) return null;
    const id = match[1];
    const name = id.split("/").pop();
    if (!/^@?[\p{L}\p{M}\p{N}_.·-]+$/u.test(name)) return null;
    if (id.startsWith("channel/") && !/^UC[\w-]{22}$/.test(name)) return null;
    return { url: "https://www.youtube.com/" + id, name };
  } catch {
    return null;
  }
}

export function channelKey(url) {
  return url.includes("/channel/") ? url : url.toLowerCase();
}
