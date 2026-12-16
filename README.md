# X View Counts Back

In December 2026, X started hiding the view count under posts in the feed and search, and put a Grok button in its place. The count is still there on a post's own page, and X still sends it to your browser with every post. This extension puts it back where it was.

<img src="docs/before-after.png" alt="Before and after" width="598">

- Shows the view count with the usual chart icon, before the Grok button
- Click it to open the post's analytics, like before
- Reposts show the original post's views
- Makes no network requests of its own. Nothing leaves your browser.

## Install

1. [Download this repo as a ZIP](https://github.com/SamuelZ12/x-view-counts-back/archive/refs/heads/main.zip) and unzip it.
2. Load the `extension` folder as an unpacked extension:
   - **Chrome, Edge, Brave, Arc:** open `chrome://extensions`, turn on Developer mode, click **Load unpacked**, pick the `extension` folder.
   - **[Search](https://officecommun.com/search) browser:** Settings › Extensions › Load an unpacked extension › **Choose…**, pick the `extension` folder.
3. Reload x.com.

Tested in Chromium and in Search (WebKit), on x.com web. Not tested in Firefox. Safari would need it wrapped in an app.

## How it works

X used to draw `views.count` under each post. It still sends that number in its API responses, so the extension:

1. injects `page.js` into the page at load (`loader.js` does this, since content scripts can't see the page's own data),
2. reads view counts from X's API responses as they arrive, keyed by post id,
3. draws the count into each post's action bar, matching the post by its permalink.

In Chromium it can also read the count from the post's React data. X serves WebKit browsers a build without it, so the network path is the main one.

If X stops sending the count, or changes its response format, this stops working. Open an issue.

## License

MIT
