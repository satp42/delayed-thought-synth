// T042: Stub screen for Insights tab
// Shows "Coming in next update" message with feature description.
// Uses warmGray background and DM Serif Display heading.

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../../src/constants/theme';
import { fontFamilies, fontSizes, lineHeights } from '../../src/constants/typography';

export default function InsightsScreen() {
  return (
    <View style={styles.container} accessibilityRole="text">
      <Text style={styles.heading} accessibilityRole="header">Insights</Text>
      <Text style={styles.comingSoon}>Coming in next update</Text>
      <Text style={styles.description}>
        Discover patterns and themes across your journal entries.
        Track emotional trends and recurring topics over time.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.warmGray,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  heading: {
    fontFamily: fontFamilies.heading,
    fontSize: fontSizes.xxl,
    color: colors.darkCharcoal,
    marginBottom: 8,
    lineHeight: fontSizes.xxl * lineHeights.tight,
  },
  comingSoon: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: fontSizes.md,
    color: colors.sageGreen,
    marginBottom: 16,
  },
  description: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.base,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: fontSizes.base * lineHeights.relaxed,
  },
});
