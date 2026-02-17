// T063: Reflections tab screen (US2)
// FlatList of unread ReflectionCards with:
// - StatusIndicator at top
// - Empty state when all read
// - Pull-to-refresh via useReflections.refresh()
// - Cream background
// Replaces the Phase 3 placeholder.

import React, { useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useReflections } from '../../src/hooks/useReflections';
import { ReflectionCard } from '../../src/components/ReflectionCard';
import { StatusIndicator } from '../../src/components/StatusIndicator';
import { colors } from '../../src/constants/theme';
import { fontFamilies, fontSizes, lineHeights, textStyles } from '../../src/constants/typography';
import type { ReflectionWithEntryDate } from '../../src/repositories/ReflectionRepository';

/**
 * ReflectionsScreen displays unread morning reflections.
 *
 * Layout:
 * - StatusIndicator banner at top (FR-049)
 * - FlatList of ReflectionCards
 * - Empty state when all reflections have been read
 * - Pull-to-refresh support
 */
export default function ReflectionsScreen() {
  const { reflections, unreadCount, markAsRead, refresh, isLoading } =
    useReflections();
  const router = useRouter();

  const handleCardPress = useCallback(
    (id: string) => {
      router.push(`/reflection/${id}`);
    },
    [router]
  );

  const renderItem = useCallback(
    ({ item }: { item: ReflectionWithEntryDate }) => (
      <ReflectionCard
        reflection={item}
        onMarkAsRead={markAsRead}
        onPress={handleCardPress}
      />
    ),
    [markAsRead, handleCardPress]
  );

  const keyExtractor = useCallback(
    (item: ReflectionWithEntryDate) => item.id,
    []
  );

  const renderHeader = useCallback(() => <StatusIndicator />, []);

  const renderEmpty = useCallback(
    () => (
      <View style={styles.emptyContainer} accessibilityRole="text">
        <Text style={styles.emptyHeading} accessibilityRole="header">All caught up</Text>
        <Text style={styles.emptyDescription}>
          No new reflections to review. Write a journal entry and let the AI
          reflect on it overnight while your phone charges.
        </Text>
      </View>
    ),
    []
  );

  return (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <Text style={styles.screenTitle} accessibilityRole="header">Reflections</Text>
      </View>
      <FlatList
        data={reflections}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={refresh}
            tintColor={colors.sageGreen}
            colors={[colors.sageGreen]}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  headerContainer: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 8,
    backgroundColor: colors.cream,
  },
  screenTitle: {
    fontFamily: fontFamilies.heading,
    fontSize: fontSizes.xxxl,
    lineHeight: fontSizes.xxxl * lineHeights.tight,
    color: colors.darkCharcoal,
  },
  listContent: {
    paddingBottom: 24,
    flexGrow: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    marginTop: 80,
  },
  emptyHeading: {
    fontFamily: fontFamilies.heading,
    fontSize: fontSizes.xxl,
    lineHeight: fontSizes.xxl * lineHeights.tight,
    color: colors.darkCharcoal,
    marginBottom: 16,
    textAlign: 'center',
  },
  emptyDescription: {
    ...textStyles.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
