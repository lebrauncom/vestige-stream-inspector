import React, { useState, useEffect, useRef } from 'react';
import { Box, Text, useInput } from 'ink';
import { theme } from '../theme.js';
import { ListRow, ListColumn } from './List.js';
import type { SlashCommand } from '../types.js';

interface CommandInputProps {
  onSubmit: (command: string) => void;
  placeholder?: string;
  commands?: SlashCommand[];
  borderWidth?: number;
}

export function CommandInput({ onSubmit, placeholder = '', commands = [], borderWidth = 80 }: CommandInputProps) {
  const [input, setInput] = useState('');
  const [cursorVisible, setCursorVisible] = useState(true);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Filter commands based on input
  const showSuggestions = input.startsWith('/') && !input.includes(' ');
  const filteredCommands = showSuggestions
    ? commands.filter((cmd) => cmd.name.toLowerCase().startsWith(input.toLowerCase()))
    : [];

  // Check if we should show a placeholder for the current command
  const inputParts = input.trim().split(' ');
  const currentCmdName = inputParts[0];
  const currentCmd = commands.find((c) => c.name === currentCmdName);
  const hasTypedArg = inputParts.length > 1 && inputParts[1].length > 0;
  const showArgPlaceholder = currentCmd?.argPlaceholder && input.endsWith(' ') && !hasTypedArg;

  // Calculate column widths for alignment
  const commandWidth = filteredCommands.length > 0
    ? Math.max(...filteredCommands.map((cmd) => cmd.name.length)) + 1
    : 0;
  const argWidth = filteredCommands.length > 0
    ? Math.max(...filteredCommands.map((cmd) => cmd.argPlaceholder?.length ?? 0)) + 1
    : 0;

  // Use refs to access current values in useInput callback (ink may cache the callback)
  const inputRef = useRef(input);
  const selectedIndexRef = useRef(selectedIndex);
  const filteredCommandsRef = useRef(filteredCommands);
  const showSuggestionsRef = useRef(showSuggestions);
  inputRef.current = input;
  selectedIndexRef.current = selectedIndex;
  filteredCommandsRef.current = filteredCommands;
  showSuggestionsRef.current = showSuggestions;

  // Reset selection when filtered list changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [input]);

  // Blink cursor
  useEffect(() => {
    const interval = setInterval(() => {
      setCursorVisible((v) => !v);
    }, 530);
    return () => clearInterval(interval);
  }, []);

  useInput((char, key) => {
    const currentInput = inputRef.current;
    const currentFilteredCommands = filteredCommandsRef.current;
    const currentSelectedIndex = selectedIndexRef.current;
    const currentShowSuggestions = showSuggestionsRef.current;

    // Navigate suggestions with arrow keys
    if (currentShowSuggestions && currentFilteredCommands.length > 0) {
      if (key.downArrow) {
        setSelectedIndex((prev) => Math.min(prev + 1, currentFilteredCommands.length - 1));
        return;
      }
      if (key.upArrow) {
        setSelectedIndex((prev) => Math.max(prev - 1, 0));
        return;
      }
      if (key.tab) {
        // Auto-complete with selected command
        setInput(currentFilteredCommands[currentSelectedIndex].name + ' ');
        return;
      }
    }

    if (key.return) {
      // If showing suggestions and input is just "/" or partial command, select the highlighted command
      if (currentShowSuggestions && currentFilteredCommands.length > 0 && !currentInput.includes(' ')) {
        const selectedCmd = currentFilteredCommands[currentSelectedIndex];
        if (selectedCmd.requiresArg) {
          // Command needs an argument, auto-complete and let user continue typing
          setInput(selectedCmd.name + ' ');
        } else {
          // Command can be executed immediately
          onSubmit(selectedCmd.name);
          setInput('');
        }
        return;
      }
      if (currentInput.trim()) {
        // Check if this is a command that requires an argument but doesn't have one
        const parts = currentInput.trim().split(' ');
        const cmd = commands.find((c) => c.name === parts[0]);
        if (cmd?.requiresArg && (parts.length < 2 || parts[1].length === 0)) {
          // Command needs an argument, wait for it
          return;
        }
        onSubmit(currentInput.trim());
        setInput('');
      }
      return;
    }

    if (key.backspace || key.delete) {
      setInput((prev) => prev.slice(0, -1));
      return;
    }

    // Only add printable characters
    // Let 'q' pass through when input is empty (for quit)
    if (char && !key.ctrl && !key.meta) {
      if (char === 'q' && currentInput === '') {
        return;
      }
      setInput((prev) => prev + char);
    }
  });

  const cursor = cursorVisible ? '█' : ' ';

  return (
    <Box flexDirection="column">
      <Text color={theme.command.border}>{'─'.repeat(borderWidth)}</Text>
      <Box flexWrap="wrap">
        <Text color={theme.command.prompt}>{'> '}</Text>
        {input ? (
          <Text wrap="wrap">
            <Text color={theme.command.inputText}>{input.trimEnd()}</Text>
            {showArgPlaceholder ? (
              <>
                <Text> </Text>
                {cursorVisible ? (
                  <Text color={theme.command.cursor}>█</Text>
                ) : (
                  <Text color={theme.command.placeholder}>{currentCmd?.argPlaceholder?.[0]}</Text>
                )}
                <Text color={theme.command.placeholder}>{currentCmd?.argPlaceholder?.slice(1)}</Text>
              </>
            ) : (
              <Text color={theme.command.cursor}>{cursor}</Text>
            )}
          </Text>
        ) : (
          <>
            <Text color={theme.command.cursor}>{cursor}</Text>
            <Text color={theme.command.placeholder}>{placeholder}</Text>
          </>
        )}
      </Box>
      <Text color={theme.command.border}>{'─'.repeat(borderWidth)}</Text>

      {/* Slash command suggestions */}
      {showSuggestions && filteredCommands.length > 0 && (
        <Box flexDirection="column">
          {filteredCommands.map((cmd, index) => {
            const isSelected = index === selectedIndex;
            return (
              <ListRow key={cmd.name} selected={isSelected}>
                <ListColumn width={commandWidth}>
                  <Text color={isSelected ? theme.command.selected : theme.command.unselected} bold={isSelected}>
                    {cmd.name}
                  </Text>
                </ListColumn>
                <ListColumn width={argWidth}>
                  <Text color={theme.command.description}>
                    {cmd.argPlaceholder ?? ''}
                  </Text>
                </ListColumn>
                <ListColumn>
                  <Text color={theme.command.description}>{cmd.description}</Text>
                </ListColumn>
              </ListRow>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
