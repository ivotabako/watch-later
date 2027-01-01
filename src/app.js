import { setupPreferences, t } from "./preferences.js";
import defaults from "../defaults/channels.json";
import { exportChannels, mergeChannels } from "./transfer.js";
import { CHANNEL_KEY, parseChannel, channelKey } from "./channel.js";
import { setupSharing } from "./share.js";
import { thumbnailUrl } from "./video.js";
import { parseLink, destination, linkKey } from "./link.js";
import { QUEUE_KEY, loadQueue, saveQueue, prependLink, removeLink } from "./queue.js";

// The WebView serves bundled assets at this stable origin (see LocalContentClient.java).
const isAndroidApp = location.origin === "https://appassets.androidplatform.net";
const form = document.querySelector("#add-link");
const input = document.querySelector("#link-input");
const clearButton = document.querySelector("#clearAll");
const confirmation = document.querySelector("dialog");
const cardTemplate = document.querySelector("#link-card");
const grid = document.querySelector("#items");
const notice = document.querySelector("#notice");
const NOTICE_DURATION_MS = 6500;

let items = [];
let noticeTimer;

function showNotice(message, undo) {
  clearTimeout(noticeTimer);
  notice.textContent = t(message);
  if (undo) {
    const button = document.createElement("button");
    button.textContent = t("Undo");
    button.addEventListener("click", undo);
    notice.append(button);
  }
  noticeTimer = setTimeout(() => notice.replaceChildren(), NOTICE_DURATION_MS);
}

function createCard(item) {
  const card = cardTemplate.content.firstElementChild.cloneNode(true);
  const url = destination(item);
  for (const link of card.querySelectorAll("a")) {
    link.href = url;
    // The WebView intercepts same-window navigation to open an external app.
    if (!isAndroidApp) link.target = "_blank";
  }
  card.querySelector(".address").textContent = url.replace("https://", "");
  if (item.url) {
    card.querySelector(".preview").remove();
    const address = card.querySelector(".address");
    const host = document.createElement("b");
    host.textContent = new URL(url).host + " ↗";
    address.replaceChildren(host, document.createTextNode(url));
  } else {
    card.querySelector("img").alt = t("Watch on YouTube");
    card.querySelector("img").src = thumbnailUrl(item);
  }

  const remove = card.querySelector("button");
  remove.title = t("Remove %s", linkKey(item));
  remove.setAttribute("aria-label", remove.title);
  remove.addEventListener("click", () => {
    commit(removeLink(items, linkKey(item)), "Link removed", { allowUndo: true });
  });
  return card;
}

function renderQueue() {
  document.querySelector("#count").textContent = items.length;
  document.querySelector(".empty").hidden = items.length > 0;
  clearButton.disabled = items.length === 0;
  grid.replaceChildren(...items.map(createCard));
}

function refreshQueue() {
  try {
    items = loadQueue(window.localStorage);
  } catch {
    form.querySelector("[type=submit]").disabled = true;
    clearButton.disabled = true;
    grid.replaceChildren();
    notice.textContent = t("Cannot read this queue. Check browser storage.");
    return;
  }
  form.querySelector("[type=submit]").disabled = false;
  renderQueue();
}

// Write first. If storage is full or blocked, the UI must still reflect the
// last successful save and the user must be able to retry their input.
function commit(next, message, { allowUndo = false } = {}) {
  try {
    saveQueue(window.localStorage, next);
  } catch {
    showNotice("Could not save. Check browser storage.");
    return false;
  }
  const previous = items;
  items = next;
  renderQueue();
  const undo = allowUndo ? () => commit(previous, "Queue restored") : undefined;
  showNotice(message, undo);
  return true;
}

function addLink(event) {
  event.preventDefault();
  if (channelsVisible) return addChannel();
  const item = parseLink(input.value);
  if (!item) {
    showNotice("Enter a valid web address.");
    input.select();
    return;
  }
  const next = prependLink(items, item);
  if (next === items) {
    showNotice("Already in your queue");
    input.select();
    return;
  }
  if (commit(next, "Link saved")) input.value = "";
}

// Keep the native input available when clipboard permission is unavailable.
async function pasteFromClipboard() {
  input.focus();
  input.select();
  try {
    const text = await navigator.clipboard.readText();
    if (text.trim()) {
      input.value = text.trim();
      input.focus();
      return;
    }
  } catch {
    // Mobile browsers may require the system Paste menu instead.
  }
  showNotice("Press and hold the link field, then choose Paste.");
}

function pasteAnywhere(event) {
  // Preserve native selection and paste behavior inside the input.
  if (event.target === input || document.querySelector("dialog[open]")) return;
  const text = event.clipboardData?.getData("text/plain");
  if (!text) return;
  event.preventDefault();
  input.value = text;
  input.focus();
}

function syncOtherTab(event) {
  if (channelsVisible) return;
  // A null key means another tab cleared all storage. In either case
  // invalidate pending actions that refer to the previous snapshot.
  if (event.key !== null && event.key !== QUEUE_KEY) return;
  confirmation.close();
  clearTimeout(noticeTimer);
  notice.replaceChildren();
  refreshQueue();
}

if (isAndroidApp) {
  document.querySelectorAll("[data-web-only]").forEach((element) => element.remove());
  document.querySelectorAll(".storage-location").forEach((element) => {
    element.textContent = element.textContent.replace("browser", "device");
  });
}

document.querySelector("#paste")?.addEventListener("click", pasteFromClipboard);
setupSharing(isAndroidApp);
form.addEventListener("submit", addLink);
document.addEventListener("paste", pasteAnywhere);
clearButton.addEventListener("click", () => confirmation.showModal());
document.querySelector("#cancel").addEventListener("click", () => confirmation.close());
document.querySelector("#confirmClear").addEventListener("click", () => {
  confirmation.close();
  commit([], "Queue cleared", { allowUndo: true });
});
window.addEventListener("storage", syncOtherTab);

const byId = id => document.getElementById(id);
const deletion = byId("delete-channel");
const list = byId("channel-list");
let channelsVisible = false;
let channels = [];
let category = "Work";
const categoryOf = item => item.category === "Fun" ? "Fun" : "Work";
function selectCategory(value) {
  category = value;
  byId("work").setAttribute("aria-pressed", String(value === "Work"));
  byId("fun").setAttribute("aria-pressed", String(value === "Fun"));
  notice.replaceChildren();
  renderChannels();
}
byId("work").onclick = () => selectCategory("Work");
byId("fun").onclick = () => selectCategory("Fun");
let pendingUrl;
let draft = "";

function switchView(open) {
  if (channelsVisible === open) return;
  channelsVisible = open;
  byId("categories").hidden = !open;
  [draft, input.value] = [input.value, draft];
  byId("later").setAttribute("aria-pressed", String(!open));
  byId("channels").setAttribute("aria-pressed", String(open));
  byId("queue").hidden = open;
  byId("favorites").hidden = !open;
  updateEntryLabels(open);
  clearTimeout(noticeTimer);
  notice.replaceChildren();
  if (open) {
    failedProfiles.clear();
    refreshed.clear();
    loadChannels();
  } else refreshQueue();
}

function loadChannels() {
  try {
    const saved = JSON.parse(localStorage.getItem(CHANNEL_KEY) ?? "[]");
    if (!saved.every(c => c.url && parseChannel(c.url)?.url === c.url && typeof c.name === "string")) {
      throw new Error("Invalid channel");
    }
    byId("channel-actions").hidden = false;
    channels = saved;
    form.querySelector("[type=submit]").disabled = false;
    renderChannels();
  } catch {
    form.querySelector("[type=submit]").disabled = true;
    byId("channel-actions").hidden = true;
    channels = [];
    list.replaceChildren();
    byId("total").textContent = "";
    showNotice("Cannot read channels. Check browser storage.");
  }
}

function saveChannels(next) {
  try {
    localStorage.setItem(CHANNEL_KEY, JSON.stringify(next));
  } catch {
    showNotice("Could not save channels. Check browser storage.");
    return false;
  }
  channels = next;
  renderChannels();
  return true;
}

function addChannel() {
  const item = parseChannel(input.value);
  if (!item) return showNotice("Enter a channel link like youtube.com/@TED.");
  item.category = category;
  const existing = channels.find(c => channelKey(c.url) === channelKey(item.url));
  if (existing) {
    return showNotice(t("Already in %s", t(categoryOf(existing))));
  }
  if (saveChannels([item, ...channels])) {
    input.value = "";
    showNotice(t("Saved to %s", t(category)));

  }
}

// Never delay an offline save or restore a channel removed during a lookup.
const refreshed = new Set();
const lookingUp = new Set();
const failedProfiles = new Set();
async function lookup(url) {
  if (lookingUp.has(url)) return;
  lookingUp.add(url);
  try {
    const response = await fetch("/profile?url=" + encodeURIComponent(url));
    const { name, image } = await response.json();
    if (!image) failedProfiles.add(url);
    if (!name && !image) {
      if (channelsVisible) renderChannels();
      return;
    }
    if (!channelsVisible) return;
    const current = JSON.parse(localStorage.getItem(CHANNEL_KEY) ?? "[]");
    if (current.some(c => c.url === url)) {
      saveChannels(current.map(c => c.url === url ? { ...c, name: name || c.name, image: image || c.image } : c));
    }
  } catch {
    failedProfiles.add(url);
    if (channelsVisible) renderChannels();
  } finally {
    lookingUp.delete(url);
  }
}

function channelLogo(item) {
  const img = new Image();
  img.alt = "";
  img.referrerPolicy = "no-referrer";
  img.loading = "lazy";
  const handle = item.url.split("/").pop().replace(/^@/, "");
  const fallback = "https://unavatar.io/youtube/" + encodeURIComponent(handle) + "?fallback=false";
  function useFallback() {
    img.onerror = () => img.remove();
    img.src = fallback;
  }
  if (/^https:\/\/(yt3\.ggpht\.com|yt3\.googleusercontent\.com)\//.test(item.image)) {
    img.onerror = () => {
      if (isAndroidApp && img.isConnected && !refreshed.has(item.url)) {
        refreshed.add(item.url);
        lookup(item.url);
      }
      useFallback();
    };
    img.src = item.image;
  } else if (isAndroidApp && !failedProfiles.has(item.url)) {
    lookup(item.url);
    return null;
  } else {
    useFallback();
  }
  return img;
}

function channelRow(item, index, visible) {
  const row = document.createElement("li");
  const link = document.createElement("a");
  link.href = item.url;
  if (!isAndroidApp) {
    link.target = "_blank";
    link.rel = "noopener";
  }
  const avatar = document.createElement("span");
  avatar.className = "avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = item.name.replace(/^@/, "").slice(0, 1).toUpperCase();
  const logo = channelLogo(item);
  if (logo) avatar.append(logo);
  link.append(avatar, item.name);
  const details = document.createElement("div");
  const move = document.createElement("button");
  const destination = category === "Work" ? "Fun" : "Work";
  move.textContent = t("Move to %s", t(destination));
  move.setAttribute("aria-label", t("Move %s to %s", item.name, t(destination)));
  move.onclick = () => {
    const next = [{ ...item, category: destination }, ...channels.filter(c => c !== item)];
    if (saveChannels(next)) showNotice(t("Moved to %s", t(destination)));
  };
  details.append(link, move);
  row.append(details);
  for (const delta of [-1, 1]) {
    const button = document.createElement("button");
    const target = index + delta;
    button.textContent = delta < 0 ? "↑" : "↓";
    button.title = t(delta < 0 ? "Move %s up" : "Move %s down", item.name);
    button.setAttribute("aria-label", button.title);
    button.disabled = !visible[target];
    button.onclick = () => {
      const next = channels.slice();
      const a = next.indexOf(item);
      const b = next.indexOf(visible[target]);
      [next[a], next[b]] = [next[b], next[a]];
      if (saveChannels(next)) {
        const moved = list.children[target];
        const control = moved.children[delta < 0 ? 1 : 2];
        (control.disabled ? moved.children[delta < 0 ? 2 : 1] : control).focus();
      }
    };
    row.append(button);
  }
  const remove = document.createElement("button");
  remove.append(clearButton.querySelector("svg").cloneNode(true));
  remove.title = t("Remove %s", item.name);
  remove.setAttribute("aria-label", remove.title);
  remove.onclick = () => {
    pendingUrl = item.url;
    deletion.querySelector("p").textContent = t("Remove %s from your favorites?", item.name);
    deletion.showModal();
  };
  row.append(remove);
  return row;
}

function renderChannels() {
  byId("wipe").disabled = !channels.length;
  byId("export").disabled = !channels.length;
  const visible = channels.filter(item => categoryOf(item) === category);
  byId("total").textContent = visible.length;
  byId("hint").hidden = visible.length > 0;
  list.replaceChildren(...visible.map(channelRow));
}

byId("keep").onclick = () => deletion.close();
byId("remove-channel").onclick = () => {
  deletion.close();
  if (saveChannels(channels.filter(c => c.url !== pendingUrl))) showNotice("Channel removed");
};
byId("later").onclick = () => switchView(false);
byId("channels").onclick = () => switchView(true);
window.addEventListener("storage", event => {
  if (channelsVisible && (event.key === null || event.key === CHANNEL_KEY)) {
    deletion.close();
    byId("wipe-dialog").close();
    loadChannels();
  }
});

const picker = byId("channel-file");
const wipeDialog = byId("wipe-dialog");
const nativeFiles = isAndroidApp && window.LaterFiles;

function importLists(file) {
  if (!channelsVisible || byId("channel-actions").hidden) return;
  try {
    const { next, skipped } = mergeChannels(channels, file);
    const added = next.length - channels.length;
    if (!added) return showNotice(skipped ? "All channels already saved" : "No channels in this file");
    const first = next[channels.length];
    if (saveChannels(next)) {
      if (!next.some(item => categoryOf(item) === category)) selectCategory(first.category);
      showNotice(t("Added %s · Skipped %s duplicates", added, skipped));
    }
  } catch {
    showNotice("Invalid channel file. No channels imported.");
  }
}

function readChannels(text) {
  try {
    importLists(JSON.parse(text.replace(/^\uFEFF/, "")));
  } catch {
    showNotice("Choose a Later channels JSON file.");
  }
}

byId("defaults").onclick = () => {
  if (!defaults.work.length && !defaults.fun.length) return showNotice("No default channels bundled yet.");
  importLists(defaults);
};
byId("import").onclick = () => {
  if (nativeFiles) nativeFiles.open();
  else picker.click();
};
picker.onchange = async () => {
  const file = picker.files[0];
  picker.value = "";
  if (!file) return;
  if (file.size > 5242880) return showNotice("Choose a file up to 5 MB.");
  try {
    readChannels(await file.text());
  } catch {
    showNotice("Could not read the file.");
  }
};
if (nativeFiles) window.receiveChannels = readChannels;

byId("export").onclick = () => {
  const text = exportChannels(channels);
  if (nativeFiles) return nativeFiles.save(text);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  a.download = "later-channels.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
};
byId("wipe").onclick = () => wipeDialog.showModal();
byId("cancel-wipe").onclick = () => wipeDialog.close();
byId("confirm-wipe").onclick = () => {
  wipeDialog.close();
  if (saveChannels([])) showNotice("Work and Fun cleared");
};

function updateEntryLabels(open) {
  document.querySelector("h1").textContent = t(open ? "Favorite channels" : "Save for later");
  input.placeholder = t(open ? "Paste a YouTube channel link" : "Paste a link");
  input.setAttribute("aria-label", t(open ? "YouTube channel URL" : "Web address"));
  byId("action").textContent = t(open ? "Add channel" : "Add link");
}

if (isAndroidApp) window.laterMessage = message => showNotice(message);
setupPreferences(() => {
  updateEntryLabels(channelsVisible);
  byId("copy-result").textContent = "";
  notice.replaceChildren();
  if (channelsVisible) loadChannels();
  else refreshQueue();
});
