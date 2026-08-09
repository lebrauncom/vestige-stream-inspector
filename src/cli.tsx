#!/usr/bin/env node
import 'dotenv/config';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { render, Box, Text, useInput } from 'ink';
import { Launcher } from './components/Launcher.js';
import { StreamsScreen } from './components/StreamsScreen.js';
import { StreamDetailScreen } from './components/StreamDetailScreen.js';
import { EventScreen } from './components/EventScreen.js';
import { TypeBrowserScreen } from './components/TypeBrowserScreen.js';
import { TypeDetailScreen } from './components/TypeDetailScreen.js';
import { PayloadScreen } from './components/PayloadScreen.js';
import {
  testConnection,
  fetchEventCount,
  fetchStreamCount,
  fetchMaxLogPosition,
  fetchStreamEvents,
  fetchEventsByType,
  disconnect,
} from './data/eventstore.js';
import { useSubscription } from './hooks/useSubscription.js';
import type { EventEnvelope } from './types.js';

type Screen =
  | { type: 'launcher' }
  | { type: 'streams' }
  | { type: 'types' }
  | { type: 'type-detail'; eventType: string; events: EventEnvelope[] }
  | { type: 'type-event'; eventType: string; events: EventEnvelope[]; event: EventEnvelope }
  | { type: 'stream-detail'; streamId: string; events: EventEnvelope[] }
  | { type: 'event'; streamId: string; events: EventEnvelope[]; eventIndex: number };

type ConnectionState =
  | { status: 'connecting' }
  | { status: 'error'; error: string }
  | { status: 'connected'; maxLogPosition: number };

const COUNTS_REFRESH_INTERVAL_MS = 100;

function App() {
  const [connectionState, setConnectionState] = useState<ConnectionState>({ status: 'connecting' });
  const [counts, setCounts] = useState({ events: 0, streams: 0 });
  const [screen, setScreen] = useState<Screen>({ type: 'launcher' });

  // Connect and fetch initial data on mount
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      const connectionResult = await testConnection();
      if (cancelled) return;

      if (!connectionResult.ok) {
        setConnectionState({ status: 'error', error: connectionResult.error ?? 'Connection failed' });
        return;
      }

      // Fetch counts and max position
      const [events, streams, maxLogPosition] = await Promise.all([
        fetchEventCount(),
        fetchStreamCount(),
        fetchMaxLogPosition(),
      ]);
      if (cancelled) return;

      setCounts({ events, streams });
      setConnectionState({ status: 'connected', maxLogPosition });
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  // Periodically refresh counts from database
  const isConnected = connectionState.status === 'connected';
  useEffect(() => {
    if (!isConnected) return;

    const refresh = async () => {
      const [events, streams] = await Promise.all([
        fetchEventCount(),
        fetchStreamCount(),
      ]);
      setCounts({ events, streams });
    };

    const interval = setInterval(refresh, COUNTS_REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isConnected]);

  // Handle cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, []);

  const maxLogPosition = connectionState.status === 'connected' ? connectionState.maxLogPosition : 0;

  // Memoize subscription options to prevent unnecessary re-subscriptions
  const subscriptionOptions = useMemo(() => ({
    fromPosition: maxLogPosition,
    enabled: isConnected,
  }), [maxLogPosition, isConnected]);

  // Subscribe to real-time events for activity tracking
  const {
    activityData,
    eventsPerSecond,
    isSubscribed,
  } = useSubscription(subscriptionOptions);

  return (
    <Inspector
      totalEvents={counts.events}
      totalStreams={counts.streams}
      screen={screen}
      setScreen={setScreen}
      connectionState={connectionState}
      activityData={activityData}
      eventsPerSecond={eventsPerSecond}
      isSubscribed={isSubscribed}
    />
  );
}

interface InspectorProps {
  totalEvents: number;
  totalStreams: number;
  screen: Screen;
  setScreen: (screen: Screen) => void;
  connectionState: ConnectionState;
  activityData: number[];
  eventsPerSecond: number;
  isSubscribed: boolean;
}

function Inspector({
  totalEvents,
  totalStreams,
  screen,
  setScreen,
  connectionState,
  activityData,
  eventsPerSecond,
  isSubscribed,
}: InspectorProps) {
  const handleOpenStreams = () => {
    setScreen({ type: 'streams' });
  };

  const handleOpenTypes = () => {
    setScreen({ type: 'types' });
  };

  const handleSelectType = async (eventType: string) => {
    const events = await fetchEventsByType(eventType);
    setScreen({ type: 'type-detail', eventType, events });
  };

  const handleSelectVersion = (eventType: string, events: EventEnvelope[], event: EventEnvelope) => {
    setScreen({ type: 'type-event', eventType, events, event });
  };

  const handleBackToTypes = () => {
    setScreen({ type: 'types' });
  };

  const handleBackToTypeDetail = (eventType: string, events: EventEnvelope[]) => {
    setScreen({ type: 'type-detail', eventType, events });
  };

  const handleSelectStream = async (streamId: string) => {
    // Fetch events for this stream on-demand
    const events = await fetchStreamEvents(streamId);
    setScreen({ type: 'stream-detail', streamId, events });
  };

  const handleBackToLauncher = () => {
    setScreen({ type: 'launcher' });
  };

  const handleBackToStreams = () => {
    setScreen({ type: 'streams' });
  };

  const handleSelectEvent = (streamId: string, events: EventEnvelope[], eventIndex: number) => {
    setScreen({ type: 'event', streamId, events, eventIndex });
  };

  const handleBackToStreamDetail = (streamId: string, events: EventEnvelope[]) => {
    setScreen({ type: 'stream-detail', streamId, events });
  };

  if (screen.type === 'streams') {
    return (
      <StreamsScreen
        onSelectStream={handleSelectStream}
        onClose={handleBackToLauncher}
      />
    );
  }

  if (screen.type === 'types') {
    return (
      <TypeBrowserScreen
        onSelectType={handleSelectType}
        onClose={handleBackToLauncher}
      />
    );
  }

  if (screen.type === 'type-detail') {
    return (
      <TypeDetailScreen
        eventType={screen.eventType}
        events={screen.events}
        onSelectVersion={(event) => handleSelectVersion(screen.eventType, screen.events, event)}
        onClose={handleBackToTypes}
      />
    );
  }

  if (screen.type === 'type-event') {
    return (
      <PayloadScreen
        eventType={screen.eventType}
        version={screen.event.event_version}
        payload={screen.event.data}
        onClose={() => handleBackToTypeDetail(screen.eventType, screen.events)}
      />
    );
  }

  if (screen.type === 'stream-detail') {
    return (
      <StreamDetailScreen
        streamId={screen.streamId}
        events={screen.events}
        onClose={handleBackToStreams}
        onSelectEvent={(eventIndex) => handleSelectEvent(screen.streamId, screen.events, eventIndex)}
      />
    );
  }

  if (screen.type === 'event') {
    return (
      <EventScreen
        streamId={screen.streamId}
        events={screen.events}
        initialIndex={screen.eventIndex}
        onClose={() => handleBackToStreamDetail(screen.streamId, screen.events)}
      />
    );
  }

  const connectionStatus = {
    status: isSubscribed ? 'connected' : connectionState.status,
    latencyMs: 0, // TODO: measure actual query latency
    error: connectionState.status === 'error' ? connectionState.error : undefined,
  };

  return (
    <Launcher
      totalEvents={totalEvents}
      totalStreams={totalStreams}
      connectionStatus={connectionStatus}
      activityData={activityData}
      eventsPerSecond={eventsPerSecond}
      onOpenStreams={handleOpenStreams}
      onOpenTypes={handleOpenTypes}
    />
  );
}

// Clear screen for clean start
console.clear();

render(<App />);
