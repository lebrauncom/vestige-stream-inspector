import React from 'react';
import { Box, Text, useInput } from 'ink';
import { theme } from '../theme.js';
import { groupBy } from '../utils/groupBy.js';
import { ListHeader, ListRow, ListColumn, HeaderLabel } from './List.js';
import type { EventEnvelope } from '../types.js';

interface VersionSummary {
  version: number;
  count: number;
  exampleEvent: EventEnvelope;
}

interface TypeDetailScreenProps {
  eventType: string;
  events: EventEnvelope[];
  onSelectVersion: (event: EventEnvelope) => void;
  onClose: () => void;
}

export function TypeDetailScreen({ eventType, events, onSelectVersion, onClose }: TypeDetailScreenProps) {
  const [selectedIndex, setSelectedIndex] = React.useState(0);

  // Group events by version and create summaries
  const versionMap = groupBy(events, (e) => e.event_version);
  const versions: VersionSummary[] = Array.from(versionMap.entries())
    .map(([version, versionEvents]) => ({
      version,
      count: versionEvents.length,
      exampleEvent: versionEvents[0],
    }))
    .sort((a, b) => a.version - b.version);

  useInput((input, key) => {
    if (input === 'q' || key.escape || key.leftArrow || input === 'h') {
      onClose();
      return;
    }

    if (key.upArrow || input === 'k') {
      setSelectedIndex((prev) => Math.max(0, prev - 1));
      return;
    }

    if (key.downArrow || input === 'j') {
      setSelectedIndex((prev) => Math.min(versions.length - 1, prev + 1));
      return;
    }

    if (key.return || key.rightArrow || input === 'l') {
      const version = versions[selectedIndex];
      if (version) {
        onSelectVersion(version.exampleEvent);
      }
      return;
    }
  });

  return (
    <Box flexDirection="column" padding={1}>
      {/* Breadcrumb */}
      <Box>
        <Text color={theme.general.textDim}>Types</Text>
        <Text color={theme.general.textDim}> › </Text>
        <Text color={theme.eventType.system} bold>{eventType}</Text>
      </Box>

      {/* Stats */}
      <Box marginBottom={1}>
        <Text color={theme.streams.eventCount}>{events.length}</Text>
        <Text color={theme.general.textDim}> events</Text>
        <Text color={theme.general.textDim}> · </Text>
        <Text color={theme.streams.eventCount}>{versions.length}</Text>
        <Text color={theme.general.textDim}> {versions.length === 1 ? 'version' : 'versions'}</Text>
      </Box>

      {/* Column headers */}
      <ListHeader>
        <ListColumn width={8}>
          <HeaderLabel>VERSION</HeaderLabel>
        </ListColumn>
        <ListColumn width={10}>
          <HeaderLabel>COUNT</HeaderLabel>
        </ListColumn>
      </ListHeader>

      {/* Version rows */}
      <Box flexDirection="column">
        {versions.map((version, index) => {
          const isSelected = index === selectedIndex;

          return (
            <ListRow key={version.version} selected={isSelected}>
              <ListColumn width={8}>
                <Text color={isSelected ? theme.streams.rowSelected : theme.event.version}>
                  v{version.version}
                </Text>
              </ListColumn>
              <ListColumn width={10}>
                <Text color={isSelected ? theme.streams.rowSelected : theme.streams.eventCount}>
                  {version.count.toString().padStart(4, ' ')}
                </Text>
              </ListColumn>
            </ListRow>
          );
        })}
      </Box>

      {/* Help footer */}
      <Box marginTop={1}>
        <Text color={theme.streams.helpText}>
          ↑/k up · ↓/j down · →/l open · ←/h back
        </Text>
      </Box>
    </Box>
  );
}
