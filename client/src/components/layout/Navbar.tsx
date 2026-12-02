import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { isSafeHref } from '../../lib/api';
import { useLocale, type LocaleCode } from '../../context/LocaleContext';
import type { SiteSettings } from '../../types/api';

interface NavbarProps {
  settings?: SiteSettings | null;
}

const DEFAULT_LINKS = [
  { label: 'Home', href: '/', order: 1 },
  { label: 'Packages', href: '/packages', order: 2 },
  { label: 'Hotels', href: '/hotels', order: 3 },
  { label: 'About', href: '/about', order: 4 },
  { label: 'Contact', href: '/contact', order: 5 },
];

export function Navbar({ settings }: NavbarProps) {
  const { locale, setLocale, t } = useLocale();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const rawLinks = (
    settings?.navbarLinks && settings.navbarLinks.length > 0 ? settings.navbarLinks : DEFAULT_LINKS
  ) as Array<{ label: string; href: string; order: number; isExternal?: boolean }>;

  // Map legacy query URLs or external URLs cleanly while honoring top bar 5-link budget
  const navLinks = [...rawLinks]
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .slice(0, 6);

  const brandName = settings?.brandName || 'Madina Travel and Tours';

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 transition-all duration-200 ${
        scrolled
          ? 'bg-[#FAF8F3]/95 backdrop-blur-md border-b border-[#0F5132]/15 py-2.5 text-[#111827] shadow-xs'
          : 'bg-gradient-to-b from-[#0B1736]/75 to-transparent py-4 text-white'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="font-serif-display text-xl sm:text-2xl font-bold tracking-tight whitespace-nowrap shrink-0 flex items-center gap-2.5"
        >
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-md bg-[#0F5132] text-[#C9A227] flex items-center justify-center border border-[#C9A227]/40 shrink-0"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
              <path d="M12 2L4 9v13h16V9l-8-7zm0 3.2L17.5 10H6.5L12 5.2zM9 20v-6h6v6H9z" />
            </svg>
          </span>
          <span>{brandName}</span>
        </Link>

        {/* Zone 2: Clean Single-Line Text Nav Links */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6 text-sm font-medium">
          {navLinks.map((item) => {
            const href = isSafeHref(item.href) ? item.href : '/';
            const normalizedTo =
              href === '/services' ? '/hotels' : href === '/visa' ? '/packages?category=visa' : href === '/flights' ? '/packages?category=flights' : href;

            return item.isExternal ? (
              <a
                key={`${item.label}-${item.href}`}
                href={normalizedTo}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#C9A227] transition-colors whitespace-nowrap shrink-0"
              >
                {item.label}
              </a>
            ) : (
              <NavLink
                key={`${item.label}-${item.href}`}
                to={normalizedTo}
                className={({ isActive }) =>
                  `hover:text-[#C9A227] transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
                    isActive ? 'border-b-2 border-[#C9A227]' : ''
                  }`
                }
              >
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action (+ compact mobile menu button) */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center border border-current/20 rounded-md overflow-hidden text-xs">
            {(['en', 'ar', 'ur'] as LocaleCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLocale(code)}
                aria-label={`Switch language to ${code.toUpperCase()}`}
                className={`px-2 py-1 font-medium transition-colors whitespace-nowrap ${
                  locale === code
                    ? 'bg-[#0F5132] text-white'
                    : 'hover:bg-current/10'
                }`}
              >
                {code === 'en' ? 'EN' : code === 'ar' ? 'عربي' : 'اردو'}
              </button>
            ))}
          </div>

          <Link
            to="/contact"
            className="hidden sm:inline-flex items-center px-4 py-2 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs sm:text-sm font-semibold border border-[#C9A227]/35 transition-colors whitespace-nowrap shrink-0"
          >
            {t.bookNow}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border border-current/25"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen ? (
        <div className="lg:hidden bg-[#FAF8F3] text-[#111827] border-t border-[#0F5132]/15 px-4 py-4 space-y-2 shadow-lg">
          {navLinks.map((item) => {
            const href = isSafeHref(item.href) ? item.href : '/';
            const normalizedTo =
              href === '/services' ? '/hotels' : href === '/visa' ? '/packages?category=visa' : href === '/flights' ? '/packages?category=flights' : href;
            return (
              <Link
                key={`${item.label}-${item.href}`}
                to={normalizedTo}
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 px-3 rounded-lg text-sm font-medium hover:bg-[#0F5132]/10"
              >
                {item.label}
              </Link>
            );
          })}
          <div className="pt-2 border-t border-[#0F5132]/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {(['en', 'ar', 'ur'] as LocaleCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  className={`px-3 py-1.5 rounded text-xs font-medium ${
                    locale === code ? 'bg-[#0F5132] text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {code === 'en' ? 'EN' : code === 'ar' ? 'العربية' : 'اردو'}
                </button>
              ))}
            </div>
            <Link
              to="/contact"
              onClick={() => setMobileOpen(false)}
              className="px-4 py-2.5 rounded-lg bg-[#0F5132] text-white text-sm font-semibold"
            >
              {t.bookNow}
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
