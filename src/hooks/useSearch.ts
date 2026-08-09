import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Key } from 'ink';

interface UseSearchOptions<T> {
  items: T[];
  filterFn: (item: T, query: string) => boolean;
  onSelect: (item: T) => void;
}

export function useSearch<T>({ items, filterFn, onSelect }: UseSearchOptions<T>) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  const filtered = useMemo(() => {
    if (!query) return items;
    const q = query.toLowerCase();
    return items.filter(item => filterFn(item, q));
  }, [items, query, filterFn]);

  // Reset selection when filter changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Handle search-related input, returns true if handled
  const handleSearchInput = useCallback((input: string, key: Key): boolean => {
    if (isSearching) {
      if (key.escape) {
        setIsSearching(false);
        return true;
      }
      if (key.return) {
        const item = filtered[selectedIndex];
        if (item) onSelect(item);
        return true;
      }
      if (key.upArrow) {
        setSelectedIndex(prev => Math.max(0, prev - 1));
        return true;
      }
      if (key.downArrow) {
        setSelectedIndex(prev => Math.min(filtered.length - 1, prev + 1));
        return true;
      }
      if (key.backspace || key.delete) {
        setQuery(prev => prev.slice(0, -1));
        return true;
      }
      if (input && !key.ctrl && !key.meta) {
        setQuery(prev => prev + input);
        return true;
      }
      return true; // Consume all input in search mode
    }

    if (input === '/') {
      setIsSearching(true);
      return true;
    }

    return false;
  }, [isSearching, filtered, selectedIndex, onSelect]);

  // Handle escape/q in normal mode - clears search if active
  const handleEscape = useCallback((): boolean => {
    if (query) {
      setQuery('');
      return true;
    }
    return false;
  }, [query]);

  // Navigation helpers for normal mode
  const moveUp = useCallback(() => {
    setSelectedIndex(prev => Math.max(0, prev - 1));
  }, []);

  const moveDown = useCallback(() => {
    setSelectedIndex(prev => Math.min(filtered.length - 1, prev + 1));
  }, [filtered.length]);

  const moveToFirst = useCallback(() => {
    setSelectedIndex(0);
  }, []);

  const moveToLast = useCallback(() => {
    setSelectedIndex(filtered.length - 1);
  }, [filtered.length]);

  return {
    // State
    query,
    isSearching,
    filtered,
    selectedIndex,

    // Input handlers
    handleSearchInput,
    handleEscape,

    // Navigation
    moveUp,
    moveDown,
    moveToFirst,
    moveToLast,
  };
}
