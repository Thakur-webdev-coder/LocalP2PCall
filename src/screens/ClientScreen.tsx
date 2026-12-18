import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {FadeIn} from '../components/FadeIn';
import {PrimaryButton} from '../components/PrimaryButton';
import {PulseDot} from '../components/PulseDot';
import {Screen} from '../components/Screen';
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
import {hapticLight, hapticSuccess} from '../utils/haptics';
import type {DiscoveredHost} from '../types/signaling';
import type {ClientScreenProps} from '../types/navigation';

type LogLine = {id: string; text: string};

export function ClientScreen({navigation, route}: ClientScreenProps) {
  const {deviceName} = route.params;
  const [machine, setMachine] = useState(initialCallMachineContext);
  const [hosts, setHosts] = useState<DiscoveredHost[]>([]);
  const [manualIp, setManualIp] = useState('');
  const [manualPort, setManualPort] = useState('7070');
  const [logs, setLogs] = useState<LogLine[]>([]);
  const [draft, setDraft] = useState('');
  const [canChat, setCanChat] = useState(false);
  const [peerName, setPeerName] = useState<string | null>(null);
  const peerNameRef = useRef<string | null>(null);
  const connectingRef = useRef(false);
  const lastEndpointRef = useRef<{host: string; port: number} | null>(null);

  const appendLog = useCallback((text: string) => {
    setLogs(prev =>
      [{id: `${Date.now()}-${Math.random()}`, text}, ...prev].slice(0, 40),
    );
  }, []);

  const statusTone = useMemo(() => {
    if (machine.state === 'discovering' || machine.state === 'connected') {
      return 'success' as const;
    }
    if (machine.state === 'connecting' || machine.state === 'ringing_out') {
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
        case 'hostFound':
          setHosts(prev => {
            const next: DiscoveredHost = {
              name: event.name,
              host: event.host,
              port: event.port,
              serviceName: event.serviceName,
            };
            const without = prev.filter(
              item => item.serviceName !== next.serviceName,
            );
            return [next, ...without];
          });
          appendLog(
            `Found host ${event.name} @ ${event.host}:${event.port}`,
          );
          break;
        case 'hostLost':
          setHosts(prev =>
            prev.filter(item => item.serviceName !== event.serviceName),
          );
          appendLog(`Lost host ${event.serviceName}`);
          break;
        case 'message': {
          appendLog(`← ${event.json}`);
          try {
            const msg = parseSignalingMessage(event.json);
            if (msg.type === 'accept') {
              setMachine(ctx => reduceCallState(ctx, {type: 'CALL_ACCEPTED'}));
              appendLog('Host accepted join — starting WebRTC');
              setPreserveSignalingConnection(true);
              const endpoint = lastEndpointRef.current;
              navigation.navigate('Call', {
                mode: 'client',
                deviceName,
                peerName: peerNameRef.current ?? 'Host',
                signalingHost: endpoint?.host,
                signalingPort: endpoint?.port,
              });
            } else if (msg.type === 'reject') {
              setCanChat(false);
              setMachine(ctx => reduceCallState(ctx, {type: 'RESET'}));
              showAppToast('Rejected', 'Host rejected the join request.', {
                tone: 'warning',
              });
            } else if (msg.type === 'busy') {
              setCanChat(false);
              setMachine(ctx =>
                reduceCallState(ctx, {type: 'FAIL', reason: 'busy'}),
              );
              showAppToast('Busy', 'Host already has a client connected.', {
                tone: 'warning',
              });
            } else if (msg.type === 'leave') {
              setCanChat(false);
              setMachine(ctx => reduceCallState(ctx, {type: 'END'}));
            } else if (msg.type === 'pong') {
              appendLog(
                `Pong text: ${String(msg.payload?.text ?? '')}`,
              );
            }
          } catch {
            // already logged
          }
          break;
        }
        case 'peerDisconnected':
          setCanChat(false);
          appendLog('Peer disconnected');
          setMachine(ctx => reduceCallState(ctx, {type: 'END'}));
          break;
        case 'error':
          appendLog(`Error: ${event.message}`);
          break;
        case 'networkChanged':
          appendLog(
            `Network ${event.available ? 'up' : 'down'} (${event.transport})`,
          );
          break;
        default:
          break;
      }
    });

    return () => {
      sub.remove();
      if (!shouldPreserveSignalingConnection()) {
        void LocalP2P.disconnect();
        void LocalP2P.stopDiscovery();
        void LocalP2P.stopNetworkMonitor();
      }
    };
  }, [appendLog, deviceName, navigation]);

  const startDiscovery = async () => {
    setHosts([]);
    setMachine(ctx => reduceCallState(ctx, {type: 'START_DISCOVERING'}));
    await LocalP2P.startDiscovery();
    appendLog('NSD discovery started');
  };

  const stopDiscovery = async () => {
    await LocalP2P.stopDiscovery();
    setHosts([]);
    if (!canChat) {
      setMachine(ctx => reduceCallState(ctx, {type: 'RESET'}));
    }
    appendLog('NSD discovery stopped');
  };

  const connectTo = async (host: DiscoveredHost) => {
    if (connectingRef.current) {
      return;
    }
    connectingRef.current = true;
    try {
      setPeerName(host.name);
      peerNameRef.current = host.name;
      lastEndpointRef.current = {host: host.host, port: host.port};
      setMachine(ctx =>
        reduceCallState(
          ctx.state === 'failed' || ctx.state === 'ended'
            ? reduceCallState(ctx, {type: 'RESET'})
            : ctx,
          {type: 'SIGNALING_CONNECTING'},
        ),
      );
      setMachine(ctx =>
        reduceCallState(ctx, {type: 'OUTGOING_CALL', peerName: host.name}),
      );
      await LocalP2P.connectToHost(host.host, host.port, deviceName);
      hapticSuccess();
      appendLog(`Connecting to ${host.host}:${host.port}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      showAppToast('Connect failed', message);
      setMachine(ctx =>
        reduceCallState(ctx, {type: 'FAIL', reason: 'signaling_error'}),
      );
    } finally {
      connectingRef.current = false;
    }
  };

  const connectManual = () => {
    const ip = manualIp.trim();
    const port = Number(manualPort.trim());
    if (!ip || !Number.isInteger(port) || port < 1 || port > 65535) {
      showAppToast(
        'Invalid address',
        'Enter a valid IPv4 address and port.',
      );
      return;
    }
    void connectTo({
      name: `${ip}:${port}`,
      host: ip,
      port,
      serviceName: 'manual',
    });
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

  const disconnect = async () => {
    await LocalP2P.disconnect();
    setCanChat(false);
    setPeerName(null);
    setMachine(ctx => reduceCallState(ctx, {type: 'RESET'}));
    appendLog('Disconnected');
  };

  return (
    <Screen
      eyebrow="Discover"
      title="Client"
      subtitle={`Joining as “${deviceName}”. Scan the LAN or enter IP:port.`}
      footer={
        <PrimaryButton
          label="Back to home"
          onPress={() => {
            void disconnect().finally(() => navigation.navigate('Home'));
          }}
          variant="ghost"
        />
      }>
      <FadeIn>
        <StatusBadge
          label={`${machine.state} · ${machine.connectionStatus}`}
          tone={statusTone}
          pulse={machine.state === 'discovering'}
        />
      </FadeIn>

      <FadeIn delay={60}>
        {machine.state === 'idle' ||
        machine.state === 'ended' ||
        machine.state === 'failed' ? (
          <PrimaryButton
            label="Start discovery"
            onPress={() => {
              void startDiscovery();
            }}
          />
        ) : (
          <PrimaryButton
            label="Stop discovery"
            onPress={() => {
              void stopDiscovery();
            }}
            variant="danger"
          />
        )}
      </FadeIn>

      <FadeIn delay={100}>
        <Text style={styles.sectionTitle}>Discovered hosts</Text>
        {hosts.length === 0 ? (
          <Text style={styles.empty}>No hosts yet. Start discovery.</Text>
        ) : (
          <View style={styles.hostList}>
            {hosts.map((item, index) => (
              <FadeIn
                key={`${item.serviceName}-${item.host}-${item.port}`}
                delay={Math.min(index, 4) * 40}>
                <Pressable
                  onPress={() => {
                    hapticLight();
                    void connectTo(item);
                  }}
                  style={({pressed}) => [
                    styles.hostRow,
                    pressed && styles.hostRowPressed,
                  ]}>
                  <View style={styles.hostAvatar}>
                    <Text style={styles.hostInitial}>
                      {item.name.trim().charAt(0).toUpperCase() || '?'}
                    </Text>
                    <View style={styles.hostPulse}>
                      <PulseDot size={5} color={colors.teal} />
                    </View>
                  </View>
                  <View style={styles.hostBody}>
                    <Text style={styles.hostName}>{item.name}</Text>
                    <Text style={styles.hostMeta}>
                      {item.host}:{item.port}
                    </Text>
                  </View>
                  <Text style={styles.connectLabel}>Connect</Text>
                </Pressable>
              </FadeIn>
            ))}
          </View>
        )}
      </FadeIn>

      <FadeIn delay={140}>
        <View style={styles.manual}>
          <Text style={styles.sectionTitle}>Manual fallback</Text>
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="decimal-pad"
            onChangeText={setManualIp}
            placeholder="Host IP"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            value={manualIp}
          />
          <TextInput
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="number-pad"
            onChangeText={setManualPort}
            placeholder="Port"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            value={manualPort}
          />
          <PrimaryButton label="Connect manually" onPress={connectManual} />
        </View>
      </FadeIn>

      {canChat ? (
        <FadeIn delay={80}>
          <View style={styles.chat}>
            <Text style={styles.sectionTitle}>
              Connected to {peerName ?? 'host'}
            </Text>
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
            <PrimaryButton
              label="Disconnect"
              onPress={() => {
                void disconnect();
              }}
              variant="danger"
            />
          </View>
        </FadeIn>
      ) : null}

      <FadeIn delay={180}>
        <Text style={styles.sectionTitle}>Event log</Text>
        <TerminalLog lines={logs} maxHeight={160} />
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    color: colors.textDim,
    fontFamily: fonts.semibold,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  hostList: {
    gap: 8,
  },
  empty: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
    fontSize: 14,
    paddingVertical: 8,
  },
  hostRow: {
    backgroundColor: colors.surface,
    borderColor: colors.borderSoft,
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  hostRowPressed: {
    opacity: 0.88,
    borderColor: colors.borderStrong,
  },
  hostAvatar: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.tealSoft,
    borderWidth: 1,
    borderColor: 'rgba(61,220,151,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hostInitial: {
    color: colors.teal,
    fontFamily: fonts.bold,
    fontSize: 16,
    fontWeight: '700',
  },
  hostPulse: {
    position: 'absolute',
    right: -2,
    top: -2,
  },
  hostBody: {
    flex: 1,
  },
  hostName: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 16,
    fontWeight: '600',
  },
  hostMeta: {
    color: colors.teal,
    fontFamily: fonts.monoMedium,
    fontSize: 12,
    marginTop: 3,
  },
  connectLabel: {
    color: colors.primary,
    fontFamily: fonts.bold,
    fontWeight: '700',
  },
  manual: {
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
  chat: {
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 16,
  },
});
