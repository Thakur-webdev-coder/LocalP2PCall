export type AppMode = 'host' | 'client';

export type CallState =
  | 'idle'
  | 'hosting'
  | 'discovering'
  | 'connecting'
  | 'ringing_in'
  | 'ringing_out'
  | 'negotiating'
  | 'connected'
  | 'reconnecting'
  | 'failed'
  | 'ended';

export type CallFailureReason =
  | 'permission_denied'
  | 'busy'
  | 'rejected'
  | 'peer_left'
  | 'network_lost'
  | 'heartbeat_timeout'
  | 'reconnect_timeout'
  | 'port_in_use'
  | 'signaling_error'
  | 'webrtc_error'
  | 'unknown';

export type ConnectionStatus =
  | 'offline'
  | 'advertising'
  | 'discovering'
  | 'signaling_connected'
  | 'ice_checking'
  | 'ice_connected'
  | 'ice_failed'
  | 'reconnecting'
  | 'failed';

export type MediaControlsState = {
  micEnabled: boolean;
  cameraEnabled: boolean;
  speakerOn: boolean;
  usingFrontCamera: boolean;
};

export type CallSession = {
  mode: AppMode;
  deviceName: string;
  peerName: string | null;
  state: CallState;
  connectionStatus: ConnectionStatus;
  failureReason: CallFailureReason | null;
  media: MediaControlsState;
};
