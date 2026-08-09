import Image, { type StaticImageData } from 'next/image';
import { headers } from 'next/headers';

import logo from '../../../assets/evo-ai-logo-horizontal.png';
import petCelebration from '../../../assets/mvp/pet-celebration.png';
import petGreeting from '../../../assets/mvp/pet-greeting.png';
import coachScreen from '../../../docs/ui-review-part1/screenshots/32-sub-coach.png';
import homeScreen from '../../../docs/ui-review-part1/screenshots/14-tab-home.png';
import progressScreen from '../../../docs/ui-review-part1/screenshots/17-tab-progress.png';
import { HeroMotion, Reveal } from '@/components/motion-layer';
import { WaitlistForm } from '@/components/waitlist-form';

const steps = [
  {
    number: '01',
    label: 'Elige tu norte',
    title: 'Cuéntale a Evo en quién te quieres convertir.',
    copy: 'Define una meta real — salud, enfoque, confianza o crecimiento — con tus propias palabras.',
    tone: 'blue',
  },
  {
    number: '02',
    label: 'Actúa hoy',
    title: 'Recibe una misión que sí cabe en tu día.',
    copy: 'Evo transforma una meta grande en pasos claros y ajusta el reto según tu energía y contexto.',
    tone: 'mint',
  },
  {
    number: '03',
    label: 'Hazlo visible',
    title: 'Mira cómo cada pequeño paso se acumula.',
    copy: 'XP, rachas, niveles y reflexiones convierten tu constancia en una historia que puedes ver.',
    tone: 'violet',
  },
];

const screens: Array<{
  image: StaticImageData;
  eyebrow: string;
  title: string;
  copy: string;
  className: string;
}> = [
  {
    image: progressScreen,
    eyebrow: 'Progreso',
    title: 'Tu constancia toma forma.',
    copy: 'Niveles, rachas y XP para saber que sí estás avanzando.',
    className: 'product-card--progress',
  },
  {
    image: homeScreen,
    eyebrow: 'Hoy',
    title: 'Solo el siguiente paso.',
    copy: 'Misiones pequeñas y concretas para empezar sin sentirte abrumado.',
    className: 'product-card--home',
  },
  {
    image: coachScreen,
    eyebrow: 'Evo',
    title: 'Destraba lo que te frena.',
    copy: 'Un espacio breve para pensar, ajustar y volver a moverte.',
    className: 'product-card--coach',
  },
];

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Evo AI',
  applicationCategory: 'LifestyleApplication',
  operatingSystem: 'iOS, Android',
  description:
    'Un companion de IA que convierte tus metas en misiones diarias y hace visible tu progreso con Orbit, XP y rachas.',
  inLanguage: 'es',
};

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M5 12h13M13 6l6 6-6 6" />
    </svg>
  );
}

function getReleaseLinks() {
  return [
    { href: process.env.NEXT_PUBLIC_TESTFLIGHT_URL, label: 'Probar en TestFlight' },
    { href: process.env.NEXT_PUBLIC_APP_STORE_URL, label: 'Descargar para iPhone' },
    { href: process.env.NEXT_PUBLIC_GOOGLE_PLAY_URL, label: 'Descargar para Android' },
  ].filter((link): link is { href: string; label: string } => Boolean(link.href?.trim()));
}

function ReleaseAction({ compact = false }: { compact?: boolean }) {
  const links = getReleaseLinks();

  return (
    <div className={compact ? 'release-actions release-actions--compact' : 'release-actions'}>
      <WaitlistForm compact={compact} />
      {links.length > 0 ? (
        <div className={compact ? 'store-actions store-actions--compact' : 'store-actions'}>
          {links.map((link) => (
            <a href={link.href} key={link.label} rel="noreferrer" target="_blank">
              {link.label}
              <ArrowIcon />
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PhoneScreen({
  image,
  alt,
  priority = false,
}: {
  image: StaticImageData;
  alt: string;
  priority?: boolean;
}) {
  return (
    <div className="phone-frame">
      <span className="phone-frame__speaker" aria-hidden="true" />
      <div className="phone-frame__screen">
        <Image
          alt={alt}
          fill
          priority={priority}
          sizes="(max-width: 760px) 78vw, 330px"
          src={image}
        />
      </div>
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

      <div className="hero-wrap" id="inicio">
        <div className="hero-noise" aria-hidden="true" />
        <header className="site-header shell">
          <a aria-label="Evo AI, inicio" className="brand" href="#inicio">
            <Image alt="Evo AI" priority src={logo} />
          </a>
          <nav aria-label="Navegación principal" className="site-nav">
            <a href="#como-funciona">Cómo funciona</a>
            <a href="#la-app">La experiencia</a>
            <a href="#conoce-a-orbit">Orbit</a>
          </nav>
          <a className="header-cta" href="#lista-de-espera">
            Lista de espera
            <span aria-hidden="true">↗</span>
          </a>
        </header>

        <section className="hero shell">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow__dot" />
              Tu crecimiento, convertido en acción
            </div>
            <h1>
              Tu meta ya tiene un <em>siguiente paso.</em>
            </h1>
            <p className="hero-lead">
              Evo AI convierte lo que quieres lograr en misiones pequeñas para hoy — y hace visible
              cada vez que eliges avanzar.
            </p>
            <div id="lista-de-espera">
              <ReleaseAction />
            </div>
            <div className="hero-proof" aria-label="Disponible próximamente">
              <div className="hero-proof__marks" aria-hidden="true">
                <span>e</span>
                <span>✦</span>
                <span>↑</span>
              </div>
              <p>
                <strong>Acceso anticipado</strong>
                Próximamente en iOS y Android
              </p>
            </div>
          </div>

          <HeroMotion>
            <div className="hero-phone">
              <PhoneScreen
                alt="Pantalla principal de Evo AI con misiones diarias y Orbit"
                image={homeScreen}
                priority
              />
            </div>
            <div className="hero-pet" aria-hidden="true">
              <Image alt="" fill priority sizes="190px" src={petGreeting} />
            </div>
          </HeroMotion>
        </section>

        <div className="hero-marquee" aria-label="Beneficios de Evo AI">
          <div className="hero-marquee__track">
            <span>Misiones para hoy</span>
            <i>✦</i>
            <span>Un companion que te entiende</span>
            <i>✦</i>
            <span>Progreso que sí se ve</span>
            <i>✦</i>
            <span>Menos presión. Más dirección.</span>
            <i>✦</i>
          </div>
        </div>
      </div>

      <section className="manifesto shell section">
        <Reveal className="manifesto-heading">
          <p className="kicker">Un sistema para moverte</p>
          <h2>
            No necesitas más presión.
            <br />
            Necesitas <em>claridad.</em>
          </h2>
        </Reveal>
        <Reveal className="manifesto-copy">
          <p>
            Las metas grandes suelen fallar en el espacio entre “quiero hacerlo” y “¿qué hago hoy?”.
            Evo vive justo ahí.
          </p>
          <div className="manifesto-note">
            <span>La idea central</span>
            <strong>Haz que avanzar se sienta posible.</strong>
          </div>
        </Reveal>
      </section>

      <section className="how-section section" id="como-funciona">
        <div className="shell">
          <Reveal className="section-heading">
            <p className="kicker">Así funciona</p>
            <h2>
              De intención a impulso
              <br />
              en <em>tres momentos.</em>
            </h2>
            <p>
              Sin planes imposibles ni dashboards que te hacen sentir tarde. Solo un ciclo simple
              que se adapta a ti.
            </p>
          </Reveal>

          <div className="steps-list">
            {steps.map((step) => (
              <Reveal className={`step-row step-row--${step.tone}`} key={step.number}>
                <span className="step-row__number">{step.number}</span>
                <div className="step-row__copy">
                  <p>{step.label}</p>
                  <h3>{step.title}</h3>
                </div>
                <p className="step-row__detail">{step.copy}</p>
                <span className="step-row__glyph" aria-hidden="true">
                  {step.number === '01' ? '◎' : step.number === '02' ? '↗' : '✦'}
                </span>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="product-section section" id="la-app">
        <div className="product-orbit product-orbit--one" aria-hidden="true" />
        <div className="product-orbit product-orbit--two" aria-hidden="true" />
        <div className="shell">
          <Reveal className="product-heading">
            <p className="kicker kicker--light">La experiencia Evo</p>
            <h2>
              Tu crecimiento deja
              <br />
              de ser <em>invisible.</em>
            </h2>
            <p>
              Una experiencia tranquila por fuera y profundamente personal por dentro. Todo lo que
              necesitas para volver a elegirte, cada día.
            </p>
          </Reveal>

          <div className="product-grid">
            {screens.map((screen) => (
              <Reveal className={`product-card ${screen.className}`} key={screen.eyebrow}>
                <div className="product-card__copy">
                  <span>{screen.eyebrow}</span>
                  <h3>{screen.title}</h3>
                  <p>{screen.copy}</p>
                </div>
                <PhoneScreen alt={`${screen.title} Pantalla de Evo AI.`} image={screen.image} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="orbit-section section" id="conoce-a-orbit">
        <div className="shell orbit-layout">
          <Reveal className="orbit-visual">
            <div className="orbit-visual__halo" />
            <div className="orbit-visual__pet">
              <Image
                alt="Orbit celebrando tu progreso"
                fill
                sizes="(max-width: 760px) 80vw, 520px"
                src={petCelebration}
              />
            </div>
            <div className="orbit-bubble orbit-bubble--xp">
              <span>+20</span>
              <small>XP ganado</small>
            </div>
            <div className="orbit-bubble orbit-bubble--message">
              <i aria-hidden="true">✦</i>
              <span>Eso también cuenta.</span>
            </div>
          </Reveal>

          <Reveal className="orbit-copy">
            <p className="kicker">Conoce a Orbit</p>
            <h2>
              Un compañero,
              <br />
              no un <em>juez.</em>
            </h2>
            <p>
              Orbit te ayuda a empezar cuando no sabes cómo, celebra lo que sí hiciste y adapta el
              camino cuando la vida cambia.
            </p>
            <ul>
              <li>
                <span>01</span> Te devuelve claridad cuando te bloqueas.
              </li>
              <li>
                <span>02</span> Ajusta el reto a tu energía, no al día perfecto.
              </li>
              <li>
                <span>03</span> Recuerda el contexto para acompañarte mejor.
              </li>
            </ul>
          </Reveal>
        </div>
      </section>

      <section className="final-cta section" id="acceso-anticipado">
        <div className="final-cta__grid" aria-hidden="true" />
        <Reveal className="final-cta__content shell">
          <span className="final-cta__label">Acceso anticipado</span>
          <h2>
            Tu siguiente versión
            <br />
            empieza con <em>hoy.</em>
          </h2>
          <p>
            Únete a la lista para ser de las primeras personas en probar Evo AI en iOS y Android.
          </p>
          <ReleaseAction compact />
        </Reveal>
      </section>

      <footer className="site-footer shell">
        <a aria-label="Evo AI, inicio" className="brand brand--footer" href="#inicio">
          <Image alt="Evo AI" src={logo} />
        </a>
        <p>Convierte tus metas en movimiento.</p>
        <nav aria-label="Legal">
          <a href="/privacidad">Privacidad</a>
          <a href="/terminos">Términos</a>
          <a href="#acceso-anticipado">Acceso anticipado</a>
        </nav>
        <small>© {new Date().getFullYear()} Evo AI</small>
      </footer>
    </main>
  );
}
