import { ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { usePageContent, useSiteSettings } from '../hooks/usePublicData';
import { isSafeHref } from '../lib/api';
import { SeoHead } from '../components/common/SeoHead';
import { InquiryForm } from '../components/widgets/InquiryForm';
import { PrayerTimesWidget } from '../components/widgets/PrayerTimesWidget';
import { ErrorBanner, PageSkeleton } from '../components/common/States';

export function ContactPage() {
  const { data: settingsData } = useSiteSettings();
  const { data: page, isLoading, error, refetch } = usePageContent('contact');

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorBanner message={error.message} onRetry={() => refetch()} />;

  const settings = settingsData?.settings;

  return (
    <div className="relative z-10 pt-28 pb-16 max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
      <SeoHead
        title={page?.seo?.title || `Contact Us | ${settings?.brandName || 'Madina Travel'}`}
        description={page?.seo?.metaDescription}
        jsonLd={page?.jsonLd}
      />

      <div className="p-8 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#0F5132]/15">
        <p className="text-xs font-semibold text-[#0F5132]">Office &amp; Pilgrimage Advisory</p>
        <h1 className="font-serif-display text-3xl sm:text-5xl font-bold text-slate-900 mt-1">
          {page?.hero?.title || 'Speak with an Umrah & Hajj Advisor'}
        </h1>
        <p className="text-slate-600 mt-2 max-w-2xl">{page?.hero?.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-2xl bg-[#FAF8F3]/95 border border-[#0F5132]/15 space-y-4">
            <h2 className="font-serif-display text-2xl font-bold text-slate-900">Direct Contact Details</h2>
            {settings?.address ? (
              <div className="flex items-start gap-3 text-sm text-slate-700">
                <MapPin className="w-4 h-4 text-[#0F5132] shrink-0 mt-1" />
                <div>
                  <p>{settings.address}</p>
                  {settings.mapLink && isSafeHref(settings.mapLink) ? (
                    <a
                      href={settings.mapLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F5132] hover:underline mt-1"
                    >
                      Open in Maps <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : null}
                </div>
              </div>
            ) : null}

            {settings?.phone ? (
              <div className="flex items-center gap-3 text-sm text-slate-700 tabular-nums">
                <Phone className="w-4 h-4 text-[#0F5132] shrink-0" />
                <span>{settings.phone}</span>
              </div>
            ) : null}

            {settings?.email ? (
              <div className="flex items-center gap-3 text-sm text-slate-700">
                <Mail className="w-4 h-4 text-[#0F5132] shrink-0" />
                <span>{settings.email}</span>
              </div>
            ) : null}

            {page?.aboutText ? (
              <p className="text-xs text-slate-600 pt-3 border-t border-slate-200">{page.aboutText}</p>
            ) : null}
          </div>

          <PrayerTimesWidget calendar={settingsData?.calendar} />
        </div>

        <div id="inquiry-form" className="lg:col-span-7">
          <InquiryForm sourcePage="/contact" />
        </div>
      </div>
    </div>
  );
}
