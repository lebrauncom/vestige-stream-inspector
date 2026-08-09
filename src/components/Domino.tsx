import React from 'react';
import { Text } from 'ink';
import { theme, getEventColor } from '../theme.js';

interface DominoProps {
  eventType: string;
  isSelected: boolean;
}

export function Domino({ eventType, isSelected }: DominoProps) {
  const eventColor = getEventColor(eventType);

  if (isSelected) {
    // Selected: solid filled block with event color
    return <Text color={eventColor} bold>█</Text>;
  }

  // Unselected: dim outline block
  return <Text color={theme.domino.unselected}>░</Text>;
}
