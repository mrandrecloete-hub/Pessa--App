# Building HomeGym Pro for install

Nothing here has been built or run on a device yet. Do these once, on your own computer.

## Before any build
1. Pick your real app id (reverse domain, for example `com.yourname.homegympro`) and set it in `app.json`
   as `ios.bundleIdentifier` and `android.package`. The current `com.example.homegympro` is a placeholder.
2. `npm install -g eas-cli`, then `eas login` (free Expo account) and `eas init` (links the project).

## Android (install link, no store needed)
`eas build -p android --profile preview`
When it finishes, EAS prints a link and QR code. Open it on the phone, download the APK and allow
"install unknown apps" once.

## iPhone (needs a paid Apple Developer account)
- Quick test on registered devices: `eas device:create`, then `eas build -p ios --profile preview`.
  The link works only on devices you registered.
- TestFlight: `eas build -p ios --profile production`, then `eas submit -p ios`.
  Invite testers in App Store Connect.

## Quick check without building
`npx expo start --tunnel`, then scan the QR code with Expo Go (if it supports SDK 58).
