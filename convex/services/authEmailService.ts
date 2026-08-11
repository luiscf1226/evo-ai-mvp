const DEFAULT_REQUEST_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_ATTEMPTS = 3;

type FetchLike = typeof fetch;

type EmailEnvironment = {
  AUTH_EMAIL_FROM?: string;
  AUTH_RESEND_KEY?: string;
  BREVO_API_KEY?: string;
};

type EmailDependencies = {
  fetch: FetchLike;
  sleep: (milliseconds: number) => Promise<void>;
};

export type AuthenticationEmail = {
  email: string;
  resendApiKey: string | undefined;
  subject: string;
  text: string;
};

const defaultDependencies: EmailDependencies = {
  fetch: globalThis.fetch,
  sleep: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
};

function emailFromAddress(environment: EmailEnvironment) {
  return environment.AUTH_EMAIL_FROM?.trim() || 'Evo AI <onboarding@resend.dev>';
}

function brevoSender(from: string) {
  const match = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return match ? { name: match[1]!.trim(), email: match[2]!.trim() } : { email: from };
}

function retryableStatus(status: number) {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

async function fetchWithTimeout(
  fetchImplementation: FetchLike,
  input: string,
  init: RequestInit,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImplementation(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function deliverWithRetries(
  send: () => Promise<Response>,
  dependencies: EmailDependencies,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await send();
      if (response.ok) return true;
      if (!retryableStatus(response.status)) return false;
    } catch {
      // Network failures and request timeouts are transient, so retry the same OTP.
    }

    if (attempt < maxAttempts) {
      await dependencies.sleep(250 * 2 ** (attempt - 1));
    }
  }

  return false;
}

/**
 * Delivers one OTP with retries and provider failover. Every attempt carries the
 * same code, so a slow first response cannot invalidate a later email.
 */
export async function sendAuthenticationEmail(
  args: AuthenticationEmail,
  environment: EmailEnvironment = {
    AUTH_EMAIL_FROM: process.env.AUTH_EMAIL_FROM,
    AUTH_RESEND_KEY: process.env.AUTH_RESEND_KEY,
    BREVO_API_KEY: process.env.BREVO_API_KEY,
  },
  dependencies: EmailDependencies = defaultDependencies,
) {
  const brevoApiKey = environment.BREVO_API_KEY?.trim();
  const resendApiKey = args.resendApiKey?.trim() || environment.AUTH_RESEND_KEY?.trim();
  const from = emailFromAddress(environment);
  const deliveries: (() => Promise<Response>)[] = [];

  if (brevoApiKey) {
    deliveries.push(() =>
      fetchWithTimeout(dependencies.fetch, 'https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: brevoSender(from),
          to: [{ email: args.email }],
          subject: args.subject,
          textContent: args.text,
        }),
      }),
    );
  }

  if (resendApiKey) {
    deliveries.push(() =>
      fetchWithTimeout(dependencies.fetch, 'https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [args.email],
          subject: args.subject,
          text: args.text,
        }),
      }),
    );
  }

  if (deliveries.length === 0) {
    throw new Error('Authentication email delivery is not configured.');
  }

  for (const deliver of deliveries) {
    if (await deliverWithRetries(deliver, dependencies)) return;
  }

  throw new Error('Could not send authentication email.');
}
