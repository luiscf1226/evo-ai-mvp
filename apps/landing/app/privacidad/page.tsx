import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import logo from '../../../../assets/evo-ai-logo-horizontal.png';

export const metadata: Metadata = {
  title: 'Política de privacidad',
  description:
    'Cómo Evo AI trata los datos personales de la aplicación móvil y de la lista de espera.',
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
        <p className="kicker">Legal</p>
        <h1>Política de privacidad</h1>
        <p className="notice">
          Esta política describe cómo Evo AI (&quot;nosotros&quot;) trata datos personales en la
          aplicación móvil (`com.lcfapps.evoai`) y en la lista de espera de esta web. Al usar Evo AI
          aceptas esta política.
        </p>

        <p>
          <strong>Última actualización:</strong> 9 de agosto de 2026.
          <br />
          <strong>Contacto de privacidad:</strong>{' '}
          <a href="mailto:luiscf1226@gmail.com">luiscf1226@gmail.com</a>
        </p>

        <h2>1. Qué es Evo AI</h2>
        <p>
          Evo AI es una aplicación de crecimiento personal con un compañero virtual que ayuda a
          definir objetivos, generar planes con inteligencia artificial y completar misiones
          diarias. No es un servicio médico, terapéutico ni de emergencia.
        </p>

        <h2>2. Datos que recopilamos</h2>
        <ul>
          <li>
            <strong>Cuenta:</strong> nombre, correo electrónico, contraseña (hash), zona horaria.
          </li>
          <li>
            <strong>Contenido del usuario:</strong> objetivos, onboarding, mensajes al coach,
            check-ins y reflexiones.
          </li>
          <li>
            <strong>Progreso:</strong> misiones, XP, monedas, nivel, rachas y desbloqueos.
          </li>
          <li>
            <strong>Social:</strong> amistades, retos y aparición en leaderboards según tu
            configuración de privacidad.
          </li>
          <li>
            <strong>Suscripción:</strong> plan (Free/Pro/Max), estado e identificadores de compra
            vía App Store, Google Play y RevenueCat. No procesamos números de tarjeta.
          </li>
          <li>
            <strong>Uso y diagnóstico:</strong> eventos de producto y errores técnicos (PostHog),
            sin el contenido privado de tus mensajes.
          </li>
          <li>
            <strong>Técnicos:</strong> token de notificaciones push y plataforma del dispositivo.
          </li>
          <li>
            <strong>Lista de espera (web):</strong> correo, fecha de consentimiento, idioma y fuente
            del registro.
          </li>
        </ul>

        <h2>3. Inteligencia artificial</h2>
        <p>
          Las funciones de IA envían el contenido necesario (por ejemplo tu mensaje o reflexión) a
          Anthropic para generar una respuesta. El backend solo envía lo requerido para la función.
          La analítica no registra el contenido real de esos mensajes.
        </p>

        <h2>4. Con quién compartimos datos</h2>
        <p>
          No vendemos datos personales. Compartimos información solo con proveedores necesarios:
        </p>
        <ul>
          <li>Convex (base de datos y backend)</li>
          <li>Anthropic (procesamiento de IA)</li>
          <li>PostHog (analítica de producto)</li>
          <li>RevenueCat y las tiendas de apps (suscripciones)</li>
          <li>Expo / servicios de notificaciones push</li>
        </ul>

        <h2>5. Retención y eliminación</h2>
        <p>
          Conservamos tus datos mientras tu cuenta esté activa. Puedes eliminar tu cuenta en la app
          desde Perfil → Privacidad y datos → Eliminar mi cuenta. Al eliminarla borramos tu perfil,
          progreso, conversaciones y relaciones, revocamos sesiones y anonimizamos el registro de
          cuenta. Los registros de facturación de Apple, Google o RevenueCat siguen las políticas de
          esos proveedores. Eliminar la cuenta no cancela automáticamente una suscripción de la
          tienda.
        </p>

        <h2>6. Tus derechos</h2>
        <p>
          Según tu país, puedes solicitar acceso, corrección, eliminación o exportación de tus
          datos, o oponerte a ciertos usos. Escríbenos a{' '}
          <a href="mailto:luiscf1226@gmail.com">luiscf1226@gmail.com</a>.
        </p>

        <h2>7. Menores</h2>
        <p>
          Evo AI no está dirigida a menores de 13 años. Si crees que un menor nos proporcionó datos,
          contáctanos para eliminarlos.
        </p>

        <h2>8. Seguridad y cambios</h2>
        <p>
          Aplicamos controles técnicos razonables (autenticación, autorización en el servidor y
          cifrado en tránsito). Podemos actualizar esta política; publicaremos la fecha de la última
          actualización y, para cambios materiales, avisaremos en la app cuando sea posible.
        </p>

        <p>
          Ver también los <Link href="/terminos">Términos de uso</Link>.
        </p>
      </article>
    </main>
  );
}
