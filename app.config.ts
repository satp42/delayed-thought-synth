import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  name: 'Delayed Thought Synth',
  slug: 'delayed-thought-synth',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  newArchEnabled: true,
  scheme: 'delayed-thought-synth',
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#f7e1d7',
  },
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.delayedthoughtsynth.app',
    entitlements: {
      'com.apple.developer.kernel.increased-memory-limit': true,
      'com.apple.developer.kernel.extended-virtual-addressing': true,
    },
    infoPlist: {
      UIBackgroundModes: ['processing'],
      BGTaskSchedulerPermittedIdentifiers: [
        'com.delayedthoughtsynth.processing',
      ],
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#f7e1d7',
    },
    package: 'com.delayedthoughtsynth.app',
    edgeToEdgeEnabled: true,
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-secure-store',
    'expo-background-task',
    [
      'expo-sqlite',
      {
        enableFTS: true,
        useSQLCipher: true,
      },
    ],
    [
      'llama.rn',
      {
        enableEntitlements: true,
        forceCxx20: true,
      },
    ],
  ],
});
