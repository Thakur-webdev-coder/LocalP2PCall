import {
  encodeSignalingMessage,
  extractNewlineFrames,
  parseSignalingMessage,
} from '../src/services/signaling/messageCodec';

describe('messageCodec', () => {
  it('round-trips a join message', () => {
    const encoded = encodeSignalingMessage({
      type: 'join',
      from: 'Client',
      payload: { deviceName: 'Client' },
    });
    expect(encoded.endsWith('\n')).toBe(true);
    const parsed = parseSignalingMessage(encoded);
    expect(parsed.type).toBe('join');
    expect(parsed.from).toBe('Client');
    expect(parsed.payload).toEqual({ deviceName: 'Client' });
  });

  it('rejects unknown message types', () => {
    expect(() => parseSignalingMessage('{"type":"hello"}\n')).toThrow(
      /Unsupported signaling type/,
    );
  });

  it('extracts complete newline frames and keeps the remainder', () => {
    const { frames, rest } = extractNewlineFrames(
      '{"type":"ping"}\n{"type":"pong"}\n{"type":"lea',
    );
    expect(frames).toEqual(['{"type":"ping"}', '{"type":"pong"}']);
    expect(rest).toBe('{"type":"lea');
  });
});
