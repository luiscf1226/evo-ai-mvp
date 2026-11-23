import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import logo from '../../../../assets/evo-ai-logo-horizontal.png';

export const metadata: Metadata = {
  title: 'Términos de uso',
  description: 'Condiciones de uso de la aplicación Evo AI y de las suscripciones in-app.',
};

export default function TermsPage() {
  return (
    <main className="privacy-page">
      <header className="site-header shell">
        <Link aria-label="Volver a Evo AI" className="brand" href="/">
          <Image alt="Evo AI" priority src={logo} />
        </Link>
        <Link className="header-cta" href="/">
          Volver al inicio
        </Link>
      </header>

      <article className="privacy-content shell">
        <p className="kicker">Legal</p>
        <h1>Términos de uso</h1>
        <p className="notice">
          Estos términos regulan el uso de la aplicación Evo AI (`com.lcfapps.evoai`) y de esta web.
          Si no estás de acuerdo, no uses el servicio.
        </p>

        <p>
          <strong>Última actualización:</strong> 9 de agosto de 2026.
          <br />
          <strong>Contacto:</strong> <a href="mailto:luiscf1226@gmail.com">luiscf1226@gmail.com</a>
        </p>

        <h2>1. El servicio</h2>
        <p>
          Evo AI ofrece herramientas de crecimiento personal, misiones diarias, gamificación y un
          compañero con asistencia de inteligencia artificial. El servicio se ofrece &quot;tal
          cual&quot; dentro de lo permitido por la ley aplicable.
        </p>

        <h2>2. No es consejo médico ni terapia</h2>
        <p>
          Evo AI no diagnostica, trata ni sustituye atención profesional de salud mental o médica.
          Si estás en crisis o en peligro, contacta servicios locales de emergencia o consulta
          recursos de tu país en{' '}
          <a href="https://www.iasp.info/suicidalthoughts/" rel="noreferrer" target="_blank">
            iasp.info/suicidalthoughts
          </a>
          .
        </p>

        <h2>3. Cuentas</h2>
        <p>
          Debes proporcionar información veraz, mantener la confidencialidad de tu acceso y tener al
          menos 13 años. Puedes eliminar tu cuenta desde la app (Perfil → Privacidad y datos). La
          eliminación borra tus datos de producto según la{' '}
          <Link href="/privacidad">Política de privacidad</Link>, pero no cancela por sí sola una
          suscripción de App Store o Google Play.
        </p>

        <h2>4. Suscripciones y compras</h2>
        <p>
          Las funciones de pago (planes Pro y Max) se ofrecen como suscripciones de renovación
          automática a través de Apple App Store o Google Play, gestionadas con RevenueCat. El
          precio y la duración se muestran en la app antes de comprar. Salvo que canceles al menos
          24 horas antes del final del periodo vigente, la suscripción se renueva y se cobra a tu
          cuenta de la tienda. Gestiona o cancela en:
        </p>
        <ul>
          <li>iOS: Ajustes → [tu nombre] → Suscripciones</li>
          <li>Android: Google Play → Pagos y suscripciones</li>
        </ul>
        <p>
          Puedes restaurar compras desde la pantalla de planes de la app. Los reembolsos se rigen
          por las políticas de Apple o Google.
        </p>

        <h2>5. Uso aceptable</h2>
        <p>
          No puedes abusar del servicio, intentar eludir límites de uso, interferir con la
          seguridad, ni usar Evo AI para actividades ilegales. Podemos suspender cuentas que violen
          estos términos.
        </p>

        <h2>6. Contenido e IA</h2>
        <p>
          Eres responsable del contenido que envías. Las respuestas de IA pueden ser incorrectas o
          incompletas; úsalas como apoyo, no como verdad absoluta. No uses la app para emergencias.
        </p>

        <h2>7. Propiedad intelectual</h2>
        <p>
          Evo AI, Orbit, la marca, el software y los activos visuales pertenecen a sus titulares. Se
          te concede una licencia limitada, no exclusiva y revocable para usar la app según estos
          términos.
        </p>

        <h2>8. Limitación de responsabilidad</h2>
        <p>
          En la máxima medida permitida por la ley, Evo AI no será responsable por daños indirectos,
          pérdida de datos, pérdida de beneficios o decisiones tomadas a partir del contenido
          generado por IA. Nada en estos términos limita derechos irrenunciables del consumidor.
        </p>

        <h2>9. Cambios</h2>
        <p>
          Podemos actualizar estos términos. La fecha de &quot;Última actualización&quot; indica la
          versión vigente. El uso continuado después de un cambio material implica aceptación cuando
          la ley lo permita.
        </p>

        <p>
          Consulta también la <Link href="/privacidad">Política de privacidad</Link>.
        </p>
      </article>
    </main>
  );
}
