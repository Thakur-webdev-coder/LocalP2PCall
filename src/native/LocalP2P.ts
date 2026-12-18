import {NativeEventEmitter, Platform} from 'react-native';
import NativeLocalP2PModule from '../../specs/NativeLocalP2P';
import type {Spec} from '../../specs/NativeLocalP2P';
import type {SignalingMessage} from '../types/signaling';
import {
  encodeSignalingMessage,
  parseSignalingMessage,
} from '../services/signaling/messageCodec';

export type LocalP2PEvent =
  | {event: 'hostRegistered'; serviceName: string; host: string; port: number}
  | {
      event: 'hostFound';
      name: string;
      host: string;
      port: number;
      serviceName: string;
    }
  | {event: 'hostLost'; serviceName: string}
  | {event: 'serverReady'; port: number}
  | {event: 'peerConnected'; remoteAddress: string}
  | {event: 'peerDisconnected'}
  | {event: 'message'; json: string}
  | {event: 'callAccepted'; join: string}
  | {event: 'networkChanged'; available: boolean; transport: string}
  | {event: 'error'; message: string};

const EVENT_NAME = 'LocalP2PEvent';

type EmitterSubscription = {remove: () => void};

function getNative(): Spec {
  if (NativeLocalP2PModule == null) {
    throw new Error('NativeLocalP2P TurboModule is not available');
  }
  return NativeLocalP2PModule;
}

function callNativeMethod(
  method: keyof Spec,
  ...args: unknown[]
): Promise<unknown> {
  const native = getNative() as Spec & Record<string, unknown>;
  const fn = native[method as string];
  if (typeof fn !== 'function') {
    return Promise.reject(
      new Error(
        `NativeLocalP2P.${String(method)} is unavailable. Rebuild and reinstall the Android app.`,
      ),
    );
  }
  try {
    return Promise.resolve(
      (fn as (...callArgs: unknown[]) => unknown).apply(native, args),
    );
  } catch (error) {
    return Promise.reject(error);
  }
}

const emitter =
  Platform.OS === 'android' && NativeLocalP2PModule != null
    ? new NativeEventEmitter(
        NativeLocalP2PModule as unknown as ConstructorParameters<
          typeof NativeEventEmitter
        >[0],
      )
    : null;

export const LocalP2P = {
  startHost: (deviceName: string, preferredPort = 7070) =>
    callNativeMethod('startHost', deviceName, preferredPort) as Promise<{
      host: string;
      port: number;
      deviceName: string;
    }>,
  stopHost: () => callNativeMethod('stopHost') as Promise<void>,
  acceptClient: () => callNativeMethod('acceptClient') as Promise<void>,
  rejectClient: () => callNativeMethod('rejectClient') as Promise<void>,
  startDiscovery: () => callNativeMethod('startDiscovery') as Promise<void>,
  stopDiscovery: () => callNativeMethod('stopDiscovery') as Promise<void>,
  connectToHost: (host: string, port: number, deviceName: string) =>
    callNativeMethod('connectToHost', host, port, deviceName) as Promise<void>,
  disconnect: () => callNativeMethod('disconnect') as Promise<void>,
  sendRaw: (json: string) =>
    callNativeMethod('sendMessage', json) as Promise<void>,
  sendMessage: (message: SignalingMessage) =>
    callNativeMethod(
      'sendMessage',
      encodeSignalingMessage(message).trimEnd(),
    ) as Promise<void>,
  getLocalIpAddress: () =>
    callNativeMethod('getLocalIpAddress') as Promise<string>,
  startNetworkMonitor: () =>
    callNativeMethod('startNetworkMonitor') as Promise<void>,
  stopNetworkMonitor: () =>
    callNativeMethod('stopNetworkMonitor') as Promise<void>,
  startCallForegroundService: (peerName: string) =>
    callNativeMethod('startCallForegroundService', peerName) as Promise<void>,
  stopCallForegroundService: () =>
    callNativeMethod('stopCallForegroundService') as Promise<void>,
  setSpeakerphoneOn: (enabled: boolean) =>
    callNativeMethod('setSpeakerphoneOn', enabled) as Promise<void>,
  parseMessage: parseSignalingMessage,
  addListener: (
    listener: (event: LocalP2PEvent) => void,
  ): EmitterSubscription => {
    if (emitter == null) {
      return {remove: () => undefined};
    }
    return emitter.addListener(EVENT_NAME, (...args: readonly object[]) => {
      listener(args[0] as LocalP2PEvent);
    });
  },
};
