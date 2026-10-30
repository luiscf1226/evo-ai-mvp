import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('frontend-review-part-1');
const shotsDir = path.join(root, 'screenshots');
await mkdir(shotsDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
});
const context = await browser.newContext({
  viewport: { width: 430, height: 932 },
  deviceScaleFactor: 1,
  colorScheme: 'light',
  locale: 'es-HN',
});
const page = await context.newPage();
page.setDefaultTimeout(20_000);

const captures = [];
async function capture(id, title, phase, description, options = {}) {
  await page.waitForTimeout(options.settle ?? 500);
  const filename = `${String(captures.length + 1).padStart(2, '0')}-${id}.png`;
  await page.screenshot({
    path: path.join(shotsDir, filename),
    fullPage: options.fullPage ?? true,
    animations: 'disabled',
  });
  captures.push({
    id,
    title,
    phase,
    description,
    filename,
    url: new URL(page.url()).pathname + new URL(page.url()).search,
  });
  console.log(`captured ${filename}`);
}

async function goto(route, heading) {
  await page.goto(`http://localhost:8081${route}`, { waitUntil: 'domcontentloaded' });
  if (heading) await page.getByText(heading, { exact: false }).first().waitFor();
}

async function clickText(text) {
  await page.getByText(text, { exact: true }).first().click();
}

async function scrollToEnd() {
  await page.evaluate(() => {
    const candidates = [...document.querySelectorAll('*')].filter(
      (element) => element.scrollHeight > element.clientHeight + 24,
    );
    const target = candidates.sort((left, right) => right.scrollHeight - left.scrollHeight)[0];
    if (target) target.scrollTop = target.scrollHeight;
  });
  await page.waitForTimeout(250);
}

try {
  await goto('/welcome', 'Convierte tus metas');
  await capture(
    'welcome',
    'Bienvenida',
    'Acceso',
    'Primera impresión, propuesta de valor y CTA principal.',
  );

  await clickText('Comenzar mi evolución');
  await page.getByText('Tu evolución te espera').waitFor();
  await capture('sign-in', 'Ingresar', 'Acceso', 'Formulario de acceso para una cuenta existente.');

  await page.getByRole('tab', { name: 'Crear cuenta' }).click();
  await capture('sign-up', 'Crear cuenta', 'Acceso', 'Alta Free con nombre, correo y contraseña.');

  await page.getByLabel('Tu nombre').fill('Revisión Frontend');
  await page.getByLabel('Correo').fill('correo-invalido');
  await page.getByRole('textbox', { name: 'Contraseña' }).fill('corta');
  await clickText('Crear mi cuenta gratis');
  await page.getByText('Ingresa un correo electrónico válido.').waitFor();
  await capture(
    'sign-up-validation',
    'Validación de alta',
    'Acceso',
    'Estado de error con validación local y recuperación inmediata.',
  );

  const unique = Date.now();
  await page.getByLabel('Tu nombre').fill('Revisión Frontend');
  await page.getByLabel('Correo').fill(`frontend-review-${unique}@example.com`);
  await page.getByRole('textbox', { name: 'Contraseña' }).fill(`EvoReview${unique}`);
  await clickText('Crear mi cuenta gratis');
  await page.getByText('Vamos a construir algo', { exact: false }).waitFor({ timeout: 30_000 });
  await capture(
    'onboarding-intro',
    'Onboarding · Introducción',
    'Onboarding',
    'Orbit explica el proceso de configuración inicial.',
  );

  await clickText('Conocer a Evo');
  await page.getByText('¿Qué quieres mejorar primero?').waitFor();
  await capture(
    'onboarding-areas-empty',
    'Onboarding · Áreas',
    'Onboarding',
    'Selección múltiple de áreas; continuar permanece inactivo sin elección.',
  );
  await clickText('Salud y bienestar');
  await clickText('Crecimiento personal');
  await capture(
    'onboarding-areas-selected',
    'Onboarding · Áreas seleccionadas',
    'Onboarding',
    'Dos áreas activas y confirmación visual de selección.',
  );
  await clickText('Continuar');

  await page.getByText('¿Qué quieres lograr y por qué importa?').waitFor();
  await capture(
    'onboarding-goal-empty',
    'Onboarding · Objetivo',
    'Onboarding',
    'Entrada abierta para expresar intención, motivación y contexto.',
  );
  await page.getByLabel('Usar voz, próximamente').click();
  await page.getByText('La voz se habilitará después.', { exact: false }).waitFor();
  await capture(
    'onboarding-goal-voice',
    'Onboarding · Voz próximamente',
    'Onboarding',
    'Divulgación del estado futuro de entrada por voz.',
  );
  await clickText('Quiero tener más disciplina.');
  await capture(
    'onboarding-goal-filled',
    'Onboarding · Objetivo completado',
    'Onboarding',
    'Prompt rápido aplicado al campo y CTA habilitado.',
  );
  await clickText('Esto es lo que quiero');

  await page.getByText('¿Cómo quieres que Orbit te acompañe?').waitFor();
  await capture(
    'onboarding-pet',
    'Onboarding · Compañero',
    'Onboarding',
    'Elección del tono de acompañamiento de Orbit.',
  );
  await clickText('Orbit Impulso');
  await capture(
    'onboarding-pet-selected',
    'Onboarding · Compañero seleccionado',
    'Onboarding',
    'Estado seleccionado para la personalidad energética.',
  );
  await clickText('Elegir este compañero');

  await page.getByText('Elige cómo comienza tu evolución').waitFor();
  await capture(
    'onboarding-avatar',
    'Onboarding · Avatar',
    'Onboarding',
    'Elección de la forma Evo inicial.',
  );
  await clickText('Evo Cosmos');
  await capture(
    'onboarding-avatar-selected',
    'Onboarding · Avatar seleccionado',
    'Onboarding',
    'Estado seleccionado para Evo Cosmos.',
  );
  await clickText('Crear mi primer plan');

  await page.getByText('Preparando tu punto de partida').waitFor();
  await capture(
    'onboarding-preparing',
    'Onboarding · Preparando',
    'Onboarding',
    'Transición entre preferencias guardadas y generación del plan.',
    { fullPage: false, settle: 100 },
  );
  await page.getByText('Tu primer plan está listo').waitFor({ timeout: 45_000 });
  await capture(
    'plan-preview',
    'Vista previa del plan',
    'Onboarding',
    'Meta, hitos, tres misiones, recompensas y acciones de aceptación/ajuste.',
  );
  await scrollToEnd();
  await capture(
    'plan-preview-actions',
    'Vista previa del plan · Acciones',
    'Onboarding',
    'Cierre del plan con recompensa total, regeneración, ajuste y activación.',
  );

  await clickText('Activar mi plan');
  await page.getByText('TU COMPAÑERO DE HOY').waitFor({ timeout: 30_000 });
  await capture(
    'home',
    'Home · Pet Mission Hub',
    'Día a día',
    'Centro diario con nivel, racha, coins, mascota, misiones y accesos rápidos.',
  );
  await scrollToEnd();
  await capture(
    'home-lower',
    'Home · Objetivo y recompensas',
    'Día a día',
    'Sección inferior con objetivo principal, próxima recompensa y accesos rápidos.',
  );

  await clickText('Completar misión');
  await page.getByText(/XP · \+\d+ coins/).waitFor({ timeout: 20_000 });
  await capture(
    'home-mission-complete',
    'Home · Misión completada',
    'Día a día',
    'Feedback de recompensa y retiro de la misión completada.',
  );

  await clickText('Check-in de mañana');
  await page.getByText('¿Cómo amaneciste?').waitFor();
  await capture(
    'morning-checkin',
    'Check-in de mañana',
    'Día a día',
    'Estado inicial: ánimo, energía, tiempo, prioridad y obstáculo.',
  );
  await clickText('Bien');
  await clickText('Media');
  await clickText('45 min');
  await page.getByLabel('Prioridad de hoy').fill('Mantener mi rutina sin exigirme demasiado.');
  await page.getByLabel('Obstáculo de hoy').fill('Una tarde con poco tiempo disponible.');
  await capture(
    'morning-checkin-filled',
    'Check-in de mañana · Completado',
    'Día a día',
    'Formulario completo antes de pedir una reorganización a Evo.',
  );
  await clickText('Organizar mi día con Evo');
  await page.waitForTimeout(2500);
  await capture(
    'morning-checkin-result',
    'Check-in de mañana · Resultado',
    'Día a día',
    'Sugerencia generada o estado real de límite/error devuelto por el backend.',
  );
  await goto('/', 'TU COMPAÑERO DE HOY');

  await clickText('Reflexión nocturna');
  await page.getByText('¿Cómo te fue hoy?').waitFor();
  await capture(
    'night-reflection',
    'Reflexión nocturna',
    'Día a día',
    'Entrada privada de cierre del día y contexto del acompañamiento.',
  );
  await page
    .getByLabel('Reflexión del día')
    .fill('Hoy avancé en mi primera misión, pero me costó sostener la energía por la tarde.');
  await capture(
    'night-reflection-filled',
    'Reflexión nocturna · Completada',
    'Día a día',
    'Texto listo para revisión asistida.',
  );
  await clickText('Revisar mi día con Evo');
  await page.waitForTimeout(2500);
  await capture(
    'night-reflection-result',
    'Reflexión nocturna · Resultado',
    'Día a día',
    'Sugerencia generada o estado real de límite/error devuelto por el backend.',
  );

  await goto('/coach', 'Hablar con Evo');
  await capture(
    'coach',
    'Hablar con Evo',
    'Coaching',
    'Conversación breve con contador de uso y respuestas rápidas.',
  );
  const quickReply = page.getByText('Me cuesta empezar', { exact: true });
  if (await quickReply.count()) await quickReply.click();
  else await page.getByLabel('Mensaje para Evo').fill('Me cuesta empezar.');
  await capture(
    'coach-composed',
    'Hablar con Evo · Mensaje preparado',
    'Coaching',
    'Respuesta rápida trasladada al campo de composición.',
  );
  await clickText('Enviar a Evo');
  await page.waitForTimeout(2500);
  await capture(
    'coach-response',
    'Hablar con Evo · Respuesta',
    'Coaching',
    'Conversación actualizada o estado real de límite/error.',
  );

  await goto('/progress', 'Nivel');
  await capture(
    'progress',
    'Progreso',
    'Progreso',
    'Nivel, XP, coins, racha, meta, avatar, pet y recompensas.',
  );
  await scrollToEnd();
  await capture(
    'progress-rewards',
    'Progreso · Recompensas',
    'Progreso',
    'Sección inferior con historial y recompensas bloqueadas/desbloqueadas.',
  );

  await goto('/customization', 'Tu avatar y tu pet');
  await capture(
    'customization-avatar',
    'Vestidor · Avatar',
    'Progreso',
    'Catálogo real de elementos equipados, desbloqueables y bloqueados.',
  );
  await scrollToEnd();
  await capture(
    'customization-avatar-lower',
    'Vestidor · Avatar inferior',
    'Progreso',
    'Resto del catálogo de avatar y requisitos de desbloqueo.',
  );
  await clickText('Pet');
  await capture(
    'customization-pet',
    'Vestidor · Pet',
    'Progreso',
    'Cambio de categoría dentro del mismo vestidor.',
  );
  await scrollToEnd();
  await capture(
    'customization-pet-lower',
    'Vestidor · Pet inferior',
    'Progreso',
    'Resto del catálogo de pet y requisitos de desbloqueo.',
  );
  const lockedPlanCard = page
    .locator('[role="button"][aria-label*="Requiere plan"]:not([aria-disabled="true"])')
    .first();
  if (await lockedPlanCard.count()) {
    await lockedPlanCard.click();
    await page.waitForTimeout(300);
    await capture(
      'customization-plan-lock',
      'Vestidor · Ítem por plan',
      'Progreso',
      'Modal contextual para un artículo que requiere un plan superior.',
    );
    await page
      .getByText('Ahora no', { exact: true })
      .click()
      .catch(() => page.keyboard.press('Escape'));
  }

  await goto('/friends', 'Crecer se siente mejor juntos');
  await capture(
    'friends',
    'Amigos',
    'Social',
    'Búsqueda, solicitudes, círculo cercano y estado social vacío/actual.',
  );
  await scrollToEnd();
  await capture(
    'friends-lower',
    'Amigos · Círculo',
    'Social',
    'Solicitudes, equipo cercano y privacidad social en la parte inferior.',
  );
  await clickText('Crear reto');
  await page.waitForTimeout(300);
  await capture(
    'friends-challenge-gate',
    'Reto con amigos · Gate Pro',
    'Social',
    'Límite contextual para crear retos desde un plan Free.',
  );
  const later = page.getByText('Ahora no', { exact: true });
  if (await later.count()) await later.click();

  await goto('/profile', 'Perfil');
  await capture(
    'profile',
    'Perfil',
    'Cuenta',
    'Resumen de cuenta, plan, límites, navegación y preferencias personales.',
  );
  await scrollToEnd();
  await capture(
    'profile-preferences',
    'Perfil · Preferencias',
    'Cuenta',
    'Días activos, horarios, intensidad y guardado de preferencias.',
  );

  await goto('/notification-settings', 'Recordatorios');
  await capture(
    'notifications',
    'Recordatorios',
    'Cuenta',
    'Permisos, tipos de aviso y dos horarios configurables.',
  );
  await scrollToEnd();
  await capture(
    'notifications-times',
    'Recordatorios · Horarios',
    'Cuenta',
    'Horarios de mañana/noche y acción de guardado.',
  );

  await goto('/privacy-settings', 'Privacidad y datos');
  await capture(
    'privacy',
    'Privacidad y datos',
    'Cuenta',
    'Visibilidad, leaderboard, historial y acciones destructivas.',
  );
  await scrollToEnd();
  await capture(
    'privacy-data-actions',
    'Privacidad · Acciones de datos',
    'Cuenta',
    'Eliminación de historial y zona de eliminación de cuenta.',
  );
  await clickText('Eliminar mi cuenta');
  await page.waitForTimeout(300);
  await capture(
    'delete-account-modal',
    'Eliminar cuenta · Confirmación',
    'Cuenta',
    'Confirmación final con consecuencias explicadas.',
  );
  await clickText('Cancelar');

  await goto('/paywall', 'Elige tu plan');
  await capture(
    'paywall',
    'Planes',
    'Monetización',
    'Comparativa Free, Pro y Max más restauración de compras.',
  );
  await scrollToEnd();
  await capture(
    'paywall-lower',
    'Planes · Comparativa inferior',
    'Monetización',
    'Final de la comparativa y restauración de compras.',
  );
  await goto('/paywall?reason=ai-limit', 'Elige tu plan');
  await capture(
    'paywall-ai-limit',
    'Planes · Límite de IA',
    'Monetización',
    'Mensaje contextual cuando se agotan acciones con IA.',
  );
  await goto('/paywall?reason=checkin-limit', 'Elige tu plan');
  await capture(
    'paywall-checkin-limit',
    'Planes · Límite de check-in',
    'Monetización',
    'Mensaje contextual desde check-in o reflexión.',
  );
  await goto('/paywall?reason=friend-challenge', 'Elige tu plan');
  await capture(
    'paywall-friend-challenge',
    'Planes · Reto con amigos',
    'Monetización',
    'Mensaje contextual desde un reto social bloqueado.',
  );

  await writeFile(path.join(root, 'captures.json'), `${JSON.stringify(captures, null, 2)}\n`);
  console.log(`complete: ${captures.length} screenshots`);
} finally {
  await browser.close();
}
