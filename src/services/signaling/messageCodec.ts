import type { SignalingMessage, SignalingMessageType } from '../../types/signaling';

const VALID_TYPES: ReadonlySet<SignalingMessageType> = new Set([
  'join',
  'accept',
  'reject',
  'busy',
  'offer',
  'answer',
  'ice-candidate',
  'ping',
  'pong',
  'leave',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function encodeSignalingMessage(message: SignalingMessage): string {
  return `${JSON.stringify(message)}\n`;
}

export function parseSignalingMessage(raw: string): SignalingMessage {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new Error('Empty signaling message');
  }

  const parsed: unknown = JSON.parse(trimmed);
  if (!isRecord(parsed)) {
    throw new Error('Signaling message must be a JSON object');
  }

  const type = parsed.type;
  if (typeof type !== 'string' || !VALID_TYPES.has(type as SignalingMessageType)) {
    throw new Error(`Unsupported signaling type: ${String(type)}`);
  }

  const message: SignalingMessage = {
    type: type as SignalingMessageType,
  };

  if (parsed.payload !== undefined) {
    if (!isRecord(parsed.payload)) {
      throw new Error('payload must be an object when present');
    }
    message.payload = parsed.payload;
  }
  if (typeof parsed.from === 'string') {
    message.from = parsed.from;
  }
  if (typeof parsed.to === 'string') {
    message.to = parsed.to;
  }
  if (typeof parsed.timestamp === 'number') {
    message.timestamp = parsed.timestamp;
  }

  return message;
}

/**
 * Splits a TCP stream buffer into complete newline-delimited JSON frames.
 * Returns remaining incomplete data that should be kept for the next chunk.
 */
export function extractNewlineFrames(
  buffer: string,
): { frames: string[]; rest: string } {
  const frames: string[] = [];
  let start = 0;
  for (let i = 0; i < buffer.length; i += 1) {
    if (buffer[i] === '\n') {
      const frame = buffer.slice(start, i);
      if (frame.trim().length > 0) {
        frames.push(frame);
      }
      start = i + 1;
    }
  }
  return {
    frames,
    rest: buffer.slice(start),
  };
}
