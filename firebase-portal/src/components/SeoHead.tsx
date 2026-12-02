import { useEffect } from 'react';
import {
  AEO_FAQS,
  OFFICE_INFO,
  type SeoConfig,
  type SeoFaqItem,
  type UmrahPackage,
} from '../data/pilgrimageData';

interface SeoHeadProps {
  seoConfig: SeoConfig;
  packages: UmrahPackage[];
}

export function SeoHead({ seoConfig, packages }: SeoHeadProps) {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    document.title = seoConfig.siteTitle;

    const ensureMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    ensureMeta('name', 'description', seoConfig.metaDescription);
    ensureMeta('name', 'keywords', seoConfig.keywords);
    ensureMeta('property', 'og:title', seoConfig.siteTitle);
    ensureMeta('property', 'og:description', seoConfig.metaDescription);
    ensureMeta('name', 'twitter:title', seoConfig.siteTitle);
    ensureMeta('name', 'twitter:description', seoConfig.metaDescription);

    let parsedFaqs: SeoFaqItem[] = AEO_FAQS;
    try {
      const candidate = JSON.parse(seoConfig.faqsJson);
      if (Array.isArray(candidate) && candidate.length > 0) {
        parsedFaqs = candidate;
      }
    } catch {
      // Fallback to AEO_FAQS
    }

    const structuredGraph = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'TravelAgency',
          name: OFFICE_INFO.companyName,
          url: window.location.origin,
          email: OFFICE_INFO.email,
          telephone: '+92-312-2123279',
          description: seoConfig.aiOverviewSummary,
          address: {
            '@type': 'PostalAddress',
            streetAddress: 'Shop No. 3, Naimat Center, FB Area Block 7, Ayesha Manzil',
            addressLocality: 'Karachi',
            addressCountry: 'PK',
          },
          sameAs: [OFFICE_INFO.whatsappHref],
        },
        ...packages.slice(0, 6).map((pkg) => ({
          '@type': 'Product',
          name: pkg.title,
          description: pkg.summary,
          brand: { '@type': 'Brand', name: OFFICE_INFO.companyName },
          offers: {
            '@type': 'Offer',
            priceCurrency: 'PKR',
            price: String(pkg.basePriceSharingPkr ?? pkg.basePriceQuadPkr),
            availability: 'https://schema.org/InStock',
          },
        })),
        {
          '@type': 'FAQPage',
          mainEntity: parsedFaqs.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.answer,
            },
          })),
        },
      ],
    };

    let script = document.getElementById('chal-madina-jsonld') as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = 'chal-madina-jsonld';
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(structuredGraph);
  }, [seoConfig, packages]);

  return null;
}
