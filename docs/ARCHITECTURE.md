# Architecture and signaling flow

Local P2P Call keeps media and signaling on the LAN. React Native owns the UI and the WebRTC session. A Kotlin TurboModule owns sockets, NSD, audio routing, and the foreground service.

## Architecture

```mermaid
flowchart TB
  subgraph JS["React Native (TypeScript)"]
    UI["Home / Host / Client / Call"]
    SM["Call state machine"]
    RTC["WebRtcSession<br/>react-native-webrtc"]
    Codec["Signaling codec<br/>newline JSON"]
    UI --> SM
    UI --> RTC
    RTC --> Codec
  end

  subgraph Native["Kotlin TurboModule NativeLocalP2P"]
    NSD["NsdController<br/>_localp2pcall._tcp."]
    TCP["TcpSignalingSession<br/>ServerSocket / Socket :7070"]
    FGS["CallForegroundService<br/>camera + microphone"]
    Audio["CallAudioController<br/>speaker / earpiece"]
    Net["NetworkMonitor"]
  end

  Codec -->|"sendMessage / events"| TCP
  UI -->|"startHost / startDiscovery"| NSD
  UI -->|"start / stop FGS"| FGS
  RTC -->|"setSpeakerphone"| Audio
  Net -->|"networkChanged"| UI

  TCP <-->|"TCP, same LAN"| PeerTCP["Peer TCP"]
  RTC <-->|"RTP, host ICE candidates only"| PeerRTC["Peer WebRTC"]
  NSD -.->|"mDNS advertise / browse"| PeerNSD["Peer NSD"]
```

There is no STUN, TURN, or signaling server. `RTCPeerConnection` is created with `iceServers: []`, so only host candidates gathered on the local interfaces are used. Both devices must be able to reach each other by LAN IP.

## Roles

| Role | Native work | JS work |
| --- | --- | --- |
| Host | Binds TCP `7070`, registers NSD, accepts one client | Waits for `join`, sends `accept` or `reject` / `busy`, creates the offer |
| Client | Browses NSD or connects to a typed IP:port | Sends `join`, applies the offer, sends the answer and ICE |

One active client at a time. A second join gets `busy`.

## Signaling flow

Messages are one JSON object per line (`\n`). Types: `join`, `accept`, `reject`, `busy`, `offer`, `answer`, `ice-candidate`, `ping`, `pong`, `leave`.

```mermaid
sequenceDiagram
  participant H as Host
  participant C as Client

  H->>H: startHost TCP + NSD
  C->>H: TCP connect
  C->>H: join
  alt Host free
    H->>C: accept
    H->>H: getUserMedia + createOffer
    H->>C: offer
    C->>C: setRemoteDescription + createAnswer
    C->>H: answer
    H->>C: ice-candidate
    C->>H: ice-candidate
    Note over H,C: ICE connected, media flows
  else Host busy
    H->>C: busy
  else Host declines
    H->>C: reject
  end

  loop While connected
    H->>C: ping heartbeat
    C->>H: pong
  end

  H->>C: leave
  Note over H,C: or the other side sends leave
```

Heartbeat `ping` / `pong` frames are separate from the optional text-ping box on the lobby screens. A missed heartbeat starts reconnect (ICE restart, then a fresh offer) inside a 30 second budget. See [NOTES.md](NOTES.md).
