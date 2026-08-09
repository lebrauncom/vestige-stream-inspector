import React from 'react';
import { Box, Text, useInput } from 'ink';
import { theme, getEventColor } from '../theme.js';
import { formatTimestamp, formatDelta, truncateEnd } from '../utils/formatters.js';
import { Domino } from './Domino.js';
import { useSearch } from '../hooks/useSearch.js';
import { ListHeader, ListRow, ListColumn, HeaderLabel, ScrollIndicator, SearchFooter } from './List.js';
import type { EventEnvelope } from '../types.js';

interface StreamDetailScreenProps {
  streamId: string;
  events: EventEnvelope[];
  onClose: () => void;
  onSelectEvent: (index: number) => void;
}

export function StreamDetailScreen({ streamId, events, onClose, onSelectEvent }: StreamDetailScreenProps) {
  const maxVisible = 10;

  // Sort events by stream_version
  const sortedEvents = React.useMemo(() =>
    [...events].sort((a, b) => a.stream_version - b.stream_version),
    [events]
  );

  const search = useSearch({
    items: sortedEvents,
    filterFn: (event, query) => event.event_type.toLowerCase().includes(query),
    onSelect: (event) => {
      const originalIndex = sortedEvents.indexOf(event);
      onSelectEvent(originalIndex);
    },
  });

  // Calculate scroll offset to keep selected item visible
  const scrollOffset = Math.max(0, Math.min(search.selectedIndex - Math.floor(maxVisible / 2), search.filtered.length - maxVisible));

  useInput((input, key) => {
    if (search.handleSearchInput(input, key)) return;

    if (input === 'q' || key.escape) {
      if (search.handleEscape()) return;
      onClose();
      return;
    }

    if (key.leftArrow || input === 'h') {
      onClose();
      return;
    }

    if (key.rightArrow || input === 'l' || key.return) {
      const event = search.filtered[search.selectedIndex];
      if (event) {
        const originalIndex = sortedEvents.indexOf(event);
        onSelectEvent(originalIndex);
      }
      return;
    }

    if (key.upArrow || input === 'k') {
      search.moveUp();
      return;
    }

    if (key.downArrow || input === 'j') {
      search.moveDown();
      return;
    }

    if (input === 'g') {
      search.moveToFirst();
      return;
    }

    if (input === 'G') {
      search.moveToLast();
      return;
    }
  });

  // Calculate deltas between filtered events
  const deltas: (number | null)[] = search.filtered.map((event, index) => {
    if (index === 0) return null;
    const prevEvent = search.filtered[index - 1];
    const prevTime = new Date(prevEvent.created_at).getTime();
    const currTime = new Date(event.created_at).getTime();
    return currTime - prevTime;
  });

  // Check for gaps in full stream
  const gaps: number[] = [];
  for (let i = 1; i < sortedEvents.length; i++) {
    const expected = sortedEvents[i - 1].stream_version + 1;
    const actual = sortedEvents[i].stream_version;
    if (actual !== expected) {
      gaps.push(expected);
    }
  }

  // Visible slice of filtered events
  const visibleEvents = search.filtered.slice(scrollOffset, scrollOffset + maxVisible);
  const visibleDeltas = deltas.slice(scrollOffset, scrollOffset + maxVisible);

  return (
    <Box flexDirection="column" padding={1}>
      {/* Breadcrumb */}
      <Box>
        <Text color={theme.general.textDim}>Streams</Text>
        <Text color={theme.general.textDim}> › </Text>
        <Text color={theme.inspector.streamId} bold>{streamId}</Text>
      </Box>

      {/* Stats */}
      <Box marginBottom={1}>
        <Text color={theme.streams.eventCount}>{search.filtered.length}</Text>
        {search.query && (
          <>
            <Text color={theme.general.textDim}>/</Text>
            <Text color={theme.streams.eventCount}>{events.length}</Text>
          </>
        )}
        <Text color={theme.general.textDim}> events · </Text>
        {gaps.length === 0 ? (
          <Text color={theme.streams.status}>✓ no gaps</Text>
        ) : (
          <Text color={theme.streams.statusWarning}>⚠ gap at v{gaps.join(', ')}</Text>
        )}
      </Box>

      {/* Horizontal domino stream */}
      <Box marginBottom={1}>
        <Box gap={1}>
          {search.filtered.map((event, index) => (
            <Domino
              key={event.event_id}
              eventType={event.event_type}
              isSelected={index === search.selectedIndex}
            />
          ))}
        </Box>
      </Box>

      {/* Column headers */}
      <ListHeader>
        <ListColumn width={4}>
          <HeaderLabel>v</HeaderLabel>
        </ListColumn>
        <ListColumn width={22}>
          <HeaderLabel>EVENT TYPE</HeaderLabel>
        </ListColumn>
        <ListColumn width={20}>
          <HeaderLabel>TIMESTAMP</HeaderLabel>
        </ListColumn>
        <ListColumn>
          <HeaderLabel>DELTA</HeaderLabel>
        </ListColumn>
      </ListHeader>

      {/* Event rows */}
      <Box flexDirection="column">
        {visibleEvents.map((event, index) => {
          const delta = visibleDeltas[index];
          const actualIndex = scrollOffset + index;
          const isSelected = actualIndex === search.selectedIndex;
          const isGap = gaps.includes(event.stream_version);

          return (
            <ListRow key={event.event_id} selected={isSelected}>
              <ListColumn width={4}>
                <Text color={isSelected ? theme.streams.rowSelected : theme.event.version}>
                  {event.stream_version}
                </Text>
              </ListColumn>
              <ListColumn width={22}>
                <Text color={isSelected ? theme.streams.rowSelected : getEventColor(event.event_type)}>
                  {truncateEnd(event.event_type)}
                </Text>
              </ListColumn>
              <ListColumn width={20}>
                <Text color={isSelected ? theme.streams.rowSelected : theme.streams.timestamp}>
                  {formatTimestamp(event.created_at)}
                </Text>
              </ListColumn>
              <ListColumn>
                {delta !== null ? (
                  <Text color={isSelected ? theme.streams.rowSelected : theme.general.textMuted}>
                    +{formatDelta(delta)}
                  </Text>
                ) : (
                  <Text color={theme.general.textDim}>—</Text>
                )}
              </ListColumn>
              {isGap && (
                <Box marginLeft={1}>
                  <Text color={theme.streams.statusWarning}>⚠ gap before</Text>
                </Box>
              )}
            </ListRow>
          );
        })}
      </Box>

      <ScrollIndicator offset={scrollOffset} visible={maxVisible} total={search.filtered.length} />

      <SearchFooter
        query={search.query}
        isSearching={search.isSearching}
        defaultHelp="↑/k up · ↓/j down · →/l open · ←/h back · g/G first/last · / search"
      />
    </Box>
  );
}
