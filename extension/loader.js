// Isolated world: inject page.js into X's page context as early as possible.
// Firefox exposes the WebExtension API as `browser`; Chromium exposes `chrome`.
(function () {
  "use strict";
  const extensionApi = globalThis.browser || globalThis.chrome;
  if (!extensionApi || !extensionApi.runtime || !extensionApi.runtime.getURL) return;

  const s = document.createElement("script");
  s.src = extensionApi.runtime.getURL("page.js");
  s.onload = () => s.remove();
  s.onerror = () => s.remove();
  (document.head || document.documentElement).appendChild(s);
})();
