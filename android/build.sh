#!/usr/bin/env bash
# Build from the repository root. See README.md for SDK and signing setup.
set -euo pipefail

: "${KEYSTORE:?Set KEYSTORE to the path of your signing keystore}"
: "${KS_PASS:?Supply KS_PASS through the environment}"
tools=${BUILD_TOOLS:-"$ANDROID_HOME/build-tools/35.0.0"}
platform=${ANDROID_JAR:-"$ANDROID_HOME/platforms/android-35/android.jar"}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Bundle exactly the same files that GitHub Pages serves.
mkdir -p "$work/assets/src" "$work/classes"
cp index.html "$work/assets/"
cp src/*.js src/*.css "$work/assets/src/"
"$tools/aapt2" compile --dir android/res -o "$work/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest android/AndroidManifest.xml \
    -A "$work/assets" -o "$work/app.apk" "$work/resources.zip"

# Compile the native shell and translate JVM bytecode into Android DEX.
"${JAVAC:-javac}" -source 8 -target 8 -bootclasspath "$platform" \
    -d "$work/classes" android/*.java
"$tools/d8" --min-api 26 --lib "$platform" --output "$work" \
    "$work"/classes/io/github/ivotabako/later/*.class
(
    cd "$work"
    zip -q app.apk classes.dex
)

# Alignment changes bytes, so it must precede signing. Only replace the
# published artifact after Android's verifier accepts the new one.
"$tools/zipalign" 4 "$work/app.apk" "$work/aligned.apk"
"$tools/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KS_PASS \
    --out "$work/signed.apk" "$work/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs "$work/signed.apk"
mv "$work/signed.apk" Later.apk
