import { Link } from 'react-router-dom';
import { isSafeHref } from '../../lib/api';
import { useLocale } from '../../context/LocaleContext';
import type { DualCalendar, SiteSettings } from '../../types/api';

interface FooterProps {
  settings?: SiteSettings | null;
  calendar?: DualCalendar;
}

export function Footer({ settings, calendar }: FooterProps) {
  const { t } = useLocale();
  const currentYear = new Date().getFullYear();
  const brandName = settings?.brandName || 'Madina Travel and Tours';

  const footerLinks = settings?.footerLinks || [
    { group: 'Pilgrimage', label: 'Umrah Packages', href: '/packages?category=umrah', order: 1 },
    { group: 'Pilgrimage', label: 'Hajj Registration', href: '/packages?category=hajj', order: 2 },
    { group: 'Pilgrimage', label: 'Ziyarat Tours', href: '/packages?category=ziyarat', order: 3 },
    { group: 'Explore', label: 'Hotels', href: '/hotels', order: 4 },
    { group: 'Explore', label: 'Gallery', href: '/gallery', order: 5 },
    { group: 'Explore', label: 'Testimonials', href: '/testimonials', order: 6 },
    { group: 'Explore', label: 'FAQ', href: '/faq', order: 7 },
    { group: 'Company', label: 'About Us', href: '/about', order: 8 },
    { group: 'Company', label: 'Contact', href: '/contact', order: 9 },
  ];

  const grouped = footerLinks.reduce<Record<string, typeof footerLinks>>((acc, item) => {
    const grp = item.group || 'Links';
    if (!acc[grp]) acc[grp] = [];
    acc[grp].push(item);
    return acc;
  }, {});

  return (
    <footer className="relative z-10 bg-[#0B1736]/95 backdrop-blur-md text-[#FAF8F3] border-t border-[#C9A227]/30 mt-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="text-center mb-10 pb-8 border-b border-white/10">
          <p dir="rtl" lang="ar" className="font-serif-display text-2xl sm:text-3xl text-[#FDE68A] mb-2">
            {t.bismillah}
          </p>
          <p className="text-sm text-white/75 max-w-xl mx-auto">
            {settings?.tagline || 'Sacred Umrah, Hajj & Ziyarat Journeys Guided with Amanah'}
          </p>
          {calendar ? (
            <p className="mt-3 text-xs font-mono-hud text-[#C9A227]">
              {calendar.gregorian.formatted} · {calendar.hijri.formatted}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-3">
            <div className="flex items-center gap-3">
              <img
                src="/images/logo.png"
                alt={brandName}
                className="w-12 h-12 object-contain rounded-xl bg-white/95 p-1 border border-[#C9A227]/40 shadow-sm shrink-0"
              />
              <h3 className="font-serif-display text-2xl text-white font-bold">{brandName}</h3>
            </div>
            {settings?.address ? <p className="text-sm text-white/75 leading-relaxed">{settings.address}</p> : null}
            {settings?.phone ? (
              <p className="text-sm text-white/85 tabular-nums">Phone: {settings.phone}</p>
            ) : null}
            {settings?.email ? <p className="text-sm text-white/85">Email: {settings.email}</p> : null}
            {settings?.licenseNumber ? (
              <p className="text-xs text-[#FDE68A]/85 pt-1">{settings.licenseNumber}</p>
            ) : null}
          </div>

          <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-8">
            {Object.entries(grouped).map(([group, links]) => (
              <div key={group}>
                <h4 className="font-serif-display text-base font-semibold text-[#FDE68A] mb-3">{group}</h4>
                <ul className="space-y-2 text-sm text-white/75">
                  {links
                    .sort((a, b) => (a.order || 0) - (b.order || 0))
                    .map((link) => {
                      const safe = isSafeHref(link.href) ? link.href : '/';
                      return (
                        <li key={`${group}-${link.label}`}>
                          {link.isExternal ? (
                            <a
                              href={safe}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:text-[#FDE68A] transition-colors"
                            >
                              {link.label}
                            </a>
                          ) : (
                            <Link to={safe} className="hover:text-[#FDE68A] transition-colors">
                              {link.label}
                            </Link>
                          )}
                        </li>
                      );
                    })}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/70">
          <p>
            © {currentYear} {brandName}. {t.rightsReserved}
          </p>
          <p>
            {t.creditPrefix}{' '}
            <a
              href="https://zyralume.studio"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#FDE68A] hover:underline font-medium"
            >
              Zyralume Studio
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
