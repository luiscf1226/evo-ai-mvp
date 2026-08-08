import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="privacy-page">
      <article className="privacy-content shell">
        <p className="kicker">404 · Te saliste de órbita</p>
        <h1>Este camino todavía no existe.</h1>
        <p>Orbit puede llevarte de vuelta al inicio.</p>
        <Link className="header-cta" href="/">
          Volver a Evo AI
        </Link>
      </article>
    </main>
  );
}
