// Isolated world: put page.js into the page's own world, early, so it sees X's API responses.
const s = document.createElement("script");
s.src = chrome.runtime.getURL("page.js");
s.onload = () => s.remove();
(document.head || document.documentElement).appendChild(s);
