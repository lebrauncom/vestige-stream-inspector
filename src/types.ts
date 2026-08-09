export interface EventMetadata {
  actor_id: string;
  timestamp: string;
  causation_id?: string;
  correlation_id?: string;
}

export interface EventEnvelope {
  event_id: string;
  event_type: string;
  event_version: number;
  stream_id: string;
  stream_version: number;
  log_position: number;
  data: Record<string, unknown>;
  metadata: EventMetadata;
  created_at: string;
}

export interface SlashCommand {
  name: string;
  description: string;
  requiresArg?: boolean;
  argPlaceholder?: string;
}

export interface StreamSummary {
  streamId: string;
  eventCount: number;
  lastEventAt: string;
  firstEventAt: string;
  eventTypes: Map<string, number>;
  hasGaps: boolean;
  gapAt?: number;
}

export interface TypeSummary {
  eventType: string;
  count: number;
  eventVersion: number;
  examplePayload: Record<string, unknown>;
}

// -----------------------------------------------------------------------------
// Pagination types
// -----------------------------------------------------------------------------

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  cursor?: number; // For cursor-based pagination (log_position)
}

export type StreamSortField = 'event_count' | 'last_event_at' | 'first_event_at' | 'stream_id';
export type TypeSortField = 'count' | 'event_type';
export type SortDirection = 'asc' | 'desc';
