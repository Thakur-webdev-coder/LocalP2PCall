import {useEffect} from 'react';
import {
  releaseSignalingBridge,
  retainSignalingBridge,
} from '../services/signaling/signalingBridge';

/**
 * Retains the process-wide TCP→WebRTC signaling bridge.
 * Safe to call from multiple screens; only one native listener is created.
 */
export function useSignalingBridge(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    retainSignalingBridge();
    return () => {
      releaseSignalingBridge();
    };
  }, [enabled]);
}
