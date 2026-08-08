# Pricing decision — Pro / Max

**Status:** Decided 2026-08-07. Closes the decision requested in #87.

## Decision

| Plan | US / EU (monthly) | LatAm (monthly) |
| ---- | ----------------- | --------------- |
| Pro  | **9.99 USD**      | **4.99 USD**    |
| Max  | **19.99 USD**     | **9.99 USD**    |

- Regional pricing via each store's per-territory price tiers on the same product — not separate SKUs.
- Model routing: hybrid (Haiku 4.5 for Free tier and pet chat on every tier, Sonnet 5 for Pro/Max structured actions — plan generation, plan regeneration, morning check-in, night reflection). Already implemented in `convex/lib/entitlements.ts` (`resolveAIModel`), landed via #88.
- Annual plans: **deferred, not part of the MVP launch.** Revisit post-launch once conversion data exists; adding them now means two more store products before we've shipped one.

## Why these numbers

Full cost/margin analysis lives in #87 and is not repeated here; this file records the decision, not the derivation. Summary:

- Standard (non-introductory) Anthropic rates used throughout — Sonnet 5's introductory pricing expires 2026-08-31, so the model must hold after that date.
- Worst-case AI cost per user/month: Free 0.10 USD, Pro 1.25 USD, Max 2.26 USD (hybrid routing; ~46% cheaper than all-Sonnet on Max).
- Net margin at the prices above, after 15% store commission and RevenueCat's 1% (above 2,500 USD/month tracked revenue): Pro 71% (US) / 59% (LatAm), Max 73% (US) / 61% (LatAm).
- Free-tier break-even: ~74 Free users per Pro subscriber at US pricing (1.3% conversion), ~31 at LatAm pricing (3.2% conversion). LatAm only clears break-even above ~3% conversion — workable but not generous versus typical 2–5% freemium conversion.

## Dependency this unblocks

The 15% commission assumption **requires enrolling in the Apple Small Business Program and the Play Console reduced service fee** (#86). If that enrollment doesn't happen before launch, store commission reverts to 30% and LatAm Pro margin drops from 2.94 to 2.24 USD/subscriber/month — still positive, but avoidable. Do not skip that enrollment step.

This decision unblocks #83 (RevenueCat sandbox + store product creation) on the pricing side. #83 still separately needs the RevenueCat account, store developer accounts, and webhook credentials from #85/#86 before it can proceed — pricing was not the last blocker there.

## Levers if conversion underperforms

Recorded here so a future pricing revisit starts from the same options already evaluated in #87, instead of re-deriving them:

- Cut Free tier `aiActions` from 20 to 15/month.
- Raise LatAm Pro from 4.99 to 5.99 USD.

## Out of scope

- Introductory offers / promotions.
- Annual plans (see above).
- Final legal review of billing terms — that's the Terms of Service, drafted separately.
