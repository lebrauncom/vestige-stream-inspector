/**
 * Functional grouping utilities
 * Pure functions using reduce for immutable data transformations
 */

/**
 * Group items by a key derived from each item
 * Returns a Map of key -> array of items
 *
 * @example
 * const events = [{ stream_id: 'a', ... }, { stream_id: 'b', ... }];
 * const byStream = groupBy(events, e => e.stream_id);
 * // Map { 'a' => [...], 'b' => [...] }
 */
export const groupBy = <T, K>(
  items: T[],
  keyFn: (item: T) => K
): Map<K, T[]> =>
  items.reduce((acc, item) => {
    const key = keyFn(item);
    const existing = acc.get(key) ?? [];
    return new Map(acc).set(key, [...existing, item]);
  }, new Map<K, T[]>());

/**
 * Count occurrences by a key derived from each item
 * Returns a Map of key -> count
 *
 * @example
 * const events = [{ event_type: 'Created' }, { event_type: 'Created' }, { event_type: 'Updated' }];
 * const counts = countBy(events, e => e.event_type);
 * // Map { 'Created' => 2, 'Updated' => 1 }
 */
export const countBy = <T, K>(
  items: T[],
  keyFn: (item: T) => K
): Map<K, number> =>
  items.reduce((acc, item) => {
    const key = keyFn(item);
    const count = acc.get(key) ?? 0;
    return new Map(acc).set(key, count + 1);
  }, new Map<K, number>());

/**
 * Group items and transform each group
 * Useful when you need to aggregate/summarize each group
 *
 * @example
 * const byType = groupByWith(
 *   events,
 *   e => e.event_type,
 *   (events, type) => ({ type, count: events.length, latest: events[0] })
 * );
 */
export const groupByWith = <T, K, R>(
  items: T[],
  keyFn: (item: T) => K,
  transformFn: (group: T[], key: K) => R
): Map<K, R> => {
  const grouped = groupBy(items, keyFn);
  return new Map(
    Array.from(grouped.entries()).map(([key, group]) => [key, transformFn(group, key)])
  );
};

/**
 * Convert a Map to an array of entries with named properties
 * Useful for rendering grouped data
 *
 * @example
 * const byStream = groupBy(events, e => e.stream_id);
 * const list = mapToArray(byStream, (events, streamId) => ({ streamId, events }));
 */
export const mapToArray = <K, V, R>(
  map: Map<K, V>,
  transformFn: (value: V, key: K) => R
): R[] =>
  Array.from(map.entries()).map(([key, value]) => transformFn(value, key));
