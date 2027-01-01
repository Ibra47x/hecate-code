# Hecate Code — Android
A WebView shell (no third-party libraries) that serves `../web` and `../core` from bundled assets on a private https origin, so ES modules, WebGL and the camera work offline.
All network requests to other hosts are blocked inside the app.

Build: `JAVA_HOME=<jdk17> ANDROID_HOME=<sdk with platform 34 + build-tools 34> GRADLE=<gradle 8.x> ./build-apk.sh` → `app/build/outputs/apk/debug/app-debug.apk` (debug-signed, v2).
Status: builds (4.9 MB); runs on an Android 14 emulator according to the main README; a physical-device run is not documented — install with `adb install -r HecateCode-debug.apk`, grant camera when asked.
