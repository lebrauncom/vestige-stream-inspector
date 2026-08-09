-- =============================================================================
-- EVENTSTORE INITIALIZATION
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0.A Roles
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'eventstore_owner') THEN
        CREATE ROLE eventstore_owner NOLOGIN;
    END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 0.B Create write/read roles
-- NOTE: Passwords must be set separately via deployment tooling:
--   ALTER ROLE eventstore_write PASSWORD 'secret';
--   ALTER ROLE eventstore_read PASSWORD 'secret';
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'eventstore_write') THEN
        CREATE ROLE eventstore_write NOINHERIT LOGIN;
    END IF;

    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'eventstore_read') THEN
        CREATE ROLE eventstore_read NOINHERIT LOGIN;
    END IF;
END
$$;

-- -----------------------------------------------------------------------------
-- 1. Create schema (owned by eventstore_owner)
-- -----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS eventstore AUTHORIZATION eventstore_owner;

GRANT USAGE ON SCHEMA eventstore TO eventstore_write, eventstore_read;

-- -----------------------------------------------------------------------------
-- 2. Define ULID domain for event identity validation
-- (stream_id is deliberately NOT a ulid — see streams.stream_id below)
-- Lives in the eventstore schema: append_stream() pins its search_path to
-- (eventstore, pg_catalog), so a public-schema domain would be unresolvable
-- inside the procedure — and Vestige should not pollute public anyway.
-- -----------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typname = 'ulid' AND n.nspname = 'eventstore'
    ) THEN
        CREATE DOMAIN eventstore.ulid AS CHAR(26)
            CHECK (VALUE ~ '^[0-9A-HJKMNP-TV-Z]{26}$');
    END IF;
END
$$;

ALTER DOMAIN eventstore.ulid OWNER TO eventstore_owner;

-- -----------------------------------------------------------------------------
-- 3. Create streams table (stream head for optimistic concurrency)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS eventstore.streams (
    -- Opaque application-chosen identity (decision 004): mint with createId()
    -- or derive from an external id. Mirrored by toStreamId() — keep in sync.
    -- Stream IDs are immutable and unredactable: never put personal data here.
    stream_id       TEXT PRIMARY KEY
                    CONSTRAINT streams_stream_id_format
                    CHECK (stream_id ~ '^[A-Za-z0-9_-]{1,200}$'),
    current_version INTEGER NOT NULL DEFAULT 0 CHECK (current_version >= 0),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE eventstore.streams OWNER TO eventstore_owner;

-- -----------------------------------------------------------------------------
-- 4. Create events table (append-only log)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS eventstore.events (
    -- Event identity & schema
    event_id        eventstore.ulid PRIMARY KEY,
    event_type      TEXT NOT NULL,
    event_version   INTEGER NOT NULL CHECK (event_version > 0),

    -- Aggregate identity & correctness (format enforced by the FK target)
    stream_id       TEXT NOT NULL REFERENCES eventstore.streams(stream_id),
    stream_version  INTEGER NOT NULL CHECK (stream_version > 0),

    -- Log mechanics (infrastructure, non-semantic)
    log_position    BIGINT GENERATED ALWAYS AS IDENTITY,

    -- Event context (who, why)
    actor_id        TEXT NOT NULL,
    causation_id    TEXT NOT NULL,
    correlation_id  TEXT NOT NULL,

    -- Domain payload
    data            JSONB NOT NULL,
    metadata        JSONB NOT NULL DEFAULT '{}',

    -- Wall-clock diagnostics
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT events_stream_id_stream_version_key UNIQUE (stream_id, stream_version),
    CONSTRAINT events_log_position_key UNIQUE (log_position)
);

ALTER TABLE eventstore.events OWNER TO eventstore_owner;

-- -----------------------------------------------------------------------------
-- 5. Immutability trigger (prevent UPDATE / DELETE on events)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION eventstore.prevent_event_mutation()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION
        'Events are immutable (attempted % on event_id=%)',
        TG_OP, OLD.event_id;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_event_mutation ON eventstore.events;

CREATE TRIGGER trg_prevent_event_mutation
BEFORE UPDATE OR DELETE ON eventstore.events
FOR EACH ROW
EXECUTE FUNCTION eventstore.prevent_event_mutation();

-- The row-level trigger above can't see TRUNCATE; statement triggers close
-- that hole. streams is covered too: truncating heads while events remain
-- would desynchronize optimistic concurrency from history.
CREATE OR REPLACE FUNCTION eventstore.prevent_truncate()
RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'TRUNCATE is not allowed on eventstore.%', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_events_truncate ON eventstore.events;

CREATE TRIGGER trg_prevent_events_truncate
BEFORE TRUNCATE ON eventstore.events
FOR EACH STATEMENT
EXECUTE FUNCTION eventstore.prevent_truncate();

DROP TRIGGER IF EXISTS trg_prevent_streams_truncate ON eventstore.streams;

CREATE TRIGGER trg_prevent_streams_truncate
BEFORE TRUNCATE ON eventstore.streams
FOR EACH STATEMENT
EXECUTE FUNCTION eventstore.prevent_truncate();

-- -----------------------------------------------------------------------------
-- 6. Indexes
-- No custom indexes. All queries predicate on stream_id (served by the
-- leading column of the (stream_id, stream_version) unique constraint) or
-- log_position (served by its own unique constraint). Indexes on content
-- columns would be pure write overhead — derived queries belong in
-- projections, not the event log.
-- -----------------------------------------------------------------------------

-- -----------------------------------------------------------------------------
-- 7. Permissions
-- -----------------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA eventstore FROM PUBLIC;

GRANT SELECT ON eventstore.streams TO eventstore_write;
GRANT SELECT ON eventstore.events TO eventstore_write;
-- Note: No INSERT on streams or events - must use eventstore.append_stream() procedure
GRANT SELECT ON eventstore.streams TO eventstore_read;
GRANT SELECT ON eventstore.events TO eventstore_read;

-- -----------------------------------------------------------------------------
-- 8. Real-time subscription (NOTIFY on event insert)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION eventstore.notify_event_insert()
RETURNS trigger AS $$
BEGIN
    PERFORM pg_notify('eventstore_events', NEW.log_position::text);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_notify_event_insert ON eventstore.events;

CREATE TRIGGER trg_notify_event_insert
AFTER INSERT ON eventstore.events
FOR EACH ROW
EXECUTE FUNCTION eventstore.notify_event_insert();

-- -----------------------------------------------------------------------------
-- 9. Stored procedure for atomic event appending (batch)
-- Handles: global append serialization, stream creation, optimistic
-- concurrency, version assignment
-- Accepts array of events for atomic batch append; returns one row per
-- inserted event (insert order = stream_version order) so callers learn the
-- assigned log_position and created_at without a second read
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION eventstore.append_stream(
    p_stream_id TEXT,
    p_expected_version INTEGER,
    p_events JSONB  -- array of {event_id, event_type, event_version, actor_id, causation_id, correlation_id, data, metadata}
) RETURNS TABLE (log_position BIGINT, created_at TIMESTAMPTZ) AS $$
DECLARE
    v_current_version INTEGER;
    v_event JSONB;
    v_index INTEGER := 0;
BEGIN
    -- Serialize all appends, across all streams, until commit: log_position is
    -- assigned at insert but visible at commit, and without serialization those
    -- orders can disagree — tailing readers then skip events forever
    -- (decision 005). With the lock, any gap a reader sees is a rollback.
    -- Must stay the FIRST lock taken: acquiring it after the stream row lock
    -- below would deadlock concurrent appenders to the same stream.
    -- Key (1447383892, 0) is 0x56455354 'VEST' — reserved by Vestige;
    -- application advisory locks must avoid this pair.
    PERFORM pg_advisory_xact_lock(1447383892, 0);

    -- Ensure stream exists (idempotent)
    INSERT INTO eventstore.streams (stream_id, current_version)
    VALUES (p_stream_id, 0)
    ON CONFLICT (stream_id) DO NOTHING;

    -- Lock stream row and get current version
    SELECT current_version INTO v_current_version
    FROM eventstore.streams
    WHERE stream_id = p_stream_id
    FOR UPDATE;

    -- Optimistic concurrency check. DETAIL carries the conflicting version in
    -- machine-readable form — the TypeScript adapter parses it back out to
    -- populate ConcurrencyError.actualVersion. Keep the two in sync.
    IF v_current_version != p_expected_version THEN
        RAISE EXCEPTION 'Stream version mismatch: expected %, actual %',
            p_expected_version, v_current_version
            USING ERRCODE = 'serialization_failure',
                  DETAIL = format('actual_version=%s', v_current_version);
    END IF;

    -- Insert all events with sequential versions, emitting one result row
    -- per insert (column references are table-qualified because the OUT
    -- parameters share their names)
    FOR v_event IN SELECT * FROM jsonb_array_elements(p_events)
    LOOP
        v_index := v_index + 1;
        INSERT INTO eventstore.events (
            event_id,
            event_type,
            event_version,
            stream_id,
            stream_version,
            actor_id,
            causation_id,
            correlation_id,
            data,
            metadata
        ) VALUES (
            -- Qualified so resolution doesn't ride on the search_path pin
            (v_event->>'event_id')::eventstore.ulid,
            v_event->>'event_type',
            (v_event->>'event_version')::INTEGER,
            p_stream_id,
            v_current_version + v_index,
            v_event->>'actor_id',
            v_event->>'causation_id',
            v_event->>'correlation_id',
            v_event->'data',
            COALESCE(v_event->'metadata', '{}'::jsonb)
        )
        RETURNING events.log_position, events.created_at
        INTO log_position, created_at;

        RETURN NEXT;
    END LOOP;

    -- Update stream head
    UPDATE eventstore.streams
    SET current_version = v_current_version + v_index,
        updated_at = now()
    WHERE stream_id = p_stream_id;
END;
$$ LANGUAGE plpgsql;

ALTER FUNCTION eventstore.append_stream(TEXT, INTEGER, JSONB)
    OWNER TO eventstore_owner;

-- SECURITY DEFINER: runs as owner, allowing insert even though caller lacks INSERT privilege
ALTER FUNCTION eventstore.append_stream(TEXT, INTEGER, JSONB)
    SECURITY DEFINER;

-- SECURITY DEFINER functions must pin search_path: without it, a caller's
-- search_path could resolve unqualified names (operators, casts) against
-- attacker-controlled schemas while running with owner privileges
ALTER FUNCTION eventstore.append_stream(TEXT, INTEGER, JSONB)
    SET search_path = eventstore, pg_catalog;

-- Revoke default PUBLIC execute permission, then grant only to eventstore_write
REVOKE EXECUTE ON FUNCTION eventstore.append_stream(TEXT, INTEGER, JSONB)
    FROM PUBLIC;

GRANT EXECUTE ON FUNCTION eventstore.append_stream(TEXT, INTEGER, JSONB)
    TO eventstore_write;

-- -----------------------------------------------------------------------------
-- 10. DDL protection (prevent DROP TABLE/SCHEMA on core tables)
-- Note: Function is in public schema so it survives DROP SCHEMA eventstore CASCADE
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_eventstore_drop()
RETURNS event_trigger AS $$
DECLARE
    obj RECORD;
BEGIN
    FOR obj IN SELECT * FROM pg_event_trigger_dropped_objects()
    LOOP
        -- Protect core tables
        IF obj.object_type = 'table'
           AND obj.schema_name = 'eventstore'
           AND obj.object_name IN ('events', 'streams')
        THEN
            RAISE EXCEPTION
                'Cannot drop protected table: %.%',
                obj.schema_name, obj.object_name
                USING HINT = 'This table is protected from deletion. Remove the event trigger first if you really need to drop it.';
        END IF;

        -- Protect the schema itself
        IF obj.object_type = 'schema'
           AND obj.object_name = 'eventstore'
        THEN
            RAISE EXCEPTION
                'Cannot drop protected schema: %',
                obj.object_name
                USING HINT = 'This schema is protected from deletion. Remove the event trigger first if you really need to drop it.';
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

DROP EVENT TRIGGER IF EXISTS trg_prevent_eventstore_drop;

CREATE EVENT TRIGGER trg_prevent_eventstore_drop
ON sql_drop
EXECUTE FUNCTION public.prevent_eventstore_drop();
