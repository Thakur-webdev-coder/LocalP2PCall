import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {StyleSheet, Text, TextInput, View} from 'react-native';
import {FadeIn} from '../components/FadeIn';
import {PrimaryButton} from '../components/PrimaryButton';
import {Screen} from '../components/Screen';
import {SignalReadout} from '../components/SignalReadout';
import {StatusBadge} from '../components/StatusBadge';
import {TerminalLog} from '../components/TerminalLog';
import {showAppToast} from '../components/toast/showAppToast';
import {LocalP2P, type LocalP2PEvent} from '../native/LocalP2P';
import {
  setPreserveSignalingConnection,
  shouldPreserveSignalingConnection,
} from '../services/signaling/connectionLifecycle';
import {parseSignalingMessage} from '../services/signaling/messageCodec';
import {
  initialCallMachineContext,
  reduceCallState,
} from '../state/callStateMachine';
import {colors} from '../theme/colors';
import {fonts} from '../theme/fonts';
import {hapticSuccess} from '../utils/haptics';
import type {HostScreenProps} from '../types/navigation';

type LogLine = {id: string; text: string};

export function HostScreen({navigation, route}: HostScreenProps) {
  const {deviceName} = route.params;
  const [machine, setMachine] = useState(initialCallMachineContext);
  const [incomingPeer, setIncomingPeer] = useState<string | null>(null);
  const [endpoint, setEndpoint] = useState<{host: string; port: number} | null>(
    null,
  );
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [draft, setDraft] = useState('');
  const [canChat, setCanChat] = useState(false);
  const startingRef = useRef(false);
  const acceptingRef = useRef(false);

  const appendLog = useCallback((text: string) => {
    setLogs(prev => [
      {id: `${Date.now()}-${Math.random()}`, text},
      ...prev,
    ].slice(0, 40));
  }, []);

  const statusTone = useMemo(() => {
    if (machine.state === 'hosting' || machine.state === 'connected') {
      return 'success' as const;
    }
    if (machine.state === 'ringing_in') {
      return 'warning' as const;
    }
    if (machine.state === 'failed') {
      return 'danger' as const;
    }
    return 'neutral' as const;
  }, [machine.state]);

  useEffect(() => {
    void LocalP2P.startNetworkMonitor();
    const sub = LocalP2P.addListener((event: LocalP2PEvent) => {
      switch (event.event) {
        case 'hostRegistered':
          setEndpoint({host: event.host, port: event.port});
          appendLog(`NSD registered ${event.serviceName} @ ${event.host}:${event.port}`);
          break;
        case 'message': {
          appendLog(`← ${event.json}`);
          try {
            const msg = parseSignalingMessage(event.json);
            if (msg.type === 'join') {
              const peer =
                (typeof msg.payload?.deviceName === 'string'
                  ? msg.payload.deviceName
                  : msg.from) ?? 'Client';
              setIncomingPeer(peer);
              setMachine(ctx =>
                reduceCallState(ctx, {type: 'INCOMING_CALL', peerName: peer}),
              );
            } else if (msg.type === 'leave') {
              setCanChat(false);
              setIncomingPeer(null);
              setMachine(ctx =>
                reduceCallState(reduceCallState(ctx, {type: 'RESET'}), {
                  type: 'START_HOSTING',
                }),
              );
              appendLog('Peer left');
            } else if (msg.type === 'ping') {
              void LocalP2P.sendMessage({
                type: 'pong',
                from: deviceName,
                payload: msg.payload,
              });
            }
          } catch {
            // Non-JSON already logged.
          }
          break;
        }
        case 'peerDisconnected':
          setCanChat(false);
          setIncomingPeer(null);
          appendLog('Peer disconnected');
          setMachine(ctx => {
            if (ctx.state === 'idle') {
              return ctx;
            }
            return reduceCallState(reduceCallState(ctx, {type: 'RESET'}), {
              type: 'START_HOSTING',
            });
          });
          break;
        case 'networkChanged':
          appendLog(
            `Network ${event.available ? 'up' : 'down'} (${event.transport})`,
          );
          break;
        case 'error':
          appendLog(`Error: ${event.message}`);
          break;
        default:
          break;
      }
    });

    return () => {
      sub.remove();
      if (!shouldPreserveSignalingConnection()) {
        void LocalP2P.stopHost();
        void LocalP2P.stopNetworkMonitor();
      }
    };
  }, [appendLog, deviceName]);

  const startHosting = async () => {
    if (startingRef.current) {
      return;
    }
    startingRef.current = true;
    try {
      const result = await LocalP2P.startHost(deviceName, 7070);
      setEndpoint({host: result.host, port: result.port});
      setMachine(ctx => reduceCallState(ctx, {type: 'START_HOSTING'}));
      appendLog(`TCP server listening on ${result.host}:${result.port}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      showAppToast('Host failed', message);
      setMachine(ctx =>
        reduceCallState(ctx, {type: 'FAIL', reason: 'port_in_use'}),
      );
    } finally {
      startingRef.current = false;
    }
  };

  const stopHosting = async () => {
    await LocalP2P.stopHost();
    setEndpoint(null);
    setIncomingPeer(null);
    setCanChat(false);
    setMachine(ctx => reduceCallState(ctx, {type: 'RESET'}));
    appendLog('Hosting stopped');
  };

  const acceptCall = async () => {
    if (incomingPeer == null || acceptingRef.current) {
      return;
    }
    acceptingRef.current = true;
    const peer = incomingPeer;
    try {
      setPreserveSignalingConnection(true);
      await LocalP2P.acceptClient();
      hapticSuccess();
      setMachine(ctx => reduceCallState(ctx, {type: 'CALL_ACCEPTED'}));
      appendLog(`Accepted ${peer} — starting WebRTC`);
      navigation.navigate('Call', {
        mode: 'host',
        deviceName,
        peerName: peer,
      });
    } catch (error) {
      acceptingRef.current = false;
      const message = error instanceof Error ? error.message : String(error);
      showAppToast('Accept failed', message);
    }
  };

  const rejectCall = async () => {
    if (acceptingRef.current) {
      return;
    }
    acceptingRef.current = true;
    try {
      await LocalP2P.rejectClient();
      setIncomingPeer(null);
      setCanChat(false);
      // ended is terminal, so go through reset before hosting again.
      setMachine(ctx =>
        reduceCallState(reduceCallState(ctx, {type: 'RESET'}), {
          type: 'START_HOSTING',
        }),
      );
      appendLog('Rejected incoming join');
    } finally {
      acceptingRef.current = false;
    }
  };

  const sendChat = async () => {
    const text = draft.trim();
    if (!text) {
      return;
    }
    const message = {
      type: 'ping' as const,
      from: deviceName,
      payload: {text},
      timestamp: Date.now(),
    };
    await LocalP2P.sendMessage(message);
    appendLog(`→ ${JSON.stringify(message)}`);
    setDraft('');
  };

  return (
    <Screen
      eyebrow="Broadcast"
      title="Host"
      subtitle={`Live as “${deviceName}” on the local mesh.`}
      footer={
        <PrimaryButton
          label="Back to home"
          onPress={() => {
            void stopHosting().finally(() => navigation.navigate('Home'));
          }}
          variant="ghost"
        />
      }>
      <FadeIn>
        <StatusBadge
          label={`${machine.state} · ${machine.connectionStatus}`}
          tone={statusTone}
          pulse={machine.state === 'hosting'}
        />
      </FadeIn>

      <FadeIn delay={60}>
        <SignalReadout
          host={endpoint?.host}
          port={endpoint?.port}
          live={machine.state === 'hosting' || machine.state === 'ringing_in'}
        />
      </FadeIn>

      <FadeIn delay={120}>
        {machine.state === 'idle' ||
        machine.state === 'ended' ||
        machine.state === 'failed' ? (
          <PrimaryButton
            label="Start hosting"
            onPress={() => {
              void startHosting();
            }}
          />
        ) : (
          <PrimaryButton
            label="Stop hosting"
            onPress={() => {
              void stopHosting();
            }}
            variant="danger"
          />
        )}
      </FadeIn>

      {machine.state === 'ringing_in' && incomingPeer != null ? (
        <FadeIn delay={40}>
          <View style={styles.incoming}>
            <Text style={styles.incomingTitle}>Incoming join</Text>
            <Text style={styles.incomingBody}>
              {incomingPeer} wants to join
            </Text>
            <View style={styles.row}>
              <PrimaryButton
                label="Accept"
                onPress={() => {
                  void acceptCall();
                }}
                style={styles.rowButton}
              />
              <PrimaryButton
                label="Reject"
                onPress={() => {
                  void rejectCall();
                }}
                variant="danger"
                style={styles.rowButton}
              />
            </View>
          </View>
        </FadeIn>
      ) : null}

      {canChat ? (
        <FadeIn delay={80}>
          <View style={styles.chat}>
            <Text style={styles.cardTitle}>Text signaling</Text>
            <TextInput
              onChangeText={setDraft}
              placeholder="Send ping payload text"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={draft}
            />
            <PrimaryButton
              label="Send ping"
              onPress={() => {
                void sendChat();
              }}
              haptic="light"
            />
          </View>
        </FadeIn>
      ) : null}

      <FadeIn delay={160}>
        <Text style={styles.cardTitle}>Event log</Text>
        <TerminalLog lines={logs} maxHeight={180} />
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardTitle: {
    color: colors.textDim,
    fontFamily: fonts.semibold,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  incoming: {
    backgroundColor: colors.primarySoft,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    padding: 18,
    gap: 10,
  },
  incomingTitle: {
    color: colors.primary,
    fontFamily: fonts.bold,
    fontSize: 16,
    fontWeight: '700',
  },
  incomingBody: {
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  rowButton: {
    flex: 1,
  },
  chat: {
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 16,
  },
  input: {
    color: colors.text,
    fontFamily: fonts.medium,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    backgroundColor: colors.backgroundMid,
  },
});
