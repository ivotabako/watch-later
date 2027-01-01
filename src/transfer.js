import { parseChannel, channelKey } from "./channel.js";

export function exportChannels(channels) {
  const file = { version: 1, work: [], fun: [] };
  for (const item of channels) {
    file[item.category === "Fun" ? "fun" : "work"].push(item.url);
  }
  return JSON.stringify(file, null, 2) + "\n";
}

export function mergeChannels(existing, file) {
  if (file?.version !== 1 || !Array.isArray(file.work) || !Array.isArray(file.fun)) {
    throw new Error("Unsupported channel file");
  }
  const seen = new Set(existing.map(c => channelKey(c.url)));
  const next = existing.slice();
  let skipped = 0;
  for (const category of ["Work", "Fun"]) {
    for (const url of file[category.toLowerCase()]) {
      const item = typeof url === "string" && parseChannel(url);
      if (!item) throw new Error("Invalid channel");
      const key = channelKey(item.url);
      if (seen.has(key)) {
        skipped++;
        continue;
      }
      seen.add(key);
      next.push({ ...item, category });
    }
  }
  return { next, skipped };
}
