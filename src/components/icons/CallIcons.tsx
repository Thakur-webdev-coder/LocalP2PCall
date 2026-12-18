import Svg, {Circle, Path, Rect} from 'react-native-svg';

type IconProps = {
  color?: string;
  size?: number;
};

export type CallIconName =
  | 'mic'
  | 'micOff'
  | 'video'
  | 'videoOff'
  | 'flip'
  | 'speaker'
  | 'earpiece'
  | 'end'
  | 'host'
  | 'client'
  | 'camOff';

export function CallIcon({
  name,
  color = '#F2F5F0',
  size = 24,
}: IconProps & {name: CallIconName}) {
  switch (name) {
    case 'mic':
      return <MicIcon color={color} size={size} />;
    case 'micOff':
      return <MicOffIcon color={color} size={size} />;
    case 'video':
      return <VideoIcon color={color} size={size} />;
    case 'videoOff':
    case 'camOff':
      return <VideoOffIcon color={color} size={size} />;
    case 'flip':
      return <FlipIcon color={color} size={size} />;
    case 'speaker':
      return <SpeakerIcon color={color} size={size} />;
    case 'earpiece':
      return <EarpieceIcon color={color} size={size} />;
    case 'end':
      return <EndCallIcon color={color} size={size} />;
    case 'host':
      return <HostIcon color={color} size={size} />;
    case 'client':
      return <ClientIcon color={color} size={size} />;
    default: {
      const _exhaustive: never = name;
      return _exhaustive;
    }
  }
}

function MicIcon({color, size = 24}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x="9"
        y="2.5"
        width="6"
        height="11"
        rx="3"
        stroke={color}
        strokeWidth="1.8"
      />
      <Path
        d="M5.5 11.5a6.5 6.5 0 0 0 13 0"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <Path
        d="M12 18v3.5"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function MicOffIcon({color, size = 24}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 9.2V5.5a3 3 0 0 1 5.7-1.3"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <Path
        d="M15 10.2V13.5a3 3 0 0 1-4.6 2.5"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <Path
        d="M5.5 11.5a6.5 6.5 0 0 0 10.2 5.35"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <Path
        d="M18.5 11.5V12"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <Path
        d="M12 18v3.5"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <Path
        d="M4 4.5l16 15"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function VideoIcon({color, size = 24}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect
        x="2.5"
        y="6"
        width="13.5"
        height="12"
        rx="2.5"
        stroke={color}
        strokeWidth="1.8"
      />
      <Path
        d="M16.5 10.2 21 7.5v9l-4.5-2.7v-3.6Z"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function VideoOffIcon({color, size = 24}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M2.5 8.2V15.5A2.5 2.5 0 0 0 5 18h8.2"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <Path
        d="M16.5 10.2 21 7.5v9l-2.2-1.3"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M2.5 6.5A2.5 2.5 0 0 1 5 4h8.5a2.5 2.5 0 0 1 2.5 2.5V9"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <Path
        d="M3.5 3.5 20.5 20.5"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function FlipIcon({color, size = 24}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 8.5H4.5A1.5 1.5 0 0 0 3 10v7.5A1.5 1.5 0 0 0 4.5 19H12"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <Path
        d="M17 15.5h2.5A1.5 1.5 0 0 0 21 14V6.5A1.5 1.5 0 0 0 19.5 5H12"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <Path
        d="M8.5 5.5 12 2.5 15.5 5.5"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M15.5 18.5 12 21.5 8.5 18.5"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="8" cy="13.5" r="1.2" fill={color} />
    </Svg>
  );
}

function SpeakerIcon({color, size = 24}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4.5 9.5h3.2L12 6v12l-4.3-3.5H4.5A1.5 1.5 0 0 1 3 13v-2a1.5 1.5 0 0 1 1.5-1.5Z"
        stroke={color}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <Path
        d="M15.2 9.2a3.2 3.2 0 0 1 0 5.6"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <Path
        d="M17.6 7a5.8 5.8 0 0 1 0 10"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function EarpieceIcon({color, size = 24}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M8.5 4.5h7A2.5 2.5 0 0 1 18 7v1.5H6V7A2.5 2.5 0 0 1 8.5 4.5Z"
        stroke={color}
        strokeWidth="1.8"
      />
      <Rect
        x="7"
        y="9"
        width="10"
        height="11"
        rx="2.2"
        stroke={color}
        strokeWidth="1.8"
      />
      <Path
        d="M10 17.5h4"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function EndCallIcon({color, size = 24}: IconProps) {
  // Classic red hang-up handset (horizontal).
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 14.5c.4-3.8 3.2-6.5 7-6.5s6.6 2.7 7 6.5c0 .6-.5 1-1.1.9l-1.7-.3a1 1 0 0 1-.8-1.1c-.1-.7-.4-1.2-.9-1.5-.5-.3-1.1-.3-1.7-.3h-.6c-.6 0-1.2 0-1.7.3-.5.3-.8.8-.9 1.5a1 1 0 0 1-.8 1.1l-1.7.3c-.6.1-1.1-.3-1.1-.9Z"
        fill={color}
      />
      <Path
        d="M4.2 16.2c5.1 1.8 10.5 1.8 15.6 0"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function HostIcon({color, size = 24}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="2.2" fill={color} />
      <Circle cx="12" cy="12" r="5.5" stroke={color} strokeWidth="1.6" />
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth="1.6" />
      <Path
        d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </Svg>
  );
}

function ClientIcon({color, size = 24}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="7" cy="12" r="2.3" stroke={color} strokeWidth="1.7" />
      <Circle cx="17" cy="8" r="2.3" stroke={color} strokeWidth="1.7" />
      <Circle cx="17" cy="16" r="2.3" stroke={color} strokeWidth="1.7" />
      <Path
        d="M9.2 11.2 14.7 8.8M9.2 12.8 14.7 15.2"
        stroke={color}
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </Svg>
  );
}
