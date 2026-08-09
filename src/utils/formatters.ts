/**
 * Centralized formatting utilities
 * Pure functions for consistent data presentation
 */

/**
 * Format ISO timestamp as relative time (e.g., "5m ago", "2h ago")
 */
export const formatRelativeTime = (isoString: string): string => {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  return `${diffDay}d ago`;
};

/**
 * Format ISO timestamp as short date (e.g., "Jan 5, 14:30:22")
 */
export const formatTimestamp = (isoString: string): string => {
  const date = new Date(isoString);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
};

/**
 * Format ISO timestamp as long date (e.g., "Mon, Jan 5, 2025, 14:30:22")
 */
export const formatTimestampLong = (isoString: string): string => {
  const date = new Date(isoString);
  return date.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

/**
 * Format milliseconds as human-readable duration (e.g., "5.2s", "3m 20s")
 */
export const formatDelta = (ms: number): string => {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
  if (ms < 86400000) return `${Math.floor(ms / 3600000)}h ${Math.floor((ms % 3600000) / 60000)}m`;
  return `${Math.floor(ms / 86400000)}d ${Math.floor((ms % 86400000) / 3600000)}h`;
};

/**
 * Truncate string with ellipsis in the middle (preserves start and end)
 * Useful for IDs where both prefix and suffix matter
 */
export const truncateMiddle = (str: string, maxLength: number = 20): string => {
  if (str.length <= maxLength) return str;
  const available = maxLength - 3; // 3 for "..."
  const startLen = Math.ceil(available / 2);
  const endLen = Math.floor(available / 2);
  return str.slice(0, startLen) + '...' + str.slice(-endLen);
};

/**
 * Truncate string with ellipsis at the end
 * Useful for types/names where the prefix is most important
 */
export const truncateEnd = (str: string, maxLength: number = 20): string => {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + '...';
};
