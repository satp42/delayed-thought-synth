// T064: Reflection detail view
// Full-screen view of a single reflection with:
// - Complete summary
// - All themes as chips
// - All questions as bulleted list
// - Original entry date
// - Processing timestamp
// - "Mark as Read" button
// - Back navigation to reflections list
// DM Serif Display heading, Inter body

import React, { useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useReflections } from '../../src/hooks/useReflections';
import { colors } from '../../src/constants/theme';
import {
  fontFamilies,
  fontSizes,
  lineHeights,
  textStyles,
} from '../../src/constants/typography';
import { formatDate, formatProcessingTime } from '../../src/utils/date';

/**
 * ReflectionDetailScreen displays a single reflection's full details.
 *
 * Route: /reflection/[id]
 *
 * Shows:
 * - Entry date heading
 * - Full summary text
 * - All theme chips
 * - All questions bulleted
 * - Processing timestamp
 * - Mark as Read button (navigates back)
 */
export default function ReflectionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { getById, markAsRead: hookMarkAsRead } = useReflections();

  // Load the reflection data via hook
  const reflection = useMemo(() => {
    if (!id) return null;
    try {
      return getById(id);
    } catch (error) {
      console.error('ReflectionDetailScreen: Failed to load reflection', error);
      return null;
    }
  }, [id, getById]);

  const themes: string[] = useMemo(() => {
    if (!reflection) return [];
    try {
      return JSON.parse(reflection.themes_json);
    } catch {
      return [];
    }
  }, [reflection?.themes_json]);

  const questions: string[] = useMemo(() => {
    if (!reflection) return [];
    try {
      return JSON.parse(reflection.questions_json);
    } catch {
      return [];
    }
  }, [reflection?.questions_json]);

  const handleMarkAsRead = useCallback(() => {
    if (!id) return;
    try {
      hookMarkAsRead(id);
    } catch (error) {
      console.error('ReflectionDetailScreen: Failed to mark as read', error);
    }
    router.back();
  }, [id, hookMarkAsRead, router]);

  const handleBack = useCallback(() => {
    router.back();
  }, [router]);

  if (!reflection) {
    return (
      <View style={styles.container}>
        <View style={styles.topBar}>
          <TouchableOpacity
            onPress={handleBack}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Reflection not found</Text>
        </View>
      </View>
    );
  }

  const entryDate = formatDate(reflection.entry_created_at);
  const processedTime = formatProcessingTime(reflection.processed_at);

  return (
    <View style={styles.container}>
      {/* Top bar with back button */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back to reflections"
          accessibilityHint="Returns to the reflections list"
        >
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Entry date heading */}
        <Text style={styles.dateHeading} accessibilityRole="header">
          Your entry from {entryDate}
        </Text>

        {/* Summary section */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Summary</Text>
          <Text style={styles.summaryText}>{reflection.summary}</Text>
        </View>

        {/* Themes section */}
        {themes.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel} accessibilityRole="header">Themes</Text>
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
          </View>
        )}

        {/* Questions section */}
        {questions.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel} accessibilityRole="header">Questions to Explore</Text>
            <View
              accessibilityRole="text"
              accessibilityLabel={`Questions: ${questions.join('. ')}`}
            >
              {questions.map((question, index) => (
                <View key={`q-${index}`} style={styles.questionRow} accessible={false}>
                  <Text style={styles.bulletPoint}>{'\u2022'}</Text>
                  <Text style={styles.questionText}>{question}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Processing timestamp */}
        <Text style={styles.processedAt}>{processedTime}</Text>

        {/* Mark as Read button */}
        {!reflection.is_read && (
          <TouchableOpacity
            style={styles.markAsReadButton}
            onPress={handleMarkAsRead}
            accessibilityRole="button"
            accessibilityLabel="Mark this reflection as read"
            accessibilityHint="Dismisses the reflection and returns to the list"
          >
            <Text style={styles.markAsReadText}>Mark as Read</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  topBar: {
    paddingTop: 56,
    paddingHorizontal: 16,
    paddingBottom: 8,
    backgroundColor: colors.cream,
  },
  backButton: {
    paddingVertical: 8,
    paddingHorizontal: 4,
    minHeight: 44, // Minimum touch target per NFR-012
    minWidth: 44, // Minimum touch target per NFR-012
    justifyContent: 'center',
  },
  backText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: fontSizes.base,
    color: colors.sageGreen,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  dateHeading: {
    fontFamily: fontFamilies.heading,
    fontSize: fontSizes.xxl,
    lineHeight: fontSizes.xxl * lineHeights.tight,
    color: colors.darkCharcoal,
    marginBottom: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: fontSizes.sm,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  summaryText: {
    ...textStyles.body,
    color: colors.darkCharcoal,
  },
  themesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  themeChip: {
    backgroundColor: colors.sageGreen,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  themeText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: fontSizes.sm,
    color: colors.darkCharcoal,
  },
  questionRow: {
    flexDirection: 'row',
    marginBottom: 10,
    paddingRight: 8,
  },
  bulletPoint: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.base,
    color: colors.darkCharcoal,
    marginRight: 10,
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
  processedAt: {
    ...textStyles.caption,
    color: colors.textSecondary,
    marginBottom: 24,
  },
  markAsReadButton: {
    backgroundColor: colors.warmPink,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
    alignSelf: 'center',
    minHeight: 44,
    minWidth: 160,
    justifyContent: 'center',
    alignItems: 'center',
  },
  markAsReadText: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: fontSizes.base,
    color: colors.darkCharcoal,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    ...textStyles.body,
    color: colors.textSecondary,
  },
});
