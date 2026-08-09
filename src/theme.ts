// =============================================================================
// Layer 1: Palette (raw colors)
// =============================================================================
const palette = {
  // Violet family
  violet400: '#A78BFA',
  violet500: '#8B5CF6',
  violet600: '#7C3AED',

  // Blue family
  blue500: '#3B82F6',
  cyan300: '#67E8F9',

  // Green family
  emerald300: '#6EE7B7',
  emerald500: '#10B981',

  // Warm family
  amber500: '#F59E0B',
  rose300: '#FDA4AF',
  red500: '#EF4444',

  // Slate family (neutrals)
  slate50: '#F8FAFC',
  slate400: '#94A3B8',
  slate500: '#64748B',
  slate700: '#334155',
} as const;

// =============================================================================
// Layer 2: Semantic Tokens (meaning)
// =============================================================================
const tokens = {
  // Brand
  primary: palette.violet600,
  accent1: palette.cyan300,
  accent2: palette.emerald300,
  accent3: palette.violet400,

  // Status
  success: palette.emerald500,
  warning: palette.amber500,
  error: palette.red500,
  info: palette.blue500,

  // Text hierarchy
  text: palette.slate50,
  textMuted: palette.slate400,
  textDim: palette.slate500,

  // Structural
  border: palette.slate700,
  separator: palette.slate700,

  // Event semantics
  eventCreate: palette.emerald500,
  eventUpdate: palette.blue500,
  eventDelete: palette.red500,
  eventSystem: palette.violet500,

  // Animation
  wave1: palette.cyan300,
  wave2: palette.emerald300,
  wave3: palette.violet400,
} as const;

// =============================================================================
// Layer 3: Component Roles (usage)
// =============================================================================
export const theme = {
  // Header
  header: {
    border: tokens.primary,
    title: tokens.accent1,
    mascot: tokens.accent1,
    version: tokens.accent3,
    separator: tokens.separator,
    statValue: tokens.accent2,
    statLabel: tokens.textDim,
    latency: tokens.textMuted,
  },

  // Connection status
  connection: {
    healthy: tokens.success,
    unhealthy: tokens.warning,
  },

  // Activity chart
  activity: {
    bars: tokens.accent2,
    label: tokens.textDim,
  },

  // Command palette
  command: {
    border: tokens.textDim,
    prompt: tokens.textDim,
    inputText: tokens.textMuted,
    cursor: tokens.text,
    placeholder: tokens.textDim,
    selected: tokens.primary,
    unselected: tokens.text,
    description: tokens.textDim,
  },

  // Inspector
  inspector: {
    streamLabel: tokens.primary,
    streamId: tokens.info,
    navActive: tokens.primary,
    navInactive: tokens.border,
    helpText: tokens.textDim,
  },

  // Domino (stream visualization)
  domino: {
    unselected: tokens.border,
  },

  // Event detail panel
  event: {
    divider: tokens.border,
    label: tokens.textDim,
    value: tokens.text,
    streamId: tokens.info,
    version: tokens.primary,
    position: tokens.textMuted,
    actorId: tokens.warning,
    causationId: tokens.textMuted,
    correlationId: tokens.primary,
    payloadTitle: tokens.text,
    timestamp: tokens.textMuted,
    timestampLabel: tokens.textDim,
  },

  // JSON syntax highlighting
  json: {
    null: tokens.textDim,
    boolean: tokens.warning,
    number: tokens.info,
    string: tokens.success,
    key: tokens.primary,
    bracket: tokens.textDim,
  },

  // Event type colors (semantic)
  eventType: {
    create: tokens.eventCreate,
    update: tokens.eventUpdate,
    delete: tokens.eventDelete,
    system: tokens.eventSystem,
  },

  // Animation accents
  animation: {
    wave1: tokens.wave1,
    wave2: tokens.wave2,
    wave3: tokens.wave3,
  },

  // General/fallback
  general: {
    text: tokens.text,
    textMuted: tokens.textMuted,
    textDim: tokens.textDim,
    border: tokens.border,
    error: tokens.warning,
  },

  // Streams screen
  streams: {
    title: tokens.text,
    headerLabel: tokens.textDim,
    headerActive: tokens.primary,
    rowSelected: tokens.primary,
    rowNormal: tokens.text,
    streamId: tokens.info,
    eventCount: tokens.accent2,
    timestamp: tokens.textMuted,
    status: tokens.success,
    statusWarning: tokens.warning,
    helpText: tokens.textDim,
  },
} as const;

// =============================================================================
// Helpers
// =============================================================================
export function getEventColor(_eventType: string): string {
  return theme.eventType.system;
}
