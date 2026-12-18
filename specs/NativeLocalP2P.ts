import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

export type HostEndpoint = {
  host: string;
  port: number;
  deviceName: string;
};

export interface Spec extends TurboModule {
  startHost(deviceName: string, preferredPort: number): Promise<HostEndpoint>;
  stopHost(): Promise<void>;
  acceptClient(): Promise<void>;
  rejectClient(): Promise<void>;

  startDiscovery(): Promise<void>;
  stopDiscovery(): Promise<void>;
  connectToHost(
    host: string,
    port: number,
    deviceName: string,
  ): Promise<void>;
  disconnect(): Promise<void>;

  sendMessage(json: string): Promise<void>;
  getLocalIpAddress(): Promise<string>;

  startNetworkMonitor(): Promise<void>;
  stopNetworkMonitor(): Promise<void>;

  startCallForegroundService(peerName: string): Promise<void>;
  stopCallForegroundService(): Promise<void>;
  setSpeakerphoneOn(enabled: boolean): Promise<void>;

  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

export default TurboModuleRegistry.get<Spec>('NativeLocalP2P');
