import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import logo from '../../../../assets/evo-ai-logo-horizontal.png';

export const metadata: Metadata = {
  title: 'Privacidad',
  description: 'Información sobre el uso de datos en la lista de espera de Evo AI.',
};

export default function PrivacyPage() {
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
        <p className="kicker">Lista de espera</p>
        <h1>Tu correo es tuyo.</h1>
        <p className="notice">
          Esta página explica únicamente cómo tratamos los datos enviados desde la landing de acceso
          anticipado. La política completa de la aplicación será publicada antes de su lanzamiento.
        </p>

        <h2>Qué guardamos</h2>
        <p>
          Guardamos el correo electrónico que proporcionas, la fecha de consentimiento, el idioma y
          la fuente del registro. No solicitamos contraseñas, información financiera ni datos sobre
          tus metas en esta página.
        </p>

        <h2>Para qué lo usamos</h2>
        <p>
          Usamos el correo exclusivamente para enviarte novedades relevantes sobre Evo AI,
          invitaciones al acceso anticipado y avisos de lanzamiento. No vendemos tu información.
        </p>

        <h2>Dónde se almacena</h2>
        <p>
          Los registros se almacenan en Convex, el proveedor de base de datos utilizado por Evo AI.
          Aplicamos controles técnicos para validar la información y evitar registros duplicados.
        </p>

        <h2>Tus opciones</h2>
        <p>
          Podrás darte de baja desde cualquier correo que enviemos. Antes de publicar la landing en
          producción se añadirá el correo oficial de privacidad para solicitar acceso o eliminación
          de tus datos.
        </p>

        <p>
          <strong>Última actualización:</strong> 8 de agosto de 2026.
        </p>
      </article>
    </main>
  );
}
