import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { subscribe, type Subscription } from '../data/eventstore.js';
import type { EventEnvelope } from '../types.js';

const ACTIVITY_WINDOW_SIZE = 24; // Number of buckets for sparkline
const BUCKET_DURATION_MS = 1000; // 1 second per bucket
const EVENT_BATCH_INTERVAL_MS = 100; // Batch events to reduce renders during bursts

// Stable empty array reference to avoid re-renders
const EMPTY_EVENTS: EventEnvelope[] = [];

export interface UseSubscriptionResult {
  events: EventEnvelope[];
  activityData: number[];
  eventsPerSecond: number;
  isSubscribed: boolean;
  error: Error | null;
}

export interface UseSubscriptionOptions {
  initialEvents?: EventEnvelope[];
  fromPosition?: number;
  enabled?: boolean;
}

export function useSubscription(
  options: UseSubscriptionOptions = {},
): UseSubscriptionResult {
  const { initialEvents = EMPTY_EVENTS, fromPosition, enabled = true } = options;

  const [newEvents, setNewEvents] = useState<EventEnvelope[]>([]);
  const [activityData, setActivityData] = useState<number[]>(
    () => new Array(ACTIVITY_WINDOW_SIZE).fill(0)
  );
  const [eventsPerSecond, setEventsPerSecond] = useState(0);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const subscriptionRef = useRef<Subscription | null>(null);
  const activityBucketsRef = useRef<number[]>(new Array(ACTIVITY_WINDOW_SIZE).fill(0));
  const bucketIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const pendingEventsRef = useRef<EventEnvelope[]>([]);
  const batchIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Combine initial events with new events from subscription
  const events = useMemo(() => {
    return [...initialEvents, ...newEvents];
  }, [initialEvents, newEvents]);

  // Use explicit fromPosition if provided, otherwise compute from initial events
  const startPosition = useMemo(() => {
    if (fromPosition !== undefined) return fromPosition;
    return initialEvents.reduce((max, e) => Math.max(max, e.log_position), 0);
  }, [fromPosition, initialEvents]);

  // Reset new events when initial events change (e.g., reconnection)
  useEffect(() => {
    setNewEvents([]);
  }, [initialEvents]);

  // Rotate activity buckets every second and sync counts
  useEffect(() => {
    if (!enabled) return;

    bucketIntervalRef.current = setInterval(() => {
      // Rotate buckets: shift left, add new empty bucket at end
      activityBucketsRef.current = [
        ...activityBucketsRef.current.slice(1),
        0,
      ];

      // Update state for rendering
      setActivityData([...activityBucketsRef.current]);

      // Calculate events per second (average of last few buckets)
      const recentBuckets = activityBucketsRef.current.slice(-3);
      const avg = recentBuckets.reduce((a, b) => a + b, 0) / recentBuckets.length;
      setEventsPerSecond(Math.round(avg * 10) / 10);
    }, BUCKET_DURATION_MS);

    return () => {
      if (bucketIntervalRef.current) {
        clearInterval(bucketIntervalRef.current);
      }
    };
  }, [enabled]);

  // Flush pending events to state on interval (batching for performance)
  useEffect(() => {
    if (!enabled) return;

    batchIntervalRef.current = setInterval(() => {
      if (pendingEventsRef.current.length > 0) {
        const batch = pendingEventsRef.current;
        pendingEventsRef.current = [];
        setNewEvents((prev) => [...prev, ...batch]);
      }
    }, EVENT_BATCH_INTERVAL_MS);

    return () => {
      if (batchIntervalRef.current) {
        clearInterval(batchIntervalRef.current);
      }
    };
  }, [enabled]);

  const handleEvent = useCallback((event: EventEnvelope) => {
    // Queue event for next batch flush (no render on each event)
    pendingEventsRef.current.push(event);

    // Increment current activity bucket (immediate, but no render)
    activityBucketsRef.current[ACTIVITY_WINDOW_SIZE - 1]++;
  }, []);

  const handleError = useCallback((err: Error) => {
    setError(err);
  }, []);

  // Subscribe to event store
  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    const initSubscription = async () => {
      try {
        const sub = await subscribe({
          fromPosition: startPosition,
          onEvent: (event) => {
            if (!cancelled) {
              handleEvent(event);
            }
          },
          onError: (err) => {
            if (!cancelled) {
              handleError(err);
            }
          },
        });

        if (cancelled) {
          await sub.unsubscribe();
          return;
        }

        subscriptionRef.current = sub;
        setIsSubscribed(true);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    };

    initSubscription();

    return () => {
      cancelled = true;
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
        subscriptionRef.current = null;
        setIsSubscribed(false);
      }
    };
  }, [enabled, startPosition, handleEvent, handleError]);

  return {
    events,
    activityData,
    eventsPerSecond,
    isSubscribed,
    error,
  };
}
