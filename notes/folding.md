# Event Folding Notes

## Context
Discussion about adding aggregate state reconstruction (left-fold) to the TUI inspector.

## Dependency Chain
Before folding can work reliably, these pieces need to exist in order:

1. **Event store interface** - how events are read/written
2. **Upcasters** - transform old event schemas to current versions (v1 → v2 → v3)
3. **Aggregate definitions** - state shape + reducer functions
4. **Fold operation** - applies upcasted events through reducer

## Why Upcasters First
The mock data already has mixed event versions (e.g., `ProfileUpdated` v1 and v2). Without upcasters, folding would need to handle every historical schema variant in the reducer, or it would break on mixed-version streams.

Upcasters allow:
- Reducers to only understand the *current* event schema
- Old events to be transparently migrated before reaching the reducer
- Schema evolution without breaking aggregate reconstruction

## Rough Shape (for later)

```typescript
// Upcaster: transforms event data from one version to the next
type Upcaster = {
  eventType: string;
  fromVersion: number;
  toVersion: number;
  transform: (data: unknown) => unknown;
};

// Aggregate definition
type AggregateDefinition<S> = {
  name: string;
  initialState: S;
  reducer: (state: S, event: EventEnvelope) => S;
  // Which event types create a new instance of this aggregate
  createdBy: string[];
};

// Fold pipeline
// events → upcast to current versions → reduce through aggregate
```

## TUI Integration Ideas
Once folding exists:
- "Aggregate State" panel in stream detail view
- Time-travel: show state at each version (scrub through history)
- Diff view: highlight which fields changed per event
- Validation: compare folded state against expected invariants

## Open Questions
- Where does the framework live? Same repo or separate?
- How are upcasters registered/discovered?
- Should aggregates be inferred from stream patterns or explicitly configured?
- How to handle streams that don't map to a known aggregate type?
