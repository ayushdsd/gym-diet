# Building the Android APK

The app talks to `https://gym-diet-api.onrender.com` (set in `app.json` → `extra.apiUrl`).
If Render gave your service a different URL, change `extra.apiUrl` to it and rebuild.
Bump `android.versionCode` by 1 for every new APK, and sign with the release key in
`gym-diet-release/signing/` so it installs as an update.
Override for testing with `EXPO_PUBLIC_API_URL=http://<ip>:8000`.

## Option A: EAS (easiest, builds in Expo's cloud)
```
npm ci
npx eas-cli login
npx eas-cli build -p android --profile preview   # gives an installable .apk link
```
(Add a `preview` profile with `"android": {"buildType": "apk"}` in eas.json if it isn't there.)

## Option B: local Gradle build
Needs Node 20+, JDK 17 and the Android SDK (platform 36, build-tools 36, NDK 27.1.12297006).
```
npm ci
npx expo prebuild --platform android --clean
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
# output: android/app/build/outputs/apk/release/app-release.apk
```
For Play Store or long-term updates, create your own release key and keep it safe (losing it means you can't update the app):
```
keytool -genkeypair -v -keystore release.keystore -alias gymdiet -keyalg RSA -keysize 2048 -validity 10000
```
then add a `release` signingConfig in `android/app/build.gradle` pointing at it.

If `npm ci` on Linux complains about `lightningcss-linux-x64-gnu`, run `npm i -D lightningcss-linux-x64-gnu@<same version as lightningcss>`.
