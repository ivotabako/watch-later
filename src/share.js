import { t } from "./preferences.js";
// Some Android WebViews lack the asynchronous clipboard API. Keep the
// selection-based copy inside the tap event so it retains user activation.
function copySelection(url) {
  const field = document.createElement("textarea");
  field.readOnly = true;
  field.value = url;
  field.style.cssText = "position:fixed;top:0;left:-9999px";
  document.body.append(field);
  try {
    field.select();
    field.setSelectionRange(0, url.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
  }
}

export function setupSharing(isAndroidApp) {
  const page = document.querySelector("#download-page");
  const button = document.querySelector("#copy-download");
  const result = document.querySelector("#copy-result");
  if (!isAndroidApp) page.target = "_blank";

  // The installed app runs at a private origin. Always use the public link.
  const url = page.href;
  let timer;
  button.addEventListener("click", async () => {
    clearTimeout(timer);
    let copied = false;
    if (isAndroidApp || !navigator.clipboard?.writeText) {
      copied = copySelection(url);
    }
    if (!copied && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch {
        copied = copySelection(url);
      }
    }
    result.textContent = t(copied ? "Link copied!" : "Press and hold the link to copy it.");
    timer = setTimeout(() => {
      result.textContent = "";
    }, 4000);
  });
}
