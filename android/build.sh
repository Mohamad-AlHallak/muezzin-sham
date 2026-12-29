#!/bin/bash
# Builds the Android app with the SDK's own tools, no Gradle: android/build.sh <out.apk>. The result is unsigned.
set -euo pipefail
cd "$(dirname "$0")"; OUT=$(realpath -m "${1:-build/muezzin-unsigned.apk}"); API=36
BT=$(ls -d "$ANDROID_HOME"/build-tools/36.* | sort -V | tail -1); JAR=$ANDROID_HOME/platforms/android-$API/android.jar
rm -rf build; mkdir -p build/{gen,classes,dex,assets/site} "$(dirname "$OUT")"
(cd .. && cp -R index.html style.css fonts.css cities.js content.js voices.js app.js lib data audio fonts phone icons android/build/assets/site/)
sed -i 's/?v=[0-9]*"/"/g; /rel="manifest"/d' build/assets/site/index.html
source version.txt
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -I "$JAR" --manifest AndroidManifest.xml -A build/assets --java build/gen --min-sdk-version 26 --target-sdk-version $API --version-code "$CODE" --version-name "$NAME" ${DEBUG:+--debug-mode} -o build/base.apk build/res.zip
javac -nowarn -Xlint:-options --release 17 -encoding UTF-8 -cp "$JAR" -d build/classes $(find src build/gen -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$JAR" --output build/dex $(find build/classes -name '*.class')
(cd build/dex && zip -q -X ../base.apk classes.dex)
"$BT/zipalign" -f -P 16 4 build/base.apk "$OUT"; ls -l "$OUT"
