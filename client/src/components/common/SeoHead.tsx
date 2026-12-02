import { Helmet } from 'react-helmet-async';
import { resolveMediaUrl } from '../../lib/api';

interface SeoHeadProps {
  title?: string;
  description?: string;
  ogImage?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>> | null;
}

export function SeoHead({ title, description, ogImage, jsonLd }: SeoHeadProps) {
  const resolvedTitle = title || 'Madina Travel and Tours | Sacred Umrah, Hajj & Ziyarat';
  const resolvedDesc =
    description ||
    'Trusted Umrah, Hajj, and Ziyarat travel specialists with steps-from-Haram hotels, seamless eVisa processing, and dedicated Mutawif guidance.';
  const resolvedOg = resolveMediaUrl(ogImage, 'kaaba');

  return (
    <Helmet>
      <title>{resolvedTitle}</title>
      <meta name="description" content={resolvedDesc} />
      <meta property="og:type" content="website" />
      <meta property="og:title" content={resolvedTitle} />
      <meta property="og:description" content={resolvedDesc} />
      <meta property="og:image" content={resolvedOg} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={resolvedTitle} />
      <meta name="twitter:description" content={resolvedDesc} />
      {jsonLd ? (
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      ) : null}
    </Helmet>
  );
}
