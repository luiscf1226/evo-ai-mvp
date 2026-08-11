import { callbackCode, OAuthFlowError, startOAuthSignIn } from './oauth';

describe('Apple OAuth client flow', () => {
  it('accepts only the exact Evo callback with one eight-digit code', () => {
    expect(callbackCode('evoai://auth/callback?code=12345678')).toBe('12345678');
    expect(callbackCode('evil://auth/callback?code=12345678')).toBeNull();
    expect(callbackCode('evoai://attacker/callback?code=12345678')).toBeNull();
    expect(callbackCode('evoai://auth/other?code=12345678')).toBeNull();
    expect(callbackCode('evoai://auth/callback?code=12345678&code=87654321')).toBeNull();
    expect(callbackCode('evoai://auth/callback?code=not-a-code')).toBeNull();
  });

  it('opens the provider URL and completes the stored-verifier flow', async () => {
    const signIn = jest
      .fn()
      .mockResolvedValueOnce({
        signingIn: false,
        redirect: new URL('https://example.convex.site/api/auth/signin/apple'),
      })
      .mockResolvedValueOnce({ signingIn: true });
    const openAuthSession = jest.fn().mockResolvedValue({
      type: 'success',
      url: 'evoai://auth/callback?code=12345678',
    });

    await expect(startOAuthSignIn('apple', signIn, { openAuthSession })).resolves.toBe('signedIn');
    expect(signIn).toHaveBeenNthCalledWith(1, 'apple', {
      redirectTo: 'evoai://auth/callback',
    });
    expect(openAuthSession).toHaveBeenCalledWith(
      'https://example.convex.site/api/auth/signin/apple',
      'evoai://auth/callback',
      { preferEphemeralSession: false },
    );
    expect(signIn).toHaveBeenNthCalledWith(2, 'apple', { code: '12345678' });
  });

  it('treats browser cancellation as retryable without consuming a code', async () => {
    const signIn = jest.fn().mockResolvedValue({
      signingIn: false,
      redirect: new URL('https://example.convex.site/api/auth/signin/apple'),
    });
    const openAuthSession = jest.fn().mockResolvedValue({ type: 'cancel' });

    await expect(startOAuthSignIn('apple', signIn, { openAuthSession })).resolves.toBe('cancelled');
    expect(signIn).toHaveBeenCalledTimes(1);
  });

  it('fails closed for a foreign callback or a missing redirect', async () => {
    const signIn = jest.fn().mockResolvedValueOnce({
      signingIn: false,
      redirect: new URL('https://example.convex.site/api/auth/signin/apple'),
    });
    await expect(
      startOAuthSignIn('apple', signIn, {
        openAuthSession: jest.fn().mockResolvedValue({
          type: 'success',
          url: 'attacker://auth/callback?code=12345678',
        }),
      }),
    ).rejects.toBeInstanceOf(OAuthFlowError);

    await expect(
      startOAuthSignIn('apple', jest.fn().mockResolvedValue({ signingIn: false }), {
        openAuthSession: jest.fn(),
      }),
    ).rejects.toBeInstanceOf(OAuthFlowError);

    await expect(
      startOAuthSignIn(
        'apple',
        jest.fn().mockResolvedValue({
          signingIn: false,
          redirect: new URL('http://example.convex.site/api/auth/signin/apple'),
        }),
        { openAuthSession: jest.fn() },
      ),
    ).rejects.toBeInstanceOf(OAuthFlowError);
  });
});
