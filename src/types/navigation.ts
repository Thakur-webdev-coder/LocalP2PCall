import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppMode } from './call';

export type RootStackParamList = {
  Home: undefined;
  Host: { deviceName: string };
  Client: { deviceName: string };
  Call: {
    mode: AppMode;
    deviceName: string;
    peerName: string;
    signalingHost?: string;
    signalingPort?: number;
  };
};

export type HomeScreenProps = NativeStackScreenProps<RootStackParamList, 'Home'>;
export type HostScreenProps = NativeStackScreenProps<RootStackParamList, 'Host'>;
export type ClientScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'Client'
>;
export type CallScreenProps = NativeStackScreenProps<RootStackParamList, 'Call'>;
