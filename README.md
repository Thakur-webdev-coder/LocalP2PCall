# Local P2P Call

Android-only peer video on the same Wi‑Fi or hotspot. No cloud. No STUN. Devices talk to each other over NSD discovery (or a typed IP and port), a local TCP signaling channel, and WebRTC with an empty ICE server list.

## Stack

- React Native 0.89, TypeScript
- Kotlin TurboModule (`NativeLocalP2P`) for NSD, TCP, audio routing, and the call foreground service
- `react-native-webrtc` for camera, microphone, and the peer connection
- Signaling: newline-delimited JSON over TCP (default port **7070**)
- Discovery: Android NSD service type `_localp2pcall._tcp.`

## Requirements

- Node **22** (see `.nvmrc`)
- JDK **17**
- Android SDK 36, a device or emulator on API 24+
- Two Android devices on the **same Wi‑Fi or hotspot** for a real call

```sh
nvm use
npm install
```

If Android Studio cannot find `node`, set `nodejs.dir` in `android/local.properties` to the Node 22 `bin` directory (that file is machine-local and is not committed).

## Run from source

```sh
npm start
npm run android
```

Checks:

```sh
npm run typecheck
npm test
```

## Release APK

A release APK for sideloading is built with the debug keystore (fine for assignment testing, not for Play Store):

```sh
cd android
./gradlew assembleRelease
```

Output:

`android/app/build/outputs/apk/release/app-release.apk`

Install on each phone (USB debugging on):

```sh
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

Or copy the APK to the phone and open it. Allow installs from unknown sources if Android asks.

## How to place a call

1. Both phones join the same Wi‑Fi, or one starts a hotspot and the other joins it.
2. On each phone, enter a device name (at least 2 characters) and allow camera, microphone, and nearby-device access. Notifications are optional.
3. **Host:** open Host and tap **Start hosting**. The screen shows the LAN IP and port (usually `7070`).
4. **Client:** open Client.
   - **Start discovery** and tap a host when it appears, or
   - **Manual fallback:** type the Host IP and port, then **Connect manually**.
5. Host taps **Accept**. Both enter the call. Use mute, camera, flip, speaker/phone, and end.

If discovery stays empty, use manual fallback. Some routers and hotspots block NSD. The TCP call path is the same either way.

## Project map

| Area | Where |
| --- | --- |
| Screens | `src/screens` |
| WebRTC session | `src/services/webrtc/WebRtcSession.ts` |
| Call state machine | `src/state/callStateMachine.ts` |
| Signaling codec | `src/services/signaling/messageCodec.ts` |
| TurboModule spec | `specs/NativeLocalP2P.ts` |
| Kotlin | `android/app/src/main/java/com/localp2pcall/localp2p` |

## Docs

- [Architecture and signaling flow](docs/ARCHITECTURE.md)
- [Connection handling, lifecycle, limitations](docs/NOTES.md)
