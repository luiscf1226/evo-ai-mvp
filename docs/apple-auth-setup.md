# Sign in with Apple setup and operations

The app uses Apple's OAuth authorization through Convex Auth, then returns to the native app at
the exact callback `evoai://auth/callback`. The Apple button is iOS-only and remains hidden until
the public feature flag is enabled and the native capability is available.

## Apple Developer configuration

Create the production configuration in the Apple Developer account that owns `com.lcfapps.evoai`:

1. Enable **Sign in with Apple** on the `com.lcfapps.evoai` App ID.
2. Create a Sign in with Apple **Services ID** (for example `com.lcfapps.evoai.signin`) and associate it
   with the primary App ID.
3. Add the production Convex site domain and this exact return URL to the Services ID:
   `https://<production-deployment>.convex.site/api/auth/callback/apple`.
4. Create a Sign in with Apple key, record its key ID and team ID, and download the `.p8` file once.
   Store it in the team's secret manager. Never commit it, place it in `.env`, or expose it through
   an `EXPO_PUBLIC_*` variable.
5. Generate an Apple client-secret JWT whose subject is the Services ID and whose audience is
   `https://appleid.apple.com`. Apple permits at most a six-month lifetime; use 150 days and rotate
   it at least 30 days before expiry. The engineering owner is responsible for the rotation and a
   successful device sign-in check after replacement.

Use separate Services IDs and keys for non-production and production when possible. At minimum,
register each environment's exact Convex callback independently and never point a preview build at
the production Convex deployment.

## Convex and EAS configuration

Set these values on each matching Convex deployment. `AUTH_APPLE_SECRET` is the generated JWT, not
the `.p8` key:

```bash
npx convex env set AUTH_APPLE_ID com.lcfapps.evoai.signin
npx convex env set AUTH_APPLE_SECRET YOUR_SIGNED_CLIENT_SECRET_JWT
npx convex env set SITE_URL https://evo-ai.app
```

The backend refuses partial Apple configuration. `SITE_URL` must be the deployment's trusted HTTPS
web origin; OAuth redirects outside that origin are rejected, except for the exact native callback.

After the backend variables and Apple callback are live, enable the public flag in one EAS
environment and make a new native build:

```bash
npx eas-cli@latest env:set preview --name EXPO_PUBLIC_APPLE_AUTH_ENABLED --value true --visibility plaintext
npx eas-cli@latest build --platform ios --profile preview
```

Adding the Apple native capability requires a rebuilt development client, ad hoc build, or
TestFlight build. Expo Go is not an acceptance-test environment for this flow.

## Rollout and rollback

1. Leave `EXPO_PUBLIC_APPLE_AUTH_ENABLED=false` in production while validating the preview build.
2. Verify all device cases below against the preview Convex deployment.
3. Enable the production EAS flag, make a new production build, and test that exact artifact in
   TestFlight before submission.
4. To roll back, set the flag to `false` and ship a replacement build. If immediate provider
   shutdown is necessary, remove both `AUTH_APPLE_ID` and `AUTH_APPLE_SECRET` from Convex together;
   password authentication remains available. Never delete linked `authAccounts` during rollback.

The `social_auth` analytics event records only provider and lifecycle outcome. It must never include
email addresses, authorization codes, identity tokens, callback URLs, or Apple errors.
Monitor its success, cancellation, and failure rates by app version during preview and production
rollout.

## Device acceptance matrix

- New Apple account choosing **Share My Email** creates one Evo account and completes onboarding.
- New Apple account choosing **Hide My Email** preserves the private relay address and can return.
- A verified password account signing in with the same verified Apple email is linked to that one
  user; existing name, progress, plan, and app data remain intact.
- Returning Apple sign-in succeeds when Apple omits the user's name after its one-time delivery.
- Canceling the Apple sheet returns to sign-in with a retry action and no partial account.
- Repeated taps open only one authorization session; a failed or expired attempt can be retried.
- Deleted accounts are not revived. Ambiguous or unverified email matches fail safely instead of
  linking accounts.
- Sign out and sign back in on a physical iPhone. Repeat after revoking Evo AI under Apple ID
  settings to exercise first-authorization behavior again.

Record the build number, device/iOS version, test account type, result, and tester for release
evidence. Retain only the minimum account data described by the privacy policy; Apple authorization
codes and identity tokens must not enter logs or analytics.

## Rotation and incident runbook

- Maintain the client-secret expiry date and owner in the team's secret manager.
- At least 30 days before expiry, mint a replacement JWT, update `AUTH_APPLE_SECRET` on preview,
  complete the device matrix, then update production and perform a production smoke test.
- If the key or secret may be exposed, revoke the Apple key, remove the Convex Apple variables,
  keep password access available, create a replacement key/secret, and re-run device acceptance
  before re-enabling the feature flag.
- Generic client errors are intentional. Inspect server-side provider diagnostics without copying
  secrets or personal data into tickets.
