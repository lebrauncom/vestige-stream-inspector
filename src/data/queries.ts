/**
 * Pure data query functions
 * Transforms raw event data into domain summaries
 */

import { countBy, groupBy, mapToArray } from '../utils/groupBy.js';
import type { EventEnvelope, StreamSummary, TypeSummary } from '../types.js';

/**
 * Find the first gap in a sequence of stream versions
 * Returns the expected version number where a gap occurs, or undefined if no gaps
 */
export const findVersionGap = (events: EventEnvelope[]): number | undefined => {
  const sorted = [...events].sort((a, b) => a.stream_version - b.stream_version);

  for (let i = 1; i < sorted.length; i++) {
    const expected = sorted[i - 1].stream_version + 1;
    const actual = sorted[i].stream_version;
    if (actual !== expected) {
      return expected;
    }
  }

  return undefined;
};

/**
 * Compute summary for a single stream
 */
export const computeStreamSummary = (streamId: string, events: EventEnvelope[]): StreamSummary => {
  const sorted = [...events].sort((a, b) => a.stream_version - b.stream_version);
  const gapAt = findVersionGap(events);

  return {
    streamId,
    eventCount: events.length,
    lastEventAt: sorted[sorted.length - 1].created_at,
    firstEventAt: sorted[0].created_at,
    eventTypes: countBy(sorted, (e) => e.event_type),
    hasGaps: gapAt !== undefined,
    gapAt,
  };
};

/**
 * Compute stream summaries from a map of events grouped by stream
 */
export const computeStreamSummaries = (
  eventsByStream: Map<string, EventEnvelope[]>
): StreamSummary[] =>
  mapToArray(eventsByStream, (events, streamId) => computeStreamSummary(streamId, events));

/**
 * Compute event type summaries from all events
 * Groups by event_type, tracks max version and provides example payload
 */
export const computeTypeSummaries = (events: EventEnvelope[]): TypeSummary[] => {
  const byType = groupBy(events, (e) => e.event_type);

  return mapToArray(byType, (typeEvents, eventType) => {
    // Find max version and use that event as example
    const maxVersionEvent = typeEvents.reduce((max, e) =>
      e.event_version > max.event_version ? e : max
    );

    return {
      eventType,
      count: typeEvents.length,
      eventVersion: maxVersionEvent.event_version,
      examplePayload: maxVersionEvent.data,
    };
  }).sort((a, b) => b.count - a.count);
};

/**
 * Find stream by ID with fuzzy matching
 * Tries exact match first, then prefix/substring match
 */
export const findStream = (
  eventsByStream: Map<string, EventEnvelope[]>,
  streamId: string
): EventEnvelope[] | null => {
  // Exact match
  const exact = eventsByStream.get(streamId);
  if (exact) return exact;

  // Partial match (prefix or contains)
  const partial = Array.from(eventsByStream.entries()).find(
    ([id]) => id.startsWith(streamId) || id.includes(streamId)
  );

  return partial?.[1] ?? null;
};

/**
 * Filter events by type
 */
export const filterByType = (
  events: EventEnvelope[],
  eventType: string
): EventEnvelope[] =>
  events.filter((e) => e.event_type === eventType);

/**
 * Group events by stream ID
 */
export const groupEventsByStream = (
  events: EventEnvelope[]
): Map<string, EventEnvelope[]> =>
  groupBy(events, (e) => e.stream_id);
