import React from 'react';
import { Box, Text } from 'ink';
import { theme } from '../theme.js';

interface ActivityChartProps {
  data: number[];
  inline?: boolean;
}

const BARS = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];

export function ActivityChart({ data, inline = true }: ActivityChartProps) {
  const max = Math.max(...data, 1);

  const bars = data.map((value) => {
    const normalized = value / max;
    const barIndex = Math.floor(normalized * (BARS.length - 1));
    return BARS[barIndex];
  });

  // Inline mode: just the bars (for use in header)
  if (inline) {
    return <Text color={theme.activity.bars}>{bars.join('')}</Text>;
  }

  // Full mode: bars with time labels
  return (
    <Box flexDirection="column">
      <Box>
        <Text color={theme.activity.bars}>{bars.join('')}</Text>
      </Box>
      <Box justifyContent="space-between" width={bars.length}>
        <Text color={theme.activity.label}>╰─ 24s</Text>
        <Text color={theme.activity.label}>now ─╯</Text>
      </Box>
    </Box>
  );
}
