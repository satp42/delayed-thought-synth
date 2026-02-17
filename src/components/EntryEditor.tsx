// T039: EntryEditor component
// Distraction-free journal editor with:
// - Multiline TextInput with Inter font (FR-001)
// - Today's date/time header in DM Serif Display (FR-003)
// - Live word/char count display (FR-002)
// - SaveStateIndicator integration (FR-004)
// - Keyboard-avoiding behavior and scroll support
// - Cursor position restoration via selection prop (FR-005)

import React, { useRef, useCallback, useState } from 'react';
import {
  View,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  type NativeSyntheticEvent,
  type TextInputSelectionChangeEventData,
} from 'react-native';
import { useJournalEntry } from '../hooks/useJournalEntry';
import { SaveStateIndicator } from './SaveStateIndicator';
import { colors } from '../constants/theme';
import { fontFamilies, fontSizes, lineHeights, textStyles } from '../constants/typography';
import { formatDate } from '../utils/date';
import { useEditorStore } from '../stores/editorStore';

/**
 * Full-screen journal entry editor.
 *
 * Renders a distraction-free writing surface with:
 * - Date/time header
 * - Multiline text input
 * - Word/character count
 * - Save state indicator
 * - Keyboard avoidance and scrolling
 *
 * No AI features or indicators are visible (FR-001).
 */
export const EntryEditor: React.FC = () => {
  const { text, setText, wordCount, charCount, saveStatus, entryId } = useJournalEntry();
  const cursorPosition = useEditorStore((state) => state.cursorPosition);
  const inputRef = useRef<TextInput>(null);
  // Track whether the initial cursor position has been applied.
  // After the first render, stop controlling the selection prop to prevent cursor jumping.
  const [initialSelectionApplied, setInitialSelectionApplied] = useState(false);

  const handleSelectionChange = useCallback(
    (event: NativeSyntheticEvent<TextInputSelectionChangeEventData>) => {
      // After the first selection change, mark initial selection as applied
      // so we stop controlling the selection prop (prevents cursor jumping)
      if (!initialSelectionApplied) {
        setInitialSelectionApplied(true);
      }
      // Track cursor position for restoration on next mount
      const { start } = event.nativeEvent.selection;
      useEditorStore.setState({ cursorPosition: start });
    },
    [initialSelectionApplied]
  );

  const todayDisplay = formatDate(new Date().toISOString());

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Date header (FR-003) */}
        <Text
          style={styles.dateHeader}
          accessibilityRole="header"
          accessibilityLabel={`Journal entry for ${todayDisplay}`}
        >
          {todayDisplay}
        </Text>

        {/* Editor area */}
        <TextInput
          ref={inputRef}
          style={styles.textInput}
          value={text}
          onChangeText={setText}
          onSelectionChange={handleSelectionChange}
          selection={
            !initialSelectionApplied && cursorPosition !== undefined
              ? { start: cursorPosition, end: cursorPosition }
              : undefined
          }
          placeholder="Start writing..."
          placeholderTextColor={colors.textSecondary}
          multiline
          textAlignVertical="top"
          autoCorrect
          autoCapitalize="sentences"
          scrollEnabled={false}
          accessibilityLabel="Journal entry text"
          accessibilityHint="Write your journal entry here"
        />
      </ScrollView>

      {/* Footer: word/char count + save indicator */}
      <View style={styles.footer} accessibilityRole="toolbar">
        <View
          style={styles.countsContainer}
          accessibilityLabel={`${wordCount} ${wordCount === 1 ? 'word' : 'words'}, ${charCount} ${charCount === 1 ? 'character' : 'characters'}`}
          accessibilityRole="text"
        >
          <Text style={styles.countText} aria-hidden>
            {wordCount} {wordCount === 1 ? 'word' : 'words'}
          </Text>
          <Text style={styles.countDivider} aria-hidden>|</Text>
          <Text style={styles.countText} aria-hidden>
            {charCount} {charCount === 1 ? 'character' : 'characters'}
          </Text>
        </View>
        <SaveStateIndicator />
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    flexGrow: 1,
  },
  dateHeader: {
    fontFamily: fontFamilies.heading,
    fontSize: fontSizes.xl,
    color: colors.darkCharcoal,
    marginBottom: 16,
    lineHeight: fontSizes.xl * lineHeights.tight,
  },
  textInput: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.base,
    lineHeight: fontSizes.base * lineHeights.relaxed,
    color: colors.darkCharcoal,
    flex: 1,
    minHeight: 200,
    textAlignVertical: 'top',
    padding: 0,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.cream,
  },
  countsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countText: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
  },
  countDivider: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    marginHorizontal: 8,
  },
});
