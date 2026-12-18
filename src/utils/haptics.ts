import {Platform, Vibration} from 'react-native';

function safeVibrate(pattern: number | number[]): void {
  try {
    Vibration.vibrate(pattern);
  } catch {
    // Missing VIBRATE permission or unsupported device — ignore.
  }
}

/** Soft tick — mode cards, toggles. */
export function hapticLight(): void {
  safeVibrate(Platform.OS === 'android' ? 12 : 10);
}

/** Success pulse — connect / accept. */
export function hapticSuccess(): void {
  safeVibrate(Platform.OS === 'android' ? [0, 18, 40, 18] : [0, 16, 36, 16]);
}

/** Stronger hit — end call / reject. */
export function hapticHeavy(): void {
  safeVibrate(Platform.OS === 'android' ? 32 : 28);
}
