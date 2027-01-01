# Later

**Android 1.10 uses a new signing key.** If you have 1.9 or earlier, export your channels and save your Watch later links separately before uninstalling. Uninstalling clears local data. Install 1.10 fresh and import your JSON file. Keep this new installation for future updates signed with the same key.

[Open Later](https://ivotabako.github.io/watch-later/) · [Download Android](https://ivotabako.github.io/watch-later/Later.apk)

Later saves HTTP and HTTPS links. Click a link to open a new browser tab or
an external Android app. Each installation has its own queue. Clearing
site or app data removes that copy. The APK includes the UI and works without
GitHub Pages. Thumbnail requests go to YouTube and playback opens externally.

## Appearance and language

Use the moon or sun in the header to change themes. Select ES for Spanish
or EN for English. A new installation starts in light mode and English.
Each preference is saved locally. Switching languages keeps channel handles,
URLs, list membership and exported JSON unchanged.

## Favorite channels

Open Channels, choose Work or Fun, then paste a YouTube channel URL or @handle.
Favorites saved before 1.7 appear in Work in their original order. Each channel
belongs to one category. Use Move to Fun or Move to Work to transfer it.
The arrows reorder the selected list. Removing a favorite requires confirmation.
Both lists use `later.channels.v1` in localStorage, separate from the queue.

Android requests the channel name and image from YouTube and prefers the YouTube
app when opening links. The website and Android fallback request logos from
Unavatar using only the public handle or channel identifier, with no referrer.
Categories and list order stay local. An initial appears if the image is unavailable.

## Share or restore channels

Export saves both lists in display order to `later-channels.json`. The file
contains only YouTube URLs. It excludes the Watch later queue and cached logos.
Import accepts a Later JSON file up to 5 MB. It appends new channels, skipping
duplicates in either category. Invalid files leave both lists unchanged.
To replace both lists, export a backup first, then confirm Clear all channels
and import the desired file.

New installations start empty. Import default uses [defaults/channels.json](defaults/channels.json)
bundled at build time. It works offline and never downloads the list from GitHub.
To update the defaults, replace that file with an export, rebuild the page and APK,
and verify that the exported URLs are intended for public distribution.

```json
{"version":1,"work":[],"fun":[]}
```

Android uses the system document picker. The browser uses a file input and download.

## Run locally

Install Node.js 20+, then run `npm ci` and `npm run build` after source changes.
The build inlines CSS and bundles JavaScript with esbuild so the page needs
only one response to start. Commit the generated index.html with source changes.

Run `python3 -m http.server 8000 --bind 127.0.0.1` from the repository root.
Open [localhost](http://127.0.0.1:8000/). Use HTTPS or localhost for the Paste button.
Native paste remains available without clipboard permission.

## Where to make changes

| File | Responsibility |
| --- | --- |
| [src/page.html](src/page.html) | Page structure, dialog, and the template for a link card |
| [src/styles.css](src/styles.css) | Palette, component styles, responsive layout |
| [src/channel.js](src/channel.js) | Channel URL validation and duplicate keys |
| [android/ChannelProfile.java](android/ChannelProfile.java) | Android YouTube profile lookup |
| [src/link.js](src/link.js) | Web address validation, destinations and duplicate keys |
| [src/video.js](src/video.js) | Supported link formats, validation, canonical playback and thumbnail URLs |
| [src/queue.js](src/queue.js) | Storage format and immutable queue operations |
| [src/share.js](src/share.js) | Copy the public download page without sharing any queue data |
| [src/app.js](src/app.js) | DOM events, rendering, persistence ordering, undo and tab synchronization |
| [android/MainActivity.java](android/MainActivity.java) | WebView settings and system bar layout |
| [android/LocalContentClient.java](android/LocalContentClient.java) | Local asset routing, allowed network requests and external playback |

### Compatibility decisions

- The key `later.youtube.v1` contains a JSON array, newest first. Each video
  looks like `{"id":"abcdefghijk","t":"1m30s"}`. An empty timestamp starts
  playback at the beginning. A video ID can appear only once.
  Other links use `{"url":"https://example.org/"}` and retain query strings and fragments.
- A change creates a new array. The controller persists it before updating the
  screen. Undo restores the previous array. A storage event from another tab
  invalidates pending undo and clear actions.
- Keep the Android package name, signing key and WebView origin stable to
  preserve existing installations and queues. The origin is a local routing
  address. All scripts and styles come from the APK. The APK serves only the generated index.html locally.

## Checks

Run `npm test` with Node.js 20+ for the dependency-free unit tests.
For browser tests, use Python 3.10+ in a virtual environment and run:

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
npm run test:browser
```

The browser checks compare the served files with the packaged assets, so
rebuild the APK first after UI changes. They simulate the WebView origin in
Chromium. On an Android device also check an upgrade with saved videos, an
offline restart, keyboard layout, and launching YouTube.

## Android release

Use an updated WebView on Android 8+. Building requires Bash, zip, JDK 17,
SDK platform 35 and Android build tools 35.0.0. Set ANDROID_HOME and KEYSTORE
to the SDK directory and a keystore outside this repository. Supply KS_PASS
through the environment. Never commit signing material.

1. Increment versionCode and versionName in android/AndroidManifest.xml.
2. Run `bash android/build.sh`. It verifies the signature before replacing Later.apk.
3. Run both test suites, compare the signer with the previous release, and
   update the checksum below using `sha256sum Later.apk`.
4. Publish the source and APK together on main. Existing Android installations
   need a manual install of the new APK to receive changes.

APK SHA-256 (Android 1.10): `bc4e3ef698db7c14cfff3f54f8c185ee6bd1f55131d4661e0f83fc51631b0199`

Certificate SHA-256 (1.10 onward): `e9f1b7f86e51af15322c13367616265a4b678859fc50c2fec79410fea3b7a147`

Previous certificate SHA-256 (through 1.9): `384886b80f0dfc476a016f7bc3e8acb6e51c4bfd8d138e731a910dcd8bc91a64`
