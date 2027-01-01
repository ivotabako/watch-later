const es = {
  "Later — Saved links": "Later — Enlaces guardados",
  "Saved in this": "Guardado en este",
  browser: "navegador", device: "dispositivo",
  "browser.": "navegador.", "device.": "dispositivo.",
  "Android APK": "APK de Android",
  View: "Vista", "Watch later": "Ver más tarde", Channels: "Canales",
  "Save for later": "Guardar para después", "Channel category": "Categoría de canales",
  Work: "Trabajo", Fun: "Ocio", "Web address": "Dirección web",
  "Paste a link": "Pega un enlace", Paste: "Pegar", "Add link": "Añadir enlace",
  "Your queue": "Tu lista", "Clear all": "Borrar todo",
  "Your queue is empty": "Tu lista está vacía",
  "Paste a link to a video, article or document above.": "Pega arriba un enlace a un vídeo, artículo o documento.",
  "My channels": "Mis canales",
  "Paste a YouTube channel link like youtube.com/@TED to get started.": "Para empezar, pega un enlace a un canal de YouTube como youtube.com/@TED.",
  "Manage both channel lists": "Gestionar ambas listas de canales",
  "Import default": "Importar predeterminados", Import: "Importar", Export: "Exportar",
  "Clear all channels": "Borrar todos los canales",
  "Download Later for Android ↓": "Descargar Later para Android ↓",
  "Android 8+ · Standalone APK · Starts with a separate queue.": "Android 8 o posterior · APK independiente · Usa una lista propia.",
  "Save links offline. Thumbnails and playback need internet.": "Guarda enlaces sin conexión. Las miniaturas y la reproducción requieren internet.",
  "Share Later": "Compartir Later", "Copy download link": "Copiar enlace de descarga",
  "© Ivaylo Tabakov · All rights reserved": "© Ivaylo Tabakov · Todos los derechos reservados",
  "Clear your queue?": "¿Borrar tu lista?",
  "All saved links will be removed from this": "Se borrarán todos los enlaces guardados en este",
  Cancel: "Cancelar", "Remove channel?": "¿Eliminar canal?", Remove: "Eliminar",
  "Clear all channels?": "¿Borrar todos los canales?",
  "This removes every channel in Work and Fun. Your Watch later queue stays intact. Export first if you want a backup.": "Se borrarán todos los canales de Trabajo y Ocio. Tu lista Ver más tarde se conservará. Exporta los canales antes si quieres una copia.",
  "Clear both lists": "Borrar ambas listas", "Watch on YouTube": "Ver en YouTube",
  "Favorite channels": "Canales favoritos", "Paste a YouTube channel link": "Pega el enlace de un canal",
  "YouTube channel URL": "URL del canal de YouTube", "Add channel": "Añadir canal",
  "Link copied!": "¡Enlace copiado!", "Press and hold the link to copy it.": "Mantén pulsado el enlace para copiarlo.",
  Undo: "Deshacer", "Link removed": "Enlace eliminado", "Link saved": "Enlace guardado",
  "Queue restored": "Lista restaurada", "Queue cleared": "Lista borrada",
  "Enter a valid web address.": "Introduce una dirección web válida.",
  "Already in your queue": "Ya está en tu lista",
  "Press and hold the link field, then choose Paste.": "Mantén pulsado el campo del enlace y elige Pegar.",
  "Cannot read this queue. Check browser storage.": "No se puede leer la lista. Revisa el almacenamiento.",
  "Could not save. Check browser storage.": "No se ha podido guardar. Revisa el almacenamiento.",
  "Cannot read channels. Check browser storage.": "No se pueden leer los canales. Revisa el almacenamiento.",
  "Could not save channels. Check browser storage.": "No se han podido guardar los canales. Revisa el almacenamiento.",
  "Enter a channel link like youtube.com/@TED.": "Introduce un enlace de canal como youtube.com/@TED.",
  "Already in %s": "Ya está en %s", "Saved to %s": "Guardado en %s",
  "Move to %s": "Mover a %s", "Moved to %s": "Movido a %s",
  "Move %s to %s": "Mover %s a %s", "Move %s up": "Subir %s", "Move %s down": "Bajar %s",
  "Remove %s": "Eliminar %s", "Remove %s from your favorites?": "¿Eliminar %s de tus favoritos?",
  "Channel removed": "Canal eliminado", "All channels already saved": "Todos los canales ya están guardados",
  "No channels in this file": "El archivo no contiene canales",
  "Added %s · Skipped %s duplicates": "Añadidos: %s · Duplicados omitidos: %s",
  "Invalid channel file. No channels imported.": "Archivo no válido. No se ha importado ningún canal.",
  "Choose a Later channels JSON file.": "Elige un archivo JSON de canales de Later.",
  "No default channels bundled yet.": "Aún no hay canales predeterminados.",
  "Choose a file up to 5 MB.": "Elige un archivo de hasta 5 MB.",
  "Could not read the file.": "No se ha podido leer el archivo.",
  "Work and Fun cleared": "Se han borrado los canales de Trabajo y Ocio",
  "Switch to dark mode": "Activar modo oscuro", "Switch to light mode": "Activar modo claro",
  "Could not open the file picker.": "No se ha podido abrir el selector de archivos.",
  "Please choose the file again.": "Vuelve a elegir el archivo.",
  "Channels exported": "Canales exportados", "Could not save channels.": "No se han podido guardar los canales.",
  "Install a browser to open links.": "Instala un navegador para abrir enlaces."
};

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function remember(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Session only */ }
}
let spanish = read("later.language") === "es";
let dark = read("later.theme") === "dark";

export function t(key, ...values) {
  const pattern = spanish && Object.prototype.hasOwnProperty.call(es, key) ? es[key] : key;
  return pattern.replace(/%s/g, () => values.shift());
}

export function setupPreferences(onLanguage) {
  const theme = document.querySelector("#theme");
  const language = document.querySelector("#language");
  // Capture static copy once, before inserting any user content.
  const bindings = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const original = node.data;
    const key = original.trim();
    if (Object.prototype.hasOwnProperty.call(es, key)) bindings.push(() => {
      node.data = original.replace(key, t(key));
    });
  }
  for (const element of document.querySelectorAll("[aria-label]")) {
    const key = element.getAttribute("aria-label");
    bindings.push(() => element.setAttribute("aria-label", t(key)));
  }
  function paint() {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    theme.textContent = dark ? "☀" : "☾";
    theme.title = t(dark ? "Switch to light mode" : "Switch to dark mode");
    theme.setAttribute("aria-label", theme.title);
  }
  function translate() {
    document.documentElement.lang = spanish ? "es" : "en";
    document.title = t("Later — Saved links");
    language.textContent = spanish ? "EN" : "ES";
    language.title = spanish ? "Cambiar a inglés" : "Switch to Spanish";
    language.setAttribute("aria-label", language.title);
    for (const bind of bindings) bind();
    paint();
    onLanguage();
  }
  theme.onclick = () => {
    dark = !dark;
    remember("later.theme", dark ? "dark" : "light");
    paint();
  };
  language.onclick = () => {
    spanish = !spanish;
    remember("later.language", spanish ? "es" : "en");
    translate();
  };
  translate();
}
