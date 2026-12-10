// X: bring back view counts. Runs in the page's own world.
// X still sends each post's view count in its API responses; it just stopped drawing it in feeds.
(function () {
  "use strict";
  if (window.__viewsBack) return;
  window.__viewsBack = true;
  const MARK = "data-views-back";
  const views = new Map(); // post id -> view count

  const harvest = (node, depth) => {
    if (!node || typeof node !== "object" || depth > 60) return;
    if (Array.isArray(node)) { for (const x of node) harvest(x, depth + 1); return; }
    const id = node.rest_id || node.id_str;
    const v = node.views || node.ext_views;
    if (id && v && v.count != null) views.set(String(id), Number(v.count));
    if (id && node.view_count != null) views.set(String(id), Number(node.view_count));
    for (const k in node) { const x = node[k]; if (x && typeof x === "object") harvest(x, depth + 1); }
  };
  const take = (url, text) => {
    if (!text || text.length < 2 || !/\/i\/api\/|graphql|api\.x\.com|api\.twitter\.com/.test(url)) return;
    try { harvest(JSON.parse(text), 0); schedule(); } catch (_) {}
  };

  const origFetch = window.fetch;
  window.fetch = function (input, init) {
    const p = origFetch.apply(this, arguments);
    try {
      const url = String((input && (input.url || input.href)) || input || "");
      p.then((r) => { if (/json/.test(r.headers.get("content-type") || "")) r.clone().text().then((t) => take(url, t)).catch(() => {}); }).catch(() => {});
    } catch (_) {}
    return p;
  };
  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    this.__vbUrl = String(url || "");
    this.addEventListener("load", () => {
      try {
        if (this.responseType === "" || this.responseType === "text") take(this.__vbUrl, this.responseText);
        else if (this.responseType === "json") { harvest(this.response, 0); schedule(); }
      } catch (_) {}
    });
    return origOpen.apply(this, arguments);
  };
  try { harvest(window.__INITIAL_DATA__ || window.__INITIAL_STATE__, 0); } catch (_) {}

  const fmt = (n) => {
    const s = (x, u) => (x < 10 ? x.toFixed(1).replace(/\.0$/, "") : Math.floor(x)) + u;
    if (n >= 1e9) return s(n / 1e9, "B");
    if (n >= 1e6) return s(n / 1e6, "M");
    if (n >= 1e3) return s(n / 1e3, "K");
    return String(n);
  };

  // The post's own id: its timestamp links to its permalink (the original, for a repost).
  const idOf = (article) => {
    const a = article.querySelector("a time")?.closest("a") || article.querySelector('a[href*="/status/"]');
    const m = a && (a.getAttribute("href") || "").match(/\/status\/(\d+)/);
    return m && m[1];
  };

  const fromReact = (article) => {
    const key = Object.keys(article).find((k) => k.startsWith("__reactFiber"));
    let f = key && article[key];
    for (let n = 0; f && n < 80; n++, f = f.return) {
      let t = f.memoizedProps && f.memoizedProps.tweet;
      if (t && t.id_str) { t = t.retweeted_status || t; if (t.views && t.views.count) views.set(String(t.id_str), Number(t.views.count)); return String(t.id_str); }
    }
    return null;
  };

  const draw = () => {
    for (const article of document.querySelectorAll("article")) {
      const bar = article.querySelector('[role="group"]');
      if (!bar) continue;
      if (article.querySelector('a[href$="/analytics"]:not([' + MARK + "])")) continue; // X shows it here itself
      const id = fromReact(article) || idOf(article);
      const n = id && views.get(id);
      const existing = bar.querySelector("[" + MARK + "]");
      if (!n) { if (existing) existing.remove(); continue; }
      if (existing && existing.getAttribute(MARK) === id) continue;
      if (existing) existing.remove();

      const el = document.createElement("a");
      el.setAttribute(MARK, id);
      el.href = "/i/status/" + id + "/analytics";
      el.title = n.toLocaleString() + " views";
      el.setAttribute("aria-label", n.toLocaleString() + " views");
      el.style.cssText = "display:inline-flex;align-items:center;gap:4px;color:rgb(113,118,123);font-size:13px;" +
        "text-decoration:none;font-family:TwitterChirp,-apple-system,system-ui,sans-serif;padding:0 4px;";
      el.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">' +
        '<path d="M8.75 21V3h2v18h-2zM18 21V8.5h2V21h-2zM4 21l.004-10h2L6 21H4zm9.248 0v-7h2v7h-2z"/></svg>' +
        "<span>" + fmt(n) + "</span>";
      el.addEventListener("click", (e) => e.stopPropagation());

      // Where X used to put it: before the Grok button, or before Bookmark.
      const anchor = bar.querySelector('[aria-label="Grok actions"], [aria-label="Explain this post"]') ||
        bar.querySelector('[data-testid="bookmark"], [data-testid="removeBookmark"], [aria-label^="Bookmark"]');
      const slot = anchor ? [...bar.children].find((c) => c.contains(anchor)) : null;
      if (slot) bar.insertBefore(el, slot); else bar.appendChild(el);
    }
  };

  let queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    setTimeout(() => { queued = false; try { draw(); } catch (_) {} }, 100);
  }
  const start = () => {
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
    schedule();
  };
  if (document.documentElement) start(); else document.addEventListener("DOMContentLoaded", start);
})();
