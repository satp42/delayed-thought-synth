// T038: SaveStateIndicator component
// Displays save status: "Not saved" (warmPink), "Saving..." (warmGray), "Saved" (sageGreen)
// Uses Inter font for label, animated opacity transition between states.

import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { useEditorStore } from '../stores/editorStore';
import { colors } from '../constants/theme';
import { fontFamilies, fontSizes } from '../constants/typography';
import type { SaveStatus } from '../types/service.types';

const STATUS_CONFIG: Record<SaveStatus, { label: string; color: string }> = {
  not_saved: { label: 'Not saved', color: colors.warmPink },
  saving: { label: 'Saving...', color: colors.darkCharcoal },
  saved: { label: 'Saved', color: colors.sageGreen },
};

/**
 * Renders the current save status with color-coded text and
 * an animated opacity transition between states.
 */
export const SaveStateIndicator: React.FC = () => {
  const saveStatus = useEditorStore((state) => state.saveStatus);
  const opacity = useRef(new Animated.Value(1)).current;

  // Animate opacity on status change
  useEffect(() => {
    Animated.sequence([
      Animated.timing(opacity, {
        toValue: 0.3,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start();
  }, [saveStatus, opacity]);

  const config = STATUS_CONFIG[saveStatus];

  return (
    <Animated.View
      style={[styles.container, { opacity }]}
      accessibilityRole="text"
      accessibilityLabel={`Save status: ${config.label}`}
      accessibilityLiveRegion="polite"
    >
      <Text style={[styles.label, { color: config.color }]}>
        {config.label}
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    minHeight: 44, // Minimum touch target per NFR-012
    justifyContent: 'center',
  },
  label: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: fontSizes.sm,
  },
});
