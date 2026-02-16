// T007: Color palette constants per FR-051
// Semantic color names mapped to the design palette

export const colors = {
  // Raw palette values
  warmPink: '#edafb8',
  cream: '#f7e1d7',
  warmGray: '#dedbd2',
  sageGreen: '#b0c4b1',
  darkCharcoal: '#4a5759',

  // Semantic aliases
  background: '#f7e1d7', // cream
  card: '#dedbd2', // warmGray
  accent: '#edafb8', // warmPink
  success: '#b0c4b1', // sageGreen
  text: '#4a5759', // darkCharcoal

  // Additional semantic colors
  textSecondary: '#6b7577',
  border: '#c9c6bd',
  white: '#ffffff',
  error: '#d45d5d',
  overlay: 'rgba(74, 87, 89, 0.5)',
} as const;

export type ColorName = keyof typeof colors;
