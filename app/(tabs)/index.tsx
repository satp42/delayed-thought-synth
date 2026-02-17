// T040: Journal tab screen
// Full-screen writing surface rendering EntryEditor.
// No AI indicators or suggestions visible (FR-001).
// Cream (#f7e1d7) background.
// Ensures editor accepts input within 1 second of render (NFR-007).

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { EntryEditor } from '../../src/components/EntryEditor';
import { colors } from '../../src/constants/theme';

export default function JournalScreen() {
  return (
    <View style={styles.container}>
      <EntryEditor />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.cream,
  },
});
