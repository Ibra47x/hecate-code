#!/bin/sh
# Build the debug APK.  Needs a JDK 17, Gradle 8.x and the Android SDK (platform 34, build-tools 34).
# Set JAVA_HOME, ANDROID_HOME (or local.properties sdk.dir) and GRADLE (path to the gradle executable).
set -e; cd "$(dirname "$0")"
rm -rf app/src/main/assets && mkdir -p app/src/main/assets/web app/src/main/assets/core
cp -r ../web/* app/src/main/assets/web/ && cp -r ../core/* app/src/main/assets/core/
"${GRADLE:-gradle}" --no-daemon assembleDebug
echo "APK: $(pwd)/app/build/outputs/apk/debug/app-debug.apk"
