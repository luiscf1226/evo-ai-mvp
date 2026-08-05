import 'react-native-gesture-handler/jestSetup';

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
  };
});

jest.mock('expo-secure-store', () => ({
  deleteItemAsync: jest.fn(async () => undefined),
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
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
