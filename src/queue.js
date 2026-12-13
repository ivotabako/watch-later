import { isVideo } from "./video.js";

// Changing this key would orphan existing queues on both platforms.
export const QUEUE_KEY = "later.youtube.v1";

export function loadQueue(storage) {
  const raw = storage.getItem(QUEUE_KEY);
  if (raw === null) return [];

  const videos = JSON.parse(raw);
  if (!Array.isArray(videos) || !videos.every(isVideo)) {
    // Never silently replace unreadable data with an empty queue.
    throw new Error("Unrecognized Later queue format");
  }
  return videos;
}

export function saveQueue(storage, videos) {
  storage.setItem(QUEUE_KEY, JSON.stringify(videos));
}

// An unchanged reference signals a duplicate. Keeping snapshots immutable
// lets Undo restore the previous order without copying every video.
export function prependVideo(videos, video) {
  if (videos.some((entry) => entry.id === video.id)) return videos;
  return [video, ...videos];
}

export function removeVideo(videos, id) {
  return videos.filter((video) => video.id !== id);
}
