# Connection handling, lifecycle, and limitations

## Connection handling

1. **Permissions.** Host and Client are blocked until camera, microphone, and nearby Wi‑Fi devices (API 33+) are granted. A permanent deny shows a toast with **Open Settings**. Notifications are requested and can be declined.
2. **Discovery.** Host registers `_localp2pcall._tcp.` while hosting. Client browse lists resolved hosts. Manual IP and port uses the same TCP connect path when NSD does not surface the service.
3. **TCP signaling.** Host listens on port **7070**. Frames are newline-delimited JSON. A second client receives `busy`. `reject` ends the join without media.
4. **WebRTC.** After `accept`, the host creates an offer. ICE candidates are trickled over TCP. `iceServers` is empty, so there is no NAT traversal beyond the LAN.
5. **Heartbeat.** While the call is up, peers exchange heartbeat ping/pong. Timeout moves the call to reconnecting.
6. **Reconnect.** Up to 5 attempts or 30 seconds, with backoff 1s, 2s, 4s, then 8s. The host tries an ICE restart and resends the offer. Failure reasons include `heartbeat_timeout`, `reconnect_timeout`, `network_lost`, and `peer_left`.
7. **Network changes.** A native network callback reports link up/down. Losing the network fails or reconnects the call instead of leaving a silent black screen.
8. **Errors.** Failures are toasts, not blocking dialogs. The call screen replaces itself with Host or Client when the call ends, so Back does not return to a dead call.

## Lifecycle

| Moment | What the app does |
| --- | --- |
| Enter call | Starts `CallForegroundService` with type `camera\|microphone` so the call can continue if the user leaves the activity briefly |
| In call | Keeps the screen on (`keepScreenOn` on the activity). Speaker starts on; **Phone** switches to the earpiece |
| Mute / camera / flip | Applied on the local `MediaStream` tracks and the capture device |
| End or failure | Stops the foreground service, closes the peer connection, sends `leave` when the socket is still up, and returns to the lobby |
| Leave Host or Client | Stops hosting or disconnects, unless a call is in progress and the signaling socket must stay up across the navigation into Call |
| Process death | The call does not resume. The user starts hosting or discovery again |

The JS call state machine (`idle` → hosting/discovering → connecting → in-call → reconnecting → ended/failed) is the source of truth for lobby badges. WebRTC `connectionState` is shown on the call screen.

## Known limitations

- **LAN only.** No STUN/TURN. Calls fail across different networks, guest isolation, or a VPN that hides LAN addresses.
- **NSD is best-effort.** Some phones and hotspots never deliver mDNS. Manual IP:port is the supported fallback and is enough for a call.
- **One client.** The host accepts a single peer. A second joiner gets `busy`.
- **Android only.** The product target is Android. iOS is not part of this assignment.
- **Release APK signing.** `assembleRelease` is signed with the debug keystore so testers can sideload it. It is not a Play Store signing setup.
- **First native build is slow.** WebRTC and CMake release builds can take tens of minutes the first time.
- **Emulator haptics and UWB logs.** Vibration needs a real device and `VIBRATE`. Emulator UWB traces are unrelated noise.
- **Cleartext TCP.** Signaling is unencrypted JSON on the LAN by design. Media is whatever WebRTC negotiates peer to peer; there is no app-level E2E layer beyond that.

## Tests

Unit tests cover the state machine, the signaling codec, and reconnect backoff:

```sh
npm test
npm run typecheck
```
