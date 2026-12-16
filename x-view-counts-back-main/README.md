# X View Counts Back

In December 2026, X started hiding the view count under posts in the feed and search, and put a Grok button in its place. The count is still available in the data X sends to your browser. This extension puts the count back in the post action bar.

<img src="docs/before-after.png" alt="Before and after" width="598">

- Shows the view count with the usual chart icon, before the Grok button.
- Click the count to open the post's analytics.
- Reposts show the original post's views.
- Makes no network requests of its own. Nothing leaves your browser.

## Installation

### Chrome, Edge, Brave, and other Chromium browsers

1. Download the project ZIP from the repository and extract it. If you downloaded a ZIP from GitHub, use **Code → Download ZIP**, then extract the archive.
2. Open the browser's extensions page:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
   - Brave: `brave://extensions`
3. Turn on **Developer mode**.
4. Click **Load unpacked**.
5. Select the extracted `extension` folder. Select the folder itself, not an individual JavaScript file.
6. Open or reload `https://x.com/` (or `https://twitter.com/`).

### Firefox (temporary installation)

Firefox can load this port directly for testing. A temporary add-on is removed when Firefox closes or restarts.

1. Download the project ZIP and extract it.
2. In Firefox, open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…**.
4. Browse to the extracted project folder, open `extension`, and select `manifest.json`.
5. Open or reload `https://x.com/` (or `https://twitter.com/`).

If Firefox displays an error while loading the add-on, check that you selected the `manifest.json` inside the `extension` folder, rather than the ZIP or the project folder.

### Installing Firefox permanently

The temporary-install method above is intended for local testing. For a normal installation that survives browser restarts, the extension package must be signed by Mozilla. To distribute it, submit the add-on through the [Firefox Add-ons Developer Hub](https://addons.mozilla.org/developers/) and follow Mozilla's review/signing process. You can distribute a signed unlisted build privately, or publish a listed add-on. Mozilla may require additional compatibility or policy changes during review.

## Updating or removing the extension

- **Chromium:** return to the extensions page. After replacing the extension files, click the extension's reload button. To remove it, click **Remove**.
- **Firefox temporary install:** load the updated `manifest.json` again from `about:debugging#/runtime/this-firefox`. To remove it before Firefox closes, use **Remove** on the add-on's debugging card.

## Firefox port notes

The Firefox compatibility changes are limited to the extension wrapper and manifest:

- The manifest includes Firefox-specific Gecko metadata and a minimum Firefox version.
- The web-accessible resource declaration uses the Manifest V3 format.
- `loader.js` supports Firefox's `browser.runtime` namespace and falls back to `chrome.runtime` in Chromium-based browsers.
- The original `page.js` implementation is retained.

The Firefox port has passed basic manifest and JavaScript syntax checks, but has not been verified in a live Firefox session against X. X may change its page structure or API response format at any time.

## How it works

X still sends view-count data with post information. The extension:

1. Injects `page.js` into the page at load. `loader.js` handles the injection because content scripts can't directly access the page's own JavaScript environment.
2. Reads view counts from X's API responses as they arrive, keyed by post ID.
3. Adds the count to each post's action bar, matching the post by its permalink.

In Chromium, the extension can also read the count from the post's React data. X serves WebKit browsers a build without that data, so the network-response path is the main path in Firefox.

If X stops sending the count or changes its response format, the extension may stop working. Please report issues with the browser version and steps to reproduce.

## License and attribution

This project is licensed under the MIT License. The original work remains credited to Samuel Zhang. Firefox compatibility modifications are credited to Oueael. See [LICENSE](LICENSE) for the full terms.
