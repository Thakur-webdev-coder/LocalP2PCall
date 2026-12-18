import {StyleSheet, Text, View} from 'react-native';
import {RTCView} from 'react-native-webrtc';
import {colors} from '../theme/colors';
import {fonts} from '../theme/fonts';
import {CallIcon} from './icons/CallIcons';

const WIDTH = 112;
const HEIGHT = 160;
const RADIUS = 18;
/**
 * Square SurfaceView corners must sit inside the rounded frame.
 * Minimum inset ≈ radius × (1 - 1/√2) ≈ 0.3 × radius.
 */
const INSET = 6;

type LocalVideoPreviewProps = {
  streamURL?: string;
  cameraEnabled: boolean;
  usingFrontCamera: boolean;
  top: number;
};

/**
 * Android WebRTC uses SurfaceView, which ignores parent overflow/borderRadius.
 * Inset the video inside a rounded frame so square corners never stick past the border.
 */
export function LocalVideoPreview({
  streamURL,
  cameraEnabled,
  usingFrontCamera,
  top,
}: LocalVideoPreviewProps) {
  const showVideo = streamURL != null && cameraEnabled;

  return (
    <View style={[styles.shell, {top}]}>
      <View style={styles.frame}>
        <View style={styles.inner}>
          {showVideo ? (
            <RTCView
              streamURL={streamURL}
              style={styles.video}
              objectFit="cover"
              mirror={usingFrontCamera}
              zOrder={1}
            />
          ) : (
            <View style={styles.fallback}>
              <CallIcon name="camOff" color={colors.textMuted} size={20} />
              <Text style={styles.fallbackLabel}>Cam off</Text>
            </View>
          )}
        </View>
        <View style={styles.caption}>
          <Text style={styles.captionText}>
            You · {usingFrontCamera ? 'front' : 'back'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    position: 'absolute',
    right: 14,
    width: WIDTH,
    height: HEIGHT,
  },
  frame: {
    flex: 1,
    borderRadius: RADIUS,
    // Drawn with radius by the platform — fills corner wedges around the inset video.
    backgroundColor: '#0B1210',
    borderWidth: 1.5,
    borderColor: 'rgba(198,255,110,0.5)',
    padding: INSET,
    overflow: 'hidden',
  },
  inner: {
    flex: 1,
    borderRadius: RADIUS - INSET,
    overflow: 'hidden',
    backgroundColor: colors.surfaceSolid,
  },
  video: {
    ...StyleSheet.absoluteFill,
  },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.surfaceSolid,
  },
  fallbackLabel: {
    color: colors.textMuted,
    fontFamily: fonts.semibold,
    fontSize: 11,
    fontWeight: '600',
  },
  caption: {
    position: 'absolute',
    left: INSET,
    right: INSET,
    bottom: INSET,
    paddingHorizontal: 8,
    paddingVertical: 5,
    backgroundColor: colors.overlay,
    borderBottomLeftRadius: RADIUS - INSET - 1,
    borderBottomRightRadius: RADIUS - INSET - 1,
  },
  captionText: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
