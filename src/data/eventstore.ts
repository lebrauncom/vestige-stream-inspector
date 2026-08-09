import postgres from 'postgres';
import type {
  EventEnvelope,
  EventMetadata,
  StreamSummary,
  TypeSummary,
  PaginatedResult,
  StreamSortField,
  TypeSortField,
  SortDirection,
} from '../types.js';

let sql: postgres.Sql | null = null;

export function getConnectionString(): string {
  const url = process.env.EVENTSTORE_URL;
  if (!url) {
    throw new Error(
      'EVENTSTORE_URL environment variable is required.\n' +
      'Example: EVENTSTORE_URL=postgresql://eventstore_read:eventstore_read@localhost:5432/eventstore'
    );
  }
  return url;
}

export function connect(): postgres.Sql {
  if (!sql) {
    sql = postgres(getConnectionString(), {
      max: 5,
      idle_timeout: 20,
      connect_timeout: 10,
    });
  }
  return sql;
}

export async function disconnect(): Promise<void> {
  if (sql) {
    await sql.end();
    sql = null;
  }
}

interface EventRow {
  event_id: string;
  event_type: string;
  event_version: number;
  stream_id: string;
  stream_version: number;
  log_position: string; // bigint comes as string
  data: Record<string, unknown>;
  metadata: EventMetadata;
  created_at: Date;
}

const rowToEventEnvelope = (row: EventRow): EventEnvelope => ({
  event_id: row.event_id.trim(), // CHAR(26) may have trailing spaces
  event_type: row.event_type,
  event_version: row.event_version,
  stream_id: row.stream_id.trim(),
  stream_version: row.stream_version,
  log_position: parseInt(row.log_position, 10),
  data: row.data,
  metadata: row.metadata,
  created_at: row.created_at.toISOString(),
});

export async function fetchAllEvents(): Promise<EventEnvelope[]> {
  const db = connect();
  const rows = await db<EventRow[]>`
    SELECT
      event_id,
      event_type,
      event_version,
      stream_id,
      stream_version,
      log_position,
      data,
      metadata,
      created_at
    FROM eventstore.events
    ORDER BY log_position ASC
  `;
  return rows.map(rowToEventEnvelope);
}

export async function fetchStreamEvents(streamId: string): Promise<EventEnvelope[]> {
  const db = connect();
  const rows = await db<EventRow[]>`
    SELECT
      event_id,
      event_type,
      event_version,
      stream_id,
      stream_version,
      log_position,
      data,
      metadata,
      created_at
    FROM eventstore.events
    WHERE stream_id = ${streamId}
    ORDER BY stream_version ASC
  `;
  return rows.map(rowToEventEnvelope);
}

export async function fetchEventsByType(eventType: string): Promise<EventEnvelope[]> {
  const db = connect();
  const rows = await db<EventRow[]>`
    SELECT
      event_id,
      event_type,
      event_version,
      stream_id,
      stream_version,
      log_position,
      data,
      metadata,
      created_at
    FROM eventstore.events
    WHERE event_type = ${eventType}
    ORDER BY log_position ASC
  `;
  return rows.map(rowToEventEnvelope);
}

interface StreamRow {
  stream_id: string;
  current_version: number;
}

export async function fetchStreamCount(): Promise<number> {
  const db = connect();
  const [row] = await db<[{ count: string }]>`
    SELECT COUNT(*) as count FROM eventstore.streams
  `;
  return parseInt(row.count, 10);
}

export async function fetchEventCount(): Promise<number> {
  const db = connect();
  const [row] = await db<[{ count: string }]>`
    SELECT COUNT(*) as count FROM eventstore.events
  `;
  return parseInt(row.count, 10);
}

export async function fetchMaxLogPosition(): Promise<number> {
  const db = connect();
  const [row] = await db<[{ max_pos: string | null }]>`
    SELECT MAX(log_position) as max_pos FROM eventstore.events
  `;
  return row.max_pos ? parseInt(row.max_pos, 10) : 0;
}

export async function testConnection(): Promise<{ ok: boolean; error?: string }> {
  try {
    const db = connect();
    await db`SELECT 1`;
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// -----------------------------------------------------------------------------
// Paginated queries (server-side aggregation)
// -----------------------------------------------------------------------------

interface StreamSummaryRow {
  stream_id: string;
  event_count: string;
  first_event_at: Date;
  last_event_at: Date;
  event_types: string[];
}

export interface FetchStreamSummariesOptions {
  limit?: number;
  offset?: number;
  sortBy?: StreamSortField;
  sortDirection?: SortDirection;
  search?: string;
}

export async function fetchStreamSummaries(
  options: FetchStreamSummariesOptions = {}
): Promise<PaginatedResult<StreamSummary>> {
  const {
    limit = 50,
    offset = 0,
    sortBy = 'last_event_at',
    sortDirection = 'desc',
    search,
  } = options;

  const db = connect();

  // Build the ORDER BY clause based on sort options
  const orderByMap: Record<StreamSortField, string> = {
    event_count: 'event_count',
    last_event_at: 'last_event_at',
    first_event_at: 'first_event_at',
    stream_id: 'stream_id',
  };
  const orderColumn = orderByMap[sortBy];
  const orderDir = sortDirection === 'asc' ? 'ASC' : 'DESC';

  // Get total count (with optional search filter)
  const countResult = search
    ? await db<[{ count: string }]>`
        SELECT COUNT(DISTINCT stream_id) as count
        FROM eventstore.events
        WHERE stream_id ILIKE ${'%' + search + '%'}
      `
    : await db<[{ count: string }]>`
        SELECT COUNT(*) as count FROM eventstore.streams
      `;
  const total = parseInt(countResult[0].count, 10);

  // Fetch paginated stream summaries with aggregation
  // Note: We use raw SQL fragments for ORDER BY since postgres.js doesn't support dynamic ordering
  const rows = await db<StreamSummaryRow[]>`
    SELECT
      e.stream_id,
      COUNT(*)::text as event_count,
      MIN(e.created_at) as first_event_at,
      MAX(e.created_at) as last_event_at,
      ARRAY_AGG(DISTINCT e.event_type) as event_types
    FROM eventstore.events e
    ${search ? db`WHERE e.stream_id ILIKE ${'%' + search + '%'}` : db``}
    GROUP BY e.stream_id
    ORDER BY
      CASE WHEN ${orderColumn} = 'event_count' AND ${orderDir} = 'DESC' THEN COUNT(*) END DESC NULLS LAST,
      CASE WHEN ${orderColumn} = 'event_count' AND ${orderDir} = 'ASC' THEN COUNT(*) END ASC NULLS LAST,
      CASE WHEN ${orderColumn} = 'last_event_at' AND ${orderDir} = 'DESC' THEN MAX(e.created_at) END DESC NULLS LAST,
      CASE WHEN ${orderColumn} = 'last_event_at' AND ${orderDir} = 'ASC' THEN MAX(e.created_at) END ASC NULLS LAST,
      CASE WHEN ${orderColumn} = 'first_event_at' AND ${orderDir} = 'DESC' THEN MIN(e.created_at) END DESC NULLS LAST,
      CASE WHEN ${orderColumn} = 'first_event_at' AND ${orderDir} = 'ASC' THEN MIN(e.created_at) END ASC NULLS LAST,
      CASE WHEN ${orderColumn} = 'stream_id' AND ${orderDir} = 'DESC' THEN e.stream_id END DESC NULLS LAST,
      CASE WHEN ${orderColumn} = 'stream_id' AND ${orderDir} = 'ASC' THEN e.stream_id END ASC NULLS LAST
    LIMIT ${limit}
    OFFSET ${offset}
  `;

  const items: StreamSummary[] = rows.map((row) => {
    const eventTypes = new Map<string, number>();
    for (const type of row.event_types) {
      eventTypes.set(type, (eventTypes.get(type) || 0) + 1);
    }

    return {
      streamId: row.stream_id.trim(),
      eventCount: parseInt(row.event_count, 10),
      firstEventAt: row.first_event_at.toISOString(),
      lastEventAt: row.last_event_at.toISOString(),
      eventTypes,
      hasGaps: false, // Gap detection requires fetching all events - skip for list view
    };
  });

  return {
    items,
    total,
    limit,
    offset,
    hasMore: offset + items.length < total,
  };
}

interface TypeSummaryRow {
  event_type: string;
  count: string;
  max_version: number;
  example_data: Record<string, unknown>;
}

export interface FetchTypeSummariesOptions {
  limit?: number;
  offset?: number;
  sortBy?: TypeSortField;
  sortDirection?: SortDirection;
  search?: string;
}

export async function fetchTypeSummaries(
  options: FetchTypeSummariesOptions = {}
): Promise<PaginatedResult<TypeSummary>> {
  const {
    limit = 50,
    offset = 0,
    sortBy = 'count',
    sortDirection = 'desc',
    search,
  } = options;

  const db = connect();

  // Get total count of distinct event types
  const countResult = search
    ? await db<[{ count: string }]>`
        SELECT COUNT(DISTINCT event_type) as count
        FROM eventstore.events
        WHERE event_type ILIKE ${'%' + search + '%'}
      `
    : await db<[{ count: string }]>`
        SELECT COUNT(DISTINCT event_type) as count
        FROM eventstore.events
      `;
  const total = parseInt(countResult[0].count, 10);

  const orderColumn = sortBy === 'count' ? 'count' : 'event_type';
  const orderDir = sortDirection === 'asc' ? 'ASC' : 'DESC';

  // Fetch paginated type summaries
  const rows = await db<TypeSummaryRow[]>`
    WITH type_stats AS (
      SELECT
        event_type,
        COUNT(*)::text as count,
        MAX(event_version) as max_version
      FROM eventstore.events
      ${search ? db`WHERE event_type ILIKE ${'%' + search + '%'}` : db``}
      GROUP BY event_type
    ),
    type_examples AS (
      SELECT DISTINCT ON (event_type)
        event_type,
        data as example_data
      FROM eventstore.events
      ${search ? db`WHERE event_type ILIKE ${'%' + search + '%'}` : db``}
      ORDER BY event_type, event_version DESC
    )
    SELECT
      ts.event_type,
      ts.count,
      ts.max_version,
      te.example_data
    FROM type_stats ts
    JOIN type_examples te ON ts.event_type = te.event_type
    ORDER BY
      CASE WHEN ${orderColumn} = 'count' AND ${orderDir} = 'DESC' THEN ts.count::bigint END DESC NULLS LAST,
      CASE WHEN ${orderColumn} = 'count' AND ${orderDir} = 'ASC' THEN ts.count::bigint END ASC NULLS LAST,
      CASE WHEN ${orderColumn} = 'event_type' AND ${orderDir} = 'DESC' THEN ts.event_type END DESC NULLS LAST,
      CASE WHEN ${orderColumn} = 'event_type' AND ${orderDir} = 'ASC' THEN ts.event_type END ASC NULLS LAST
    LIMIT ${limit}
    OFFSET ${offset}
  `;

  const items: TypeSummary[] = rows.map((row) => ({
    eventType: row.event_type,
    count: parseInt(row.count, 10),
    eventVersion: row.max_version,
    examplePayload: row.example_data,
  }));

  return {
    items,
    total,
    limit,
    offset,
    hasMore: offset + items.length < total,
  };
}

export interface FetchEventsOptions {
  limit?: number;
  afterPosition?: number; // Cursor-based: fetch events after this log_position
  streamId?: string;
  eventType?: string;
}

export async function fetchEventsPaginated(
  options: FetchEventsOptions = {}
): Promise<PaginatedResult<EventEnvelope>> {
  const { limit = 100, afterPosition, streamId, eventType } = options;

  const db = connect();

  // Build WHERE clauses
  const conditions: postgres.PendingQuery<postgres.Row[]>[] = [];
  if (afterPosition !== undefined) {
    conditions.push(db`log_position > ${afterPosition}`);
  }
  if (streamId) {
    conditions.push(db`stream_id = ${streamId}`);
  }
  if (eventType) {
    conditions.push(db`event_type = ${eventType}`);
  }

  // Get total count for this filter
  let countQuery;
  if (streamId) {
    countQuery = await db<[{ count: string }]>`
      SELECT COUNT(*) as count FROM eventstore.events WHERE stream_id = ${streamId}
    `;
  } else if (eventType) {
    countQuery = await db<[{ count: string }]>`
      SELECT COUNT(*) as count FROM eventstore.events WHERE event_type = ${eventType}
    `;
  } else {
    countQuery = await db<[{ count: string }]>`
      SELECT COUNT(*) as count FROM eventstore.events
    `;
  }
  const total = parseInt(countQuery[0].count, 10);

  // Fetch events
  const rows = await db<EventRow[]>`
    SELECT
      event_id,
      event_type,
      event_version,
      stream_id,
      stream_version,
      log_position,
      data,
      metadata,
      created_at
    FROM eventstore.events
    ${conditions.length > 0 ? db`WHERE ${conditions.reduce((a, b) => db`${a} AND ${b}`)}` : db``}
    ORDER BY log_position ASC
    LIMIT ${limit}
  `;

  const items = rows.map(rowToEventEnvelope);
  const lastPosition = items.length > 0 ? items[items.length - 1].log_position : afterPosition;

  return {
    items,
    total,
    limit,
    offset: 0, // Cursor-based doesn't use offset
    hasMore: items.length === limit,
    cursor: lastPosition,
  };
}

// -----------------------------------------------------------------------------
// Subscription (real-time via LISTEN/NOTIFY)
// -----------------------------------------------------------------------------

export interface SubscribeOptions {
  fromPosition?: number;
  onEvent: (event: EventEnvelope) => void;
  onError?: (error: Error) => void;
}

export interface Subscription {
  unsubscribe: () => Promise<void>;
}

export async function subscribe(options: SubscribeOptions): Promise<Subscription> {
  const { fromPosition = 0, onEvent, onError } = options;
  const db = connect();

  let lastPosition = fromPosition;
  let listenHandle: { unlisten: () => Promise<void> } | null = null;

  // Catch up from the given position
  try {
    const catchUpRows = await db<EventRow[]>`
      SELECT
        event_id,
        event_type,
        event_version,
        stream_id,
        stream_version,
        log_position,
        data,
        metadata,
        created_at
      FROM eventstore.events
      WHERE log_position > ${lastPosition}
      ORDER BY log_position ASC
    `;

    for (const row of catchUpRows) {
      onEvent(rowToEventEnvelope(row));
      lastPosition = parseInt(row.log_position, 10);
    }
  } catch (err) {
    onError?.(err instanceof Error ? err : new Error(String(err)));
  }

  // Listen for new events
  const handleNotification = async () => {
    try {
      const rows = await db<EventRow[]>`
        SELECT
          event_id,
          event_type,
          event_version,
          stream_id,
          stream_version,
          log_position,
          data,
          metadata,
          created_at
        FROM eventstore.events
        WHERE log_position > ${lastPosition}
        ORDER BY log_position ASC
      `;

      for (const row of rows) {
        onEvent(rowToEventEnvelope(row));
        lastPosition = parseInt(row.log_position, 10);
      }
    } catch (err) {
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  };

  listenHandle = await db.listen('eventstore_events', handleNotification);

  return {
    unsubscribe: async () => {
      if (listenHandle) {
        await listenHandle.unlisten();
        listenHandle = null;
      }
    },
  };
}
