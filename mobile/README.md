# Samaj Society mobile app

An Expo app for iOS and Android administrators. It includes secure sign-in, a financial dashboard, member search, monthly collection registers, and cash-payment recording.

## Requirements

- Node.js 22.13+ or 24.3+, and npm
- The Samaj Society Flask API and MySQL database running
- Expo Go for a quick device preview, or Android Studio / Xcode for native builds

## Configure the API

Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` to the backend's reachable address:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.10:5000/api
```

On Windows, run `Copy-Item .env.example .env` from the `mobile` folder, then edit `.env`.

Use the computer's LAN IP when testing on a physical phone. Android emulators usually reach the host at `http://10.0.2.2:5000/api`; iOS simulators can use `http://localhost:5000/api`. The phone and computer must be on the same network, and the backend must listen on an interface reachable from the phone.

For production, use the HTTPS URL of the deployed backend.

## Run

```powershell
cd mobile
npm install
npm start
```

Scan the Expo QR code with Expo Go, or run `npm run android` / `npm run ios` to open a configured emulator or simulator. A local iOS build requires macOS; App Store distribution requires an Apple developer account. A cloud build service can build iOS without a local Mac.

## Build an Android test APK locally

With Android Studio and the Android SDK installed, run from the `mobile` folder in PowerShell:

```powershell
$env:EXPO_PUBLIC_API_URL = "http://192.168.1.20:5000/api"
npx expo prebuild --platform android
Push-Location android
.\gradlew.bat assembleRelease
Pop-Location
```

The APK is created at `android/app/build/outputs/apk/release/app-release.apk`. Replace the URL with your backend address before building. HTTP is enabled only when this build variable starts with `http://`; use that only for temporary same-Wi-Fi testing because login traffic is unencrypted. The local APK uses a development signing key and is not suitable for Play Store release.

## Authentication

The app stores its short-lived bearer token in the device's secure storage. The mobile login endpoint returns a signed token; protected API routes accept that token and continue to support the existing browser session. Mobile tokens expire after 12 hours. Signing out clears the token from the device; if the server cannot be reached at sign-out, the token remains valid until it expires.
