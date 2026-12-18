/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

jest.mock('@react-navigation/native', () => {
  const ReactActual = require('react') as typeof import('react');
  return {
    NavigationContainer: ({
      children,
    }: {
      children: React.ReactNode;
    }) => ReactActual.createElement(ReactActual.Fragment, null, children),
    DarkTheme: {
      dark: true,
      colors: {
        primary: '#fff',
        background: '#000',
        card: '#111',
        text: '#fff',
        border: '#222',
        notification: '#f00',
      },
    },
    useNavigation: () => ({
      navigate: jest.fn(),
      goBack: jest.fn(),
    }),
  };
});

jest.mock('@react-navigation/native-stack', () => {
  const ReactActual = require('react') as typeof import('react');
  return {
    createNativeStackNavigator: () => ({
      Navigator: ({ children }: { children: React.ReactNode }) =>
        ReactActual.createElement(ReactActual.Fragment, null, children),
      Screen: () => null,
    }),
  };
});

jest.mock('../specs/NativeLocalP2P', () => ({
  __esModule: true,
  default: null,
}));

jest.mock('react-native-webrtc', () => ({
  mediaDevices: {
    getUserMedia: jest.fn(),
  },
  MediaStream: jest.fn(),
  MediaStreamTrack: jest.fn(),
  RTCPeerConnection: jest.fn(),
  RTCIceCandidate: jest.fn(),
  RTCSessionDescription: jest.fn(),
  RTCView: 'RTCView',
}));

test('renders correctly', async () => {
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<App />);
  });
});
