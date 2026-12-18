import {
  mediaDevices,
  MediaStream,
  MediaStreamTrack,
  RTCIceCandidate,
  RTCPeerConnection,
  RTCSessionDescription,
} from 'react-native-webrtc';
import {LocalP2P} from '../../native/LocalP2P';
import type {AppMode} from '../../types/call';
import type {SignalingMessage} from '../../types/signaling';

export type WebRtcConnectionState =
  | 'new'
  | 'negotiating'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'failed'
  | 'closed';

export type WebRtcSessionCallbacks = {
  onLocalStream: (stream: MediaStream | null) => void;
  onRemoteStream: (stream: MediaStream | null) => void;
  onConnectionState: (state: WebRtcConnectionState) => void;
  onSignalingMessage: (message: SignalingMessage) => void;
  onError: (message: string) => void;
};

type IceCandidateInit = {
  candidate?: string;
  sdpMLineIndex?: number | null;
  sdpMid?: string | null;
};

type SessionDescriptionInit = {
  type: 'offer' | 'answer' | 'pranswer' | 'rollback';
  sdp?: string;
};

const PC_CONFIG = {
  iceServers: [] as {urls: string}[],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** WebRTC hides host IPs as mDNS (.local). Those names do not resolve without internet. */
function replaceMdns(value: string, lanIp: string | null): string {
  if (lanIp == null || lanIp.length === 0 || !value.includes('.local')) {
    return value;
  }
  return value.replace(/\b[A-Za-z0-9-]+\.local\b/g, lanIp);
}

export class WebRtcSession {
  private readonly mode: AppMode;
  private readonly deviceName: string;
  private readonly callbacks: WebRtcSessionCallbacks;

  private pc: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private pendingRemoteCandidates: IceCandidateInit[] = [];
  private remoteDescriptionSet = false;
  private closed = false;
  private usingFrontCamera = true;
  private ready = false;
  private earlyMessages: SignalingMessage[] = [];
  private handlingChain: Promise<void> = Promise.resolve();
  private iceRestartInFlight = false;
  private lanIp: string | null = null;
  private pendingOffer: SignalingMessage | null = null;

  constructor(
    mode: AppMode,
    deviceName: string,
    callbacks: WebRtcSessionCallbacks,
  ) {
    this.mode = mode;
    this.deviceName = deviceName;
    this.callbacks = callbacks;
  }

  async start(): Promise<void> {
    if (this.closed) {
      return;
    }

    this.callbacks.onConnectionState('negotiating');
    try {
      const ip = await LocalP2P.getLocalIpAddress();
      this.lanIp = typeof ip === 'string' && ip.length > 0 ? ip : null;
    } catch {
      this.lanIp = null;
    }
    this.localStream = await mediaDevices.getUserMedia({
      audio: true,
      video: {
        facingMode: 'user',
        frameRate: 30,
      },
    });
    this.callbacks.onLocalStream(this.localStream);

    const pc = new RTCPeerConnection(PC_CONFIG);
    this.pc = pc;

    this.localStream.getTracks().forEach((track: MediaStreamTrack) => {
      pc.addTrack(track, this.localStream as MediaStream);
    });

    pc.addEventListener('icecandidate', event => {
      if (event.candidate == null) {
        return;
      }
      const raw = event.candidate.toJSON() as unknown as Record<string, unknown>;
      const candidate =
        typeof raw.candidate === 'string'
          ? replaceMdns(raw.candidate, this.lanIp)
          : raw.candidate;
      this.callbacks.onSignalingMessage({
        type: 'ice-candidate',
        from: this.deviceName,
        payload: {...raw, candidate},
        timestamp: Date.now(),
      });
    });

    pc.addEventListener('connectionstatechange', () => {
      const state = pc.connectionState;
      if (state === 'connected') {
        this.iceRestartInFlight = false;
        this.callbacks.onConnectionState('connected');
      } else if (state === 'connecting') {
        this.callbacks.onConnectionState('connecting');
      } else if (state === 'failed') {
        this.callbacks.onConnectionState('failed');
      } else if (state === 'disconnected') {
        this.callbacks.onConnectionState('disconnected');
      } else if (state === 'closed') {
        this.callbacks.onConnectionState('closed');
      }
    });

    pc.addEventListener('track', event => {
      if (event.track == null) {
        return;
      }
      if (this.remoteStream == null) {
        this.remoteStream = new MediaStream();
      }
      this.remoteStream.addTrack(event.track);
      this.callbacks.onRemoteStream(this.remoteStream);
    });

    this.ready = true;
    const queued = this.earlyMessages.splice(0, this.earlyMessages.length);
    for (const message of queued) {
      await this.handleSignalingMessageSerial(message);
    }

    if (this.mode === 'host') {
      await this.createAndSendOffer(false);
    }
  }

  /**
   * Re-send the current local offer (or create one). Used when the client
   * remounts / joins late and missed the first offer (React Strict Mode).
   */
  async resendLocalOffer(): Promise<void> {
    if (this.closed || this.pc == null || this.mode !== 'host') {
      return;
    }
    const local = this.pc.localDescription;
    if (local != null && local.type === 'offer' && local.sdp) {
      this.callbacks.onSignalingMessage({
        type: 'offer',
        from: this.deviceName,
        payload: {
          type: local.type,
          sdp: replaceMdns(local.sdp, this.lanIp),
        },
        timestamp: Date.now(),
      });
      return;
    }
    await this.createAndSendOffer(false);
  }

  /**
   * Host-driven ICE restart. Client responds to the new offer via signaling.
   */
  async restartIce(): Promise<void> {
    if (this.closed || this.pc == null || this.mode !== 'host') {
      return;
    }
    if (this.iceRestartInFlight) {
      return;
    }
    this.iceRestartInFlight = true;
    this.pendingRemoteCandidates = [];
    this.remoteDescriptionSet = this.pc.remoteDescription != null;
    this.callbacks.onConnectionState('negotiating');
    try {
      if (typeof this.pc.restartIce === 'function') {
        this.pc.restartIce();
      }
      await this.createAndSendOffer(true);
    } catch (error) {
      this.iceRestartInFlight = false;
      const text = error instanceof Error ? error.message : String(error);
      this.callbacks.onError(text);
    }
  }

  async handleSignalingMessage(message: SignalingMessage): Promise<void> {
    this.handlingChain = this.handlingChain
      .then(() => this.handleSignalingMessageSerial(message))
      .catch(() => undefined);
    await this.handlingChain;
  }

  private async handleSignalingMessageSerial(
    message: SignalingMessage,
  ): Promise<void> {
    if (this.closed) {
      return;
    }
    if (!this.ready || this.pc == null) {
      this.earlyMessages.push(message);
      return;
    }

    try {
      if (message.type === 'offer' && this.mode === 'client') {
        await this.acceptRemoteOffer(message);
      } else if (message.type === 'answer' && this.mode === 'host') {
        const beforeAnswer = this.pc.signalingState;
        if (beforeAnswer !== 'have-local-offer') {
          return;
        }
        await this.applyRemoteDescription(
          message.payload as unknown as SessionDescriptionInit,
        );
      } else if (message.type === 'ice-candidate') {
        await this.addRemoteIceCandidate(message.payload);
      }
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      this.callbacks.onError(text);
    }
  }

  setMicEnabled(enabled: boolean): void {
    this.localStream?.getAudioTracks().forEach(track => {
      // eslint-disable-next-line no-param-reassign
      track.enabled = enabled;
    });
  }

  setCameraEnabled(enabled: boolean): void {
    this.localStream?.getVideoTracks().forEach(track => {
      // eslint-disable-next-line no-param-reassign
      track.enabled = enabled;
    });
  }

  async switchCamera(): Promise<boolean> {
    const videoTrack = this.localStream?.getVideoTracks()[0] as
      | (MediaStreamTrack & {_switchCamera?: () => void})
      | undefined;
    if (videoTrack == null) {
      return this.usingFrontCamera;
    }
    if (typeof videoTrack._switchCamera === 'function') {
      videoTrack._switchCamera();
      this.usingFrontCamera = !this.usingFrontCamera;
    }
    return this.usingFrontCamera;
  }

  async close(): Promise<void> {
    if (this.closed) {
      return;
    }
    this.closed = true;
    this.pendingRemoteCandidates = [];
    this.remoteDescriptionSet = false;
    this.iceRestartInFlight = false;

    this.localStream?.getTracks().forEach(track => {
      track.stop();
    });
    this.localStream = null;
    this.callbacks.onLocalStream(null);

    this.remoteStream?.getTracks().forEach(track => {
      track.stop();
    });
    this.remoteStream = null;
    this.callbacks.onRemoteStream(null);

    if (this.pc != null) {
      this.pc.close();
      this.pc = null;
    }
    this.callbacks.onConnectionState('closed');
  }

  private async createAndSendOffer(iceRestart: boolean): Promise<void> {
    if (this.pc == null) {
      return;
    }
    const offer = await this.pc.createOffer(
      iceRestart ? {iceRestart: true} : {},
    );
    await this.pc.setLocalDescription(offer);
    this.callbacks.onSignalingMessage({
      type: 'offer',
      from: this.deviceName,
      payload: {
        type: offer.type,
        sdp: replaceMdns(offer.sdp ?? '', this.lanIp),
        iceRestart,
      },
      timestamp: Date.now(),
    });
  }

  /**
   * Apply a host offer even if a previous one is still in flight.
   * Dropping it left the client on "negotiating" with a blank remote view.
   */
  private async acceptRemoteOffer(message: SignalingMessage): Promise<void> {
    if (this.pc == null) {
      return;
    }
    if (this.pc.signalingState === 'have-local-offer') {
      try {
        await this.pc.setLocalDescription(
          new RTCSessionDescription({type: 'rollback', sdp: ''}),
        );
      } catch {
        this.pendingOffer = message;
        return;
      }
    }
    if (
      this.pc.signalingState !== 'stable' &&
      this.pc.signalingState !== 'have-remote-offer'
    ) {
      this.pendingOffer = message;
      return;
    }

    await this.applyRemoteDescription(
      message.payload as unknown as SessionDescriptionInit,
    );
    if (this.pc == null || this.pc.signalingState !== 'have-remote-offer') {
      return;
    }
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    this.callbacks.onSignalingMessage({
      type: 'answer',
      from: this.deviceName,
      payload: {
        type: answer.type,
        sdp: replaceMdns(answer.sdp ?? '', this.lanIp),
      },
      timestamp: Date.now(),
    });

    const queued = this.pendingOffer;
    if (queued != null && queued !== message) {
      this.pendingOffer = null;
      await this.acceptRemoteOffer(queued);
    } else {
      this.pendingOffer = null;
    }
  }

  private async applyRemoteDescription(
    description: SessionDescriptionInit,
  ): Promise<void> {
    if (this.pc == null) {
      return;
    }
    await this.pc.setRemoteDescription(
      new RTCSessionDescription({
        type: description.type,
        sdp: description.sdp ?? '',
      }),
    );
    this.remoteDescriptionSet = true;
    const queued = [...this.pendingRemoteCandidates];
    this.pendingRemoteCandidates = [];
    for (const candidate of queued) {
      await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
    }
  }

  private async addRemoteIceCandidate(payload: unknown): Promise<void> {
    if (!isRecord(payload)) {
      return;
    }
    const candidateInit: IceCandidateInit = {
      candidate:
        typeof payload.candidate === 'string' ? payload.candidate : undefined,
      sdpMLineIndex:
        typeof payload.sdpMLineIndex === 'number'
          ? payload.sdpMLineIndex
          : null,
      sdpMid: typeof payload.sdpMid === 'string' ? payload.sdpMid : null,
    };
    if (this.pc == null) {
      return;
    }
    if (!this.remoteDescriptionSet) {
      this.pendingRemoteCandidates.push(candidateInit);
      return;
    }
    await this.pc.addIceCandidate(new RTCIceCandidate(candidateInit));
  }
}
