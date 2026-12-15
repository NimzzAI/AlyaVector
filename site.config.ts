type Env = Record<string, string | undefined>;

function resolveSiteUrl(env: Env): string {
  const fromEnv = env.VITE_SITE_URL;
  if (fromEnv) return fromEnv.replace(/\/+$/, '');

  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;

  return 'http://localhost:3000';
}

export function createSiteConfig(env: Env) {
  return {
    url: resolveSiteUrl(env),
    name: 'AlyaVector',
    shortName: 'AlyaVector',
    title: 'AlyaVector – Konverter Gambar ke Alight Motion XML 5.0 & SVG',
    description:
      'Ubah gambar PNG, JPG, WebP, dan GIF menjadi proyek vektor Alight Motion 5.0 XML atau SVG dengan garis lurus presisi anti-pasir, ratusan layer shape siap Edit Points, serta REST API siap deploy Vercel.',
    schemaDescription:
      'Konverter gambar raster ke Alight Motion 5.0 XML dan SVG open-source dengan kuantisasi warna Median-Cut + K-Means++, pelurus garis sub-piksel, urutan layer topologis, dan REST API (/api/convert, /api/presets, /api/health).',
    locale: 'id_ID',
    language: 'id',
    author: 'Nimzz',
    keywords: [
      'AlyaVector',
      'Alight Motion',
      'Alight Motion XML',
      'Alight Motion 5.0',
      'konverter gambar ke XML',
      'gambar ke vektor',
      'image to vector',
      'PNG to SVG',
      'vektorisasi anime',
      'edit points Alight Motion',
      'preset Alight Motion',
      'REST API konversi gambar',
      'bot WhatsApp img2xml',
      'Nimzz',
    ],
    themeColor: { light: '#e6eae7', dark: '#0d1411' },
    ogImage: {
      path: '/og-image.jpg',
      width: 1200,
      height: 630,
      type: 'image/jpeg',
      alt: 'Pratinjau AlyaVector – konverter gambar ke Alight Motion XML',
    },
    links: {
      github: 'https://github.com/NimzzAI',
    },
    googleSiteVerification: env.GOOGLE_SITE_VERIFICATION || '',
  };
}

export type SiteConfig = ReturnType<typeof createSiteConfig>;
