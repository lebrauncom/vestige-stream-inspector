import React from 'react';
import { Box, Text, useInput } from 'ink';
import { theme } from '../theme.js';

function JsonLine({ line }: { line: string }) {
  const parts: React.ReactNode[] = [];
  let remaining = line;
  let key = 0;

  while (remaining.length > 0) {
    const keyMatch = remaining.match(/^(\s*)("[\w]+")(:s*)/);
    if (keyMatch) {
      parts.push(<Text key={key++}>{keyMatch[1]}</Text>);
      parts.push(<Text key={key++} color={theme.json.key}>{keyMatch[2]}</Text>);
      parts.push(<Text key={key++} color={theme.json.bracket}>{keyMatch[3]}</Text>);
      remaining = remaining.slice(keyMatch[0].length);
      continue;
    }

    const stringMatch = remaining.match(/^("(?:[^"\\]|\\.)*")/);
    if (stringMatch) {
      parts.push(<Text key={key++} color={theme.json.string}>{stringMatch[1]}</Text>);
      remaining = remaining.slice(stringMatch[0].length);
      continue;
    }

    const numberMatch = remaining.match(/^(-?\d+\.?\d*)/);
    if (numberMatch) {
      parts.push(<Text key={key++} color={theme.json.number}>{numberMatch[1]}</Text>);
      remaining = remaining.slice(numberMatch[0].length);
      continue;
    }

    const boolMatch = remaining.match(/^(true|false|null)/);
    if (boolMatch) {
      const color = boolMatch[1] === 'null' ? theme.json.null : theme.json.boolean;
      parts.push(<Text key={key++} color={color}>{boolMatch[1]}</Text>);
      remaining = remaining.slice(boolMatch[0].length);
      continue;
    }

    const bracketMatch = remaining.match(/^([\[\]{}])/);
    if (bracketMatch) {
      parts.push(<Text key={key++} color={theme.json.bracket}>{bracketMatch[1]}</Text>);
      remaining = remaining.slice(1);
      continue;
    }

    parts.push(<Text key={key++}>{remaining[0]}</Text>);
    remaining = remaining.slice(1);
  }

  return <Text>{parts}</Text>;
}

interface PayloadScreenProps {
  eventType: string;
  version: number;
  payload: Record<string, unknown>;
  onClose: () => void;
}

export function PayloadScreen({ eventType, version, payload, onClose }: PayloadScreenProps) {
  useInput((input, key) => {
    if (input === 'q' || key.escape || key.leftArrow || input === 'h') {
      onClose();
      return;
    }
  });

  const json = JSON.stringify(payload, null, 2);
  const lines = json.split('\n');

  return (
    <Box flexDirection="column" padding={1}>
      {/* Breadcrumb */}
      <Box marginBottom={1}>
        <Text color={theme.general.textDim}>Types</Text>
        <Text color={theme.general.textDim}> › </Text>
        <Text color={theme.general.textDim}>{eventType}</Text>
        <Text color={theme.general.textDim}> › </Text>
        <Text color={theme.event.version} bold>v{version}</Text>
      </Box>

      {/* Event identity */}
      <Box flexDirection="column" marginBottom={1}>
        <Text color={theme.general.textDim} dimColor>event</Text>
        <Box marginLeft={2} flexDirection="column">
          <Box>
            <Box width={16}>
              <Text color={theme.general.textDim}>event_type</Text>
            </Box>
            <Text color={theme.general.textMuted}>{eventType}</Text>
          </Box>
          <Box>
            <Box width={16}>
              <Text color={theme.general.textDim}>event_version</Text>
            </Box>
            <Text color={theme.general.textMuted}>{version}</Text>
          </Box>
        </Box>
      </Box>

      {/* Payload */}
      <Box flexDirection="column" marginBottom={1}>
        <Text color={theme.general.textDim} dimColor>payload</Text>
        <Box marginLeft={2} marginTop={1} flexDirection="column">
          {lines.map((line, i) => (
            <JsonLine key={i} line={line} />
          ))}
        </Box>
      </Box>

      {/* Help footer */}
      <Box marginTop={1}>
        <Text color={theme.streams.helpText}>
          ←/h back · q back
        </Text>
      </Box>
    </Box>
  );
}
