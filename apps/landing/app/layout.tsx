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

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://evo.lcfapps.com';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Evo AI — Mejora cada día. Supera tus límites.',
    template: '%s · Evo AI',
  },
  description:
    'Un companion de IA que te ayuda a mejorar, superar tus límites y convertir tus metas en progreso real cada día.',
  applicationName: 'Evo AI',
  icons: { icon: '/icon.svg' },
  keywords: [
    'mejorar',
    'superarse',
    'crecimiento personal',
    'metas',
    'hábitos',
    'IA',
    'misiones',
    'Evo AI',
  ],
  openGraph: {
    title: 'Conviértete en quien quieres ser',
    description:
      'No te conformes. Evo AI te ayuda a superar tus límites con misiones diarias, Orbit y progreso visible.',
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
    title: 'Evo AI — Mejora. Supera. Evoluciona.',
    description: 'Mejora cada día, supera tus límites y haz visible tu evolución con Evo AI.',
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
