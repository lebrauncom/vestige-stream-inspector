# Stream Inspector

Interactive CLI tool for inspecting event streams.

## Quick Start

```bash
npm install
npm run dev
```

## Controls

| Key | Action |
|-----|--------|
| `↑` / `k` | Navigate up |
| `↓` / `j` | Navigate down |
| `Enter` / `Space` | Expand/collapse event details |
| `g` | Jump to first event |
| `G` | Jump to last event |
| `q` | Quit |

## Features

- Sequential event blocks with syntax-highlighted JSON data
- Keyboard navigation through the stream
- Expand events to see full metadata (actor, causation, correlation IDs)
- Color-coded event types (create/update/delete/system)
- Scrolling viewport for large streams
