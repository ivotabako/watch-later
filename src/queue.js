import { isLink, linkKey } from "./link.js";

// Changing this key would orphan existing queues on both platforms.
export const QUEUE_KEY = "later.youtube.v1";

export function loadQueue(storage) {
  const raw = storage.getItem(QUEUE_KEY);
  if (raw === null) return [];

  const items = JSON.parse(raw);
  if (!Array.isArray(items) || !items.every(isLink)) {
    // Never silently replace unreadable data with an empty queue.
    throw new Error("Unrecognized Later queue format");
  }
  return items;
}

export function saveQueue(storage, items) {
  storage.setItem(QUEUE_KEY, JSON.stringify(items));
}

// An unchanged reference signals a duplicate. Keeping snapshots immutable
// lets Undo restore the previous order without copying every item.
export function prependLink(items, item) {
  if (items.some((entry) => linkKey(entry) === linkKey(item))) return items;
  return [item, ...items];
}

export function removeLink(items, id) {
  return items.filter((item) => linkKey(item) !== id);
}
