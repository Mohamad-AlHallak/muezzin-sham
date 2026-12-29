#!/bin/sh
# Puts the current site inside the iPhone app. Xcode runs this on every build.
set -e
D="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/site"
rm -rf "$D"; mkdir -p "$D"; cd "$SRCROOT/.."
cp -R index.html style.css fonts.css cities.js content.js voices.js app.js lib data audio fonts icons "$D/"
sed -i '' -e 's/?v=[0-9]*"/"/g' -e '/rel="manifest"/d' "$D/index.html"
