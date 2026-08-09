import React, { useState, useEffect } from 'react';
import { Box, Text, useApp, useInput, useStdout } from 'ink';
import { theme } from '../theme.js';
import { ActivityChart } from './ActivityChart.js';
import { CommandInput } from './CommandInput.js';
import { Domino } from './Domino.js';
import { EventDetail } from './EventDetail.js';
import { fetchStreamEvents } from '../data/eventstore.js';
import type { EventEnvelope, SlashCommand } from '../types.js';

// Available slash commands
const slashCommands: SlashCommand[] = [
  { name: '/streams', description: 'Browse all streams' },
  { name: '/types', description: 'Browse event types' },
  { name: '/stream', description: 'Inspect a stream by ID', requiresArg: true, argPlaceholder: '<id>' },
  { name: '/boo', description: 'Set Boo mood: happy, worried, sad, sleepy, surprised, auto', requiresArg: true, argPlaceholder: '<mood>' },
  { name: '/exit', description: 'Exit the application' },
];

interface ConnectionStatus {
  status: 'connecting' | 'connected' | 'error';
  latencyMs?: number;
  error?: string;
}

// Boo emotion faces
const emotions = {
  happy: '( ◠ ◡ ◠ )',      // Connected, healthy
  worried: '( ◦ _ ◦ )',    // High latency
  sad: '( ◠ ︵ ◠ )',       // Disconnected
  sleepy: '( – ◡ – )',     // Idle / no activity
  surprised: '( ○ ◡ ○ )',  // Event spike
};

// Blink variants for each emotion
const emotionBlinks: Record<string, string> = {
  happy: '( – ◡ – )',
  worried: '( – _ – )',
  sad: '( – ︵ – )',
  sleepy: '( – ◡ – )',
  surprised: '( – ◡ – )',
};

type EmotionKey = keyof typeof emotions;

interface LauncherProps {
  totalEvents: number;
  totalStreams: number;
  connectionStatus: ConnectionStatus;
  activityData?: number[];
  eventsPerSecond?: number;
  onOpenStreams: () => void;
  onOpenTypes: () => void;
}

interface InspectorState {
  streamId: string;
  events: EventEnvelope[];
  selectedIndex: number;
}

export function Launcher({ totalEvents, totalStreams, connectionStatus, activityData, eventsPerSecond, onOpenStreams, onOpenTypes }: LauncherProps) {
  const { exit } = useApp();
  const { stdout } = useStdout();
  const [inspector, setInspector] = useState<InspectorState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);
  const [emotionOverride, setEmotionOverride] = useState<EmotionKey | null>(null);
  const termWidth = stdout?.columns || 80;

  // Determine Boo's emotion based on system state (or override)
  const getEmotion = (): EmotionKey => {
    if (emotionOverride) return emotionOverride;
    if (connectionStatus.status === 'connecting') return 'sleepy';
    if (connectionStatus.status === 'error') return 'sad';
    if (eventsPerSecond && eventsPerSecond > 100) return 'surprised';
    if (connectionStatus.latencyMs && connectionStatus.latencyMs > 100) return 'worried';
    if (eventsPerSecond === 0) return 'sleepy';
    return 'happy';
  };

  const emotion = getEmotion();
  const mascot = isBlinking ? emotionBlinks[emotion] : emotions[emotion];

  // Boo blinks at random intervals
  useEffect(() => {
    const scheduleBlink = () => {
      const delay = 4000 + Math.random() * 6000; // 4-10 seconds
      return setTimeout(() => {
        setIsBlinking(true);
        setTimeout(() => setIsBlinking(false), 150); // Blink duration
        scheduleBlink();
      }, delay);
    };
    const timeout = scheduleBlink();
    return () => clearTimeout(timeout);
  }, []);


  useInput((input, key) => {
    if (input === 'q' || (key.ctrl && input === 'c')) {
      if (inspector) {
        setInspector(null);
      } else {
        exit();
      }
      return;
    }

    if (key.escape && inspector) {
      setInspector(null);
      return;
    }

    // Inspector navigation
    if (inspector) {
      if (key.leftArrow || input === 'h') {
        setInspector((prev) => prev ? { ...prev, selectedIndex: Math.max(0, prev.selectedIndex - 1) } : null);
      }
      if (key.rightArrow || input === 'l') {
        setInspector((prev) => prev ? { ...prev, selectedIndex: Math.min(prev.events.length - 1, prev.selectedIndex + 1) } : null);
      }
      if (input === 'g') {
        setInspector((prev) => prev ? { ...prev, selectedIndex: 0 } : null);
      }
      if (input === 'G') {
        setInspector((prev) => prev ? { ...prev, selectedIndex: prev.events.length - 1 } : null);
      }
    }
  });

  const handleCommand = async (command: string) => {
    setError(null);

    // Handle /exit command
    if (command === '/exit') {
      console.clear();
      exit();
      return;
    }

    // Handle /streams command
    if (command === '/streams') {
      onOpenStreams();
      return;
    }

    // Handle /types command
    if (command === '/types') {
      onOpenTypes();
      return;
    }

    // Handle /stream <stream-id> command
    const streamMatch = command.match(/^\/stream\s+(.+)$/i);
    if (streamMatch) {
      const streamId = streamMatch[1].trim();
      setIsLoading(true);
      try {
        const events = await fetchStreamEvents(streamId);
        if (events && events.length > 0) {
          setInspector({ streamId, events, selectedIndex: 0 });
        } else {
          setError(`No events found for stream: ${streamId}`);
        }
      } catch (err) {
        setError(`Failed to fetch stream: ${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Handle /boo <mood> command (temporary override for 5 seconds)
    const booMatch = command.match(/^\/boo\s+(.+)$/i);
    if (booMatch) {
      const mood = booMatch[1].trim().toLowerCase();
      if (mood === 'auto') {
        setEmotionOverride(null);
        return;
      }
      if (mood in emotions) {
        setEmotionOverride(mood as EmotionKey);
        setTimeout(() => setEmotionOverride(null), 5000);
        return;
      }
      setError(`Unknown mood: ${mood}. Try: happy, worried, sad, sleepy, surprised, auto`);
      return;
    }

    setError(`Unknown command: ${command}`);
  };

  const connectionColors = {
    connecting: theme.header.latency,
    connected: theme.connection.healthy,
    error: theme.connection.unhealthy,
  };
  const connectionColor = connectionColors[connectionStatus.status];

  const connectionLabels = {
    connecting: 'connecting...',
    connected: 'connected',
    error: 'error',
  };
  const connectionLabel = connectionLabels[connectionStatus.status];

  return (
    <Box flexDirection="column" padding={1}>
      {/* Header */}
      <Box
        flexDirection="column"
        borderStyle="round"
        borderColor={theme.header.border}
        paddingX={2}
        marginBottom={1}
      >
        <Box marginTop={-1}>
          <Text color={theme.header.title} bold> Boo </Text>
          <Text color={theme.header.mascot}>{mascot}</Text>
          <Text color={theme.header.version}> v26w02 </Text>
        </Box>
        <Text> </Text>
        <Box>
          <Text color={connectionColor}>● </Text>
          <Text color={connectionColor}>{connectionLabel}</Text>
          {connectionStatus.status === 'connected' && (
            <>
              {connectionStatus.latencyMs !== undefined && (
                <>
                  <Text color={theme.header.separator}> · </Text>
                  <Text color={theme.header.latency}>{connectionStatus.latencyMs.toString().padStart(3, ' ')}ms</Text>
                </>
              )}
              <Text color={theme.header.separator}> · </Text>
              <Text color={theme.header.statValue}>{totalEvents.toLocaleString()}</Text>
              <Text color={theme.header.statLabel}> events</Text>
              <Text color={theme.header.separator}> · </Text>
              <Text color={theme.header.statValue}>{totalStreams.toLocaleString()}</Text>
              <Text color={theme.header.statLabel}> streams</Text>
              {activityData && (
                <>
                  <Text color={theme.header.separator}> · </Text>
                  <ActivityChart data={activityData} inline={false} />
                  {eventsPerSecond !== undefined && eventsPerSecond > 0 && (
                    <>
                      <Text color={theme.header.separator}> </Text>
                      <Text color={theme.header.statValue}>{eventsPerSecond}</Text>
                      <Text color={theme.header.statLabel}>/s</Text>
                    </>
                  )}
                </>
              )}
            </>
          )}
          {connectionStatus.status === 'error' && connectionStatus.error && (
            <>
              <Text color={theme.header.separator}> · </Text>
              <Text color={theme.general.textMuted}>{connectionStatus.error}</Text>
            </>
          )}
        </Box>
      </Box>

      {/* Inspector panel (when active) */}
      {inspector && (
        <Box flexDirection="column" marginTop={1} marginBottom={1}>

          {/* Stream ID header */}
          <Box marginY={1}>
            <Text color={theme.inspector.streamLabel} bold>Stream: </Text>
            <Text color={theme.inspector.streamId}>{inspector.streamId}</Text>
          </Box>

          {/* Horizontal domino stream */}
          <Box marginBottom={1}>
            <Box marginRight={1}>
              <Text color={inspector.selectedIndex > 0 ? theme.inspector.navActive : theme.inspector.navInactive}>
                {inspector.selectedIndex > 0 ? '◀' : ' '}
              </Text>
            </Box>

            <Box gap={1}>
              {inspector.events.map((event, index) => (
                <Domino
                  key={event.event_id}
                  eventType={event.event_type}
                  isSelected={index === inspector.selectedIndex}
                />
              ))}
            </Box>

            <Box marginLeft={1}>
              <Text color={inspector.selectedIndex < inspector.events.length - 1 ? theme.inspector.navActive : theme.inspector.navInactive}>
                {inspector.selectedIndex < inspector.events.length - 1 ? '▶' : ' '}
              </Text>
            </Box>
          </Box>

          {/* Event details */}
          <EventDetail
            event={inspector.events[inspector.selectedIndex]}
            position={inspector.selectedIndex + 1}
            total={inspector.events.length}
          />

          {/* Inspector help */}
          <Box marginTop={1}>
            <Text color={theme.inspector.helpText}>
              ←/h prev · →/l next · g first · G last · q/esc close
            </Text>
          </Box>
        </Box>
      )}

      {/* Command input */}
      <Box flexDirection="column">
        <CommandInput onSubmit={handleCommand} commands={slashCommands} borderWidth={termWidth - 2} />
        {isLoading && (
          <Box marginTop={1}>
            <Text color={theme.general.textMuted}>Loading...</Text>
          </Box>
        )}
        {error && (
          <Box marginTop={1}>
            <Text color={theme.general.error}>{error}</Text>
          </Box>
        )}
      </Box>
    </Box>
  );
}
