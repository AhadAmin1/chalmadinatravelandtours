import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ArrowRight } from 'lucide-react';
import { isSafeHref, resolveMediaUrl } from '../../lib/api';
import { useLocale } from '../../context/LocaleContext';
import type { ImageRef } from '../../types/api';

interface HeroIntroProps {
  title: string;
  subtitle: string;
  ctaLabel?: string;
  ctaHref?: string;
  secondaryCtaLabel?: string;
  secondaryCtaHref?: string;
  posterMedia?: ImageRef;
  videoUrl?: string;
  licenseNumber?: string;
}

export function HeroIntro({
  title,
  subtitle,
  ctaLabel = 'Explore Packages',
  ctaHref = '/packages',
  secondaryCtaLabel = 'Request Consultation',
  secondaryCtaHref = '/contact',
  posterMedia,
  videoUrl,
  licenseNumber,
}: HeroIntroProps) {
  const { t } = useLocale();
  const rootRef = useRef<HTMLElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);

  const posterSrc = resolveMediaUrl(posterMedia?.url, 'kaaba dawn');
  const validVideo = videoUrl && isSafeHref(videoUrl) ? resolveMediaUrl(videoUrl) : '';

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.hero-stagger',
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.75,
          stagger: 0.14,
          ease: 'power3.out',
          clearProps: 'transform',
        }
      );

      if (bgRef.current) {
        gsap.to(bgRef.current, {
          yPercent: 14,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <section
      ref={rootRef}
      className="relative min-h-[86vh] flex items-center overflow-hidden pt-24 pb-16"
    >
      {/* Parallax Cinematic Backdrop (Optional looping video under 3MB or Kaaba dawn art) */}
      <div ref={bgRef} className="absolute inset-0 -top-12 -bottom-12 pointer-events-none">
        {validVideo ? (
          <video
            autoPlay
            muted
            loop
            playsInline
            poster={posterSrc}
            className="w-full h-full object-cover"
          >
            <source src={validVideo} />
          </video>
        ) : (
          <img
            src={posterSrc}
            alt={posterMedia?.alt || 'Masjid al-Haram at dawn'}
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        )}
        {/* Soft Sunlit Rays & Contrast Scrim */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(11,23,54,0.68) 0%, rgba(15,81,50,0.46) 48%, rgba(11,23,54,0.78) 100%)',
          }}
        />
        <div
          className="hidden md:block absolute -top-20 right-1/4 w-[540px] h-[540px] rounded-full opacity-30"
          style={{
            background: 'radial-gradient(circle, rgba(253,230,138,0.5) 0%, rgba(253,230,138,0) 70%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10">
          <div className="lg:col-span-8 max-w-3xl text-[#FAF8F3]">
            <p
              dir="rtl"
              lang="ar"
              className="hero-stagger font-serif-display text-2xl sm:text-3xl text-[#FDE68A] mb-4 tracking-wide"
            >
              {t.bismillah}
            </p>

            <h1 className="hero-stagger font-serif-display text-[clamp(2.25rem,4.5vw,3.9rem)] leading-[1.12] font-bold text-white mb-5">
              {title}
            </h1>

            <p className="hero-stagger text-base sm:text-lg text-[#FAF8F3]/90 leading-relaxed max-w-2xl mb-8">
              {subtitle}
            </p>

            <div className="hero-stagger flex flex-wrap items-center gap-4">
              <Link
                to={isSafeHref(ctaHref) ? ctaHref : '/packages'}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#C9A227] hover:bg-[#B8901D] text-[#0B1736] font-semibold text-sm transition-colors whitespace-nowrap"
              >
                {ctaLabel}
                <ArrowRight className="w-4 h-4" />
              </Link>

              {secondaryCtaLabel ? (
                <Link
                  to={isSafeHref(secondaryCtaHref) ? secondaryCtaHref : '/contact'}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-white/40 bg-white/10 hover:bg-white/20 text-white font-medium text-sm backdrop-blur-sm transition-colors whitespace-nowrap"
                >
                  {secondaryCtaLabel}
                </Link>
              ) : null}
            </div>

            {licenseNumber ? (
              <p className="hero-stagger mt-8 text-xs tracking-wide text-[#FDE68A]/85">
                Licensed Pilgrimage Operator · {licenseNumber}
              </p>
            ) : null}
          </div>

          <div className="lg:col-span-4 flex justify-center lg:justify-end">
            <div className="hero-stagger relative rounded-3xl bg-white/95 backdrop-blur-md p-6 sm:p-8 border border-[#C9A227]/45 shadow-2xl max-w-[260px] sm:max-w-[300px] w-full flex items-center justify-center">
              <img
                src="/images/logo.png"
                alt="Chal Madina Travel and Tours"
                className="w-full h-auto max-h-[260px] object-contain drop-shadow-sm"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
