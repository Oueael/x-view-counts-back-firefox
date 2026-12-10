// X View Counts Back. Runs in the page's own world (injected by loader.js).
// X still sends each post's view count in its API responses; it stopped drawing it in feeds.
(function () {
  "use strict";
  if (window.__viewsBack) return;
  window.__viewsBack = true;

  const MARK = "data-views-back";
  const MAX_CACHED = 5000;
  const views = new Map(); // post id -> view count

  const remember = (id, count, onlyIfMissing) => {
    if (id === null || id === undefined) return;
    if (!(typeof count === "number" || (typeof count === "string" && /^\d+$/.test(count)))) return;
    const n = Number(count);
    if (!Number.isInteger(n) || n < 0) return;
    const key = String(id);
    if (onlyIfMissing && views.has(key)) return;
    views.delete(key);
    views.set(key, n);
    if (views.size > MAX_CACHED) views.delete(views.keys().next().value);
  };

  const harvest = (node, depth, onlyIfMissing) => {
    if (!node || typeof node !== "object" || depth > 60) return;
    if (Array.isArray(node)) { for (const x of node) harvest(x, depth + 1, onlyIfMissing); return; }
    const id = node.rest_id || node.id_str;
    const v = node.views || node.ext_views;
    if (id && v) remember(id, v.count, onlyIfMissing);
    if (id) remember(id, node.view_count, onlyIfMissing);
    for (const k in node) { const x = node[k]; if (x && typeof x === "object") harvest(x, depth + 1, onlyIfMissing); }
  };

  // Only X's own API: api.x.com, or /i/api/ on x.com or twitter.com.
  const isApi = (raw) => {
    try {
      const u = new URL(raw, location.href);
      return /^api\.(x|twitter)\.com$/.test(u.hostname) ||
        (/^(x|twitter)\.com$/.test(u.hostname) && u.pathname.startsWith("/i/api/"));
    } catch (_) { return false; }
  };
  const takeText = (text) => {
    if (!text || text.length < 2) return;
    try { harvest(JSON.parse(text), 0); schedule(); } catch (_) {}
  };

  const origFetch = window.fetch;
  window.fetch = function (input) {
    const p = origFetch.apply(this, arguments);
    try {
      const url = String((input && (input.url || input.href)) || input || "");
      if (isApi(url)) {
        p.then((r) => {
          if (/json/.test(r.headers.get("content-type") || "")) r.clone().text().then(takeText).catch(() => {});
        }).catch(() => {});
      }
    } catch (_) {}
    return p;
  };

  const urlOf = new WeakMap();
  const origOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    const first = !urlOf.has(this);
    urlOf.set(this, String(url || ""));
    if (first) {
      this.addEventListener("load", () => {
        try {
          if (!isApi(urlOf.get(this))) return;
          if (this.responseType === "" || this.responseType === "text") takeText(this.responseText);
          else if (this.responseType === "json") { harvest(this.response, 0); schedule(); }
        } catch (_) {}
      });
    }
    return origOpen.apply(this, arguments);
  };

  const harvestInitial = () => {
    // Startup data is older than live responses: only fill gaps.
    try { harvest(window.__INITIAL_DATA__, 0, true); harvest(window.__INITIAL_STATE__, 0, true); schedule(); } catch (_) {}
  };

  // Chromium builds keep the post on the DOM's React data; WebKit builds don't.
  const fromReact = (article) => {
    const key = Object.keys(article).find((k) => k.startsWith("__reactFiber"));
    let f = key && article[key];
    for (let n = 0; f && n < 80; n++, f = f.return) {
      let t = f.memoizedProps && f.memoizedProps.tweet;
      if (t && t.id_str) { t = t.retweeted_status || t; return { id: String(t.id_str), count: t.views && t.views.count }; }
    }
    return null;
  };

  // The post's own id: its timestamp links to its permalink (the original, for a repost).
  const permalinkId = (article) => {
    // Chromium's build wraps it in <time>; the WebKit build doesn't, so fall back to the first bare permalink.
    const timed = article.querySelector("a time")?.closest("a");
    const links = timed ? [timed] : [...article.querySelectorAll('a[href*="/status/"]')];
    for (const a of links) {
      const m = (a.getAttribute("href") || "").match(/\/status\/(\d+)\/?(?:[?#].*)?$/);
      if (m) return m[1];
    }
    // A media post may only link its own photo or video.
    for (const a of links) {
      const m = (a.getAttribute("href") || "").match(/\/status\/(\d+)\/(?:photo|video)\/\d+/);
      if (m) return m[1];
    }
    return null;
  };

  const fmt = (n) => {
    const s = (x, u) => (x < 10 ? x.toFixed(1).replace(/\.0$/, "") : Math.floor(x)) + u;
    if (n >= 1e9) return s(n / 1e9, "B");
    if (n >= 1e6) return s(n / 1e6, "M");
    if (n >= 1e3) return s(n / 1e3, "K");
    return String(n);
  };

  const SVG = "http://www.w3.org/2000/svg";
  const badge = (id, n) => {
    const el = document.createElement("a");
    el.setAttribute(MARK, id);
    el.href = "/i/status/" + id + "/analytics";
    el.style.cssText = "display:inline-flex;align-items:center;gap:4px;color:rgb(113,118,123);font-size:13px;" +
      "text-decoration:none;font-family:TwitterChirp,-apple-system,system-ui,sans-serif;padding:0 4px;";
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", "M8.75 21V3h2v18h-2zM18 21V8.5h2V21h-2zM4 21l.004-10h2L6 21H4zm9.248 0v-7h2v7h-2z");
    svg.appendChild(path);
    el.appendChild(svg);
    el.appendChild(document.createElement("span"));
    el.addEventListener("click", (e) => e.stopPropagation());
    setCount(el, n);
    return el;
  };
  const setCount = (el, n) => {
    el.setAttribute("data-views-count", String(n));
    el.title = n.toLocaleString() + " views";
    el.setAttribute("aria-label", n.toLocaleString() + " views");
    el.querySelector("span").textContent = fmt(n);
  };

  const draw = () => {
    for (const article of document.querySelectorAll("article")) {
      // The post's action bar: the last group holding a Reply button (a quoted post has none).
      const bars = [...article.querySelectorAll('[role="group"]')].filter((g) =>
        g.querySelector('[data-testid="reply"], [aria-label$=". Reply"], [aria-label="Reply"]'));
      const bar = bars[bars.length - 1];
      if (!bar) continue;
      const existing = bar.querySelector("[" + MARK + "]");
      const react = fromReact(article);
      const id = permalinkId(article) || (react && react.id);
      if (!id) { if (existing) existing.remove(); continue; }
      // X still shows this post's views itself (e.g. on its own page): stay out of the way.
      if (article.querySelector('a[href*="/status/' + id + '/analytics"]:not([' + MARK + "])")) { if (existing) existing.remove(); continue; }

      // Live API counts first; the React count only when the API gave none.
      let n = views.get(id);
      if (n === undefined && react && react.id === id) {
        const c = Number(react.count);
        if (react.count !== undefined && react.count !== null && Number.isInteger(c) && c >= 0) n = c;
      }
      if (n === undefined) {
        // Evicted from the cache but still the same post: keep what's drawn.
        if (existing && existing.getAttribute(MARK) !== id) existing.remove();
        continue;
      }

      if (existing && existing.getAttribute(MARK) === id) {
        if (existing.getAttribute("data-views-count") !== String(n)) setCount(existing, n);
        continue;
      }
      if (existing) existing.remove();

      const el = badge(id, n);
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

  harvestInitial();
  document.addEventListener("DOMContentLoaded", harvestInitial, { once: true });
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  schedule();
})();
