import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://evo.lcfapps.com';
  return [
    { url: siteUrl, changeFrequency: 'monthly', priority: 1 },
    { url: `${siteUrl}/privacidad`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${siteUrl}/terminos`, changeFrequency: 'yearly', priority: 0.5 },
  ];
}
