import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { type RoutePath } from '../data/pilgrimageData';
import { BrandMark } from './BrandMark';
import type { PilgrimUser } from './Modals';

interface HeaderProps {
  activeRoute: RoutePath;
  onNavigate: (route: RoutePath) => void;
  savedCount: number;
  currentUser: PilgrimUser | null;
  onOpenAuthPage: (mode: 'login' | 'register') => void;
  onOpenSavedQuotes: () => void;
  onAnimatedLogout: () => void;
  canAccessAdmin?: boolean;
}

const NAV_ITEMS: { path: RoutePath; label: string }[] = [
  { path: 'home', label: 'Home' },
  { path: 'flight-ticketing', label: 'Flights' },
  { path: 'hotels', label: 'Hotels' },
  { path: 'buses', label: 'Buses' },
  { path: 'umrah-packages', label: 'Umrah' },
  { path: 'custom-builder', label: 'Builder' },
  { path: 'international-tours', label: 'Tours' },
  { path: 'pnr-tracker', label: 'Tracker' },
  { path: 'contact', label: 'Contact' },
];

export function Header({
  activeRoute,
  onNavigate,
  savedCount,
  currentUser,
  onOpenAuthPage,
  onOpenSavedQuotes,
  onAnimatedLogout,
  canAccessAdmin = false,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setUserMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const userInitials = currentUser
    ? currentUser.fullName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('')
    : '';

  const firstName = currentUser?.fullName.split(/\s+/)[0] || '';

  const handleNavClick = (path: RoutePath) => {
    onNavigate(path);
    setMobileMenuOpen(false);
    setUserMenuOpen(false);
    window.scrollTo(0, 0);
  };

  const handleLogout = () => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    onAnimatedLogout();
  };

  return (
    <header className="fixed top-0 left-0 right-0 w-full z-50 bg-white border-b border-slate-200/90 shadow-[0_1px_8px_rgba(15,23,42,0.04)]">
      <div className="h-16 md:h-[72px] max-w-7xl mx-auto px-4 sm:px-gutter flex items-center justify-between gap-3">
        {/* Left: Compact Official Brand Lockup */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="flex items-center shrink-0 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-secondary rounded-lg min-w-0 py-1"
          aria-label="Chal Madina Travel & Tours Home"
        >
          <BrandMark compact />
        </button>

        {/* Center: Clean Breathable Typographic Navigation */}
        <nav
          className="hidden lg:flex items-center gap-1 xl:gap-1.5 min-w-0"
          aria-label="Primary Navigation"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.path;
            return (
              <button
                key={item.path}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNavClick(item.path)}
                className={`relative px-2.5 xl:px-3 py-2 rounded-lg text-[13px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-secondary font-bold bg-emerald-50/80'
                    : 'text-slate-600 font-medium hover:text-[#142454] hover:bg-slate-50'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-2.5 right-2.5 bottom-0.5 h-[2px] rounded-full bg-secondary"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Clean Auth & Saved Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {savedCount > 0 && !currentUser && (
            <button
              type="button"
              onClick={onOpenSavedQuotes}
              aria-label={`Saved quotes (${savedCount})`}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-emerald-50/70 border border-emerald-200/70 hover:border-secondary text-secondary text-xs font-semibold transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">bookmarks</span>
              <span className="tabular-nums">{savedCount}</span>
            </button>
          )}

          {currentUser ? (
            <div ref={userMenuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                aria-label={`Open account menu for ${currentUser.fullName}`}
                className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-xl bg-[#142454] text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-lg bg-secondary text-white text-xs font-bold flex items-center justify-center">
                  {userInitials || 'PM'}
                </span>
                <span className="hidden sm:inline text-[13px] font-medium whitespace-nowrap max-w-[110px] truncate">
                  {firstName}
                </span>
                {savedCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-md bg-white/15 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                    {savedCount}
                  </span>
                )}
                <span className="material-symbols-outlined text-[16px] text-slate-300">
                  {userMenuOpen ? 'expand_less' : 'expand_more'}
                </span>
              </button>

              <AnimatePresence>
                {userMenuOpen && (
                  <motion.div
                    role="menu"
                    initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-slate-200 shadow-xl p-2.5 flex flex-col gap-1 z-50 origin-top-right"
                  >
                    <div className="px-2.5 py-2 border-b border-slate-100">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                        {currentUser.memberTier}
                      </div>
                      <div className="text-sm font-bold text-slate-900 truncate mt-0.5">
                        {currentUser.fullName}
                      </div>
                      <div className="text-xs text-slate-500 truncate">{currentUser.email}</div>
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserMenuOpen(false);
                        onOpenSavedQuotes();
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2.5 rounded-xl hover:bg-slate-50 text-sm font-medium text-slate-800 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-[18px] text-secondary">
                          bookmarks
                        </span>
                        Saved Quotes
                      </span>
                      <span className="text-xs font-bold text-secondary tabular-nums">
                        {savedCount}
                      </span>
                    </button>

                    {canAccessAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleNavClick('admin')}
                        className="w-full flex items-center justify-between px-2.5 py-2.5 rounded-xl bg-emerald-50/70 hover:bg-emerald-100/80 text-sm font-bold text-secondary transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-[18px]">
                            admin_panel_settings
                          </span>
                          Admin Studio
                        </span>
                        <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                      </button>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-2.5 py-2.5 rounded-xl hover:bg-red-50 text-sm font-semibold text-red-600 transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">logout</span>
                      <span>Sign Out</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuthPage('login')}
                aria-label="Login to Pilgrim Portal"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg text-[11px] sm:text-[13px] font-semibold text-[#142454] hover:text-secondary hover:bg-emerald-50/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Login</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAuthPage('register')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-lg bg-secondary hover:bg-emerald-700 text-white text-[11px] sm:text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
              >
                <span>Sign Up</span>
              </button>
            </div>
          )}

          {/* Mobile & Tablet Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden w-10 h-10 rounded-lg bg-slate-100 text-[#142454] flex items-center justify-center hover:bg-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[21px]">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.14 }}
            className="lg:hidden bg-white border-t border-slate-200 shadow-lg max-h-[calc(100vh-4rem)] overflow-y-auto"
          >
            <nav
              className="max-w-7xl mx-auto px-4 py-4 flex flex-col gap-1"
              aria-label="Mobile Navigation"
            >
              {NAV_ITEMS.map((item) => {
                const isActive = activeRoute === item.path;
                return (
                  <button
                    key={item.path}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleNavClick(item.path)}
                    className={`w-full min-h-[44px] text-left px-4 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer flex items-center justify-between ${
                      isActive
                        ? 'bg-emerald-50 text-secondary font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-secondary" aria-hidden="true" />
                    )}
                  </button>
                );
              })}

              {currentUser ? (
                <div className="grid grid-cols-2 gap-2 pt-3 mt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenSavedQuotes();
                    }}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl bg-slate-100 text-slate-900 text-sm font-semibold text-center cursor-pointer"
                  >
                    Saved Quotes ({savedCount})
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl bg-red-50 text-red-600 text-sm font-semibold text-center cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 pt-3 mt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuthPage('login');
                    }}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl bg-slate-100 text-slate-900 text-sm font-semibold text-center cursor-pointer"
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuthPage('register');
                    }}
                    className="min-h-[44px] py-2.5 px-3 rounded-xl bg-secondary text-white text-sm font-semibold text-center cursor-pointer"
                  >
                    Sign Up
                  </button>
                </div>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
