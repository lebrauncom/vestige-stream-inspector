import React, { useState, useEffect } from 'react';
import { Box, Text } from 'ink';
import { theme } from '../theme.js';

interface StreamAnimationProps {
  width?: number;
}

export function StreamAnimation({ width = 24 }: StreamAnimationProps) {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setFrame((f) => f + 1);
    }, 150);
    return () => clearInterval(interval);
  }, []);

  // 3-row wave animation
  const rows = [0, 1, 2];
  const chars = ['·', '∘', '○', '◦', '·'];
  const waveColors = [theme.animation.wave1, theme.animation.wave2, theme.animation.wave3];

  return (
    <Box flexDirection="column">
      {rows.map((row) => (
        <Text key={row}>
          {Array.from({ length: width }, (_, col) => {
            // Create wave pattern - each column has different phase
            const wave = Math.sin((col * 0.5) + (frame * 0.3));
            const activeRow = Math.round((wave + 1) * 1); // 0, 1, or 2

            if (activeRow === row) {
              const charIndex = (col + frame) % chars.length;
              const colorIndex = (col + frame) % waveColors.length;
              return <Text key={col} color={waveColors[colorIndex]}>{chars[charIndex]}</Text>;
            }
            return <Text key={col}> </Text>;
          })}
        </Text>
      ))}
    </Box>
  );
}
