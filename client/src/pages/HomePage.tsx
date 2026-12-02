import { Link } from 'react-router-dom';
import { ArrowRight, Star } from 'lucide-react';
import {
  useHotels,
  usePackages,
  usePageContent,
  useServices,
  useSiteSettings,
  useTestimonials,
} from '../hooks/usePublicData';
import { HeroIntro } from '../components/hero/HeroIntro';
import { SeoHead } from '../components/common/SeoHead';
import { Reveal } from '../components/common/Reveal';
import { CountUpNumber } from '../components/common/CountUpNumber';
import { IslamicDivider } from '../components/common/IslamicDivider';
import { SafeMedia } from '../components/common/SafeMedia';
import { PackageCard } from '../components/packages/PackageCard';
import { PrayerTimesWidget } from '../components/widgets/PrayerTimesWidget';
import { InquiryForm } from '../components/widgets/InquiryForm';
import { ErrorBanner, PageSkeleton } from '../components/common/States';

export function HomePage() {
  const { data: settingsData } = useSiteSettings();
  const { data: page, isLoading, error, refetch } = usePageContent('home');
  const { data: pkgData } = usePackages({ featured: true, limit: 6 });
  const { data: servicesData } = useServices();
  const { data: hotelsData } = useHotels({ featured: true });
  const { data: testimonialsData } = useTestimonials();

  if (isLoading) return <PageSkeleton />;
  if (error || !page) return <ErrorBanner message={error?.message} onRetry={() => refetch()} />;

  const settings = settingsData?.settings;
  const heroVideoSection = page.sections?.find((s) => s.sectionKey === 'hero-video' && s.isVisible !== false);
  const whySection = page.sections?.find((s) => s.sectionKey === 'why-choose-us');
  const flightStorySection = page.sections?.find((s) => s.sectionKey === 'flight-story');
  const featuredPackages = pkgData?.items || [];
  const leadPackage = featuredPackages[0];
  const secondaryPackages = featuredPackages.slice(1, 5);
  const services = servicesData?.items || [];
  const hotels = hotelsData?.items || [];
  const testimonials = testimonialsData?.items?.slice(0, 3) || [];

  return (
    <>
      <SeoHead
        title={page.seo?.title || settings?.defaultSeo?.title}
        description={page.seo?.metaDescription || settings?.defaultSeo?.metaDescription}
        ogImage={page.seo?.ogImage?.url || settings?.defaultSeo?.ogImage?.url}
        jsonLd={page.jsonLd}
      />

      <HeroIntro
        title={page.hero?.title || 'Begin Your Sacred Journey to Makkah & Madinah'}
        subtitle={page.hero?.subtitle || ''}
        ctaLabel={page.hero?.ctaLabel}
        ctaHref={page.hero?.ctaHref}
        secondaryCtaLabel={page.hero?.secondaryCtaLabel}
        secondaryCtaHref={page.hero?.secondaryCtaHref}
        posterMedia={page.hero?.media}
        videoUrl={heroVideoSection?.media?.url}
        licenseNumber={settings?.licenseNumber}
      />

      {/* Trust Metrics Strip */}
      {page.stats && page.stats.length > 0 ? (
        <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 -mt-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 p-6 sm:p-8 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#C9A227]/35 shadow-sm">
            {page.stats.map((stat) => (
              <div key={stat.label} className="text-center md:text-start">
                <p className="font-serif-display text-3xl sm:text-4xl font-bold text-[#0F5132]">
                  <CountUpNumber value={stat.value} suffix={stat.suffix} />
                </p>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Sacred Passage Narrative (Synchronized with the Background Scroll Flight) */}
      <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-20">
        <Reveal>
          <div className="p-8 sm:p-12 rounded-2xl bg-[#FAF8F3]/90 backdrop-blur-md border border-[#0F5132]/15 islamic-lattice-overlay">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <p className="text-xs font-semibold tracking-wider text-[#0F5132]">
                  {flightStorySection?.subtitle || 'SACRED ROUTE · KARACHI TO MADINAH'}
                </p>
                <h2 className="font-serif-display text-3xl sm:text-4xl font-bold text-slate-900">
                  {flightStorySection?.title || 'Guided With Amanah From Departure Gate to Rawdah'}
                </h2>
                <p className="text-slate-700 leading-relaxed">
                  {page.aboutText || flightStorySection?.content}
                </p>
                <div className="pt-2">
                  <Link
                    to="/about"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F5132] hover:underline"
                  >
                    Read Our Pilgrimage Heritage <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                {((whySection?.items as Array<{ title?: string; detail?: string }>) || []).map((item, idx) => (
                  <div key={idx} className="p-4 rounded-xl bg-white/90 border border-[#0F5132]/12">
                    <h3 className="font-serif-display text-lg font-bold text-[#0F5132]">
                      0{idx + 1}. {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Featured Packages Spotlight + Asymmetric Grid */}
      {featuredPackages.length > 0 ? (
        <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <Reveal>
            <div className="p-6 sm:p-10 rounded-2xl bg-[#FAF8F3]/92 backdrop-blur-md border border-[#0F5132]/15 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#0F5132]">Curated Departures</p>
                  <h2 className="font-serif-display text-3xl sm:text-4xl font-bold text-slate-900 mt-1">
                    Featured Umrah, Hajj &amp; Ziyarat Programs
                  </h2>
                </div>
                <Link
                  to="/packages"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F5132] hover:underline whitespace-nowrap"
                >
                  All Packages <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {leadPackage ? <PackageCard pkg={leadPackage} featuredWide /> : null}

              {secondaryPackages.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {secondaryPackages.map((pkg) => (
                    <PackageCard key={pkg._id} pkg={pkg} />
                  ))}
                </div>
              ) : null}
            </div>
          </Reveal>
        </section>
      ) : null}

      <IslamicDivider />

      {/* Editorial Services & Haram Partner Hotels */}
      <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <Reveal>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 p-6 sm:p-8 rounded-2xl bg-[#FAF8F3]/92 backdrop-blur-md border border-[#0F5132]/15 space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#0F5132]">End-to-End Stewardship</p>
                <h2 className="font-serif-display text-3xl font-bold text-slate-900 mt-1">
                  Hospitality &amp; Visa Services
                </h2>
              </div>

              <div className="divide-y divide-slate-200/80">
                {services.slice(0, 4).map((svc, idx) => (
                  <div key={svc._id} className="py-4 first:pt-0 last:pb-0">
                    <h3 className="font-serif-display text-xl font-bold text-slate-900">
                      0{idx + 1}. {svc.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-1">{svc.shortDescription || svc.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 p-6 sm:p-8 rounded-2xl bg-[#FAF8F3]/92 backdrop-blur-md border border-[#0F5132]/15 space-y-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#0F5132]">Makkah &amp; Madinah</p>
                  <h2 className="font-serif-display text-3xl font-bold text-slate-900 mt-1">
                    Contracted Haram Hotels
                  </h2>
                </div>
                <Link to="/hotels" className="text-sm font-semibold text-[#0F5132] hover:underline">
                  View All
                </Link>
              </div>

              <div className="space-y-4">
                {hotels.slice(0, 3).map((hotel) => (
                  <div
                    key={hotel._id}
                    className="flex items-center gap-4 p-3 rounded-xl bg-white/90 border border-[#0F5132]/10"
                  >
                    <div className="w-24 h-20 rounded-lg overflow-hidden shrink-0">
                      <SafeMedia
                        src={hotel.images?.[0]?.url}
                        alt={hotel.images?.[0]?.alt || hotel.name}
                        hint={`${hotel.city} ${hotel.name}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-[#0F5132] font-medium">
                        {hotel.city} · {hotel.starRating}-Star · {hotel.distanceFromHaram}
                      </p>
                      <h3 className="font-serif-display text-lg font-bold text-slate-900 truncate">
                        {hotel.name}
                      </h3>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Pilgrim Testimonials + Prayer Times & Hijri Date */}
      <section className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        {testimonials.length > 0 ? (
          <Reveal>
            <div className="p-6 sm:p-10 rounded-2xl bg-[#0B1736]/92 backdrop-blur-md text-[#FAF8F3] border border-[#C9A227]/30 space-y-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#FDE68A]">Verified Reflections</p>
                  <h2 className="font-serif-display text-3xl font-bold text-white mt-1">
                    Words From Returning Pilgrims
                  </h2>
                </div>
                <Link to="/testimonials" className="text-sm text-[#FDE68A] hover:underline">
                  Read More
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {testimonials.map((item) => (
                  <blockquote
                    key={item._id}
                    className="p-5 rounded-xl bg-white/5 border border-white/10 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-1 text-[#C9A227] mb-3" aria-label={`${item.rating} out of 5 stars`}>
                        {Array.from({ length: item.rating }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-current" />
                        ))}
                      </div>
                      <p className="text-sm text-white/90 leading-relaxed">“{item.quote}”</p>
                    </div>
                    <footer className="text-xs text-white/75 pt-3 border-t border-white/10">
                      <strong className="text-white block">{item.pilgrimName}</strong>
                      <span>
                        {item.location}
                        {item.travelMonth ? ` · ${item.travelMonth}` : ''}
                      </span>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          </Reveal>
        ) : null}

        <Reveal>
          <PrayerTimesWidget calendar={settingsData?.calendar} />
        </Reveal>
      </section>

      {/* Final Conversion / Inquiry Section */}
      <section className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <Reveal>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start p-6 sm:p-10 rounded-2xl bg-[#FAF8F3]/95 backdrop-blur-md border border-[#C9A227]/35">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold text-[#0F5132]">Direct Advisory</p>
              <h2 className="font-serif-display text-3xl font-bold text-slate-900">
                Plan Your Family Umrah or Hajj With Us
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Share your preferred travel dates, family size, and Makkah/Madinah hotel preferences. Our desk replies promptly by email and WhatsApp.
              </p>
              <div className="pt-2 text-sm text-slate-700 space-y-1">
                {settings?.phone ? <p>Phone: {settings.phone}</p> : null}
                {settings?.email ? <p>Email: {settings.email}</p> : null}
              </div>
            </div>

            <div className="lg:col-span-7">
              <InquiryForm sourcePage="/" />
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
