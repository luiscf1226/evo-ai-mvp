import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Evo AI',
    short_name: 'Evo AI',
    description: 'Pequeñas misiones. Evolución real.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f7faff',
    theme_color: '#4fd6b5',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
