import {LocalP2P, type LocalP2PEvent} from '../../native/LocalP2P';
import {parseSignalingMessage} from './messageCodec';
import {publishSignalingMessage} from './signalingInbox';

type Subscription = {remove: () => void};

let subscription: Subscription | null = null;
let refCount = 0;

/**
 * Single TCP→inbox bridge for the whole app.
 * Multiple screens must not each subscribe to LocalP2P or offers/answers
 * get published twice and WebRTC signaling state breaks.
 */
export function retainSignalingBridge(): void {
  refCount += 1;
  if (subscription != null) {
    return;
  }
  subscription = LocalP2P.addListener((event: LocalP2PEvent) => {
    if (event.event !== 'message') {
      return;
    }
    try {
      const message = parseSignalingMessage(event.json);
      publishSignalingMessage(message);
    } catch {
      // ignore malformed frames
    }
  });
}

export function releaseSignalingBridge(): void {
  refCount = Math.max(0, refCount - 1);
  if (refCount > 0 || subscription == null) {
    return;
  }
  subscription.remove();
  subscription = null;
}
