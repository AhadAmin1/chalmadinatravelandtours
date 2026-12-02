import { useEffect, useState, type FormEvent } from 'react';
import { OFFICE_INFO, type RoutePath } from '../data/pilgrimageData';
import { verifyAdminAccessKey } from '../utils/authHelper';
import { validateNewsletterEmail } from '../utils/pilgrimageLogic';
import { BrandMark } from './BrandMark';

interface FooterProps {
  onNavigate: (route: RoutePath) => void;
  isStaffUser?: boolean;
  staffKeyUnlocked?: boolean;
  onStaffUnlock?: (token: string, expiresAt: number) => void;
}

export function Footer({
  onNavigate,
  isStaffUser = false,
  staffKeyUnlocked = false,
  onStaffUnlock,
}: FooterProps) {
  const [email, setEmail] = useState('');
  const [submittingNewsletter, setSubmittingNewsletter] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'error' | 'success';
    text: string;
  } | null>(null);

  // Staff Key Modal State
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [keyConfigured, setKeyConfigured] = useState<boolean | null>(null);
  const [keyInput, setKeyInput] = useState('');
  const [keyLoading, setKeyLoading] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [claimedKeyNotice, setClaimedKeyNotice] = useState<string | null>(null);

  const canSeeAdminLink = isStaffUser || staffKeyUnlocked;

  useEffect(() => {
    if (!keyModalOpen) return;
    let active = true;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setKeyModalOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    void fetch('/api/admin/key-status')
      .then((res) => res.json())
      .then((data: { configured?: boolean }) => {
        if (active) setKeyConfigured(Boolean(data.configured));
      })
      .catch(() => {
        if (active) setKeyConfigured(true);
      });
    return () => {
      active = false;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [keyModalOpen]);

  const handleLink = (path: RoutePath) => {
    onNavigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingNewsletter) return;
    const check = validateNewsletterEmail(email);
    if (!check.valid) {
      setStatusMessage({ type: 'error', text: check.error || 'Invalid email address.' });
      return;
    }
    setSubmittingNewsletter(true);
    try {
      await new Promise((r) => window.setTimeout(r, 250));
      setStatusMessage({
        type: 'success',
        text: `Subscribed ${email.trim()} to Pilgrim Gazette updates.`,
      });
      setEmail('');
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Unable to subscribe right now. Please try again shortly.',
      });
    } finally {
      setSubmittingNewsletter(false);
    }
  };

  const handleVerifyKey = async (e: FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim() || keyLoading) return;
    setKeyLoading(true);
    setKeyError(null);
    try {
      const result = await verifyAdminAccessKey(keyInput);
      if (!result.ok) {
        setKeyError(result.error);
        return;
      }
      onStaffUnlock?.(result.unlock.token, result.unlock.expiresAt);
      setKeyInput('');
      setKeyModalOpen(false);
      handleLink('admin');
    } finally {
      setKeyLoading(false);
    }
  };

  const handleClaimFirstTimeKey = async () => {
    if (keyLoading) return;
    setKeyLoading(true);
    setKeyError(null);
    try {
      const res = await fetch('/api/admin/claim-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = (await res.json().catch(() => ({}))) as {
        generatedKey?: string;
        token?: string;
        staffToken?: string;
        expiresAt?: number;
        error?: string;
      };
      const sessionToken = data.staffToken || data.token;
      if (!res.ok || !data.generatedKey || !sessionToken) {
        setKeyError(data.error || 'Could not generate initial Admin Access Key.');
        return;
      }
      setClaimedKeyNotice(data.generatedKey);
      setKeyConfigured(true);
      onStaffUnlock?.(sessionToken, data.expiresAt || Date.now() + 8 * 60 * 60 * 1000);
    } catch {
      setKeyError('Unable to contact server.');
    } finally {
      setKeyLoading(false);
    }
  };

  const currentYear = new Date().getFullYear();

  return (
    <footer className="w-full bg-white border-t border-slate-200 text-slate-900">
      <div className="max-w-7xl mx-auto px-gutter pt-14 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12">
          {/* Column 1: Brand & Accreditation */}
          <div className="flex flex-col gap-4">
            <BrandMark />
            <p className="text-sm text-slate-600 leading-relaxed">
              Karachi-based pilgrimage &amp; aviation consultancy operating Umrah, Hajj, Ziyarat, and
              IATA ticketing from Ayesha Manzil.
            </p>
            <div className="flex items-center gap-2 pt-1 flex-wrap">
              {OFFICE_INFO.credentials.map((cred) => (
                <button
                  key={cred}
                  type="button"
                  onClick={() => handleLink('dts-certification')}
                  className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 hover:border-secondary text-xs font-semibold text-slate-700 hover:text-secondary transition-colors cursor-pointer"
                >
                  {cred}
                </button>
              ))}
            </div>
          </div>

          {/* Column 2: Sacred Departures & Portals */}
          <div className="flex flex-col gap-3">
            <h4 className="text-xs font-semibold uppercase tracking-widest text-slate-900">
              Pilgrimage Portals
            </h4>
            <div className="flex flex-col gap-2 items-start text-sm">
              <button
                type="button"
                onClick={() => handleLink('umrah-packages')}
                className="text-slate-600 hover:text-secondary transition-colors cursor-pointer text-left"
              >
                Winter &amp; Rajab Umrah Packages
              </button>
              <button
                type="button"
                onClick={() => handleLink('custom-builder')}
                className="text-slate-600 hover:text-secondary transition-colors cursor-pointer text-left"
              >
                Custom Umrah Package Builder
              </button>
              <button
                type="button"
                onClick={() => handleLink('flight-ticketing')}
                className="text-slate-600 hover:text-secondary transition-colors cursor-pointer text-left"
              >
                Live Flights &amp; Cabin Seat Map
              </button>
              <button
                type="button"
                onClick={() => handleLink('hotels')}
                className="text-slate-600 hover:text-secondary transition-colors cursor-pointer text-left"
              >
                Hotels &amp; Haram-Front Stays
              </button>
              <button
                type="button"
                onClick={() => handleLink('buses')}
                className="text-slate-600 hover:text-secondary transition-colors cursor-pointer text-left"
              >
                Intercity Bus Tickets
              </button>
              <button
                type="button"
                onClick={() => handleLink('hajj-services')}
                className="text-slate-600 hover:text-secondary transition-colors cursor-pointer text-left"
              >
                Hajj Services &amp; Dossier
              </button>
              <button
                type="button"
                onClick={() => handleLink('pnr-tracker')}
                className="text-slate-600 hover:text-secondary transition-colors cursor-pointer text-left"
              >
                Manage Booking &amp; PNR Tracker
              </button>
              {canSeeAdminLink && (
                <button
                  type="button"
                  onClick={() => handleLink('admin')}
                  className="text-secondary font-semibold hover:text-[#142454] transition-colors cursor-pointer text-left"
                >
                  Admin &amp; Agent Studio
                </button>
              )}
            </div>
          </div>

          {/* Column 3: Karachi Head Office */}
          <div className="flex flex-col gap-3">
            <h4 className="text-xs font-semibold uppercase tracking-widest text-slate-900">
              Karachi Head Office
            </h4>
            <div className="flex flex-col gap-2.5 text-sm text-slate-600">
              <p className="flex items-start gap-2">
                <span className="material-symbols-outlined text-secondary text-[18px] mt-0.5 shrink-0">
                  location_on
                </span>
                <span>{OFFICE_INFO.address}</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[18px] shrink-0">
                  call
                </span>
                <span className="tabular-nums">{OFFICE_INFO.phoneSecondary}</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[18px] shrink-0">
                  mail
                </span>
                <span>{OFFICE_INFO.email}</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[18px] shrink-0">
                  schedule
                </span>
                <span>{OFFICE_INFO.hours}</span>
              </p>
            </div>
          </div>

          {/* Column 4: Pilgrim Gazette */}
          <div className="flex flex-col gap-3">
            <h4 className="text-xs font-semibold uppercase tracking-widest text-slate-900">
              Pilgrim Gazette
            </h4>
            <p className="text-sm text-slate-600 leading-relaxed">
              Receive Saudi visa quota announcements and seasonal group fares.
            </p>
            <form onSubmit={(e) => void handleSubscribe(e)} className="flex flex-col gap-2" noValidate>
              <div className="flex rounded-xl overflow-hidden bg-slate-50 border border-slate-200 focus-within:border-secondary focus-within:bg-white transition-colors">
                <label htmlFor="newsletter-email" className="sr-only">
                  Email address for Pilgrim Gazette
                </label>
                <input
                  id="newsletter-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (statusMessage) setStatusMessage(null);
                  }}
                  placeholder="Enter your email"
                  disabled={submittingNewsletter}
                  className="w-full px-3.5 py-2.5 bg-transparent text-sm text-slate-900 focus:outline-none placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  disabled={submittingNewsletter}
                  aria-label="Subscribe to Pilgrim Gazette"
                  className="bg-secondary hover:bg-on-secondary-fixed-variant disabled:opacity-60 text-white px-4 py-2.5 text-sm font-semibold transition-colors flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {submittingNewsletter ? 'progress_activity' : 'arrow_forward'}
                  </span>
                </button>
              </div>
              {statusMessage ? (
                <span
                  role="status"
                  className={`text-xs font-medium ${
                    statusMessage.type === 'error' ? 'text-red-600' : 'text-secondary'
                  }`}
                >
                  {statusMessage.text}
                </span>
              ) : (
                <span className="text-xs text-slate-500">Unsubscribe cleanly at any time.</span>
              )}
            </form>
          </div>
        </div>

        {/* Bottom Legal & Back-to-Top Row (spaced safely clear of floating AI Concierge button) */}
        <div className="pt-6 pb-14 lg:pb-0 border-t border-slate-200 flex flex-col lg:flex-row items-center justify-between gap-4 text-xs text-slate-500 lg:pr-44">
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-3 text-center sm:text-left">
            <p className="tabular-nums">
              © {currentYear} {OFFICE_INFO.companyName} All rights reserved.
            </p>
            <span aria-hidden="true" className="hidden sm:inline text-slate-300">
              ·
            </span>
            <p>
              Designed &amp; Developed by{' '}
              <a
                href="https://zyralumestudio.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-slate-700 hover:text-secondary transition-colors"
              >
                Zyralume Studio
              </a>
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5">
            <button
              type="button"
              onClick={() => handleLink('terms-conditions')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Terms of Pilgrimage
            </button>
            <button
              type="button"
              onClick={() => handleLink('privacy-policy')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => handleLink('dts-certification')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Accreditation ({OFFICE_INFO.licenseNumber})
            </button>
            {!canSeeAdminLink && (
              <button
                type="button"
                onClick={() => {
                  setKeyError(null);
                  setClaimedKeyNotice(null);
                  setKeyModalOpen(true);
                }}
                className="hover:text-secondary transition-colors cursor-pointer font-medium"
              >
                Staff Key
              </button>
            )}
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex items-center gap-1 text-slate-700 hover:text-secondary font-semibold transition-colors cursor-pointer"
            >
              <span>Back to top</span>
              <span className="material-symbols-outlined text-[15px]">north</span>
            </button>
          </div>
        </div>
      </div>

      {/* Staff Key Unlock Modal */}
      {keyModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Staff Admin Access Key"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Staff &amp; Admin Access</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enter your server-verified Admin Access Key or sign in with Google at /admin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setKeyModalOpen(false)}
                aria-label="Close staff access modal"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {keyError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
              >
                {keyError}
              </div>
            )}

            {claimedKeyNotice ? (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col gap-2">
                <span className="text-xs font-bold text-emerald-900">
                  Admin Access Key Generated (Save securely — shown once):
                </span>
                <div className="px-3 py-2 rounded-lg bg-white border border-emerald-200 font-mono text-sm font-bold text-slate-900 select-all break-all">
                  {claimedKeyNotice}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setKeyModalOpen(false);
                    handleLink('admin');
                  }}
                  className="mt-1 py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Continue to Admin Studio
                </button>
              </div>
            ) : (
              <>
                <form onSubmit={(e) => void handleVerifyKey(e)} className="flex flex-col gap-3">
                  <label htmlFor="footer-staff-key-input" className="sr-only">
                    Admin Access Key
                  </label>
                  <input
                    id="footer-staff-key-input"
                    type="password"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    placeholder="CM-ADM-XXXXXXXXXXXX"
                    autoComplete="off"
                    className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-secondary/35 focus:bg-white"
                  />
                  <button
                    type="submit"
                    disabled={keyLoading || !keyInput.trim()}
                    className="w-full py-2.5 rounded-xl bg-[#142454] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                  >
                    {keyLoading ? 'Verifying Key...' : 'Unlock Admin Studio'}
                  </button>
                </form>

                {keyConfigured === false && (
                  <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
                    <p className="text-[11px] text-slate-500">
                      No Admin Key configured on this server yet. Generate your first-time Admin Key:
                    </p>
                    <button
                      type="button"
                      disabled={keyLoading}
                      onClick={() => void handleClaimFirstTimeKey()}
                      className="w-full py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-secondary text-xs font-bold cursor-pointer"
                    >
                      Generate First-Time Admin Access Key
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </footer>
  );
}
