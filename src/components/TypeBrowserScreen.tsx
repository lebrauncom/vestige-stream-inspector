import React, { useState, useEffect, useCallback } from 'react';
import { Box, Text, useInput } from 'ink';
import { theme } from '../theme.js';
import { ListHeader, ListRow, ListColumn, HeaderLabel, ScrollIndicator, SearchFooter } from './List.js';
import { fetchTypeSummaries } from '../data/eventstore.js';
import type { TypeSummary, TypeSortField, SortDirection } from '../types.js';

type SortMode = 'count-desc' | 'count-asc' | 'alpha-asc' | 'alpha-desc';

const sortModes: SortMode[] = ['count-desc', 'count-asc', 'alpha-asc', 'alpha-desc'];

const sortModeToQueryMap: Record<SortMode, { sortBy: TypeSortField; sortDirection: SortDirection }> = {
  'count-desc': { sortBy: 'count', sortDirection: 'desc' },
  'count-asc': { sortBy: 'count', sortDirection: 'asc' },
  'alpha-asc': { sortBy: 'event_type', sortDirection: 'asc' },
  'alpha-desc': { sortBy: 'event_type', sortDirection: 'desc' },
};

interface TypeBrowserScreenProps {
  onSelectType: (eventType: string) => void;
  onClose: () => void;
}

const PAGE_SIZE = 50;

export function TypeBrowserScreen({ onSelectType, onClose }: TypeBrowserScreenProps) {
  const [types, setTypes] = useState<TypeSummary[]>([]);
  const [totalTypes, setTotalTypes] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [sortMode, setSortMode] = useState<SortMode>('count-desc');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const maxVisible = 15;

  // Fetch types when sort mode or search changes
  const loadTypes = useCallback(async () => {
    setIsLoading(true);
    try {
      const { sortBy, sortDirection } = sortModeToQueryMap[sortMode];
      const result = await fetchTypeSummaries({
        limit: PAGE_SIZE,
        offset: 0,
        sortBy,
        sortDirection,
        search: searchQuery || undefined,
      });
      setTypes(result.items);
      setTotalTypes(result.total);
      setHasMore(result.hasMore);
    } finally {
      setIsLoading(false);
    }
  }, [sortMode, searchQuery]);

  // Load more types (pagination)
  const loadMore = useCallback(async () => {
    if (!hasMore || isLoading) return;
    setIsLoading(true);
    try {
      const { sortBy, sortDirection } = sortModeToQueryMap[sortMode];
      const result = await fetchTypeSummaries({
        limit: PAGE_SIZE,
        offset: types.length,
        sortBy,
        sortDirection,
        search: searchQuery || undefined,
      });
      setTypes((prev) => [...prev, ...result.items]);
      setHasMore(result.hasMore);
    } finally {
      setIsLoading(false);
    }
  }, [hasMore, isLoading, sortMode, searchQuery, types.length]);

  // Initial load and reload on sort/search change
  useEffect(() => {
    setSelectedIndex(0);
    loadTypes();
  }, [loadTypes]);

  // Load more when approaching end of list
  useEffect(() => {
    if (selectedIndex >= types.length - 10 && hasMore && !isLoading) {
      loadMore();
    }
  }, [selectedIndex, types.length, hasMore, isLoading, loadMore]);

  // Calculate scroll offset for virtual scrolling
  const scrollOffset = Math.max(
    0,
    Math.min(selectedIndex - Math.floor(maxVisible / 2), types.length - maxVisible)
  );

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
      setSelectedIndex((prev) => Math.min(types.length - 1, prev + 1));
      return;
    }

    if (input === 'g') {
      setSelectedIndex(0);
      return;
    }

    if (input === 'G') {
      setSelectedIndex(types.length - 1);
      return;
    }

    if (key.return || key.rightArrow || input === 'l') {
      const type = types[selectedIndex];
      if (type) {
        onSelectType(type.eventType);
      }
      return;
    }
  });

  const visibleTypes = types.slice(scrollOffset, scrollOffset + maxVisible);

  const getSortIndicator = (column: 'type' | 'count'): string => {
    if (column === 'type') {
      if (sortMode === 'alpha-asc') return ' ↑';
      if (sortMode === 'alpha-desc') return ' ↓';
    }
    if (column === 'count') {
      if (sortMode === 'count-desc') return ' ↓';
      if (sortMode === 'count-asc') return ' ↑';
    }
    return '';
  };

  const isTypeSortActive = sortMode.startsWith('alpha');
  const isCountSortActive = sortMode.startsWith('count');

  return (
    <Box flexDirection="column" padding={1}>
      {/* Breadcrumb header */}
      <Box>
        <Text color={theme.streams.title} bold>Types</Text>
        {isLoading && <Text color={theme.general.textMuted}> (loading...)</Text>}
      </Box>

      {/* Stats */}
      <Box marginBottom={1}>
        <Text color={theme.streams.eventCount}>{types.length}</Text>
        {searchQuery && (
          <>
            <Text color={theme.general.textDim}>/</Text>
            <Text color={theme.streams.eventCount}>{totalTypes}</Text>
          </>
        )}
        <Text color={theme.general.textDim}> types</Text>
        {hasMore && <Text color={theme.general.textMuted}> (more available)</Text>}
      </Box>

      {/* Column headers */}
      <ListHeader>
        <ListColumn width={32}>
          <HeaderLabel active={isTypeSortActive}>
            EVENT TYPE{getSortIndicator('type')}
          </HeaderLabel>
        </ListColumn>
        <ListColumn width={10}>
          <HeaderLabel active={isCountSortActive}>
            COUNT{getSortIndicator('count')}
          </HeaderLabel>
        </ListColumn>
      </ListHeader>

      {/* Type rows */}
      <Box flexDirection="column">
        {visibleTypes.map((type, index) => {
          const actualIndex = scrollOffset + index;
          const isSelected = actualIndex === selectedIndex;

          return (
            <ListRow key={type.eventType} selected={isSelected}>
              <ListColumn width={32}>
                <Text color={isSelected ? theme.streams.rowSelected : theme.eventType.system}>
                  {type.eventType}
                </Text>
              </ListColumn>
              <ListColumn width={10}>
                <Text color={isSelected ? theme.streams.rowSelected : theme.streams.eventCount}>
                  {type.count.toString().padStart(4, ' ')}
                </Text>
              </ListColumn>
            </ListRow>
          );
        })}
      </Box>

      <ScrollIndicator offset={scrollOffset} visible={maxVisible} total={types.length} />

      <SearchFooter
        query={searchQuery}
        isSearching={isSearching}
        defaultHelp="↑/k up · ↓/j down · →/l open · ←/h back · s sort · / search"
      />
    </Box>
  );
}
