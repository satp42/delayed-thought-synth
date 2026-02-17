// T061: ReflectionCard component
// Displays a single reflection with:
// - Header with entry date (DM Serif Display)
// - Summary text (Inter body)
// - Theme tags as chips (sageGreen background, darkCharcoal text)
// - Questions as bulleted list (Inter italic)
// - "Processed at [time]" footer (Inter caption)
// - Dismiss/mark-as-read button
// - warmGray card background with subtle shadow

import React, { useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  type ViewStyle,
} from 'react-native';
import { colors } from '../constants/theme';
import { fontFamilies, fontSizes, lineHeights, textStyles } from '../constants/typography';
import { formatDate, formatProcessingTime } from '../utils/date';
import type { ReflectionWithEntryDate } from '../repositories/ReflectionRepository';

interface ReflectionCardProps {
  /** The reflection data with entry date */
  reflection: ReflectionWithEntryDate;
  /** Callback when dismiss/mark-as-read is pressed */
  onMarkAsRead: (id: string) => void;
  /** Optional callback when the card is pressed (for navigation to detail) */
  onPress?: (id: string) => void;
  /** Optional additional container style */
  style?: ViewStyle;
}

/**
 * ReflectionCard renders a single morning reflection.
 *
 * Layout:
 * - Header: "Your entry from [date] has been processed"
 * - Summary paragraph
 * - Theme chips row
 * - Questions bulleted list
 * - Footer: "Processed at [time]"
 * - Dismiss button
 */
export const ReflectionCard: React.FC<ReflectionCardProps> = ({
  reflection,
  onMarkAsRead,
  onPress,
  style,
}) => {
  const themes: string[] = useMemo(() => {
    try {
      return JSON.parse(reflection.themes_json);
    } catch {
      return [];
    }
  }, [reflection.themes_json]);

  const questions: string[] = useMemo(() => {
    try {
      return JSON.parse(reflection.questions_json);
    } catch {
      return [];
    }
  }, [reflection.questions_json]);

  const entryDate = formatDate(reflection.entry_created_at);
  const processedTime = formatProcessingTime(reflection.processed_at);

  const handlePress = useCallback(() => {
    onPress?.(reflection.id);
  }, [onPress, reflection.id]);

  const handleDismiss = useCallback(() => {
    onMarkAsRead(reflection.id);
  }, [onMarkAsRead, reflection.id]);

  const cardContent = (
    <View
      style={[styles.card, style]}
      accessibilityRole="summary"
      accessibilityLabel={`Reflection from ${entryDate}. ${reflection.summary}`}
    >
      {/* Header */}
      <Text style={styles.header} accessibilityRole="header">
        Your entry from {entryDate}
      </Text>

      {/* Summary */}
      <Text style={styles.summary}>{reflection.summary}</Text>

      {/* Theme chips */}
      {themes.length > 0 && (
        <View
          style={styles.themesContainer}
          accessibilityRole="text"
          accessibilityLabel={`Themes: ${themes.join(', ')}`}
        >
          {themes.map((theme, index) => (
            <View key={`${theme}-${index}`} style={styles.themeChip} accessible={false}>
              <Text style={styles.themeText}>{theme}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Questions */}
      {questions.length > 0 && (
        <View
          style={styles.questionsContainer}
          accessibilityRole="text"
          accessibilityLabel={`Questions to explore: ${questions.join('. ')}`}
        >
          {questions.map((question, index) => (
            <View key={`q-${index}`} style={styles.questionRow} accessible={false}>
              <Text style={styles.bulletPoint}>{'\u2022'}</Text>
              <Text style={styles.questionText}>{question}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Footer: processing timestamp */}
      <Text style={styles.footer} accessibilityLabel={processedTime}>{processedTime}</Text>

      {/* Dismiss / Mark as Read button */}
      <TouchableOpacity
        style={styles.dismissButton}
        onPress={handleDismiss}
        accessibilityRole="button"
        accessibilityLabel="Mark reflection as read"
        accessibilityHint="Dismisses this reflection and moves it to history"
      >
        <Text style={styles.dismissButtonText}>Mark as Read</Text>
      </TouchableOpacity>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`Reflection from ${entryDate}`}
      >
        {cardContent}
      </TouchableOpacity>
    );
  }

  return cardContent;
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.warmGray,
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    marginVertical: 8,
    // Subtle shadow
    shadowColor: colors.darkCharcoal,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  header: {
    fontFamily: fontFamilies.heading,
    fontSize: fontSizes.lg,
    lineHeight: fontSizes.lg * lineHeights.tight,
    color: colors.darkCharcoal,
    marginBottom: 12,
  },
  summary: {
    ...textStyles.body,
    color: colors.darkCharcoal,
    marginBottom: 16,
  },
  themesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
    gap: 8,
  },
  themeChip: {
    backgroundColor: colors.sageGreen,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  themeText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: fontSizes.sm,
    color: colors.darkCharcoal,
  },
  questionsContainer: {
    marginBottom: 16,
  },
  questionRow: {
    flexDirection: 'row',
    marginBottom: 8,
    paddingRight: 8,
  },
  bulletPoint: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.base,
    color: colors.darkCharcoal,
    marginRight: 8,
    lineHeight: fontSizes.base * lineHeights.relaxed,
  },
  questionText: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.base,
    fontStyle: 'italic',
    color: colors.darkCharcoal,
    flex: 1,
    lineHeight: fontSizes.base * lineHeights.relaxed,
  },
  footer: {
    ...textStyles.caption,
    color: colors.textSecondary,
    marginBottom: 16,
  },
  dismissButton: {
    backgroundColor: colors.warmPink,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    alignSelf: 'flex-start',
    minHeight: 44, // Minimum touch target per NFR-012
    minWidth: 44, // Minimum touch target per NFR-012
    justifyContent: 'center',
    alignItems: 'center',
  },
  dismissButtonText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: fontSizes.base,
    color: colors.darkCharcoal,
  },
});
