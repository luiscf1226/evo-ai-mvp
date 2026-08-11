import { sendAuthenticationEmail } from './authEmailService';

const email = {
  email: 'ada@example.test',
  resendApiKey: undefined,
  subject: 'Your Evo AI code',
  text: 'Code: 12345678',
};

function response(ok: boolean, status: number) {
  return { ok, status } as Response;
}

describe('sendAuthenticationEmail', () => {
  it('retries transient failures with the same payload', async () => {
    const fetch = jest
      .fn()
      .mockResolvedValueOnce(response(false, 503))
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(response(true, 202));
    const sleep = jest.fn().mockResolvedValue(undefined);

    await sendAuthenticationEmail(
      email,
      { AUTH_RESEND_KEY: 'resend-key' },
      { fetch: fetch as typeof globalThis.fetch, sleep },
    );

    expect(fetch).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledTimes(2);
    const requestBodies = fetch.mock.calls.map(([, request]) => request.body);
    expect(new Set(requestBodies).size).toBe(1);
  });

  it('falls back from Brevo to Resend', async () => {
    const fetch = jest
      .fn()
      .mockResolvedValueOnce(response(false, 400))
      .mockResolvedValueOnce(response(true, 200));

    await sendAuthenticationEmail(
      email,
      {
        AUTH_EMAIL_FROM: 'Evo <hello@evo.test>',
        BREVO_API_KEY: 'brevo-key',
        AUTH_RESEND_KEY: 'resend-key',
      },
      { fetch: fetch as typeof globalThis.fetch, sleep: jest.fn() },
    );

    expect(fetch).toHaveBeenNthCalledWith(
      1,
      'https://api.brevo.com/v3/smtp/email',
      expect.any(Object),
    );
    expect(fetch).toHaveBeenNthCalledWith(2, 'https://api.resend.com/emails', expect.any(Object));
  });

  it('fails explicitly when no delivery provider is configured', async () => {
    await expect(
      sendAuthenticationEmail(email, {}, { fetch: jest.fn(), sleep: jest.fn() }),
    ).rejects.toThrow('Authentication email delivery is not configured.');
  });
});
