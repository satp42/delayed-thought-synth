// T062: StatusIndicator component
// Renders contextual banner per FR-049 states:
// - sageGreen background for positive states (ready, complete)
// - warmGray for neutral states (waiting)
// - warmPink for action states (processing)
// Shows/hides based on useProcessingStatus.isVisible.
// Animated appearance/disappearance.

import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useProcessingStatus, type StatusType } from '../hooks/useProcessingStatus';
import { colors } from '../constants/theme';
import { fontFamilies, fontSizes } from '../constants/typography';

/**
 * Maps status types to background colors per FR-049.
 */
const STATUS_COLORS: Record<StatusType, string> = {
  ready: colors.sageGreen,
  processing: colors.warmPink,
  complete: colors.sageGreen,
  waiting: colors.warmGray,
  hidden: 'transparent',
};

/**
 * StatusIndicator displays a contextual processing status banner.
 *
 * Shows one of 5 states per FR-049:
 * 1. "Ready to process tonight" (sageGreen)
 * 2. "Processing... N remaining" (warmPink)
 * 3. "Complete -- N reflections ready" (sageGreen)
 * 4. "Will process when charging tonight" (warmGray)
 * 5. Hidden (not rendered)
 *
 * Animates in/out with a height + opacity transition.
 */
export const StatusIndicator: React.FC = () => {
  const { statusMessage, statusType, isVisible } = useProcessingStatus();
  const animatedValue = useRef(new Animated.Value(isVisible ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: isVisible ? 1 : 0,
      duration: 300,
      useNativeDriver: false, // height animation requires non-native driver
    }).start();
  }, [isVisible, animatedValue]);

  // When fully hidden, don't render at all
  if (!isVisible && statusType === 'hidden') {
    return null;
  }

  const backgroundColor = STATUS_COLORS[statusType];

  return (
    <Animated.View
      style={[
        styles.container,
        {
          backgroundColor,
          opacity: animatedValue,
          maxHeight: animatedValue.interpolate({
            inputRange: [0, 1],
            outputRange: [0, 60],
          }),
        },
      ]}
      accessibilityRole="text"
      accessibilityLabel={statusMessage}
      accessibilityLiveRegion="polite"
    >
      <Text style={styles.statusText}>{statusMessage}</Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 4,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  statusText: {
    fontFamily: fontFamilies.bodyMedium,
    fontSize: fontSizes.sm,
    color: colors.darkCharcoal,
    textAlign: 'center',
  },
});
