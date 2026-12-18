export type SignalingMessageType =
  | 'join'
  | 'accept'
  | 'reject'
  | 'busy'
  | 'offer'
  | 'answer'
  | 'ice-candidate'
  | 'ping'
  | 'pong'
  | 'leave';

export type SignalingMessage = {
  type: SignalingMessageType;
  payload?: Record<string, unknown>;
  from?: string;
  to?: string;
  timestamp?: number;
};

export type DiscoveredHost = {
  name: string;
  host: string;
  port: number;
  serviceName: string;
};
