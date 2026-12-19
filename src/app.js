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
  notice.textContent = message;
  if (undo) {
    const button = document.createElement("button");
    button.textContent = "Undo";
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
    card.querySelector("img").src = thumbnailUrl(item);
  }

  const remove = card.querySelector("button");
  remove.title = "Remove " + linkKey(item);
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
    notice.textContent = "Cannot read this queue. Check browser storage.";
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
  if (event.target === input || confirmation.open) return;
  const text = event.clipboardData?.getData("text/plain");
  if (!text) return;
  event.preventDefault();
  input.value = text;
  input.focus();
}

function syncOtherTab(event) {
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
refreshQueue();
