import React, { useState, useEffect, useCallback } from 'react';
import { Box, Text, useInput } from 'ink';
import { theme } from '../theme.js';
import { formatRelativeTime, truncateMiddle } from '../utils/formatters.js';
import { ListHeader, ListRow, ListColumn, HeaderLabel, SearchFooter } from './List.js';
import { fetchStreamSummaries } from '../data/eventstore.js';
import type { StreamSummary, StreamSortField, SortDirection } from '../types.js';

type SortMode = 'events-desc' | 'events-asc' | 'time-desc' | 'time-asc';

const sortModes: SortMode[] = ['events-desc', 'events-asc', 'time-desc', 'time-asc'];

const sortModeToQueryMap: Record<SortMode, { sortBy: StreamSortField; sortDirection: SortDirection }> = {
  'events-desc': { sortBy: 'event_count', sortDirection: 'desc' },
  'events-asc': { sortBy: 'event_count', sortDirection: 'asc' },
  'time-desc': { sortBy: 'last_event_at', sortDirection: 'desc' },
  'time-asc': { sortBy: 'last_event_at', sortDirection: 'asc' },
};

interface StreamsScreenProps {
  onSelectStream: (streamId: string) => void;
  onClose: () => void;
}

const PAGE_SIZE = 50;

export function StreamsScreen({ onSelectStream, onClose }: StreamsScreenProps) {
  const [streams, setStreams] = useState<StreamSummary[]>([]);
  const [totalStreams, setTotalStreams] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [sortMode, setSortMode] = useState<SortMode>('events-desc');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  // Fetch streams when sort mode or search changes
  const loadStreams = useCallback(async () => {
    setIsLoading(true);
    try {
      const { sortBy, sortDirection } = sortModeToQueryMap[sortMode];
      const result = await fetchStreamSummaries({
        limit: PAGE_SIZE,
        offset: 0,
        sortBy,
        sortDirection,
        search: searchQuery || undefined,
      });
      setStreams(result.items);
      setTotalStreams(result.total);
      setHasMore(result.hasMore);
    } finally {
      setIsLoading(false);
    }
  }, [sortMode, searchQuery]);

  // Load more streams (pagination)
  const loadMore = useCallback(async () => {
    if (!hasMore || isLoading) return;
    setIsLoading(true);
    try {
      const { sortBy, sortDirection } = sortModeToQueryMap[sortMode];
      const result = await fetchStreamSummaries({
        limit: PAGE_SIZE,
        offset: streams.length,
        sortBy,
        sortDirection,
        search: searchQuery || undefined,
      });
      setStreams((prev) => [...prev, ...result.items]);
      setHasMore(result.hasMore);
    } finally {
      setIsLoading(false);
    }
  }, [hasMore, isLoading, sortMode, searchQuery, streams.length]);

  // Initial load and reload on sort/search change
  useEffect(() => {
    setSelectedIndex(0);
    loadStreams();
  }, [loadStreams]);

  // Load more when approaching end of list
  useEffect(() => {
    if (selectedIndex >= streams.length - 10 && hasMore && !isLoading) {
      loadMore();
    }
  }, [selectedIndex, streams.length, hasMore, isLoading, loadMore]);

  useInput((input, key) => {
    // Search mode handling
    if (isSearching) {
      if (key.escape) {
        setIsSearching(false);
        setSearchQuery('');
        return;
      }
      if (key.return) {
        setIsSearching(false);
        return;
      }
      if (key.backspace || key.delete) {
        setSearchQuery((prev) => prev.slice(0, -1));
        return;
      }
      if (input && !key.ctrl && !key.meta) {
        setSearchQuery((prev) => prev + input);
        return;
      }
      return;
    }

    if (input === '/') {
      setIsSearching(true);
      return;
    }

    if (input === 'q' || key.escape) {
      onClose();
      return;
    }

    if (key.leftArrow || input === 'h') {
      onClose();
      return;
    }

    if (input === 's') {
      const currentIndex = sortModes.indexOf(sortMode);
      const nextIndex = (currentIndex + 1) % sortModes.length;
      setSortMode(sortModes[nextIndex]);
      return;
    }

    if (key.upArrow || input === 'k') {
      setSelectedIndex((prev) => Math.max(0, prev - 1));
      return;
    }

    if (key.downArrow || input === 'j') {
      setSelectedIndex((prev) => Math.min(streams.length - 1, prev + 1));
      return;
    }

    if (input === 'g') {
      setSelectedIndex(0);
      return;
    }

    if (input === 'G') {
      setSelectedIndex(streams.length - 1);
      return;
    }

    if (key.return || key.rightArrow || input === 'l') {
      const stream = streams[selectedIndex];
      if (stream) {
        onSelectStream(stream.streamId);
      }
      return;
    }
  });

  const getSortIndicator = (column: 'events' | 'time'): string => {
    if (column === 'events') {
      if (sortMode === 'events-desc') return ' ↓';
      if (sortMode === 'events-asc') return ' ↑';
    }
    if (column === 'time') {
      if (sortMode === 'time-desc') return ' ↓';
      if (sortMode === 'time-asc') return ' ↑';
    }
    return '';
  };

  const isEventsSortActive = sortMode.startsWith('events');
  const isTimeSortActive = sortMode.startsWith('time');

  // Calculate visible window for virtual scrolling
  const maxVisible = 15;
  const scrollOffset = Math.max(
    0,
    Math.min(selectedIndex - Math.floor(maxVisible / 2), streams.length - maxVisible)
  );
  const visibleStreams = streams.slice(scrollOffset, scrollOffset + maxVisible);

  return (
    <Box flexDirection="column" padding={1}>
      {/* Breadcrumb */}
      <Box>
        <Text color={theme.streams.title} bold>Streams</Text>
        {isLoading && <Text color={theme.general.textMuted}> (loading...)</Text>}
      </Box>

      {/* Stats */}
      <Box marginBottom={1}>
        <Text color={theme.streams.eventCount}>{streams.length}</Text>
        {searchQuery && (
          <>
            <Text color={theme.general.textDim}>/</Text>
            <Text color={theme.streams.eventCount}>{totalStreams}</Text>
          </>
        )}
        <Text color={theme.general.textDim}> streams</Text>
        {hasMore && <Text color={theme.general.textMuted}> (more available)</Text>}
      </Box>

      {/* Column headers */}
      <ListHeader>
        <ListColumn width={26}>
          <HeaderLabel>STREAM</HeaderLabel>
        </ListColumn>
        <ListColumn width={12}>
          <HeaderLabel active={isEventsSortActive}>
            EVENTS{getSortIndicator('events')}
          </HeaderLabel>
        </ListColumn>
        <ListColumn width={14}>
          <HeaderLabel active={isTimeSortActive}>
            LAST EVENT{getSortIndicator('time')}
          </HeaderLabel>
        </ListColumn>
        <ListColumn>
          <HeaderLabel>STATUS</HeaderLabel>
        </ListColumn>
      </ListHeader>

      {/* Stream rows */}
      <Box flexDirection="column">
        {visibleStreams.map((stream, index) => {
          const actualIndex = scrollOffset + index;
          const isSelected = actualIndex === selectedIndex;

          return (
            <ListRow key={stream.streamId} selected={isSelected}>
              <ListColumn width={26}>
                <Text color={isSelected ? theme.streams.rowSelected : theme.streams.streamId}>
                  {truncateMiddle(stream.streamId, 24)}
                </Text>
              </ListColumn>
              <ListColumn width={12}>
                <Text color={isSelected ? theme.streams.rowSelected : theme.streams.eventCount}>
                  {stream.eventCount.toString().padStart(4, ' ')}
                </Text>
              </ListColumn>
              <ListColumn width={14}>
                <Text color={isSelected ? theme.streams.rowSelected : theme.streams.timestamp}>
                  {formatRelativeTime(stream.lastEventAt)}
                </Text>
              </ListColumn>
              <ListColumn>
                {stream.hasGaps ? (
                  <Text color={theme.streams.statusWarning}>⚠ gap at v{stream.gapAt}</Text>
                ) : (
                  <Text color={theme.streams.status}>✓</Text>
                )}
              </ListColumn>
            </ListRow>
          );
        })}
      </Box>

      {/* Scroll indicator */}
      {streams.length > maxVisible && (
        <Box marginTop={1}>
          <Text color={theme.general.textMuted}>
            {scrollOffset + 1}-{Math.min(scrollOffset + maxVisible, streams.length)} of {streams.length}
            {hasMore && '+'}
          </Text>
        </Box>
      )}

      <SearchFooter
        query={searchQuery}
        isSearching={isSearching}
        defaultHelp="↑/k up · ↓/j down · →/l open · ←/h back · s sort · / search"
      />
    </Box>
  );
}
