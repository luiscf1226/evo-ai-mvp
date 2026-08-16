# App Store review checklist (MVP)

Use this when submitting `com.lcfapps.evoai`. Code for issue #124 covers in-app legal links, subscription disclosures, deletion anonymization, and coach safety copy.

## Before upload

- [ ] Deploy landing so `https://evo-ai.app/privacidad` and `https://evo-ai.app/terminos` return the full app policy/terms (not a waitlist stub).
- [ ] Paste the same Privacy Policy URL into App Store Connect.
- [ ] Set App Privacy nutrition labels to match PostHog product analytics + account data (do not claim “no data collected”).
- [ ] Production EAS build has RevenueCat iOS public API key, App Store products, offerings `pro_monthly` / `max_monthly`, and Convex webhook auth.
- [ ] `com.lcfapps.evoai` has the Sign in with Apple capability, the Services ID has the exact production Convex callback, and production Convex has the current Apple client secret.
- [ ] Production EAS has `EXPO_PUBLIC_APPLE_AUTH_ENABLED=true` and the submitted binary was rebuilt after adding the native capability.
- [ ] On a physical iPhone, test new/returning Apple access, Hide My Email, cancellation/retry, password-account linking, sign-out/sign-in, and revoked authorization. Keep the release evidence described in `docs/apple-auth-setup.md`.
- [ ] Confirm production paywall does **not** show “Modo scaffold”.
- [ ] Create an App Review sandbox Apple ID with a Free account; document path to delete account (Profile → Privacidad y datos → Eliminar mi cuenta).
- [ ] Review notes state: Evo AI is a personal-growth companion, not medical care; crisis resources link to IASP; subscriptions are auto-renewable via Apple.

## In-app paths reviewers use

1. Sign-in → Privacy Policy / Terms links under the auth CTA.
2. Sign-in → native **Continue with Apple** button; cancellation returns to a retryable sign-in screen.
3. Profile → Privacidad y datos → legal links + delete account (subscription warning in modal).
4. Paywall → auto-renew / cancel copy + Restore + Privacy / Terms.
5. Coach → non-therapy disclaimer + IASP resource link.

## Out of band (not fixed by this PR alone)

- Apple Developer Program enrollment (#86)
- Live RevenueCat sandbox product provisioning (#83)
- Attorney review of legal entity naming if you incorporate under a different company name
