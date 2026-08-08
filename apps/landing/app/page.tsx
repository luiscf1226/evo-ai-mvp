import Image from 'next/image';
import { headers } from 'next/headers';

import logo from '../../../assets/evo-ai-logo-horizontal.png';
import petCelebration from '../../../assets/mvp/pet-celebration.png';
import petEncouragement from '../../../assets/mvp/pet-encouragement.png';
import petGreeting from '../../../assets/mvp/pet-greeting.png';
import { HeroMotion, Reveal } from '@/components/motion-layer';
import { WaitlistForm } from '@/components/waitlist-form';

const steps = [
  {
    number: '01',
    title: 'Cuéntale qué quieres cambiar',
    copy: 'Una meta real, en tus palabras. Sin plantillas eternas ni configuraciones complicadas.',
    accent: 'mint',
  },
  {
    number: '02',
    title: 'Recibe misiones que sí caben en tu día',
    copy: 'Evo AI convierte lo grande en pasos pequeños, claros y ajustados a tu ritmo.',
    accent: 'lavender',
  },
  {
    number: '03',
    title: 'Mira cómo evoluciona tu progreso',
    copy: 'Gana XP, crea rachas y desbloquea recompensas mientras avanzas de verdad.',
    accent: 'coral',
  },
];

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Evo AI',
  applicationCategory: 'LifestyleApplication',
  operatingSystem: 'iOS, Android',
  description: 'Un companion de IA que convierte metas personales en pequeñas misiones diarias.',
  inLanguage: 'es',
};

function ReleaseAction({ compact = false }: { compact?: boolean }) {
  const links = [
    { href: process.env.NEXT_PUBLIC_TESTFLIGHT_URL, label: 'Probar en TestFlight' },
    { href: process.env.NEXT_PUBLIC_APP_STORE_URL, label: 'Descargar para iPhone' },
    { href: process.env.NEXT_PUBLIC_GOOGLE_PLAY_URL, label: 'Descargar para Android' },
  ].filter((link): link is { href: string; label: string } => Boolean(link.href));

  if (links.length === 0) {
    return <WaitlistForm compact={compact} />;
  }

  return (
    <div className={compact ? 'store-actions store-actions--compact' : 'store-actions'}>
      {links.map((link) => (
        <a href={link.href} key={link.label} rel="noreferrer" target="_blank">
          {link.label}
          <span aria-hidden="true">↗</span>
        </a>
      ))}
    </div>
  );
}

export default async function HomePage() {
  const nonce = (await headers()).get('x-nonce') || undefined;

  return (
    <main>
      <script
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, '\\u003c'),
        }}
        nonce={nonce}
        type="application/ld+json"
      />

      <header className="site-header shell">
        <a aria-label="Evo AI, inicio" className="brand" href="#inicio">
          <Image alt="Evo AI" priority src={logo} />
        </a>
        <div className="header-actions">
          <span className="release-pill">
            <i /> Próximamente
          </span>
          <a className="header-cta" href="#lista-de-espera">
            Únete a la beta
          </a>
        </div>
      </header>

      <section className="hero shell" id="inicio">
        <div className="hero-copy">
          <div className="eyebrow">
            <span>✦</span> Tu companion de crecimiento
          </div>
          <h1>
            Haz que tus metas <em>se muevan.</em>
          </h1>
          <p className="hero-lead">
            Evo AI transforma eso que quieres lograr en pequeñas misiones diarias y te acompaña para
            que cada paso se sienta visible.
          </p>
          <div id="lista-de-espera">
            <ReleaseAction />
          </div>
          <div className="availability">
            <span className="availability__icons" aria-hidden="true">
              ● ●
            </span>
            <span>Acceso anticipado · Próximamente en iOS y Android</span>
          </div>
        </div>

        <HeroMotion>
          <Image
            alt="Orbit, el companion de Evo AI, rodeado de misiones y señales de progreso"
            fill
            priority
            sizes="(max-width: 860px) 92vw, 48vw"
            src={petGreeting}
          />
        </HeroMotion>
      </section>

      <section aria-label="Principios de Evo AI" className="signal-strip">
        <div className="signal-track">
          <span>Metas reales</span>
          <i>✦</i>
          <span>Pasos pequeños</span>
          <i>✦</i>
          <span>Progreso visible</span>
          <i>✦</i>
          <span>Un companion contigo</span>
          <i>✦</i>
        </div>
      </section>

      <section className="how shell section" id="como-funciona">
        <Reveal className="section-heading">
          <p className="kicker">Así se siente avanzar</p>
          <h2>
            Menos presión.
            <br />
            <em>Más movimiento.</em>
          </h2>
          <p>No necesitas cambiar toda tu vida hoy. Solo saber cuál es tu siguiente paso.</p>
        </Reveal>

        <div className="steps-grid">
          {steps.map((step) => (
            <Reveal className={`step-card step-card--${step.accent}`} key={step.number}>
              <span className="step-card__number">{step.number}</span>
              <div className="step-card__spark" aria-hidden="true">
                ✦
              </div>
              <h3>{step.title}</h3>
              <p>{step.copy}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="companion-section section">
        <div className="shell companion-layout">
          <Reveal className="companion-gallery">
            <div className="pet-card pet-card--main">
              <Image
                alt="Orbit celebrando una misión completada"
                fill
                sizes="(max-width: 760px) 70vw, 32vw"
                src={petCelebration}
              />
              <span className="pet-caption">
                Misión completada <b>+20 XP</b>
              </span>
            </div>
            <div className="pet-card pet-card--small pet-card--one">
              <Image alt="Orbit saludando" fill sizes="180px" src={petGreeting} />
            </div>
            <div className="pet-card pet-card--small pet-card--two">
              <Image alt="Orbit animándote" fill sizes="180px" src={petEncouragement} />
            </div>
          </Reveal>

          <Reveal className="companion-copy">
            <p className="kicker kicker--light">No es otra lista de tareas</p>
            <h2>
              Conoce a Orbit.
              <br />
              <em>Tu progreso tiene compañía.</em>
            </h2>
            <p>
              Orbit te ayuda a empezar, celebra cuando avanzas y ajusta el camino cuando la vida
              cambia. No te juzga. No te abruma. Se mueve contigo.
            </p>
            <ul>
              <li>
                <span>01</span> Misiones adaptadas a tu energía y tiempo
              </li>
              <li>
                <span>02</span> Conversaciones para desbloquear el siguiente paso
              </li>
              <li>
                <span>03</span> Celebraciones que hacen tangible tu constancia
              </li>
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="progress-section shell section">
        <Reveal className="progress-copy">
          <p className="kicker">Tu evolución, a la vista</p>
          <h2>
            Lo pequeño también
            <br />
            <em>cuenta.</em>
          </h2>
          <p>
            Cada misión suma. Evo AI convierte tu constancia en una historia que puedes ver,
            celebrar y seguir construyendo.
          </p>
        </Reveal>

        <Reveal className="progress-board">
          <div className="level-card">
            <span>Tu nivel</span>
            <strong>07</strong>
            <small>Explorador</small>
          </div>
          <div className="streak-card">
            <span>Racha actual</span>
            <strong>🔥 12 días</strong>
            <div className="week-dots" aria-label="Cinco de siete días completados">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i className="empty" />
              <i className="empty" />
            </div>
          </div>
          <div className="xp-card">
            <div>
              <span>Siguiente nivel</span>
              <b>320 / 400 XP</b>
            </div>
            <div className="xp-track">
              <i />
            </div>
            <small>Una misión más y estás más cerca.</small>
          </div>
          <div className="reward-orb" aria-hidden="true">
            ✦
          </div>
        </Reveal>
      </section>

      <section className="final-cta section" id="acceso-anticipado">
        <div className="final-cta__orb final-cta__orb--one" />
        <div className="final-cta__orb final-cta__orb--two" />
        <Reveal className="final-cta__content shell">
          <span className="final-star">✦</span>
          <p className="kicker">Sé de las primeras personas</p>
          <h2>
            Tu siguiente versión
            <br />
            ya quiere conocerte.
          </h2>
          <p>Únete a la lista y recibe una invitación cuando abramos el acceso anticipado.</p>
          <ReleaseAction compact />
        </Reveal>
      </section>

      <footer className="site-footer shell">
        <a aria-label="Evo AI, inicio" className="brand brand--footer" href="#inicio">
          <Image alt="Evo AI" src={logo} />
        </a>
        <p>Pequeños pasos. Evolución real.</p>
        <nav aria-label="Legal">
          <a href="/privacidad">Privacidad</a>
          <a href="#acceso-anticipado">Acceso anticipado</a>
        </nav>
        <small>© {new Date().getFullYear()} Evo AI</small>
      </footer>
    </main>
  );
}
