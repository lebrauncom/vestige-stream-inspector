import React from 'react';
import { Box, Text, useInput } from 'ink';
import { theme } from '../theme.js';
import { formatTimestamp } from '../utils/formatters.js';
import { Domino } from './Domino.js';
import type { EventEnvelope } from '../types.js';

function JsonLine({ line }: { line: string }) {
  // Colorize a single line of JSON
  const parts: React.ReactNode[] = [];
  let remaining = line;
  let key = 0;

  while (remaining.length > 0) {
    // Match key (quoted string followed by colon)
    const keyMatch = remaining.match(/^(\s*)("[\w]+")(:\s*)/);
    if (keyMatch) {
      parts.push(<Text key={key++}>{keyMatch[1]}</Text>);
      parts.push(<Text key={key++} color={theme.json.key}>{keyMatch[2]}</Text>);
      parts.push(<Text key={key++} color={theme.json.bracket}>{keyMatch[3]}</Text>);
      remaining = remaining.slice(keyMatch[0].length);
      continue;
    }

    // Match string value
    const stringMatch = remaining.match(/^("(?:[^"\\]|\\.)*")/);
    if (stringMatch) {
      parts.push(<Text key={key++} color={theme.json.string}>{stringMatch[1]}</Text>);
      remaining = remaining.slice(stringMatch[0].length);
      continue;
    }

    // Match number
    const numberMatch = remaining.match(/^(-?\d+\.?\d*)/);
    if (numberMatch) {
      parts.push(<Text key={key++} color={theme.json.number}>{numberMatch[1]}</Text>);
      remaining = remaining.slice(numberMatch[0].length);
      continue;
    }

    // Match boolean/null
    const boolMatch = remaining.match(/^(true|false|null)/);
    if (boolMatch) {
      const color = boolMatch[1] === 'null' ? theme.json.null : theme.json.boolean;
      parts.push(<Text key={key++} color={color}>{boolMatch[1]}</Text>);
      remaining = remaining.slice(boolMatch[0].length);
      continue;
    }

    // Match brackets and other characters
    const bracketMatch = remaining.match(/^([\[\]{}])/);
    if (bracketMatch) {
      parts.push(<Text key={key++} color={theme.json.bracket}>{bracketMatch[1]}</Text>);
      remaining = remaining.slice(1);
      continue;
    }

    // Consume one character (whitespace, commas, etc)
    parts.push(<Text key={key++}>{remaining[0]}</Text>);
    remaining = remaining.slice(1);
  }

  return <Text>{parts}</Text>;
}

function FormattedJson({ data }: { data: Record<string, unknown> }) {
  const json = JSON.stringify(data, null, 2);
  const lines = json.split('\n');

  return (
    <Box flexDirection="column">
      {lines.map((line, i) => (
        <JsonLine key={i} line={line} />
      ))}
    </Box>
  );
}

interface EventScreenProps {
  streamId: string;
  events: EventEnvelope[];
  initialIndex: number;
  onClose: () => void;
}

export function EventScreen({ streamId, events, initialIndex, onClose }: EventScreenProps) {
  const [selectedIndex, setSelectedIndex] = React.useState(initialIndex);
  const event = events[selectedIndex];

  useInput((input, key) => {
    if (input === 'q' || key.escape) {
      onClose();
      return;
    }

    if (key.leftArrow || input === 'h') {
      if (selectedIndex > 0) {
        setSelectedIndex((prev) => prev - 1);
      } else {
        onClose();
      }
      return;
    }

    if (key.rightArrow || input === 'l') {
      if (selectedIndex < events.length - 1) {
        setSelectedIndex((prev) => prev + 1);
      }
      return;
    }

    if (key.upArrow || input === 'k') {
      if (selectedIndex > 0) {
        setSelectedIndex((prev) => prev - 1);
      }
      return;
    }

    if (key.downArrow || input === 'j') {
      if (selectedIndex < events.length - 1) {
        setSelectedIndex((prev) => prev + 1);
      }
      return;
    }
  });

  return (
    <Box flexDirection="column" padding={1}>
      {/* Breadcrumb */}
      <Box>
        <Text color={theme.general.textDim}>Streams</Text>
        <Text color={theme.general.textDim}> › </Text>
        <Text color={theme.general.textDim}>{streamId}</Text>
        <Text color={theme.general.textDim}> › </Text>
        <Text color={theme.eventType.system} bold>{event.event_type}</Text>
      </Box>

      {/* Stats */}
      <Box marginBottom={1}>
        <Text color={theme.general.textMuted}>{selectedIndex + 1}/{events.length}</Text>
      </Box>

      {/* Domino navigation */}
      <Box marginBottom={1}>
        <Box gap={1}>
          {events.map((e, index) => (
            <Domino
              key={e.event_id}
              eventType={e.event_type}
              isSelected={index === selectedIndex}
            />
          ))}
        </Box>
      </Box>

      {/* Event identity */}
      <Box flexDirection="column" marginBottom={1}>
        <Text color={theme.general.textDim} dimColor>event</Text>
        <Box marginLeft={2} flexDirection="column">
          <Box>
            <Box width={16}>
              <Text color={theme.general.textDim}>event_type</Text>
            </Box>
            <Text color={theme.general.textMuted}>{event.event_type}</Text>
          </Box>
          <Box>
            <Box width={16}>
              <Text color={theme.general.textDim}>event_version</Text>
            </Box>
            <Text color={theme.general.textMuted}>{event.event_version}</Text>
          </Box>
        </Box>
      </Box>

      {/* Envelope (system-assigned) */}
      <Box flexDirection="column" marginBottom={1}>
        <Text color={theme.general.textDim} dimColor>envelope</Text>
        <Box marginLeft={2} flexDirection="column">
          <Box>
            <Box width={16}>
              <Text color={theme.general.textDim}>event_id</Text>
            </Box>
            <Text color={theme.general.textMuted}>{event.event_id}</Text>
          </Box>
          <Box>
            <Box width={16}>
              <Text color={theme.general.textDim}>stream_id</Text>
            </Box>
            <Text color={theme.general.textMuted}>{event.stream_id}</Text>
          </Box>
          <Box>
            <Box width={16}>
              <Text color={theme.general.textDim}>stream_version</Text>
            </Box>
            <Text color={theme.general.textMuted}>{event.stream_version}</Text>
          </Box>
          <Box>
            <Box width={16}>
              <Text color={theme.general.textDim}>log_position</Text>
            </Box>
            <Text color={theme.general.textMuted}>{event.log_position}</Text>
          </Box>
          <Box>
            <Box width={16}>
              <Text color={theme.general.textDim}>created_at</Text>
            </Box>
            <Text color={theme.general.textMuted}>{formatTimestamp(event.created_at)}</Text>
          </Box>
        </Box>
      </Box>

      {/* Metadata (contextual) */}
      <Box flexDirection="column" marginBottom={1}>
        <Text color={theme.general.textDim} dimColor>metadata</Text>
        <Box marginLeft={2} flexDirection="column">
          <Box>
            <Box width={16}>
              <Text color={theme.general.textDim}>actor</Text>
            </Box>
            <Text color={theme.general.textMuted}>{event.metadata.actor_id}</Text>
          </Box>
          {event.metadata.correlation_id && (
            <Box>
              <Box width={16}>
                <Text color={theme.general.textDim}>correlation</Text>
              </Box>
              <Text color={theme.general.textMuted}>{event.metadata.correlation_id}</Text>
            </Box>
          )}
          {event.metadata.causation_id && (
            <Box>
              <Box width={16}>
                <Text color={theme.general.textDim}>causation</Text>
              </Box>
              <Text color={theme.general.textMuted}>{event.metadata.causation_id}</Text>
            </Box>
          )}
        </Box>
      </Box>

      {/* Payload */}
      <Box flexDirection="column">
        <Text color={theme.general.textDim} dimColor>payload</Text>
        <Box marginLeft={2} marginTop={1}>
          <FormattedJson data={event.data} />
        </Box>
      </Box>

      {/* Help footer */}
      <Box marginTop={1}>
        <Text color={theme.streams.helpText}>
          ↑/k prev · ↓/j next · q back
        </Text>
      </Box>
    </Box>
  );
}
