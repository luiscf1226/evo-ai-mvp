# Beta release runbook — Evo AI (first time)

Order: **Google Play Console first → Apple second → then everything technical.**
Do the steps in sequence. `[B]` = you click in a browser. `[T]` = run in the terminal.
Continues issue #131.

## What you end up with — two links

| Platform | Your beta link                                           |
| -------- | -------------------------------------------------------- |
| Android  | `https://play.google.com/apps/testing/com.lcfapps.evoai` |
| iOS      | `https://testflight.apple.com/join/XXXXXXXX`             |

## Have these ready before you start

- A credit card ($25 Google, one time · $99 Apple, per year)
- Your government ID (both stores verify your identity)
- Your legal name and home address exactly as printed on that ID
- The Google account and the Apple ID that will own this app **forever** — transfers are painful
- App icon **512×512 PNG** (from `assets/images/icon.png`)
- Feature graphic **1024×500 PNG** — Play requires it, no exceptions, must be created
- 2+ phone screenshots for Play, 3 at 6.7" for Apple
- Short description ≤80 chars and full description ≤4000 chars, in Spanish

## Words you'll see

- **Package name / Bundle ID** — the app's permanent unique id. Yours is `com.lcfapps.evoai` on both
  stores. It can never be changed after the first upload. Already set in `app.json`.
- **AAB** — Android App Bundle (`.aab`). What Play requires. Not directly installable.
- **APK** — the directly installable Android file you already shared with friends.
- **TestFlight** — Apple's beta app. The only practical way to share an iOS app.
- **Internal / Closed / Open testing** — Play's three beta tracks, least to most public.
- **EAS** — Expo's build service. Compiles your app and stores your signing keys.

## Already done — do not redo

EAS project `8d1a7862-b0bb-48b5-930a-c48dad27b8a7` · bundle id `com.lcfapps.evoai` ·
https://evo.lcfapps.com/privacidad · https://evo.lcfapps.com/terminos ·
Convex prod `whimsical-oriole-670` · Android preview APK.

---

# PART 1 — Google Play Console

## 1a. Create the account

1. `[B]` Open https://play.google.com/console/signup and sign in with the Google account that will
   own this app permanently.
2. Choose account type → **Personal**. (Organization requires a D-U-N-S business number and adds
   1–2 weeks. Wrong choice for a beta.)
3. Pay the **$25 USD** registration fee. One time, not yearly.
4. Fill the developer profile: legal name, address, phone, contact email.
5. **Developer display name** — this is public, users see it under the app name. Use `Evo AI`.
6. Complete **Identity verification**: upload your government ID and proof of address.
   This takes **up to 2–3 days** and nothing can publish until it clears. It is the long pole on the
   Android side — that is why it is step 6 and not step 40.
7. Verify your phone number and email when prompted.
8. Two Play rules to know now, because they decide what "beta" means for you:
   - **12 testers / 14 days.** A Personal account created after Nov 2023 must run a **Closed test
     with 12+ testers opted in for 14 continuous days** before Google will grant access to
     production (the public Play Store). This does **not** block your beta — but public listing is
     2+ weeks out no matter what. You start that clock at step 62.
   - **Internal testing skips review.** It publishes in minutes, up to 100 testers. Every other
     track gets reviewed, which is slow for a brand-new account. Internal is the reliable path.

## 1b. Create the app and fill every form

You can do all of this while identity verification is still pending.

9. `[B]` https://play.google.com/console → **Create app**.
10. App name `Evo AI` · Default language **Spanish** · App or game → **App** · Free or paid →
    **Free**. Free→paid cannot be reversed later; in-app purchases can still be added on top.
11. Accept the two declarations → **Create app**.
12. On the Dashboard, open **Set up your app**. Every item below needs a green check before Play
    lets you roll out anything. Work top to bottom.
13. **App access** → choose "All or some functionality is restricted" and provide a working test
    email + password. If you do not have a production account yet, save the draft and come back
    after step 55 — Play keeps your progress. Skipping this permanently is a common rejection.
14. **Ads** → No, this app does not contain ads.
15. **Content rating** → start the questionnaire, enter your email, pick the category, answer the
    yes/no questions honestly. You get a rating certificate immediately.
16. **Target audience and content** → **18+**. Selecting an under-13 age band triggers a far
    stricter policy regime (Families policy) that you do not want for a beta.
17. **News app** → No.
18. **COVID-19 contact tracing apps** → No.
19. **Government apps** → No.
20. **Financial features** → No.
21. **Health apps** → declare accurately: Evo AI is a personal-growth companion, **not** medical
    care and not a health-monitoring app.
22. **Data safety** → the longest form. Declare that you collect: **email address** (account),
    **app interactions** (PostHog analytics), **user-generated content** (goals, reflections).
    Data is encrypted in transit → yes. Users can request deletion → yes (in-app path:
    Profile → Privacidad y datos → Eliminar mi cuenta). Never claim "no data collected" — Google
    detects the analytics SDK and rejects it.
23. **Privacy policy** → `https://evo.lcfapps.com/privacidad`
24. **Main store listing** → short description, full description, the 512×512 icon, the 1024×500
    feature graphic, and 2+ phone screenshots.
25. Stop here. The release upload needs the `.aab` file, which you build at step 46. You will come
    back to Play at step 51.

---

# PART 2 — Apple Developer

## 2a. Enroll

26. `[B]` Open https://appleid.apple.com and sign in with the Apple ID that will own this app
    forever. Confirm **Two-Factor Authentication is ON** — enrollment fails without it.
27. `[B]` Open https://developer.apple.com/programs/enroll → **Start your enrollment** → sign in with
    that same Apple ID.
28. Entity type → **Individual / Sole Proprietor**. Do not choose Organization (D-U-N-S number,
    1–2 weeks). Trade-off you are accepting: your personal legal name is shown publicly as the
    App Store seller.
29. Enter legal name, address, phone — must match your government ID exactly.
30. Pay **$99 USD**. This one renews yearly.
31. Wait for the email "Welcome to the Apple Developer Program". Usually 24–48h. If Apple replies
    asking for a photo of your ID, answer within hours — that request is the single biggest cause of
    week-long delays.
32. When it lands, confirm https://developer.apple.com/account shows an active membership.
33. Copy your **Team ID** (Membership details, 10 characters like `A1B2C3D4E5`) and save it.

## 2b. Create the app record in App Store Connect

Only possible after step 32.

34. `[B]` https://appstoreconnect.apple.com → **My Apps** → **+** → **New App**.
35. Platform **iOS** · Name `Evo AI` — this must be globally unique across the entire App Store. If
    it is taken, use something like `Evo AI Coach`.
36. Primary language **Spanish** · Bundle ID → select `com.lcfapps.evoai` from the dropdown. If it is
    not listed, register it first at developer.apple.com/account → **Identifiers** → **+** →
    App IDs → App → `com.lcfapps.evoai`, then come back.
37. SKU `evoai-ios` (internal only, users never see it) · User Access **Full Access** → **Create**.
38. **App Information** → Privacy Policy URL `https://evo.lcfapps.com/privacidad` · Category
    **Health & Fitness** or **Lifestyle**.
39. Copy the numeric **ASC App ID** shown in App Information. Save it next to the Team ID.
40. **App Privacy** (left sidebar) → declare email address, usage data (PostHog), and user content.
    Claiming "no data collected" is an automatic rejection once Apple detects the analytics SDK.

---

# PART 3 — Everything technical

## 3a. Fix the code before you build a release

41. `[T]` Merge the OTP hardening. It is not on `main`, and broken OTP delivery is exactly what
    stranded testers on your last APK (your own comment on #131). Do not ship a beta without it.
    ```bash
    cd /Users/luiscf1226/Desktop/LCFPERSONAL/apps/evo-ai-mvp
    git checkout agent/resilient-otp-password-recovery
    npm run check
    git checkout main && git pull
    git merge agent/resilient-otp-password-recovery
    git push origin main
    ```
42. `[B]` Watch GitHub Actions — pushing to `main` triggers **Deploy Convex**. The production
    backend must have the new auth code before any release build ships.
43. `[T]` Confirm production answers: `npx convex run health:healthCheck --prod`
44. `[T]` See what the production build will contain: `eas env:list production`
    Today this prints only `EXPO_PUBLIC_CONVEX_URL` — so the beta ships with analytics off and
    billing unavailable. Fine for a free beta; blocking for paid launch (#83).
45. `[T]` Optional — turn on analytics so you can see what testers actually do:
    ```bash
    eas env:set production --name EXPO_PUBLIC_POSTHOG_API_KEY --value phc_xxx --visibility plaintext
    eas env:set production --name EXPO_PUBLIC_POSTHOG_HOST --value https://us.i.posthog.com --visibility plaintext
    ```

## 3b. Build the Android bundle

Your EAS free-plan Android credits are exhausted until Sep 1. **iOS credits are counted separately
and are not affected.** Build Android on your Mac instead — zero credits, and it still uses your
existing EAS keystore so the app stays upgrade-compatible with the APK you already shared.

46. `[T]` Install the Android SDK (~2 GB, one time). You already have Java 17 and the `android/`
    folder.
    ```bash
    brew install --cask android-commandlinetools
    ```
47. `[T]` Add these two lines to `~/.zshrc`, then open a new terminal tab:
    ```bash
    export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
    export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
    ```
48. `[T]` Install the packages and accept the licenses:
    ```bash
    sdkmanager "platform-tools" "platforms;android-35" "build-tools;35.0.0"
    yes | sdkmanager --licenses
    ```
49. `[T]` Local builds need a real install, not `npx`:
    ```bash
    npm i -g eas-cli
    eas whoami        # must print luiscf1226
    ```
50. `[T]` Build it:

    ```bash
    eas build --platform android --profile production --local
    ```

    When it asks about the **Keystore**, pick the **existing remote one**. Generating a new keystore
    makes Google treat this as a different app and reject the upload. 10–25 min → a `.aab` in the
    repo root. `appVersionSource: remote` + `autoIncrement` bumps `versionCode` (currently 4) for you.

    _Alternative:_ buy credits at https://expo.dev/accounts/luiscf1226/settings/billing and drop
    `--local`.

## 3c. Ship Android and get the link

51. `[B]` Play Console → **Testing** → **Internal testing** → **Create new release**.
52. Accept **Play App Signing** (the default). Google holds the final signing key; your EAS keystore
    becomes the upload key. This is standard and correct.
53. Upload the `.aab` from step 50.
54. Release name `0.1.0 (4)` · release notes describing what testers should try.
55. **Testers** tab → **Create email list** → paste your testers' Gmail addresses → save.
56. **Save** → **Review release** → **Start rollout to Internal testing**. Live in minutes, no review.
57. Copy the **opt-in URL** from the Testers tab. **← This is your Android beta link.** Testers open
    it, click "Become a tester", then install from Play.
58. Install it on your own phone and smoke test: sign up → **OTP email arrives** → onboarding → plan
    → missions → pet. Verify the OTP step explicitly — that is the one that failed last time.
59. While you are in the app, create the **reviewer test account** with an email and password you
    control. Both stores require working demo credentials.
60. `[B]` Go back and finish **App access** (step 13) with those credentials if you left it blank.
61. `[B]` Repeat steps 51–56 on the **Closed testing** track with 12+ testers.
62. That starts the 14-day clock from step 8 running in the background while you keep working.

## 3d. Build and ship iOS

63. `[T]` `eas build --platform ios --profile production`
64. When prompted, sign in to your Apple Developer account and let **EAS manage your credentials** —
    it creates the distribution certificate and provisioning profile for you. Do not hand-manage
    certificates on a first release.
65. Build runs in Expo's cloud, 15–30 min, on your iOS credits. The production profile points at
    Convex prod `whimsical-oriole-670`.
66. `[T]` `eas submit --platform ios --profile production --latest`

## 3e. TestFlight and the iOS link

67. `[B]` App Store Connect → your app → **TestFlight**. Wait for the build to leave "Processing"
    (5–30 min).
68. **Export Compliance** → answer **No** to using non-exempt encryption. Already declared in
    `app.json` (`usesNonExemptEncryption: false`).
69. **Internal Testing** — instant, no review, 100 people max: Users and Access → add tester Apple
    IDs to your team → TestFlight → Internal Testing group → add the build → add testers.
70. Install the **TestFlight** app on your iPhone, accept the invite, install Evo AI, run the same
    smoke test as step 58.
71. **External Testing** — this is what produces the public link, 10,000 people max: TestFlight →
    **External Testing** → create a group `Beta pública` → add the build.
72. Apple asks for **Beta App Review** info: what to test, a feedback email, and demo credentials —
    paste the account from step 59. Submit. Usually under 24h, sometimes 48h.
73. Approved → **Enable Public Link** → copy it. **← This is your iOS beta link.**

## 3f. Publish both links

74. `[B]` Vercel → the `apps/landing` project → Production environment variables:
    ```
    NEXT_PUBLIC_TESTFLIGHT_URL=https://testflight.apple.com/join/XXXXXXXX
    NEXT_PUBLIC_GOOGLE_PLAY_URL=https://play.google.com/apps/testing/com.lcfapps.evoai
    ```
75. `[B]` GitHub Actions → **Deploy Landing to Vercel** → Run workflow → target `production`. The
    download buttons render automatically (`apps/landing/app/page.tsx:88-90`); blank vars keep them
    hidden.
76. `[B]` Load https://evo.lcfapps.com and confirm both buttons appear and open correctly.
77. `[B]` Comment on issue #131 with the Team ID, ASC App ID, and both beta links. Check the
    acceptance criteria boxes and close it.

---

## If something stalls

Three queues you do not control: **Google identity verification** (step 6, up to 2–3 days),
**Apple enrollment** (step 31, 24–48h), **Beta App Review** (step 72, ~24h).

Fallbacks that still let you distribute:

- **Android** — the Internal testing link (step 57) needs no review. Only step 6 must clear.
- **iOS** — TestFlight **Internal** testers (step 69) need no Beta App Review. You add people by
  Apple ID email instead of handing out a link.
- **Neither account ready** — the existing APK link in #131 still works today.

## Deliberately not in this beta

- RevenueCat / billing — #83. Production env has no RevenueCat keys, so the paywall stays inactive.
- Google sign-in — #156, priority p2.
- From `docs/app-store-review-checklist.md`: before any _public_ store submission, confirm the
  paywall never shows "Modo scaffold".

---

## Shipping future versions

Everything below is already wired up. This is the process from here on — no manual credential
handling, no local Xcode/Android Studio, no logging into Apple or Google to trigger a build.

### The two kinds of release

| Kind             | When to use it                                                                      | Command                            | Review                         |
| ---------------- | ----------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------ |
| **Native build** | new permission, new native module, Expo SDK bump, icon/splash change, first install | `.github/workflows/release.yml`    | Apple/Google review the binary |
| **OTA update**   | JS/UI/logic-only change: copy, screens, bug fixes, most feature work                | `.github/workflows/ota-update.yml` | none — live on next app open   |

`expo-updates` is installed and `runtimeVersion` uses the `appVersion` policy: an OTA update
published to a channel only reaches installs whose native build has the exact same `app.json`
`version`. Bump `version` for every native release; OTA updates in between patch that same runtime
without needing a new store build.

### Native release — `release.yml`

```bash
npm run release:ios            # TestFlight only
npm run release:android-apk    # direct-install APK, production backend, published as a GitHub Release
npm run release:android-play   # Play Store AAB
npm run release:all            # all three
npm run release:watch          # tail the most recent run
```

Each is `gh workflow run release.yml -f target=<...> -f submit=true`. `submit=false` builds without
publishing anywhere, useful to sanity-check a build before it reaches testers.

**iOS** reconstructs the distribution certificate, provisioning profile, and App Store Connect API
key from GitHub secrets (`IOS_DIST_CERT_P12_BASE64`, `IOS_DIST_CERT_PASSWORD`,
`IOS_PROVISIONING_PROFILE_BASE64`, `IOS_ASC_API_KEY_P8_BASE64`) on every run, builds, and uploads to
App Store Connect. No Apple ID login, no 2FA — that dependency is fully removed from the pipeline.
The certificate is valid until **2027-08-16**; regenerate and re-run
`gh secret set IOS_DIST_CERT_P12_BASE64 < ...` before then (or whenever `eas credentials` can
reach Apple again, at which point `credentialsSource: "local"` in `eas.json` can be dropped in
favor of EAS-managed remote credentials).

**Android AAB → Play** builds on EAS's remote infrastructure (unaffected by the local free-tier
Android build-credit limit) and submits only if the `GOOGLE_SERVICE_ACCOUNT_JSON` secret exists.
Until Play Console finishes identity verification and a service account is created, this step
builds the AAB and prints a warning instead of failing — nothing to configure differently once
Play clears; just add the secret.

**Android APK** builds the same production backend and keystore as the Play AAB but as a directly
installable `.apk`, and publishes it as a GitHub Release asset (the repo is private, so this stays
access-controlled the same way the repo is). This replaces sharing a raw file over Drive.

### OTA update — `ota-update.yml`

```bash
npm run ota:production -- -f message="Arregla el botón de guardar en el onboarding"
```

Publishes in under a minute, no build, no store review. Only reaches installs already running a
build with a matching `version`. Does **not** work for anything that touches native code,
permissions, icons, or the Expo SDK version — those need a real release above.

### Everything that only runs once, not per release

- `.easignore` keeps `video-bien/`, `evidence/`, and stray local artifacts out of every build
  upload (archive dropped from 369 MB to ~110 MB).
- `eas.json`'s `production` profile scopes `credentialsSource: "local"` to **iOS only** — Android
  keeps using the keystore already stored on EAS's servers. Never set `credentialsSource` at the
  top level of a profile that builds both platforms; it applies to both and Android has no local
  keystore file to match it.
- Do not let a local `ios/` or `android/` folder linger in this checkout for remote builds. If one
  exists, EAS treats the project as bare workflow and uses whatever stale bundle id/version is
  baked into that folder instead of `app.json` — this caused build 7 to ship as `com.evoai.app`
  version `0.1.0` instead of `com.lcfapps.evoai` version `1.0.0`. `ios/` and `android/` are
  `.gitignore`d on purpose; delete them before a remote build if `expo prebuild` or a local build
  ever regenerates them. `npm run android:apk` is the one exception — it needs a prebuilt
  `android/` folder to exist locally; run `npx expo prebuild --platform android --clean` first if
  it's missing or stale, and delete it again afterward if you're about to run a remote build.
