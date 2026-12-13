#!/bin/bash
# Run from repository root with Android SDK 35, JDK 17+ and Python 3.
set -eu
B=${BUILD_TOOLS:-"$ANDROID_HOME/build-tools/35.0.0"}
J=${ANDROID_JAR:-"$ANDROID_HOME/platforms/android-35/android.jar"}
D=$(mktemp -d)
trap 'rm -rf "$D"' EXIT
mkdir "$D/assets" "$D/classes"
python3 - "$D/assets/index.html" <<'PY'
import re,sys,pathlib
html=pathlib.Path('index.html').read_text()
html=re.sub('<!-- android-download -->.*?<!-- /android-download -->','',html,flags=re.S)
html=html.replace('Saved in this browser','Saved on this device').replace('from this browser','from this device').replace('target="_blank"','')
assert 'Later.apk' not in html
pathlib.Path(sys.argv[1]).write_text(html)
PY
"$B/aapt2" compile --dir android/res -o "$D/res.zip"
"$B/aapt2" link -I "$J" --manifest android/AndroidManifest.xml -A "$D/assets" -o "$D/app.apk" "$D/res.zip"
${JAVAC:-javac} -source 8 -target 8 -bootclasspath "$J" -d "$D/classes" android/MainActivity.java
"$B/d8" --min-api 26 --lib "$J" --output "$D" "$D"/classes/io/github/ivotabako/later/*.class
python3 - "$D" <<'PY'
import sys,zipfile
with zipfile.ZipFile(sys.argv[1]+'/app.apk','a') as z:
    z.write(sys.argv[1]+'/classes.dex','classes.dex',compress_type=zipfile.ZIP_DEFLATED)
PY
"$B/zipalign" -f 4 "$D/app.apk" "$D/aligned.apk"
"$B/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KS_PASS --out Later.apk "$D/aligned.apk"
"$B/apksigner" verify --verbose --print-certs Later.apk
