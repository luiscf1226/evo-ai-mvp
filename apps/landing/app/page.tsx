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
    title: 'Define lo que quieres superar',
    copy: 'Una meta ambiciosa, en tus palabras. El punto de partida de tu siguiente nivel.',
    accent: 'mint',
  },
  {
    number: '02',
    title: 'Recibe misiones hechas para avanzar',
    copy: 'Evo AI convierte lo grande en retos diarios claros, alcanzables y diseñados para que superes tu versión de ayer.',
    accent: 'lavender',
  },
  {
    number: '03',
    title: 'Mide cómo te estás superando',
    copy: 'Gana XP, construye rachas y desbloquea recompensas mientras tu progreso deja de ser invisible.',
    accent: 'coral',
  },
];

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Evo AI',
  applicationCategory: 'LifestyleApplication',
  operatingSystem: 'iOS, Android',
  description:
    'Un companion de IA que te ayuda a no conformarte, superar tus límites y convertir tus metas en progreso real con misiones diarias y Orbit.',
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
            Quiero superarme
          </a>
        </div>
      </header>

      <section className="hero shell" id="inicio">
        <div className="hero-copy">
          <div className="eyebrow">
            <span>✦</span> No te conformes. Supera. Evoluciona.
          </div>
          <h1>
            Conviértete en quien <em>quieres ser.</em>
          </h1>
          <p className="hero-subline">
            Menos estancarte. <strong>No te conformes</strong> con lo de ayer.
          </p>
          <p className="hero-lead">
            Evo AI es tu companion de IA para crecer de verdad: convierte metas ambiciosas en
            misiones diarias, te reta a avanzar con Orbit a tu lado y hace visible cada paso con
            XP, rachas y recompensas.
          </p>
          <ul className="hero-highlights" aria-label="Qué incluye Evo AI">
            <li>Misiones diarias hechas para ti</li>
            <li>Orbit, tu aliado que te empuja a más</li>
            <li>Progreso visible: niveles, rachas y XP</li>
          </ul>
          <div id="lista-de-espera">
            <ReleaseAction />
          </div>
          <div className="hero-links">
            <a href="#como-funciona">Ver cómo funciona</a>
            <a href="#acceso-anticipado">Unirme a la lista</a>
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
          <span>Mejora constante</span>
          <i>✦</i>
          <span>Retos diarios</span>
          <i>✦</i>
          <span>Progreso que se ve</span>
          <i>✦</i>
          <span>Supera tu mejor versión</span>
          <i>✦</i>
        </div>
      </section>

      <section className="how shell section" id="como-funciona">
        <Reveal className="section-heading">
          <p className="kicker">El sistema para subir de nivel</p>
          <h2>
            Menos estancarte.
            <br />
            <em>Más superarte.</em>
          </h2>
          <p>
            No necesitas reinventarte de un día para otro. Necesitas un sistema que te empuje a
            mejorar, un paso a la vez.
          </p>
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
                Nivel superado <b>+20 XP</b>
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
            <p className="kicker kicker--light">Tu aliado para mejorar</p>
            <h2>
              Conoce a Orbit.
              <br />
              <em>El companion que te empuja a más.</em>
            </h2>
            <p>
              Orbit te reta a empezar, celebra cada avance y ajusta el ritmo cuando la vida se
              complica. No te juzga. Te empuja a ser mejor — a tu ritmo, sin frenarte.
            </p>
            <ul>
              <li>
                <span>01</span> Misiones que elevan tu nivel según tu energía
              </li>
              <li>
                <span>02</span> Conversaciones para romper bloqueos y seguir
              </li>
              <li>
                <span>03</span> Celebraciones que hacen visible tu evolución
              </li>
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="progress-section shell section">
        <Reveal className="progress-copy">
          <p className="kicker">Prueba de que estás mejorando</p>
          <h2>
            Cada día un poco
            <br />
            <em>más lejos.</em>
          </h2>
          <p>
            Cada misión te acerca a tu mejor versión. Evo AI convierte tu constancia en niveles,
            rachas y victorias que puedes ver — y en ganas de seguir superándote.
          </p>
        </Reveal>

        <Reveal className="progress-board">
          <div className="level-card">
            <span>Tu nivel</span>
            <strong>07</strong>
            <small>En ascenso</small>
          </div>
          <div className="streak-card">
            <span>Racha de mejora</span>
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
            <small>Una misión más y subes de nivel.</small>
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
          <p className="kicker">Empieza a superarte antes que nadie</p>
          <h2>
            Tu mejor versión
            <br />
            no se construye sola.
          </h2>
          <p>
            Únete a la lista y sé de los primeros en usar Evo AI para mejorar más rápido, con más
            claridad y sin perder el impulso.
          </p>
          <ReleaseAction compact />
        </Reveal>
      </section>

      <footer className="site-footer shell">
        <a aria-label="Evo AI, inicio" className="brand brand--footer" href="#inicio">
          <Image alt="Evo AI" src={logo} />
        </a>
        <p>Mejora cada día. Supera tus límites.</p>
        <nav aria-label="Legal">
          <a href="/privacidad">Privacidad</a>
          <a href="#acceso-anticipado">Acceso anticipado</a>
        </nav>
        <small>© {new Date().getFullYear()} Evo AI</small>
      </footer>
    </main>
  );
}
