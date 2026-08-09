# Stream Inspector Architecture Notes

## Inspector ↔ Framework Integration

### Decision: Direct Integration (not API-first)

The inspector and framework are built concurrently. Direct integration via TypeScript imports is preferred over HTTP API boundaries.

```typescript
// Direct integration - inspector imports framework
import { eventStore } from '@eventsourcing/core';

const events = await eventStore.readStream(streamId);
```

### Why Not an API Layer?

- Both are TypeScript, same ecosystem
- Inspector is first-party tooling, not third-party consumer
- No need for network serialization overhead
- Interface contract is TypeScript types, not OpenAPI

### Future: Remote Mode

Later, if needed:
```bash
# Local - reads config from cwd
cd my-project && boo

# Remote - connect to running instance
boo --connect http://localhost:3000
```

For local mode: direct integration
For remote mode: framework exposes inspect API

Start with local/embedded (simpler), add remote later.

---

## Real-Time Updates

Real-time ≠ building projections.

The inspector doesn't need its own read models. It needs:

```
Read interface              +     Push notifications
─────────────────────────────────────────────────────
readStream(id)                    onEvent(callback)
listStreams()
queryByType()
```

When a new event arrives:
- Framework pushes notification (or uses LISTEN/NOTIFY)
- Inspector re-queries or appends to in-memory view
- No local persistence, no projection rebuilding

Database-native mechanisms for real-time:
- PostgreSQL: `LISTEN/NOTIFY`
- SQLite: polling or change hooks

---

## Data Flow

```
┌─────────────────┐
│   Event Store   │  (PostgreSQL)
│   - events      │
│   - streams     │
└────────┬────────┘
         │
         │ readStream(), listStreams(), etc.
         │
┌────────▼────────┐
│    Framework    │  (@eventsourcing/core)
│   - storage.ts  │
│   - read.ts     │
└────────┬────────┘
         │
         │ TypeScript imports
         │
┌────────▼────────┐
│   CLI Inspector │  (this project)
│   - TUI screens │
│   - queries.ts  │
└─────────────────┘
```

---

## Docker Setup

PostgreSQL container with:
- Schema init via `db/init/001_eventstore.sql`
- Seed data via `db/init/002_seed.sql`

```bash
docker compose up -d
```

Connection: `postgresql://eventstore:eventstore@localhost:5432/eventstore`

---

## Framework Reference

See `local-lens-api/src/framework/eventstore/`:

| File | Purpose |
|------|---------|
| `types.ts` | Core types: EventRecord, StreamId, etc. |
| `storage.ts` | EventStoreStorage interface + adapters |
| `read.ts` | readStream with consistency validation |
| `append.ts` | appendStream with concurrency control |
| `errors.ts` | StreamConsistencyError |
| `ids.ts` | ULID generation |

---

## Schema (Appendix B3 from spec)

Key tables:
- `eventstore.streams` - stream_id, current_version (for optimistic concurrency)
- `eventstore.events` - event_id, event_type, stream_id, stream_version, data, metadata

Immutability enforced by trigger that rejects UPDATE/DELETE.
