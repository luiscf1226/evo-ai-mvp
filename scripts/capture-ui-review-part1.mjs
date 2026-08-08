/**
 * Captures every real screen in the Evo AI MVP for UI/UX review (Part 1).
 * Run with: node scripts/capture-ui-review-part1.mjs
 * Requires Expo web at http://127.0.0.1:8081 and Convex dev at http://127.0.0.1:3210
 */
import { chromium, devices } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'docs/ui-review-part1');
const SHOTS_DIR = path.join(OUT_DIR, 'screenshots');
const BASE_URL = process.env.EVO_REVIEW_BASE_URL ?? 'http://127.0.0.1:8081';

const timestamp = Date.now();
const TEST_EMAIL = `ui-review-${timestamp}@evo-ai.test`;
const TEST_PASSWORD = 'ReviewPass123';
const TEST_NAME = 'UI Reviewer';

/** @type {{ id: string; title: string; flow: string; description: string; file: string }[]} */
const captures = [];

async function shot(page, id, title, flow, description) {
  const file = `${String(captures.length + 1).padStart(2, '0')}-${id}.png`;
  await page.screenshot({ path: path.join(SHOTS_DIR, file), fullPage: true });
  captures.push({ id, title, flow, description, file });
  console.log(`✓ ${file} — ${title}`);
}

async function waitForText(page, text, timeout = 30000) {
  await page.getByText(text, { exact: false }).first().waitFor({ state: 'visible', timeout });
}

async function clickButton(page, name) {
  await page.getByRole('button', { name }).click();
}

async function clickTab(page, name) {
  await page.getByRole('tab', { name }).click();
}

async function openProfileNav(page, title) {
  await page.getByRole('tab', { name: 'Perfil' }).click();
  await waitForText(page, 'Guardar preferencias', 15000);
  const row = page.getByRole('button', { name: title });
  await row.scrollIntoViewIfNeeded();
  await row.click();
}

async function goto(page, pathSuffix) {
  await page.goto(`${BASE_URL}${pathSuffix}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
}

function buildHtml() {
  const flows = [...new Set(captures.map((c) => c.flow))];
  const flowSections = flows
    .map((flow) => {
      const items = captures.filter((c) => c.flow === flow);
      const cards = items
        .map(
          (c) => `
        <article class="screen-card" id="${c.id}">
          <header>
            <span class="screen-num">${c.file.replace('.png', '')}</span>
            <h3>${c.title}</h3>
          </header>
          <figure>
            <img src="screenshots/${c.file}" alt="${c.title}" loading="lazy" />
            <figcaption>${c.description}</figcaption>
          </figure>
        </article>`,
        )
        .join('\n');
      return `
      <section class="flow-section">
        <h2>${flow}</h2>
        <div class="screen-grid">${cards}</div>
      </section>`;
    })
    .join('\n');

  const toc = captures
    .map(
      (c) => `<li><a href="#${c.id}"><span class="toc-flow">${c.flow}</span> — ${c.title}</a></li>`,
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Evo AI MVP — UI/UX Review Part 1</title>
  <style>
    :root {
      --bg: #f4f7fb;
      --surface: #ffffff;
      --text: #0f172a;
      --muted: #64748b;
      --accent: #1e3a5f;
      --mint: #d7f5ea;
      --border: #e2e8f0;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
    }
    header.hero {
      background: linear-gradient(135deg, #d7f5ea 0%, #e8e4ff 50%, #dbeafe 100%);
      padding: 2.5rem 1.5rem;
      border-bottom: 1px solid var(--border);
    }
    header.hero h1 { margin: 0 0 0.5rem; font-size: 1.75rem; }
    header.hero p { margin: 0.25rem 0; color: var(--muted); max-width: 70ch; }
    .meta { font-size: 0.875rem; }
    .layout {
      display: grid;
      grid-template-columns: 280px 1fr;
      gap: 0;
      align-items: start;
    }
    nav.toc {
      position: sticky;
      top: 0;
      max-height: 100vh;
      overflow: auto;
      padding: 1.25rem;
      background: var(--surface);
      border-right: 1px solid var(--border);
    }
    nav.toc h2 { font-size: 0.875rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); }
    nav.toc ul { list-style: none; padding: 0; margin: 0; }
    nav.toc li { margin: 0.35rem 0; font-size: 0.8125rem; }
    nav.toc a { color: var(--accent); text-decoration: none; }
    nav.toc a:hover { text-decoration: underline; }
    .toc-flow { color: var(--muted); }
    main { padding: 1.5rem; }
    .flow-section { margin-bottom: 2.5rem; }
    .flow-section > h2 {
      font-size: 1.25rem;
      margin: 0 0 1rem;
      padding-bottom: 0.5rem;
      border-bottom: 2px solid var(--mint);
    }
    .screen-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 1.25rem;
    }
    .screen-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
    }
    .screen-card header {
      padding: 0.875rem 1rem;
      border-bottom: 1px solid var(--border);
      display: flex;
      gap: 0.75rem;
      align-items: baseline;
    }
    .screen-num {
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
    .screen-card h3 { margin: 0; font-size: 1rem; }
    figure { margin: 0; }
    figure img {
      display: block;
      width: 100%;
      height: auto;
      background: #111;
    }
    figcaption {
      padding: 0.875rem 1rem;
      font-size: 0.875rem;
      color: var(--muted);
    }
    @media (max-width: 900px) {
      .layout { grid-template-columns: 1fr; }
      nav.toc { position: static; max-height: none; border-right: none; border-bottom: 1px solid var(--border); }
    }
  </style>
</head>
<body>
  <header class="hero">
    <h1>Evo AI MVP — Front End Review Part 1</h1>
    <p>Complete walkthrough of every screen and user flow captured locally on an iPhone 12 Pro viewport (390×844). No invented screens — only what exists in the running app.</p>
    <p class="meta">Generated: ${new Date().toISOString()} · Base URL: ${BASE_URL} · Test account: ${TEST_EMAIL}</p>
    <p class="meta">${captures.length} screens · ${flows.length} flows</p>
  </header>
  <div class="layout">
    <nav class="toc">
      <h2>Table of contents</h2>
      <ul>${toc}</ul>
    </nav>
    <main>${flowSections}</main>
  </div>
</body>
</html>`;
}

async function main() {
  await mkdir(SHOTS_DIR, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    ...devices['iPhone 12 Pro'],
    locale: 'es-ES',
  });
  const page = await context.newPage();

  try {
    // ── Auth flow ──
    await goto(page, '/welcome');
    await shot(
      page,
      'auth-welcome',
      'Welcome / Bienvenida',
      '1. Authentication',
      'Landing screen with Evo AI branding, pet hero, and primary CTA “Comenzar mi evolución”.',
    );

    await clickButton(page, 'Comenzar mi evolución');
    await waitForText(page, 'Tu evolución te espera');
    await shot(
      page,
      'auth-signin',
      'Sign In — Ingresar',
      '1. Authentication',
      'Password auth with segmented control on “Ingresar” tab: email, password, forgot-password link.',
    );

    await page.getByText('¿Olvidaste tu contraseña?').click();
    await waitForText(page, 'La recuperación por correo se habilitará');
    await shot(
      page,
      'auth-forgot-password-info',
      'Sign In — Forgot password info',
      '1. Authentication',
      'Informational state when tapping “¿Olvidaste tu contraseña?” — recovery not yet enabled.',
    );

    await clickTab(page, 'Crear cuenta');
    await waitForText(page, 'Tu nombre');
    await shot(
      page,
      'auth-signup',
      'Sign Up — Crear cuenta',
      '1. Authentication',
      'Account creation form with name, email, password fields and “Crear mi cuenta Free” CTA.',
    );

    await page.getByLabel('Tu nombre').fill(TEST_NAME);
    await page.getByLabel('Correo').fill(TEST_EMAIL);
    await page.getByRole('textbox', { name: 'Contraseña' }).fill(TEST_PASSWORD);
    await clickButton(page, 'Crear mi cuenta Free');
    await waitForText(page, 'PASO 1 DE 5', 45000);

    // ── Onboarding flow (5 steps) ──
    await shot(
      page,
      'onboarding-step1-welcome',
      'Onboarding Step 1 — Orbit welcome',
      '2. Onboarding',
      'First onboarding step: Orbit introduces the journey (“Vamos a construir algo que sí puedas empezar”).',
    );

    await clickButton(page, 'Conocer a Evo');
    await waitForText(page, '¿Qué quieres mejorar primero?');
    await shot(
      page,
      'onboarding-step2-areas',
      'Onboarding Step 2 — Growth areas',
      '2. Onboarding',
      'Select one or more growth areas: Salud, Carrera, Relaciones, Crecimiento personal.',
    );

    await page.getByText('Salud y bienestar').click();
    await clickButton(page, 'Continuar');
    await waitForText(page, '¿Qué quieres lograr y por qué importa?');
    await shot(
      page,
      'onboarding-step3-goal',
      'Onboarding Step 3 — Goal capture',
      '2. Onboarding',
      'Free-text goal with quick prompts and voice placeholder (“Usar voz, próximamente”).',
    );

    await page.getByText('Quiero mejorar mi físico.').click();
    await page.getByLabel('Usar voz, próximamente').click();
    await waitForText(page, 'La voz se habilitará después');
    await shot(
      page,
      'onboarding-step3-voice-info',
      'Onboarding Step 3 — Voice placeholder info',
      '2. Onboarding',
      'Informational state when tapping the voice input placeholder (not yet enabled).',
    );
    await clickButton(page, 'Esto es lo que quiero');
    await waitForText(page, '¿Cómo quieres que Orbit te acompañe?');
    await shot(
      page,
      'onboarding-step4-pet',
      'Onboarding Step 4 — Pet selection',
      '2. Onboarding',
      'Choose Orbit variant: Calma, Enfoque, or Impulso.',
    );

    await page.getByText('Orbit Enfoque').click();
    await clickButton(page, 'Elegir este compañero');
    await waitForText(page, 'Elige cómo comienza tu evolución');
    await shot(
      page,
      'onboarding-step5-avatar',
      'Onboarding Step 5 — Avatar selection',
      '2. Onboarding',
      'Choose non-human Evo avatar form: Menta, Azure, Cosmos, etc.',
    );

    await page.getByText('Evo Menta').click();
    await clickButton(page, 'Crear mi primer plan');
    await waitForText(page, 'Preparando tu punto de partida', 60000);

    await shot(
      page,
      'onboarding-generating',
      'Onboarding — Plan generating',
      '2. Onboarding',
      'Loading state while AI generates the first plan.',
    );

    await waitForText(page, 'Tu primer plan está listo', 90000);
    await shot(
      page,
      'onboarding-plan-preview',
      'Onboarding — Plan preview',
      '2. Onboarding',
      'AI-generated plan with 3 missions, XP/coins, difficulty tags, and activate/regenerate actions.',
    );

    const regenerateBtn = page.getByRole('button', { name: 'Generar otra opción' });
    if (await regenerateBtn.isEnabled().catch(() => false)) {
      await regenerateBtn.click();
      await page.waitForTimeout(3000);
      await shot(
        page,
        'onboarding-plan-regenerated',
        'Onboarding — Plan regenerated',
        '2. Onboarding',
        'Second AI plan option after tapping “Generar otra opción”.',
      );
    }

    await clickButton(page, 'Activar mi plan');
    await waitForText(page, 'Hola, soy', 45000);

    // ── Main tabs ──
    await shot(
      page,
      'tab-home',
      'Home — Pet Mission Hub',
      '3. Main Tabs',
      'Central hub: pet, XP ring, missions, streak, goal progress, quick actions (Hablar con Evo, Check-in, Reflexión).',
    );

    // Mission interaction if available
    const missionBtn = page
      .getByRole('button')
      .filter({ hasText: /minutos|Prepara|Leer|Check-in|Camin/i })
      .first();
    if (await missionBtn.isVisible().catch(() => false)) {
      await missionBtn.click();
      await page.waitForTimeout(500);
      await shot(
        page,
        'tab-home-mission-selected',
        'Home — Mission selected',
        '3. Main Tabs',
        'Mission selected with action buttons: Completar misión, Mover a mañana, Eliminar.',
      );
      const completeBtn = page.getByRole('button', { name: 'Completar misión' });
      if (await completeBtn.isVisible().catch(() => false)) {
        await completeBtn.click();
        await page.waitForTimeout(1500);
        await shot(
          page,
          'tab-home-mission-completed',
          'Home — Mission completed feedback',
          '3. Main Tabs',
          'Celebration feedback after completing a mission: XP/coins earned and pet reaction.',
        );
      }
    }

    await page.getByRole('tab', { name: 'Progreso' }).click();
    await waitForText(page, 'TU EVOLUCIÓN', 20000);
    await shot(
      page,
      'tab-progress',
      'Progress — Tu evolución',
      '3. Main Tabs',
      'XP, level, coins, streak, badges, avatar/pet inventory, goal progress, unlockables.',
    );

    await page.getByRole('tab', { name: 'Amigos' }).click();
    await waitForText(page, 'Crecer se siente mejor juntos', 20000);
    await page.getByLabel('Buscar personas por nombre').fill('Ev');
    await page.waitForTimeout(800);
    await shot(
      page,
      'tab-friends-search',
      'Friends — Search active',
      '3. Main Tabs',
      'Friend search with active query (minimum 2 characters to search).',
    );
    await shot(
      page,
      'tab-friends',
      'Friends — Amigos y retos',
      '3. Main Tabs',
      'Social tab: friends list, incoming requests, weekly leaderboard, invite/challenge actions.',
    );

    const createChallenge = page.getByRole('button', { name: 'Crear reto' });
    if (await createChallenge.isVisible().catch(() => false)) {
      await createChallenge.scrollIntoViewIfNeeded();
      await createChallenge.click();
      await waitForText(page, 'Los retos con amigos son Pro', 10000);
      await shot(
        page,
        'friends-challenge-pro-modal',
        'Friends — Pro challenge modal',
        '3. Main Tabs',
        'Upsell modal when Free users attempt to create a friend challenge.',
      );
      await page
        .getByLabel('Cerrar')
        .click({ force: true })
        .catch(() => {});
      await page.waitForTimeout(600);
    }

    await goto(page, '/profile');
    await waitForText(page, 'Guardar preferencias', 20000);
    await shot(
      page,
      'tab-profile',
      'Profile — Perfil y preferencias',
      '3. Main Tabs',
      'User profile: name, plan, usage quotas, intensity, schedule, navigation to sub-screens.',
    );

    const devTools = page.getByText('Dev tools');
    if (await devTools.isVisible().catch(() => false)) {
      await devTools.scrollIntoViewIfNeeded();
      await shot(
        page,
        'tab-profile-dev-tools',
        'Profile — Dev tools (development)',
        '3. Main Tabs',
        'Development-only plan override controls visible in __DEV__ builds.',
      );
    }

    // ── Sub-screens (hidden tab routes; tab bar is hidden on these screens) ──
    await goto(page, '/customization');
    await waitForText(page, 'Tu avatar y tu pet', 15000);
    await shot(
      page,
      'sub-customization',
      'Customization — Avatar & Pet',
      '4. Sub-screens',
      'Avatar and pet wardrobe: equip items, preview, locked items with unlock requirements.',
    );

    await goto(page, '/notification-settings');
    await waitForText(page, 'Recordatorios', 15000);
    await shot(
      page,
      'sub-notification-settings',
      'Notification Settings',
      '4. Sub-screens',
      'Morning/night reminder toggles and notification preferences.',
    );

    await goto(page, '/privacy-settings');
    await waitForText(page, 'Privacidad y datos', 15000);
    await shot(
      page,
      'sub-privacy-settings',
      'Privacy Settings',
      '4. Sub-screens',
      'Profile visibility, leaderboard opt-in, data deletion, account deletion.',
    );

    // Delete account modal
    const deleteBtn = page.getByRole('button', { name: 'Eliminar mi cuenta' });
    if (await deleteBtn.isVisible().catch(() => false)) {
      await deleteBtn.click();
      await waitForText(page, '¿Eliminar tu cuenta?');
      await shot(
        page,
        'sub-privacy-delete-modal',
        'Privacy — Delete account modal',
        '4. Sub-screens',
        'Confirmation modal before permanent account deletion.',
      );
      const closeModal = page.getByLabel('Cerrar');
      if (await closeModal.isVisible().catch(() => false)) {
        await closeModal.click({ force: true });
      }
    }

    await goto(page, '/paywall');
    await waitForText(page, 'Free', 15000);
    await shot(
      page,
      'sub-paywall-default',
      'Paywall — Plans comparison',
      '4. Sub-screens',
      'Free / Pro / Max plan comparison with feature limits and upgrade CTAs.',
    );

    const paywallReasons = [
      { reason: 'ai-limit', label: 'AI limit reached' },
      { reason: 'checkin-limit', label: 'Check-in limit reached' },
      { reason: 'plan-item', label: 'Plan item locked' },
      { reason: 'friend-challenge', label: 'Friend challenge locked' },
    ];
    for (const { reason, label } of paywallReasons) {
      await goto(page, `/paywall?reason=${reason}`);
      await page.waitForTimeout(1000);
      await shot(
        page,
        `sub-paywall-${reason}`,
        `Paywall — ${label}`,
        '4. Sub-screens',
        `Contextual paywall opened with reason=${reason} query param.`,
      );
    }

    // Coach, check-ins from home
    await goto(page, '/');
    await waitForText(page, 'Hola, soy', 20000);

    await page.getByRole('button', { name: 'Hablar con Evo' }).click();
    await waitForText(page, 'Hablar con Evo', 15000);
    await shot(
      page,
      'sub-coach',
      'Coach — Hablar con Evo',
      '4. Sub-screens',
      'AI coach conversation screen with message input and usage limits.',
    );

    await goto(page, '/');
    await page.getByRole('button', { name: 'Check-in de mañana' }).click();
    await waitForText(page, 'Check-in con Evo', 15000);
    await shot(
      page,
      'sub-morning-checkin',
      'Morning Check-in',
      '4. Sub-screens',
      'Guided morning check-in to adjust the day’s plan and energy.',
    );

    await goto(page, '/');
    await page.getByRole('button', { name: 'Reflexión nocturna' }).click();
    await waitForText(page, 'Reflexión con Evo', 15000);
    await shot(
      page,
      'sub-night-reflection',
      'Night Reflection',
      '4. Sub-screens',
      'Private end-of-day reflection with mood and gratitude prompts.',
    );

    // 404
    await goto(page, '/this-route-does-not-exist');
    await waitForText(page, 'Ruta no encontrada');
    await shot(
      page,
      'system-404',
      '404 — Route not found',
      '5. System',
      'Fallback screen for unknown routes with link back to home.',
    );

    const html = buildHtml();
    const htmlPath = path.join(OUT_DIR, 'index.html');
    await writeFile(htmlPath, html, 'utf8');
    console.log(`\nDone: ${captures.length} screenshots`);
    console.log(`HTML: ${htmlPath}`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
