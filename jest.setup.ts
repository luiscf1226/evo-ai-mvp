import 'react-native-gesture-handler/jestSetup';
import { configure } from '@testing-library/react-native';

// The default 1s `waitFor` budget is measured against a starved worker once the
// whole suite runs in parallel, so screens doing a couple of chained awaits time
// out on slower machines and CI. Raising the ceiling only affects how long a
// failing wait is allowed to run — passing waits still resolve immediately.
configure({ asyncUtilTimeout: 5_000 });

// expo-image@57.0.2 initializes ExpoObserve on import when `window` exists; Jest's
// optional native-module stub is incomplete and throws. Use RN Image instead.
jest.mock('expo-image', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Image } = require('react-native');
  return {
    __esModule: true,
    Image,
    ImageBackground: Image,
    useImage: () => null,
  };
});

jest.mock('react-native-reanimated', () => {
  // The package-provided mock imports native Worklets internals in Reanimated 4.5.
  // Home only needs an inert entering transition in Jest.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');
  const entering = {
    duration: () => entering,
    springify: () => entering,
  };

  return {
    __esModule: true,
    default: { View },
    FadeInDown: entering,
    FadeInUp: entering,
    FadeOutUp: entering,
    useReducedMotion: () => false,
  };
});

jest.mock('expo-image', () => {
  // Expo Image's SDK 57.0.2 observe integration expects a native API that is not
  // provided by jest-expo. React Native's image components preserve the render
  // contract needed by component tests without initializing native observers.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Image, ImageBackground } = require('react-native');

  return {
    Image,
    ImageBackground,
    useImage: jest.fn(() => null),
  };
});

jest.mock('expo-secure-store', () => ({
  deleteItemAsync: jest.fn(async () => undefined),
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-audio', () => {
  const recorder = {
    prepareToRecordAsync: jest.fn(async () => undefined),
    record: jest.fn(),
    stop: jest.fn(async () => undefined),
    uri: null,
    currentTime: 0,
  };
  return {
    RecordingPresets: { HIGH_QUALITY: {}, LOW_QUALITY: {} },
    requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: false, status: 'denied' })),
    getRecordingPermissionsAsync: jest.fn(async () => ({ granted: false, status: 'denied' })),
    setAudioModeAsync: jest.fn(async () => undefined),
    useAudioRecorder: () => recorder,
    useAudioRecorderState: () => ({ durationMillis: 0, isRecording: false }),
  };
});

jest.mock('expo-speech-recognition', () => {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const emit = (event: string, payload: unknown = null) => {
    const set = listeners.get(event);
    if (!set) return;
    for (const listener of set) listener(payload);
  };

  return {
    ExpoSpeechRecognitionModule: {
      isRecognitionAvailable: jest.fn(() => true),
      requestPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
      start: jest.fn(() => {
        emit('start');
      }),
      stop: jest.fn(() => {
        emit('end');
      }),
      abort: jest.fn(() => {
        emit('error', { error: 'aborted', message: 'aborted' });
        emit('end');
      }),
      addListener: jest.fn((event: string, listener: (payload: unknown) => void) => {
        const set = listeners.get(event) ?? new Set();
        set.add(listener);
        listeners.set(event, set);
        return { remove: () => set.delete(listener) };
      }),
      __emit: emit,
      __resetListeners: () => listeners.clear(),
    },
    useSpeechRecognitionEvent: (event: string, listener: (payload: unknown) => void) => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const React = require('react');
      React.useEffect(() => {
        const set = listeners.get(event) ?? new Set();
        set.add(listener);
        listeners.set(event, set);
        return () => {
          set.delete(listener);
        };
      }, [event, listener]);
    },
  };
});

jest.mock('expo-file-system/legacy', () => ({
  EncodingType: { Base64: 'base64', UTF8: 'utf8' },
  readAsStringAsync: jest.fn(async () => ''),
}));

jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: {
    configure: jest.fn(),
    logIn: jest.fn(async () => undefined),
    getOfferings: jest.fn(async () => ({ current: null })),
    purchasePackage: jest.fn(),
    restorePurchases: jest.fn(),
  },
}));

jest.mock('react-native-svg', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');
  const SvgElement = ({
    accessibilityLabel,
    children,
  }: {
    accessibilityLabel?: string;
    children?: React.ReactNode;
  }) => React.createElement(View, { accessibilityLabel }, children);

  return {
    __esModule: true,
    default: SvgElement,
    Circle: () => null,
    Line: () => null,
    Path: () => null,
    Polyline: () => null,
    Rect: () => null,
  };
});

// Screens hide upsells when the build cannot sell a plan; default tests to a billing-ready build.
jest.mock('@/lib/billing', () => ({
  ...jest.requireActual('@/lib/billing'),
  isBillingEnabled: jest.fn(() => true),
}));

afterEach(() => {
  // Suites that override @/lib/billing with their own factory get a plain function here.
  const { isBillingEnabled } = jest.requireMock('@/lib/billing');
  if (jest.isMockFunction(isBillingEnabled)) isBillingEnabled.mockReturnValue(true);
});
