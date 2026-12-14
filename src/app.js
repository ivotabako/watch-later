import { parseVideo, playbackUrl, thumbnailUrl } from "./video.js";
import { QUEUE_KEY, loadQueue, saveQueue, prependVideo, removeVideo } from "./queue.js";

// The WebView serves bundled assets at this stable origin (see LocalContentClient.java).
const isAndroidApp = location.origin === "https://appassets.androidplatform.net";
const form = document.querySelector("#add-video");
const input = document.querySelector("#video-link");
const clearButton = document.querySelector("#clearAll");
const confirmation = document.querySelector("dialog");
const cardTemplate = document.querySelector("#video-card");
const grid = document.querySelector("#videos");
const notice = document.querySelector("#notice");
const NOTICE_DURATION_MS = 6500;

let videos = [];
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

function createCard(video) {
  const card = cardTemplate.content.firstElementChild.cloneNode(true);
  const url = playbackUrl(video);
  for (const link of card.querySelectorAll("a")) {
    link.href = url;
    // The WebView intercepts same-window navigation to launch YouTube.
    if (!isAndroidApp) link.target = "_blank";
  }
  card.querySelector(".address").textContent = url.replace("https://", "");
  card.querySelector("img").src = thumbnailUrl(video);

  const remove = card.querySelector("button");
  remove.title = "Remove " + video.id;
  remove.setAttribute("aria-label", remove.title);
  remove.addEventListener("click", () => {
    commit(removeVideo(videos, video.id), "Video removed", { allowUndo: true });
  });
  return card;
}

function renderQueue() {
  document.querySelector("#count").textContent = videos.length;
  document.querySelector(".empty").hidden = videos.length > 0;
  clearButton.disabled = videos.length === 0;
  grid.replaceChildren(...videos.map(createCard));
}

function refreshQueue() {
  try {
    videos = loadQueue(window.localStorage);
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
  const previous = videos;
  videos = next;
  renderQueue();
  const undo = allowUndo ? () => commit(previous, "Queue restored") : undefined;
  showNotice(message, undo);
  return true;
}

function addVideo(event) {
  event.preventDefault();
  const video = parseVideo(input.value);
  if (!video) {
    showNotice("Enter a valid YouTube video link.");
    input.select();
    return;
  }
  const next = prependVideo(videos, video);
  if (next === videos) {
    showNotice("Already in your queue");
    input.select();
    return;
  }
  if (commit(next, "Video saved")) input.value = "";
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
form.addEventListener("submit", addVideo);
document.addEventListener("paste", pasteAnywhere);
clearButton.addEventListener("click", () => confirmation.showModal());
document.querySelector("#cancel").addEventListener("click", () => confirmation.close());
document.querySelector("#confirmClear").addEventListener("click", () => {
  confirmation.close();
  commit([], "Queue cleared", { allowUndo: true });
});
window.addEventListener("storage", syncOtherTab);
refreshQueue();
