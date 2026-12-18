import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastHost } from './src/components/toast/ToastHost';
import { useSignalingBridge } from './src/hooks/useSignalingBridge';
import { RootNavigator } from './src/navigation/RootNavigator';

function App() {
  // One process-wide TCP → WebRTC inbox bridge (avoids duplicate offer/answer).
  useSignalingBridge(true);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <RootNavigator />
      <ToastHost />
    </SafeAreaProvider>
  );
}

export default App;
