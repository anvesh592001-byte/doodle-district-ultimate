#!/usr/bin/env bash
# Builds the web game, packs it into the Flutter app and produces a release APK.
# Requires: node/npm and the Flutter SDK (https://docs.flutter.dev/get-started/install).
# The APK is written to disk only — nothing is served through the browser.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "==> building the web game"
if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi
npm run build

echo "==> copying the web build into android_app/assets/web"
rm -rf android_app/assets/web
mkdir -p android_app/assets/web
cp -R dist/. android_app/assets/web/

cd android_app
if [ ! -d android ]; then
  echo "==> generating the android/ project (flutter create)"
  flutter create --platforms=android --project-name doodle_district --org com.doodledistrict .
fi

# app name + icon (flutter create generated the defaults)
MANIFEST=android/app/src/main/AndroidManifest.xml
sed -i.bak \
  -e 's/android:label="[^"]*"/android:label="Doodle District"/' \
  -e 's#android:icon="@mipmap/ic_launcher"#android:icon="@drawable/ic_launcher"#' \
  "$MANIFEST" && rm -f "$MANIFEST.bak"
mkdir -p android/app/src/main/res/drawable
cp android_overrides/ic_launcher.xml android/app/src/main/res/drawable/ic_launcher.xml

echo "==> flutter pub get + release build"
flutter pub get
flutter build apk --release

echo
echo "APK ready:"
echo "  android_app/build/app/outputs/flutter-apk/app-release.apk"
