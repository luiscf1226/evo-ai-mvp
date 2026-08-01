import * as SecureStore from 'expo-secure-store';

import { authTokenStorage } from './token-storage';

describe('native auth token storage', () => {
  it('delegates reads, writes, and removals to Expo SecureStore', async () => {
    await authTokenStorage.setItem('session', 'secret-token');
    await authTokenStorage.getItem('session');
    await authTokenStorage.removeItem('session');

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('session', 'secret-token');
    expect(SecureStore.getItemAsync).toHaveBeenCalledWith('session');
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('session');
  });
});
