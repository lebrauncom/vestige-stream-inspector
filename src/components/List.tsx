import React from 'react';
import { Box, Text } from 'ink';
import { theme } from '../theme.js';

/**
 * ListHeader - Container for column headers with proper indent
 */
interface ListHeaderProps {
  children: React.ReactNode;
}

export function ListHeader({ children }: ListHeaderProps) {
  return (
    <Box marginBottom={1}>
      <Text>  </Text>
      {children}
    </Box>
  );
}

/**
 * ListRow - Row container with selection indicator
 */
interface ListRowProps {
  selected?: boolean;
  children: React.ReactNode;
}

export function ListRow({ selected = false, children }: ListRowProps) {
  const color = selected ? theme.streams.rowSelected : theme.streams.rowNormal;
  return (
    <Box>
      <Text color={color}>{selected ? '▸ ' : '  '}</Text>
      {children}
    </Box>
  );
}

/**
 * ListColumn - Fixed-width column wrapper
 */
interface ListColumnProps {
  width?: number;
  children: React.ReactNode;
}

export function ListColumn({ width, children }: ListColumnProps) {
  return <Box width={width}>{children}</Box>;
}

/**
 * ScrollIndicator - Shows "Showing X-Y of Z" for scrollable lists
 */
interface ScrollIndicatorProps {
  offset: number;
  visible: number;
  total: number;
}

export function ScrollIndicator({ offset, visible, total }: ScrollIndicatorProps) {
  if (total <= visible) return null;

  return (
    <Box marginTop={1}>
      <Text color={theme.general.textDim}>
        Showing {offset + 1}-{Math.min(offset + visible, total)} of {total}
      </Text>
    </Box>
  );
}

/**
 * SearchFooter - Footer with search input and contextual help
 */
interface SearchFooterProps {
  query: string;
  isSearching: boolean;
  defaultHelp: string;
}

export function SearchFooter({ query, isSearching, defaultHelp }: SearchFooterProps) {
  return (
    <Box marginTop={1}>
      {isSearching ? (
        <>
          <Text color={theme.general.textDim}>/</Text>
          <Text color={theme.streams.title}>{query}</Text>
          <Text color={theme.streams.title}>▋</Text>
          <Text color={theme.streams.helpText}>  ↑↓ select · enter open · esc cancel</Text>
        </>
      ) : query ? (
        <>
          <Text color={theme.general.textDim}>/</Text>
          <Text color={theme.streams.title}>{query}</Text>
          <Text color={theme.streams.helpText}>  ↑↓ nav · enter open · esc clear · / edit</Text>
        </>
      ) : (
        <Text color={theme.streams.helpText}>{defaultHelp}</Text>
      )}
    </Box>
  );
}

/**
 * HeaderLabel - Styled column header text
 */
interface HeaderLabelProps {
  active?: boolean;
  children: React.ReactNode;
}

export function HeaderLabel({ active = false, children }: HeaderLabelProps) {
  return (
    <Text color={active ? theme.streams.headerActive : theme.streams.headerLabel}>
      {children}
    </Text>
  );
}
