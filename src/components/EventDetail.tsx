import React from 'react';
import { Box, Text } from 'ink';
import type { EventEnvelope } from '../types.js';
import { theme, getEventColor } from '../theme.js';
import { formatTimestampLong } from '../utils/formatters.js';

interface EventDetailProps {
  event: EventEnvelope;
  position: number;
  total: number;
}

function JsonValue({ value, indent = 0 }: { value: unknown; indent?: number }) {
  const indentStr = '  '.repeat(indent);

  if (value === null) {
    return <Text color={theme.json.null}>null</Text>;
  }

  if (typeof value === 'boolean') {
    return <Text color={theme.json.boolean}>{String(value)}</Text>;
  }

  if (typeof value === 'number') {
    return <Text color={theme.json.number}>{value}</Text>;
  }

  if (typeof value === 'string') {
    return <Text color={theme.json.string}>"{value}"</Text>;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <Text color={theme.json.bracket}>[]</Text>;
    }
    return (
      <Box flexDirection="column">
        <Text>[</Text>
        {value.map((item, i) => (
          <Box key={i}>
            <Text>{indentStr}  </Text>
            <JsonValue value={item} indent={indent + 1} />
            {i < value.length - 1 && <Text>,</Text>}
          </Box>
        ))}
        <Text>{indentStr}]</Text>
      </Box>
    );
  }

  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) {
      return <Text color={theme.json.bracket}>{'{}'}</Text>;
    }
    return (
      <Box flexDirection="column">
        {entries.map(([key, val], i) => (
          <Box key={key}>
            <Text>{indentStr}  </Text>
            <Text color={theme.json.key}>{key}</Text>
            <Text color={theme.json.bracket}>: </Text>
            <JsonValue value={val} indent={indent + 1} />
            {i < entries.length - 1 && <Text>,</Text>}
          </Box>
        ))}
      </Box>
    );
  }

  return <Text>{String(value)}</Text>;
}

function LabelValue({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) {
  return (
    <Box>
      <Box width={14}>
        <Text color={theme.event.label}>{label}</Text>
      </Box>
      <Text color={valueColor || theme.event.value}>{value}</Text>
    </Box>
  );
}

export function EventDetail({ event, position, total }: EventDetailProps) {
  const eventColor = getEventColor(event.event_type);

  return (
    <Box flexDirection="column" marginTop={1}>
      {/* Event header */}
      <Box
        borderStyle="round"
        borderColor={eventColor}
        paddingX={2}
        paddingY={1}
        flexDirection="column"
      >
        {/* Title bar */}
        <Box marginBottom={1}>
          <Text color={eventColor} bold>{event.event_type}</Text>
          <Text color={theme.event.label}>  v{event.event_version}</Text>
          <Text color={theme.event.label}>  •  </Text>
          <Text color={theme.event.position}>Event {position} of {total}</Text>
        </Box>

        {/* Divider */}
        <Text color={theme.event.divider}>{'─'.repeat(60)}</Text>

        {/* Metadata section */}
        <Box flexDirection="column" marginTop={1}>
          <LabelValue label="Stream" value={event.stream_id} valueColor={theme.event.streamId} />
          <LabelValue label="Version" value={`#${event.stream_version}`} valueColor={theme.event.version} />
          <LabelValue label="Event ID" value={event.event_id} />
          <LabelValue label="Occurred" value={formatTimestampLong(event.metadata.timestamp)} />

          {event.metadata.actor_id && (
            <LabelValue label="Actor" value={event.metadata.actor_id} valueColor={theme.event.actorId} />
          )}

          {event.metadata.causation_id && (
            <LabelValue label="Caused by" value={event.metadata.causation_id} valueColor={theme.event.causationId} />
          )}

          {event.metadata.correlation_id && (
            <LabelValue label="Correlation" value={event.metadata.correlation_id} valueColor={theme.event.correlationId} />
          )}
        </Box>

        {/* Divider */}
        <Box marginTop={1}>
          <Text color={theme.event.divider}>{'─'.repeat(60)}</Text>
        </Box>

        {/* Data payload */}
        <Box flexDirection="column" marginTop={1}>
          <Text color={theme.event.payloadTitle} bold>Payload</Text>
          <Box marginTop={1} marginLeft={1} flexDirection="column">
            <Text color={theme.json.bracket}>{'{'}</Text>
            <JsonValue value={event.data} indent={1} />
            <Text color={theme.json.bracket}>{'}'}</Text>
          </Box>
        </Box>

        {/* Timestamps footer */}
        <Box marginTop={1}>
          <Text color={theme.event.divider}>{'─'.repeat(60)}</Text>
        </Box>
        <Box marginTop={1}>
          <Text color={theme.event.timestampLabel}>Persisted </Text>
          <Text color={theme.event.timestamp}>{formatTimestampLong(event.created_at)}</Text>
        </Box>
      </Box>
    </Box>
  );
}
