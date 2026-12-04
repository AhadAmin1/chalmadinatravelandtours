import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AboutUsView,
  ContactView,
  LegalDocumentView,
} from './components/AboutAndLegalViews';
import {
  ADMIN_TABS,
  type AdminTab,
} from './components/AdminDashboardView';

const AdminDashboardView = lazy(() =>
  import('./components/AdminDashboardView').then((m) => ({ default: m.AdminDashboardView })),
);
import { AuthPageView } from './components/AuthPageView';
import { BusesView } from './components/BusesView';
import { CustomPackageBuilderView } from './components/CustomPackageBuilderView';
import { FlightTicketingView } from './components/FlightTicketingView';
import { HajjServicesView } from './components/HajjServicesView';
import { HomeView, type SearchCriteriaPayload } from './components/HomeView';
import { HotelsView } from './components/HotelsView';
import { InternationalToursView } from './components/InternationalToursView';
import { ForgotPasswordView, NotFoundView } from './components/MinimalPages';
import {
  FlightQuoteModal,
  HajjDossierModal,
  PackageDetailModal,
  PilgrimPortalModal,
  type PilgrimUser,
  type SavedInquiryRecord,
} from './components/Modals';
import { PnrTrackerView } from './components/PnrTrackerView';
import { SafeImage } from './components/SafeImage';
import { SeoHead } from './components/SeoHead';
import { UmrahPackagesView } from './components/UmrahPackagesView';
import { ZiyaratGroupsView } from './components/ZiyaratGroupsView';
import {
  DEFAULT_HOME_PAGE_CONTENT,
  DEFAULT_SEO_CONFIG,
  FLIGHT_SCHEDULES,
  GALLERY_MOMENTS,
  INITIAL_REVIEWS,
  ROUTE_TO_URL,
  UMRAH_PACKAGES,
  urlToRoutePath,
  type DepartureHub,
  type FlightSchedule,
  type HomePageContent,
  type PackageTier,
  type PilgrimReview,
  type RoutePath,
  type SeoConfig,
  type UmrahPackage,
  type ZiyaratDestination,
} from './data/pilgrimageData';
import type { PopularFlightRoute } from './data/sastaticketData';
import { AdminLayout, MinimalLayout, PublicLayout } from './layouts/Layouts';
import { auth, isFirebaseConfigured } from './lib/firebase';
import { apiRequest } from './lib/apiRequest';
import {
  deleteBookingAndTrackerAdmin,
  resolveUserRole,
  subscribeFlights,
  subscribeHomePageContent,
  subscribePackages,
  subscribePublishedReviews,
  subscribeSeoConfig,
  upsertLoggedInUser,
} from './services/firestoreService';
import {
  buildPilgrimUser,
  completeGoogleRedirectSignIn,
  mapFirebaseAuthError,
  type StaffUnlockPayload,
} from './utils/authHelper';
import { formatPkr } from './utils/pilgrimageLogic';

const STORAGE_KEY = 'chal_madina_saved_inquiries_v1';
const USER_STORAGE_KEY = 'chal_madina_pilgrim_user_v1';
const STAFF_KEY_SESSION_STORAGE = 'cm_staff_key_token';

interface AuthToastState {
  id: number;
  variant: 'login' | 'register' | 'logout';
  title: string;
  subtitle: string;
}

interface AdminRouteOutletProps {
  firebaseUser: User | null;
  packages: UmrahPackage[];
  flights: FlightSchedule[];
  seoConfig: SeoConfig;
  homepageContent: HomePageContent;
  staffKeyUnlocked: boolean;
  onStaffUnlock: (token: string, expiresAt: number) => void;
  onTabChange: (tab: AdminTab) => void;
  onExitToSite: () => void;
}

function AdminRouteOutlet({
  firebaseUser,
  packages,
  flights,
  seoConfig,
  homepageContent,
  staffKeyUnlocked,
  onStaffUnlock,
  onTabChange,
  onExitToSite,
}: AdminRouteOutletProps) {
  const { tab } = useParams<{ tab?: string }>();
  const resolvedTab: AdminTab =
    tab && ADMIN_TABS.includes(tab as AdminTab) ? (tab as AdminTab) : 'overview';

  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-sm font-medium text-slate-500">
          Loading Admin Portal...
        </div>
      }
    >
      <AdminDashboardView
        firebaseUser={firebaseUser}
        packages={packages}
        flights={flights}
        seoConfig={seoConfig}
        homepageContent={homepageContent}
        initialTab={resolvedTab}
        onTabChange={onTabChange}
        staffKeyUnlocked={staffKeyUnlocked}
        onStaffUnlock={onStaffUnlock}
        onExitToSite={onExitToSite}
      />
    </Suspense>
  );
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const activeRoute = useMemo<RoutePath>(
    () => urlToRoutePath(location.pathname),
    [location.pathname]
  );

  const [packages, setPackages] = useState<UmrahPackage[]>(UMRAH_PACKAGES);
  const [flights, setFlights] = useState<FlightSchedule[]>(FLIGHT_SCHEDULES);
  const [reviews, setReviews] = useState<PilgrimReview[]>(INITIAL_REVIEWS);
  const [seoConfig, setSeoConfig] = useState<SeoConfig>(DEFAULT_SEO_CONFIG);
  const [homepageContent, setHomepageContent] = useState<HomePageContent>(DEFAULT_HOME_PAGE_CONTENT);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isStaffUser, setIsStaffUser] = useState(false);
  const [staffKeyUnlocked, setStaffKeyUnlocked] = useState(false);

  const [umrahTier, setUmrahTier] = useState<PackageTier>('all');
  const [umrahHub, setUmrahHub] = useState<DepartureHub>('ALL');
  const [preferredTravelers, setPreferredTravelers] = useState<number>(2);
  const [preferredDate, setPreferredDate] = useState<string>('2026-12-23');
  const [selectedAirline, setSelectedAirline] = useState<string>('ALL');
  const [flightSearchHub, setFlightSearchHub] = useState<DepartureHub>('ALL');
  const [flightSearchDest, setFlightSearchDest] = useState<'ALL' | 'JED' | 'MED' | 'LHE' | 'ISB' | 'KHI' | 'DXB'>('ALL');
  const [flightSearchTripMode, setFlightSearchTripMode] = useState<'one-way' | 'round-trip'>('round-trip');
  const [hotelSearchCity, setHotelSearchCity] = useState<string>('ALL');
  const [busSearchFrom, setBusSearchFrom] = useState<string>('ALL');
  const [busSearchTo, setBusSearchTo] = useState<string>('ALL');
  const [tourSearchDest, setTourSearchDest] = useState<string>('ALL');
  const [selectedZiyarat, setSelectedZiyarat] = useState<ZiyaratDestination | null>(null);
  const [builderPresetPackage, setBuilderPresetPackage] = useState<UmrahPackage | null>(null);

  const [activePackageModal, setActivePackageModal] = useState<UmrahPackage | null>(null);
  const [hajjDossierOpen, setHajjDossierOpen] = useState(false);
  const [activeFlightQuote, setActiveFlightQuote] = useState<{
    flight: FlightSchedule;
    selectedSeats: string[];
    tripMode: 'one-way' | 'round-trip' | 'multi-city';
  } | null>(null);
  const [portalOpen, setPortalOpen] = useState(false);
  const [portalMode, setPortalMode] = useState<'login' | 'register'>('login');
  const [authToast, setAuthToast] = useState<AuthToastState | null>(null);
  const [galleryMoment, setGalleryMoment] = useState<(typeof GALLERY_MOMENTS)[number] | null>(
    null
  );

  const prefersReduced = useReducedMotion();

  const [savedInquiries, setSavedInquiries] = useState<SavedInquiryRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });

  const [currentUser, setCurrentUser] = useState<PilgrimUser | null>(() => {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.email === 'string' && typeof parsed.fullName === 'string') {
          return parsed as PilgrimUser;
        }
      }
    } catch {
      // Ignore storage read errors
    }
    return null;
  });

  // Live Firestore Catalog, Reviews & SEO Subscriptions
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const unsubPkgs = subscribePackages(
      (list) => setPackages(list.length > 0 ? list : UMRAH_PACKAGES),
      () => setPackages(UMRAH_PACKAGES)
    );
    const unsubFlights = subscribeFlights(
      (list) => setFlights(list.length > 0 ? list : FLIGHT_SCHEDULES),
      () => setFlights(FLIGHT_SCHEDULES)
    );
    const unsubReviews = subscribePublishedReviews(
      (list) => setReviews(list.length > 0 ? list : INITIAL_REVIEWS),
      () => setReviews(INITIAL_REVIEWS)
    );
    const unsubSeo = subscribeSeoConfig((cfg) => setSeoConfig(cfg));
    const unsubHomepage = subscribeHomePageContent((content) => setHomepageContent(content));

    return () => {
      unsubPkgs();
      unsubFlights();
      unsubReviews();
      unsubSeo();
      unsubHomepage();
    };
  }, []);

  // Verify any saved Staff Key session token on mount
  useEffect(() => {
    let active = true;
    const token = (() => {
      try {
        return sessionStorage.getItem(STAFF_KEY_SESSION_STORAGE) || '';
      } catch {
        return '';
      }
    })();

    if (!token) {
      setStaffKeyUnlocked(false);
      return;
    }

    apiRequest<{ valid?: boolean; ok?: boolean }>('/api/admin/verify-session', {
      method: 'POST',
      body: { token, staffToken: token },
    })
      .then((data: { valid?: boolean; ok?: boolean }) => {
        if (!active) return;
        const ok = Boolean(data?.ok || data?.valid);
        setStaffKeyUnlocked(ok);
        if (!ok) {
          try {
            sessionStorage.removeItem(STAFF_KEY_SESSION_STORAGE);
          } catch {
            // Ignore
          }
        }
      })
      .catch(() => {
        if (active) setStaffKeyUnlocked(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Firebase Auth Observer + Redirect Completion (Google Sign-In & Email/Password Auth)
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    let mounted = true;
    completeGoogleRedirectSignIn(auth)
      .then(({ credential, pendingUnlock }) => {
        if (!mounted) return;
        if (pendingUnlock) {
          handleStaffUnlock(pendingUnlock.token);
        }
        if (credential?.user) {
          const user = buildPilgrimUser(credential.user, {
            memberTier: pendingUnlock ? 'Staff & Google Verified' : 'Google Verified Account',
          });
          setCurrentUser(user);
          if (pendingUnlock) {
            navigate('/admin');
          } else if (location.pathname === '/login' || location.pathname === '/register') {
            navigate(safeReturnPath);
          }
          setAuthToast({
            id: Date.now(),
            variant: 'login',
            title: `Assalamu Alaikum, ${user.fullName}`,
            subtitle: pendingUnlock
              ? 'Google Sign-In verified · Admin Studio unlocked.'
              : 'Google Sign-In active · Saved quotes synced.',
          });
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setAuthToast({
          id: Date.now(),
          variant: 'logout',
          title: 'Google Sign-In failed',
          subtitle: mapFirebaseAuthError(err),
        });
      });

    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser && fbUser.email) {
        setCurrentUser((prev) => {
          const sameUser = prev?.email.toLowerCase() === fbUser.email?.toLowerCase();
          return buildPilgrimUser(fbUser, {
            fullName: sameUser ? prev?.fullName : undefined,
            phone: sameUser ? prev?.phone : undefined,
            preferredHub: sameUser ? prev?.preferredHub : undefined,
            memberTier: sameUser ? prev?.memberTier : undefined,
          });
        });

        resolveUserRole(fbUser.email, fbUser.emailVerified)
          .then((res) => {
            setIsStaffUser(res.role === 'admin' || res.role === 'agent');
          })
          .catch(() => setIsStaffUser(false));

        void upsertLoggedInUser({
          uid: fbUser.uid,
          email: fbUser.email,
          fullName: fbUser.displayName,
          phone: fbUser.phoneNumber,
          provider: fbUser.providerData[0]?.providerId || 'password',
          emailVerified: fbUser.emailVerified,
        });
      } else {
        setCurrentUser(null);
        setIsStaffUser(false);
      }
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedInquiries));
    } catch {
      // Ignore storage write errors
    }
  }, [savedInquiries]);

  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(currentUser));
      } else {
        localStorage.removeItem(USER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage write errors
    }
  }, [currentUser]);

  useEffect(() => {
    if (!authToast) return;
    const t = window.setTimeout(() => setAuthToast(null), 3400);
    return () => window.clearTimeout(t);
  }, [authToast]);

  const catalogSummary = useMemo(() => {
    const pkgLines = packages
      .filter((p) => p.isActive !== false)
      .slice(0, 6)
      .map(
        (p) =>
          `• ${p.title} (${p.durationLabel}) — From ${formatPkr(
            p.basePriceSharingPkr ?? p.basePriceQuadPkr
          )} (5-Bed) / ${formatPkr(p.basePriceQuadPkr)} (Quad) | Hotels: ${p.makkahHotel} & ${p.madinahHotel}`
      )
      .join('\n');
    const fltLines = flights
      .filter((f) => f.isActive !== false)
      .slice(0, 6)
      .map(
        (f) =>
          `• ${f.airline} ${f.flightNo} (${f.fromCode}->${f.toCode}): One-Way ${formatPkr(
            f.oneWayFarePkr ?? Math.round(f.startingFarePkr * 0.56)
          )}, Return ${formatPkr(f.startingFarePkr)}`
      )
      .join('\n');
    return `LIVE PACKAGES:\n${pkgLines}\nLIVE COMPANY PNRs:\n${fltLines}`;
  }, [packages, flights]);

  const handleNavigate = useCallback(
    (route: RoutePath) => {
      const targetUrl = ROUTE_TO_URL[route] || '/';
      navigate(targetUrl);
      window.scrollTo(0, 0);
    },
    [navigate]
  );

  const handleOpenAuthPage = useCallback(
    (mode: 'login' | 'register') => {
      const target = mode === 'register' ? '/register' : '/login';
      navigate(target, { state: { from: location.pathname } });
      window.scrollTo(0, 0);
    },
    [location.pathname, navigate]
  );

  const handleStaffUnlock = useCallback((token: string) => {
    try {
      sessionStorage.setItem(STAFF_KEY_SESSION_STORAGE, token);
    } catch {
      // Ignore storage errors
    }
    setStaffKeyUnlocked(true);
  }, []);

  const handleSearchJourney = (criteria: SearchCriteriaPayload) => {
    setPreferredTravelers(criteria.travelers);
    setPreferredDate(criteria.departureDate || '2026-12-23');
    setUmrahHub(criteria.departureHub);

    if (criteria.category === 'flights') {
      setSelectedAirline('ALL');
      setFlightSearchHub(criteria.departureHub);
      setFlightSearchDest(criteria.flightDestination || 'ALL');
      setFlightSearchTripMode(criteria.flightTripMode || 'round-trip');
      handleNavigate('flight-ticketing');
      return;
    }
    if (criteria.category === 'hotels') {
      setHotelSearchCity(criteria.hotelCity || 'ALL');
      handleNavigate('hotels');
      return;
    }
    if (criteria.category === 'buses') {
      setBusSearchFrom(criteria.busFromCity || 'ALL');
      setBusSearchTo(criteria.busToCity || 'ALL');
      handleNavigate('buses');
      return;
    }
    if (criteria.category === 'international-tours') {
      setTourSearchDest(criteria.tourDestination || 'ALL');
      handleNavigate('international-tours');
      return;
    }
    if (criteria.category === 'pnr-tracker') {
      handleNavigate('pnr-tracker');
      return;
    }
    if (criteria.category === 'custom-umrah') {
      handleNavigate('custom-builder');
      return;
    }
    if (criteria.category === 'hajj-vip') {
      handleNavigate('hajj-services');
      return;
    }
    if (criteria.category === 'ziyarat-delegation') {
      handleNavigate('ziyarat-groups');
      return;
    }

    setUmrahTier(criteria.tier);
    handleNavigate('umrah-packages');
  };

  const handleSaveInquiry = (record: SavedInquiryRecord) => {
    setSavedInquiries((prev) => [record, ...prev]);
  };

  const handleClearInquiry = (id: string) => {
    setSavedInquiries((prev) => prev.filter((item) => item.id !== id));
    if (isFirebaseConfigured && isStaffUser) {
      void deleteBookingAndTrackerAdmin(id).catch(() => {});
    }
  };

  const fromPath = (location.state as { from?: string } | null)?.from;
  const safeReturnPath =
    fromPath && !['/login', '/register', '/forgot-password'].includes(fromPath) ? fromPath : '/';

  const handleAuthSuccess = (
    user: PilgrimUser,
    mode: 'login' | 'register',
    staffUnlock?: StaffUnlockPayload
  ) => {
    setCurrentUser(user);
    if (staffUnlock) {
      handleStaffUnlock(staffUnlock.token);
    }
    if (staffUnlock) {
      setPortalOpen(false);
      navigate('/admin');
    } else if (location.pathname === '/login' || location.pathname === '/register') {
      navigate(safeReturnPath);
    }
    setAuthToast({
      id: Date.now(),
      variant: mode,
      title:
        mode === 'register'
          ? `Account Created — ${user.fullName}`
          : `Assalamu Alaikum, ${user.fullName}`,
      subtitle: staffUnlock
        ? 'Admin Access Key verified · Admin Studio unlocked.'
        : mode === 'register'
          ? 'Verification email sent · Check your inbox to confirm your account.'
          : 'Portal active · Saved quotes synced.',
    });
  };

  const handleAnimatedLogout = () => {
    const first = currentUser?.fullName.split(/\s+/)[0] || 'Pilgrim';
    setCurrentUser(null);
    setPortalOpen(false);
    setIsStaffUser(false);
    if (firebaseUser) {
      void signOut(auth).catch(() => {});
    }
    setAuthToast({
      id: Date.now(),
      variant: 'logout',
      title: `Signed out safely, ${first}`,
      subtitle: 'Your saved quotes remain ready for your return.',
    });
  };

  const hideChatbot =
    location.pathname.startsWith('/custom-builder') ||
    Boolean(activePackageModal || activeFlightQuote || hajjDossierOpen || portalOpen || galleryMoment);

  return (
    <>
      <SeoHead seoConfig={seoConfig} packages={packages} />

      {/* Animated Login / Signup / Logout Toast */}
      <AnimatePresence>
        {authToast && (
          <motion.div
            key={authToast.id}
            role="status"
            aria-live="polite"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] max-w-md w-[calc(100%-2rem)] rounded-2xl bg-white text-slate-900 px-4 py-3 shadow-xl border border-slate-200 flex items-center gap-3"
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                authToast.variant === 'logout'
                  ? 'bg-slate-100 text-slate-700'
                  : 'bg-secondary/10 text-secondary'
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">
                {authToast.variant === 'logout' ? 'logout' : 'verified_user'}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold truncate">{authToast.title}</div>
              <div className="text-xs text-slate-500 truncate">{authToast.subtitle}</div>
            </div>
            <button
              type="button"
              onClick={() => setAuthToast(null)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">close</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <Routes>
        {/* 1. Public Website Layout */}
        <Route
          element={
            <PublicLayout
              activeRoute={activeRoute}
              onNavigate={handleNavigate}
              savedCount={savedInquiries.length}
              currentUser={currentUser}
              onOpenAuthPage={handleOpenAuthPage}
              onOpenSavedQuotes={() => {
                setPortalMode('login');
                setPortalOpen(true);
              }}
              onAnimatedLogout={handleAnimatedLogout}
              isStaffUser={isStaffUser}
              staffKeyUnlocked={staffKeyUnlocked}
              onStaffUnlock={handleStaffUnlock}
              hideChatbot={hideChatbot}
              catalogSummary={catalogSummary}
            />
          }
        >
          <Route
            path="/"
            element={
              <HomeView
                packages={packages}
                reviews={reviews}
                seoConfig={seoConfig}
                homepageContent={homepageContent}
                onNavigate={handleNavigate}
                onSearchJourney={handleSearchJourney}
                onViewPackage={(pkg) => setActivePackageModal(pkg)}
                onCustomizePackage={(pkg) => {
                  setBuilderPresetPackage(pkg);
                  handleNavigate('custom-builder');
                }}
                onOpenHajjDossier={() => setHajjDossierOpen(true)}
                onSelectZiyarat={(dest) => {
                  setSelectedZiyarat(dest);
                  handleNavigate('ziyarat-groups');
                }}
                onSelectAirline={(airline) => {
                  setSelectedAirline(airline);
                  setFlightSearchHub('ALL');
                  setFlightSearchDest('ALL');
                  handleNavigate('flight-ticketing');
                }}
                onSelectPopularRoute={(route: PopularFlightRoute) => {
                  setSelectedAirline('ALL');
                  setFlightSearchHub(route.fromCode);
                  setFlightSearchDest(route.toCode);
                  setFlightSearchTripMode('one-way');
                  handleNavigate('flight-ticketing');
                }}
              />
            }
          />
          <Route
            path="/umrah-packages"
            element={
              <UmrahPackagesView
                key={`${umrahTier}-${umrahHub}`}
                packages={packages}
                initialTier={umrahTier}
                initialHub={umrahHub}
                initialTravelers={preferredTravelers}
                onViewPackage={(pkg) => setActivePackageModal(pkg)}
                onCustomizePackage={(pkg) => {
                  setBuilderPresetPackage(pkg);
                  handleNavigate('custom-builder');
                }}
                onRequestCustomPackage={() => {
                  setBuilderPresetPackage(null);
                  handleNavigate('custom-builder');
                }}
              />
            }
          />
          <Route
            path="/custom-builder"
            element={
              <CustomPackageBuilderView
                key={builderPresetPackage?.id || 'custom-fresh'}
                packages={packages}
                flights={flights}
                initialPresetPackage={builderPresetPackage}
                onSaveInquiry={handleSaveInquiry}
              />
            }
          />
          <Route
            path="/hotels"
            element={
              <HotelsView
                key={hotelSearchCity}
                initialCity={hotelSearchCity}
                onSaveInquiry={handleSaveInquiry}
              />
            }
          />
          <Route
            path="/buses"
            element={
              <BusesView
                key={`${busSearchFrom}-${busSearchTo}`}
                initialFromCity={busSearchFrom}
                initialToCity={busSearchTo}
                onSaveInquiry={handleSaveInquiry}
              />
            }
          />
          <Route
            path="/international-tours"
            element={
              <InternationalToursView
                key={tourSearchDest}
                initialDestination={tourSearchDest}
                onSaveInquiry={handleSaveInquiry}
              />
            }
          />
          <Route
            path="/hajj-services"
            element={
              <HajjServicesView
                onOpenDossier={() => setHajjDossierOpen(true)}
                onSaveInquiry={handleSaveInquiry}
              />
            }
          />
          <Route
            path="/ziyarat-groups"
            element={
              <ZiyaratGroupsView
                initialSelected={selectedZiyarat}
                onBookCustomZiyarat={() => handleNavigate('contact')}
              />
            }
          />
          <Route
            path="/flight-ticketing"
            element={
              <FlightTicketingView
                key={`${selectedAirline}-${flightSearchHub}-${flightSearchDest}-${flightSearchTripMode}`}
                flights={flights}
                initialAirline={selectedAirline}
                initialHub={flightSearchHub}
                initialDestination={flightSearchDest}
                initialTripMode={flightSearchTripMode}
                onRequestFlightQuote={(flight, selectedSeats, tripMode) =>
                  setActiveFlightQuote({ flight, selectedSeats, tripMode })
                }
              />
            }
          />
          <Route path="/pnr-tracker" element={<PnrTrackerView />} />
          <Route path="/about-us" element={<AboutUsView onNavigate={handleNavigate} />} />
          <Route
            path="/contact"
            element={
              <ContactView
                initialHub={umrahHub === 'ALL' ? 'KHI' : umrahHub}
                initialDate={preferredDate}
                initialTravelers={preferredTravelers}
                onSaveInquiry={handleSaveInquiry}
              />
            }
          />
          <Route
            path="/terms-conditions"
            element={<LegalDocumentView route="terms-conditions" onNavigate={handleNavigate} />}
          />
          <Route
            path="/privacy-policy"
            element={<LegalDocumentView route="privacy-policy" onNavigate={handleNavigate} />}
          />
          <Route
            path="/dts-certification"
            element={<LegalDocumentView route="dts-certification" onNavigate={handleNavigate} />}
          />
        </Route>

        {/* 2. Standalone Admin Layout (NO public Header, Footer, Wallet, or AI Concierge) */}
        <Route element={<AdminLayout />}>
          <Route
            path="/admin"
            element={
              <AdminRouteOutlet
                firebaseUser={firebaseUser}
                packages={packages}
                flights={flights}
                seoConfig={seoConfig}
                homepageContent={homepageContent}
                staffKeyUnlocked={staffKeyUnlocked}
                onStaffUnlock={handleStaffUnlock}
                onTabChange={(tab) => navigate(tab === 'overview' ? '/admin' : `/admin/${tab}`)}
                onExitToSite={() => navigate('/')}
              />
            }
          />
          <Route
            path="/admin/:tab"
            element={
              <AdminRouteOutlet
                firebaseUser={firebaseUser}
                packages={packages}
                flights={flights}
                seoConfig={seoConfig}
                homepageContent={homepageContent}
                staffKeyUnlocked={staffKeyUnlocked}
                onStaffUnlock={handleStaffUnlock}
                onTabChange={(tab) => navigate(tab === 'overview' ? '/admin' : `/admin/${tab}`)}
                onExitToSite={() => navigate('/')}
              />
            }
          />
        </Route>

        {/* 3. Minimal Auth & 404 Layout */}
        <Route element={<MinimalLayout />}>
          <Route
            path="/login"
            element={
              <AuthPageView
                key="auth-login"
                initialMode="login"
                onBack={() => navigate(safeReturnPath)}
                onAuthSuccess={handleAuthSuccess}
                onForgotPassword={() => navigate('/forgot-password')}
              />
            }
          />
          <Route
            path="/register"
            element={
              <AuthPageView
                key="auth-register"
                initialMode="register"
                onBack={() => navigate(safeReturnPath)}
                onAuthSuccess={handleAuthSuccess}
                onForgotPassword={() => navigate('/forgot-password')}
              />
            }
          />
          <Route path="/forgot-password" element={<ForgotPasswordView />} />
          <Route path="*" element={<NotFoundView />} />
        </Route>
      </Routes>

      {/* Interactive Modals */}
      <PackageDetailModal
        key={activePackageModal?.id || 'closed'}
        pkg={activePackageModal}
        initialTravelers={preferredTravelers}
        onClose={() => setActivePackageModal(null)}
        onSaveInquiry={handleSaveInquiry}
      />

      <HajjDossierModal
        open={hajjDossierOpen}
        onClose={() => setHajjDossierOpen(false)}
        onGoToHajj={() => handleNavigate('hajj-services')}
      />

      <FlightQuoteModal
        key={activeFlightQuote?.flight.id || 'flight-closed'}
        flight={activeFlightQuote?.flight || null}
        initialSelectedSeats={activeFlightQuote?.selectedSeats}
        initialTripMode={activeFlightQuote?.tripMode}
        onClose={() => setActiveFlightQuote(null)}
        onSaveInquiry={handleSaveInquiry}
      />

      <PilgrimPortalModal
        key={portalOpen ? `portal-${portalMode}` : 'portal-closed'}
        open={portalOpen}
        initialMode={portalMode}
        user={currentUser}
        inquiries={savedInquiries}
        onLogin={handleAuthSuccess}
        onLogout={handleAnimatedLogout}
        onClose={() => setPortalOpen(false)}
        onClearInquiry={handleClearInquiry}
      />

      {galleryMoment && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={galleryMoment.caption}
        >
          <div className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl border border-slate-200">
            <div className="relative aspect-[4/3]">
              <SafeImage
                src={galleryMoment.imageUrl}
                alt={galleryMoment.imageAlt}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setGalleryMoment(null)}
                aria-label="Close gallery preview"
                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white text-slate-900 flex items-center justify-center shadow-lg cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="p-6">
              <span className="text-xs font-semibold text-secondary uppercase">
                {galleryMoment.location}
              </span>
              <h3 className="text-lg text-slate-900 font-bold mt-1">{galleryMoment.caption}</h3>
              <p className="text-sm text-slate-600 mt-1">{galleryMoment.imageAlt}</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
