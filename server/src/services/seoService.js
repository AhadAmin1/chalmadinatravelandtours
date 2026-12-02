const env = require('../config/env');

const buildTravelAgencyJsonLd = ({ settings }) => {
  const siteUrl = env.publicSiteUrl;
  const sameAs = Object.values(settings?.socials || {}).filter((val) => typeof val === 'string' && val.startsWith('http'));

  return {
    '@context': 'https://schema.org',
    '@type': 'TravelAgency',
    name: settings?.brandName || env.appName,
    description:
      settings?.defaultSeo?.metaDescription ||
      settings?.tagline ||
      'Trusted Umrah, Hajj & Ziyarat travel agency.',
    url: siteUrl,
    logo: settings?.logo?.url || undefined,
    telephone: settings?.phone || undefined,
    email: settings?.email || undefined,
    address: settings?.address
      ? {
          '@type': 'PostalAddress',
          streetAddress: settings.address,
        }
      : undefined,
    sameAs: sameAs.length ? sameAs : undefined,
  };
};

const buildPackageProductJsonLd = ({ pkg, settings }) => {
  const siteUrl = env.publicSiteUrl;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: pkg.title,
    description: pkg.seoTitle || pkg.metaDescription || pkg.shortDescription || pkg.description,
    category: pkg.category,
    image: (pkg.images || []).map((img) => img.url).filter(Boolean),
    brand: {
      '@type': 'Organization',
      name: settings?.brandName || env.appName,
    },
    offers: {
      '@type': 'Offer',
      url: `${siteUrl}/packages/${pkg.slug}`,
      priceCurrency: pkg.currency || 'USD',
      price: pkg.price,
      availability: 'https://schema.org/InStock',
    },
  };
};

const escapeXml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const buildSitemapXml = ({ pages = [], packages = [] }) => {
  const baseUrl = env.publicSiteUrl;
  const urls = [];

  for (const page of pages) {
    const loc = page.key === 'home' ? `${baseUrl}/` : `${baseUrl}/${page.key}`;
    urls.push({
      loc,
      lastmod: new Date(page.updatedAt || Date.now()).toISOString(),
      changefreq: page.key === 'home' ? 'daily' : 'weekly',
      priority: page.key === 'home' ? '1.0' : '0.8',
    });
  }

  for (const pkg of packages) {
    urls.push({
      loc: `${baseUrl}/packages/${pkg.slug}`,
      lastmod: new Date(pkg.updatedAt || Date.now()).toISOString(),
      changefreq: 'weekly',
      priority: pkg.featured ? '0.9' : '0.7',
    });
  }

  const body = urls
    .map(
      (item) =>
        `  <url>\n    <loc>${escapeXml(item.loc)}</loc>\n    <lastmod>${item.lastmod}</lastmod>\n    <changefreq>${item.changefreq}</changefreq>\n    <priority>${item.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
};

const buildRobotsTxt = () => {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/admin',
    'Disallow: /api/auth',
    '',
    `Sitemap: ${env.publicSiteUrl}/sitemap.xml`,
    '',
  ].join('\n');
};

module.exports = {
  buildTravelAgencyJsonLd,
  buildPackageProductJsonLd,
  buildSitemapXml,
  buildRobotsTxt,
};
