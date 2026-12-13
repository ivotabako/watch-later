# Later

[Open the web app](https://ivotabako.github.io/watch-later/) or [download the signed Android APK](https://ivotabako.github.io/watch-later/Later.apk).

Android 8+ with an updated Android System WebView. The APK bundles its own copy of the interface. Each installation and browser stores a separate local queue. Clearing site or app data removes that queue. Only thumbnails and playback need YouTube.

## Android 1.0

APK SHA-256: efc353470805a0fb3f3e7dee9700e45cf632fa20fabc233dcf5b464350e73f0d

Signing certificate SHA-256: 384886b80f0dfc476a016f7bc3e8acb6e51c4bfd8d138e731a910dcd8bc91a64

To rebuild, install Android SDK platform 35, build tools 35.0.0, JDK 17 and Python 3. Set ANDROID_HOME, KEYSTORE (private key store path outside this repository) and KS_PASS via your secret manager. Run `bash android/build.sh`. For updates increment versionCode, use the same signing key and refresh the checksum. Never commit signing secrets.
