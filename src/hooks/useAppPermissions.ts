import { useCallback, useState } from 'react';
import {
  Linking,
  PermissionsAndroid,
  Platform,
  type Permission,
} from 'react-native';
import { showAppToast } from '../components/toast/showAppToast';

export type PermissionKind =
  | 'camera'
  | 'microphone'
  | 'nearby_wifi'
  | 'notifications'
  | 'phone_state';

export type PermissionResult = {
  granted: boolean;
  blocked: boolean;
};

const ANDROID_PERMISSION_MAP: Record<PermissionKind, Permission | null> = {
  camera: PermissionsAndroid.PERMISSIONS.CAMERA,
  microphone: PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
  nearby_wifi: PermissionsAndroid.PERMISSIONS.NEARBY_WIFI_DEVICES,
  notifications: PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  phone_state: PermissionsAndroid.PERMISSIONS.READ_PHONE_STATE,
};

async function checkAndroidPermission(
  permission: Permission,
): Promise<PermissionResult> {
  const alreadyGranted = await PermissionsAndroid.check(permission);
  if (alreadyGranted) {
    return { granted: true, blocked: false };
  }

  const status = await PermissionsAndroid.request(permission);
  if (status === PermissionsAndroid.RESULTS.GRANTED) {
    return { granted: true, blocked: false };
  }

  const blocked = status === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN;
  return { granted: false, blocked };
}

function showBlockedAlert(kind: PermissionKind): void {
  const label =
    kind === 'camera'
      ? 'Camera'
      : kind === 'microphone'
        ? 'Microphone'
        : kind === 'nearby_wifi'
          ? 'Nearby devices'
          : kind === 'notifications'
            ? 'Notifications'
            : 'Phone state';

  showAppToast(
    `${label} permission required`,
    `${label} access was permanently denied. Open Settings to enable it.`,
    {
      tone: 'warning',
      durationMs: 6000,
      action: {
        label: 'Open Settings',
        onPress: () => {
          void Linking.openSettings();
        },
      },
    },
  );
}

export function useAppPermissions() {
  const [lastDenied, setLastDenied] = useState<PermissionKind | null>(null);

  const requestPermission = useCallback(
    async (kind: PermissionKind): Promise<PermissionResult> => {
      if (Platform.OS !== 'android') {
        return { granted: true, blocked: false };
      }

      const permission = ANDROID_PERMISSION_MAP[kind];
      if (permission == null) {
        return { granted: true, blocked: false };
      }

      // NEARBY_WIFI_DEVICES and POST_NOTIFICATIONS exist only on API 33+.
      if (
        (kind === 'nearby_wifi' || kind === 'notifications') &&
        typeof Platform.Version === 'number' &&
        Platform.Version < 33
      ) {
        return { granted: true, blocked: false };
      }

      const result = await checkAndroidPermission(permission);
      if (!result.granted) {
        setLastDenied(kind);
        if (result.blocked) {
          showBlockedAlert(kind);
        }
      }
      return result;
    },
    [],
  );

  const requestCallPermissions = useCallback(async (): Promise<boolean> => {
    const camera = await requestPermission('camera');
    if (!camera.granted) {
      return false;
    }
    const mic = await requestPermission('microphone');
    if (!mic.granted) {
      return false;
    }
    const nearby = await requestPermission('nearby_wifi');
    if (!nearby.granted) {
      return false;
    }
    await requestPermission('notifications');
    return true;
  }, [requestPermission]);

  return {
    lastDenied,
    requestPermission,
    requestCallPermissions,
  };
}
