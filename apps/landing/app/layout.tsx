import type { Metadata, Viewport } from 'next';
import { Fraunces, Onest } from 'next/font/google';
import { connection } from 'next/server';

import homeHero from '../../../assets/mvp/evo-ai-home-hero.png';

import './globals.css';

const display = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const body = Onest({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://evo-ai.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Evo AI — Convierte tus metas en una aventura',
    template: '%s · Evo AI',
  },
  description:
    'Un companion de IA que convierte tus metas en pequeñas misiones y hace visible tu progreso cada día.',
  applicationName: 'Evo AI',
  icons: { icon: '/icon.svg' },
  keywords: ['crecimiento personal', 'metas', 'hábitos', 'IA', 'misiones', 'Evo AI'],
  openGraph: {
    title: 'Tu evolución ya está en movimiento',
    description: 'Metas claras, misiones pequeñas y un companion que avanza contigo.',
    type: 'website',
    locale: 'es_419',
    siteName: 'Evo AI',
    images: [
      {
        url: homeHero.src,
        width: homeHero.width,
        height: homeHero.height,
        alt: 'Orbit, el companion de Evo AI, rodeado de misiones y progreso',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Evo AI — Tu evolución ya está en movimiento',
    description: 'Metas claras, misiones pequeñas y un companion que avanza contigo.',
    images: [homeHero.src],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#f7faff',
  colorScheme: 'light',
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection();

  return (
    <html lang="es" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
