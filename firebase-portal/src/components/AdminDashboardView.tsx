import { signOut, type User } from 'firebase/auth';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  DollarSign,
  ExternalLink,
  FileText,
  Globe,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Package,
  Plane,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AIRLINE_PARTNERS,
  BOOKING_STAGES,
  DEFAULT_HOME_PAGE_CONTENT,
  DEFAULT_SEO_CONFIG,
  DEFAULT_SMTP_CONFIG,
  OFFICE_INFO,
  type AgentProfile,
  type BookingRecord,
  type BookingStage,
  type FlightSchedule,
  type HomePageContent,
  type PaymentTransaction,
  type PilgrimReview,
  type ReviewStatus,
  type SeoConfig,
  type SmtpConfig,
  type UmrahPackage,
} from '../data/pilgrimageData';
import { PRIMARY_ADMIN_EMAIL, auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import { apiRequest } from '../lib/apiRequest';
import {
  deleteAgentAdmin,
  deleteFlightAdmin,
  deletePackageAdmin,
  deleteReviewAdmin,
  getSmtpConfigAdmin,
  getCustomerProfileAdmin,
  listAgentsAdmin,
  listBookingsForStaff,
  listLoggedInUsersAdmin,
  listPaymentsAdmin,
  listReviewsAdmin,
  resolveUserRole,
  reviewPaymentAdmin,
  saveAgentAdmin,
  saveFlightAdmin,
  saveHomePageContentAdmin,
  savePackageAdmin,
  saveReviewAdmin,
  saveSeoConfigAdmin,
  saveSmtpConfigAdmin,
  deleteBookingAndTrackerAdmin,
  seedCatalogToFirestore,
  updateBookingAndTrackerAdmin,
  type LoggedInUserRecord,
  type StaffRole,
} from '../services/firestoreService';
import { mapFirebaseAuthError, startGoogleSignIn, verifyAdminAccessKey } from '../utils/authHelper';
import {
  formatPaymentMethodLabel,
  formatPaymentStatusLabel,
  formatPkr,
  getStoredHajjSchemes,
  getStoredPromoDeals,
  saveStoredHajjSchemes,
  saveStoredPromoDeals,
} from '../utils/pilgrimageLogic';
import type { HajjScheme } from '../data/pilgrimageData';
import type { PromoDeal } from '../data/sastaticketData';
import { BrandMark } from './BrandMark';
import { SafeImage } from './SafeImage';

export type AdminTab =
  | 'overview'
  | 'bookings'
  | 'payments'
  | 'users'
  | 'packages'
  | 'hajj'
  | 'flights'
  | 'promos'
  | 'reviews'
  | 'agents'
  | 'notifications'
  | 'smtp'
  | 'homepage'
  | 'seo'
  | 'help';

export const ADMIN_TABS: AdminTab[] = [
  'overview',
  'bookings',
  'payments',
  'users',
  'packages',
  'hajj',
  'flights',
  'promos',
  'reviews',
  'agents',
  'notifications',
  'smtp',
  'homepage',
  'seo',
  'help',
];

type FirebaseAdminConnection = {
  status: 'checking' | 'connected' | 'not_configured' | 'connection_failed';
  projectId?: string;
  message?: string;
};

interface AdminDashboardViewProps {
  firebaseUser: User | null;
  packages: UmrahPackage[];
  flights: FlightSchedule[];
  seoConfig: SeoConfig;
  homepageContent: HomePageContent;
  initialTab?: AdminTab;
  onTabChange?: (tab: AdminTab) => void;
  staffKeyUnlocked?: boolean;
  onStaffUnlock?: (token: string, expiresAt: number) => void;
  onExitToSite?: () => void;
}

export function AdminDashboardView({
  firebaseUser,
  packages,
  flights,
  seoConfig,
  homepageContent,
  initialTab = 'overview',
  onTabChange,
  staffKeyUnlocked = false,
  onStaffUnlock,
  onExitToSite,
}: AdminDashboardViewProps) {
  const [role, setRole] = useState<StaffRole>('customer');
  const [checkingRole, setCheckingRole] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [rejectingPayment, setRejectingPayment] = useState<PaymentTransaction | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [notifications, setNotifications] = useState<
    Array<{
      id: string;
      customerName: string;
      email: string;
      bookingRef: string;
      type: 'payment_approved' | 'payment_rejected';
      subject: string;
      message: string;
      sentAt: string;
      channel: 'Email (SMTP)';
      status: 'accepted' | 'failed';
      failureReason?: string;
    }>
  >(() => {
    try {
      const raw = localStorage.getItem('chal_madina_notifications_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [receiptPayment, setReceiptPayment] = useState<typeof filteredPayments[number] | null>(null);
  const [hajjSchemes, setHajjSchemes] = useState<HajjScheme[]>(() => getStoredHajjSchemes());
  const [newHajj, setNewHajj] = useState({
    title: '',
    category: 'Short Shifting',
    durationDays: 20,
    pricePkr: 1450000,
    maktab: 'Category B — Azizia & Mina',
    makkahHotel: '',
    madinahHotel: '',
    shiftingType: 'Short-Stay Executive' as HajjScheme['shiftingType'],
    quotaStatus: 'Open for 1447 AH' as HajjScheme['quotaStatus'],
    highlights: 'Direct Saudia Flight, Buffet Meals, Maktab Transport',
  });

  const [promoDeals, setPromoDeals] = useState<PromoDeal[]>(() => getStoredPromoDeals());
  const [newPromo, setNewPromo] = useState({
    code: '',
    title: '',
    value: 5000,
    minSpendPkr: 25000,
    category: 'all' as PromoDeal['category'],
    validTill: '2026-12-31',
  });

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [topbarMenuOpen, setTopbarMenuOpen] = useState(false);
  const topbarMenuRef = useRef<HTMLDivElement>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [sectionErrors, setSectionErrors] = useState<
    Partial<Record<'bookings' | 'payments' | 'users' | 'agents' | 'reviews' | 'smtp', string>>
  >({});

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [loggedInUsers, setLoggedInUsers] = useState<LoggedInUserRecord[]>([]);
  const [selectedUserProfile, setSelectedUserProfile] = useState<Record<string, unknown> | null>(null);
  const [userActionUid, setUserActionUid] = useState<string | null>(null);
  const [agents, setAgents] = useState<AgentProfile[]>([]);
  const [reviews, setReviews] = useState<PilgrimReview[]>([]);
  const [smtpCfg, setSmtpCfg] = useState<SmtpConfig>(DEFAULT_SMTP_CONFIG);
  const [smtpEnvStatus, setSmtpEnvStatus] = useState<{
    envHostConfigured: boolean;
    envUserConfigured: boolean;
    envPassConfigured: boolean;
  } | null>(null);
  const [firebaseAdminConnection, setFirebaseAdminConnection] = useState<FirebaseAdminConnection | null>(null);
  const [checkingFirebaseAdminConnection, setCheckingFirebaseAdminConnection] = useState(false);
  const [testEmailRecipient, setTestEmailRecipient] = useState(PRIMARY_ADMIN_EMAIL);

  const [homepageForm, setHomepageForm] = useState<HomePageContent>(homepageContent || DEFAULT_HOME_PAGE_CONTENT);
  const [savingHomepage, setSavingHomepage] = useState(false);
  const [seoForm, setSeoForm] = useState<SeoConfig>(seoConfig || DEFAULT_SEO_CONFIG);

  // Admin Access Key Management State
  const [keyConfigured, setKeyConfigured] = useState<boolean | null>(null);
  const [keySource, setKeySource] = useState<string>('none');
  const [gateKeyInput, setGateKeyInput] = useState('');
  const [gateKeyLoading, setGateKeyLoading] = useState(false);
  const [gateKeyError, setGateKeyError] = useState<string | null>(null);
  const [newGeneratedKey, setNewGeneratedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const [processingPaymentId, setProcessingPaymentId] = useState<string | null>(null);

  // Package Form
  const [editingPkg, setEditingPkg] = useState<UmrahPackage | null>(null);
  const [pkgTitle, setPkgTitle] = useState('');
  const [pkgTier, setPkgTier] = useState<'economy' | 'family' | 'executive'>('economy');
  const [pkgMakkahHotel, setPkgMakkahHotel] = useState('');
  const [pkgMadinahHotel, setPkgMadinahHotel] = useState('');
  const [pkgSharingPrice, setPkgSharingPrice] = useState(255000);
  const [pkgQuadPrice, setPkgQuadPrice] = useState(265000);
  const [pkgTriplePrice, setPkgTriplePrice] = useState(280000);
  const [pkgTwinPrice, setPkgTwinPrice] = useState(305000);
  const [pkgMealsLabel, setPkgMealsLabel] = useState('10 Days Food in Makkah · 2 Meals Daily');
  const [pkgImageUrl, setPkgImageUrl] = useState('/assets/images/hero-haram.jpg');

  // Flight Form
  const [editingFlight, setEditingFlight] = useState<FlightSchedule | null>(null);
  const [fltAirline, setFltAirline] = useState('PIA');
  const [fltNo, setFltNo] = useState('PK 739');
  const [fltFrom, setFltFrom] = useState<'KHI' | 'LHE' | 'ISB' | 'MUX'>('KHI');
  const [fltTo, setFltTo] = useState<'JED' | 'MED'>('JED');
  const [fltOneWay, setFltOneWay] = useState(78000);
  const [fltRoundTrip, setFltRoundTrip] = useState(139000);
  const [fltPnr, setFltPnr] = useState('CM-PK-NEW');
  const [fltSeats, setFltSeats] = useState(24);

  // Reviews CRUD State
  const [reviewFilterStatus, setReviewFilterStatus] = useState<'all' | ReviewStatus>('all');
  const [editingReview, setEditingReview] = useState<PilgrimReview | null>(null);
  const [revName, setRevName] = useState('');
  const [revLocation, setRevLocation] = useState('');
  const [revPackageTitle, setRevPackageTitle] = useState('15-Day Winter / Rajab Umrah');
  const [revRating, setRevRating] = useState(5);
  const [revQuote, setRevQuote] = useState('');
  const [revStatus, setRevStatus] = useState<ReviewStatus>('published');
  const [revFeatured, setRevFeatured] = useState(true);
  const [revSaving, setRevSaving] = useState(false);

  // Agent Form
  const [agentName, setAgentName] = useState('');
  const [agentEmail, setAgentEmail] = useState('');
  const [agentPhone, setAgentPhone] = useState('0312-2123279');
  const [agentBranch, setAgentBranch] = useState('Ayesha Manzil Karachi');
  const [agentCommission, setAgentCommission] = useState(3.5);
  const [agentRole, setAgentRole] = useState<'agent' | 'admin'>('agent');

  useEffect(() => {
    setSeoForm(seoConfig || DEFAULT_SEO_CONFIG);
  }, [seoConfig]);

  useEffect(() => {
    setHomepageForm(homepageContent || DEFAULT_HOME_PAGE_CONTENT);
  }, [homepageContent]);

  useEffect(() => {
    setActiveTab(initialTab);
    setMobileDrawerOpen(false);
  }, [initialTab]);

  // Escape & outside-click listeners for mobile drawer & topbar user menu
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
        setTopbarMenuOpen(false);
      }
    };
    const handleOutside = (e: MouseEvent) => {
      if (topbarMenuRef.current && !topbarMenuRef.current.contains(e.target as Node)) {
        setTopbarMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      window.removeEventListener('keydown', handleEsc);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, []);

  const fetchKeyStatus = async () => {
    try {
      const data = await apiRequest<{ configured?: boolean; source?: string }>('/api/admin/key-status');
      setKeyConfigured(Boolean(data.configured));
      setKeySource(data.source || 'none');
    } catch {
      // Ignore network status failure
    }
  };

  useEffect(() => {
    void fetchKeyStatus();
  }, []);

  const refreshFirebaseAdminConnection = async () => {
    setCheckingFirebaseAdminConnection(true);
    setFirebaseAdminConnection({ status: 'checking', message: 'Checking Firebase Admin and Firestore access…' });
    try {
      const result = await apiRequest<FirebaseAdminConnection>('/api/admin/firebase-status');
      setFirebaseAdminConnection(result);
    } catch (err) {
      setFirebaseAdminConnection({
        status: 'connection_failed',
        message: err instanceof Error ? err.message : 'Could not check Firebase Admin connection.',
      });
    } finally {
      setCheckingFirebaseAdminConnection(false);
    }
  };

  useEffect(() => {
    const isPrimaryAdmin = firebaseUser?.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();
    if (role === 'admin' && isPrimaryAdmin) {
      void refreshFirebaseAdminConnection();
    } else {
      setFirebaseAdminConnection(null);
    }
  }, [role, firebaseUser?.uid, firebaseUser?.email]);

  const selectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileDrawerOpen(false);
    onTabChange?.(tab);
  };

  const loadDashboardData = async (currentRole: StaffRole, user: User) => {
    setRefreshing(true);
    setErrorNotice(null);
    const nextErrors: Partial<
      Record<'bookings' | 'payments' | 'users' | 'agents' | 'reviews' | 'smtp', string>
    > = {};

    try {
      try {
        const bList = await listBookingsForStaff(currentRole, user.email || '', user.uid);
        setBookings(bList);
      } catch (err) {
        nextErrors.bookings =
          err instanceof Error ? err.message : 'Unable to load bookings from Firestore.';
      }

      if (currentRole === 'admin') {
        const [aRes, sRes, pRes, uRes, rRes] = await Promise.allSettled([
          listAgentsAdmin(),
          getSmtpConfigAdmin(),
          listPaymentsAdmin(),
          listLoggedInUsersAdmin(),
          listReviewsAdmin(),
        ]);

        if (aRes.status === 'fulfilled') {
          setAgents(aRes.value);
        } else {
          nextErrors.agents =
            aRes.reason instanceof Error ? aRes.reason.message : 'Unable to load agents.';
        }

        if (sRes.status === 'fulfilled') {
          setSmtpCfg(sRes.value);
        } else {
          nextErrors.smtp =
            sRes.reason instanceof Error ? sRes.reason.message : 'Unable to load SMTP settings.';
        }

        if (pRes.status === 'fulfilled') {
          setPayments(pRes.value);
        } else {
          nextErrors.payments =
            pRes.reason instanceof Error ? pRes.reason.message : 'Unable to load payments.';
        }

        if (uRes.status === 'fulfilled') {
          setLoggedInUsers(uRes.value);
        } else {
          nextErrors.users =
            uRes.reason instanceof Error ? uRes.reason.message : 'Unable to load logged-in users.';
        }

        if (rRes.status === 'fulfilled') {
          setReviews(rRes.value);
        } else {
          nextErrors.reviews =
            rRes.reason instanceof Error ? rRes.reason.message : 'Unable to load reviews.';
        }

        try {
          const envJson = await apiRequest<typeof smtpEnvStatus>('/api/admin/smtp-status');
          setSmtpEnvStatus(envJson);
        } catch {
          setSmtpEnvStatus(null);
        }
      }

      setSectionErrors(nextErrors);
    } finally {
      setRefreshing(false);
      setInitialLoaded(true);
    }
  };

  useEffect(() => {
    let active = true;
    const check = async () => {
      setCheckingRole(true);
      if (!firebaseUser) {
        if (active) {
          setRole('customer');
          setCheckingRole(false);
        }
        return;
      }
      const res = await resolveUserRole(firebaseUser.email, firebaseUser.emailVerified);
      if (!active) return;
      setRole(res.role);
      setCheckingRole(false);
      if (res.role === 'admin' || res.role === 'agent') {
        void loadDashboardData(res.role, firebaseUser);
      }
    };
    void check();
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  const pendingPayments = useMemo(
    () => payments.filter((p) => p.status === 'pending_verification'),
    [payments]
  );

  const verifiedRevenuePkr = useMemo(
    () =>
      payments
        .filter((p) => p.status === 'verified' && p.type === 'booking_payment')
        .reduce((sum, p) => sum + p.amountPkr, 0),
    [payments]
  );

  const pipelineCounts = useMemo(() => {
    const counts: Record<BookingStage, number> = {
      booking_logged: 0,
      passport_verified: 0,
      hotel_vouchered: 0,
      flight_ticketed: 0,
      evisa_approved: 0,
    };
    for (const b of bookings) {
      if (counts[b.currentStage] !== undefined) {
        counts[b.currentStage] += 1;
      }
    }
    return counts;
  }, [bookings]);

  const q = searchQuery.trim().toLowerCase();

  const filteredBookings = useMemo(() => {
    if (!q) return bookings;
    return bookings.filter((b) =>
      `${b.referenceCode} ${b.customerName} ${b.email} ${b.phone} ${b.title} ${b.pnrCode || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [bookings, q]);

  const filteredPayments = useMemo(() => {
    if (!q) return payments;
    return payments.filter((p) =>
      `${p.id} ${p.bookingRef} ${p.customerName} ${p.userEmail} ${p.transactionRef} ${p.method}`
        .toLowerCase()
        .includes(q)
    );
  }, [payments, q]);

  const filteredUsers = useMemo(() => {
    if (!q) return loggedInUsers;
    return loggedInUsers.filter((u) =>
      `${u.fullName} ${u.email} ${u.phone || ''} ${u.provider || ''}`.toLowerCase().includes(q)
    );
  }, [loggedInUsers, q]);

  const pendingReviews = useMemo(
    () => reviews.filter((r) => r.status === 'pending'),
    [reviews]
  );

  const filteredReviews = useMemo(() => {
    const byStatus =
      reviewFilterStatus === 'all'
        ? reviews
        : reviews.filter((r) => r.status === reviewFilterStatus);
    if (!q) return byStatus;
    return byStatus.filter((r) =>
      `${r.name} ${r.location} ${r.packageTitle || ''} ${r.quote}`.toLowerCase().includes(q)
    );
  }, [reviews, reviewFilterStatus, q]);

  const handleVerifyStaffKey = async (e: FormEvent) => {
    e.preventDefault();
    if (!gateKeyInput.trim() || gateKeyLoading) return;
    setGateKeyLoading(true);
    setGateKeyError(null);
    try {
      const result = await verifyAdminAccessKey(gateKeyInput);
      if (!result.ok) {
        setGateKeyError(result.error);
        return;
      }
      onStaffUnlock?.(result.unlock.token, result.unlock.expiresAt);
      setGateKeyInput('');
    } finally {
      setGateKeyLoading(false);
    }
  };

  const handleClaimFirstKey = async () => {
    if (gateKeyLoading) return;
    setGateKeyLoading(true);
    setGateKeyError(null);
    try {
      const data = await apiRequest<{
        generatedKey?: string;
        token?: string;
        staffToken?: string;
        expiresAt?: number;
        error?: string;
      }>('/api/admin/claim-key', {
        method: 'POST',
        body: {},
      });
      const sessionToken = data.staffToken || data.token;
      if (!data.generatedKey || !sessionToken) {
        setGateKeyError(data.error || 'Could not claim initial key.');
        return;
      }
      setNewGeneratedKey(data.generatedKey);
      setKeyConfigured(true);
      onStaffUnlock?.(sessionToken, data.expiresAt || Date.now() + 8 * 60 * 60 * 1000);
    } catch {
      setGateKeyError('Unable to generate key right now.');
    } finally {
      setGateKeyLoading(false);
    }
  };

  const handleRotateAdminKey = async () => {
    if (!firebaseUser) return;
    setErrorNotice(null);
    try {
      const data = await apiRequest<{ generatedKey?: string; error?: string }>('/api/admin/generate-key', {
        method: 'POST',
        body: {},
      });
      if (!data.generatedKey) {
        setErrorNotice(data.error || 'Only the Primary Admin can generate or rotate the key.');
        return;
      }
      setNewGeneratedKey(data.generatedKey);
      setCopiedKey(false);
      setKeyConfigured(true);
      setKeySource('file');
      setStatusNotice('New Admin Access Key generated cleanly. Copy and store it securely.');
    } catch {
      setErrorNotice('Unable to generate Admin Access Key.');
    }
  };

  const handleSaveReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!revName.trim() || !revLocation.trim() || revQuote.trim().length < 10) {
      setErrorNotice('Review requires Name, Location, and at least 10 characters of text.');
      return;
    }
    setRevSaving(true);
    setErrorNotice(null);
    try {
      await saveReviewAdmin({
        id: editingReview ? editingReview.id : `rev-${Date.now().toString(36)}`,
        name: revName.trim(),
        location: revLocation.trim(),
        packageTitle: revPackageTitle.trim() || undefined,
        rating: revRating,
        quote: revQuote.trim(),
        status: revStatus,
        featured: revFeatured,
        createdAt: editingReview?.createdAt,
      });
      setStatusNotice(
        editingReview ? `Updated review by ${revName.trim()}.` : `Added review by ${revName.trim()}.`
      );
      setEditingReview(null);
      setRevName('');
      setRevLocation('');
      setRevQuote('');
      setRevRating(5);
      setRevStatus('published');
      setRevFeatured(true);
      if (firebaseUser) {
        const latest = await listReviewsAdmin();
        setReviews(latest);
      }
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to save review.');
    } finally {
      setRevSaving(false);
    }
  };

  const handleQuickReviewUpdate = async (
    rev: PilgrimReview,
    patch: Partial<Pick<PilgrimReview, 'status' | 'featured'>>
  ) => {
    setErrorNotice(null);
    try {
      await saveReviewAdmin({ ...rev, ...patch });
      setReviews((prev) => prev.map((r) => (r.id === rev.id ? { ...r, ...patch } : r)));
      setStatusNotice(`Updated review status for ${rev.name}.`);
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to update review.');
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    setErrorNotice(null);
    try {
      await deleteReviewAdmin(reviewId);
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      setStatusNotice('Deleted review from Firestore.');
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to delete review.');
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorNotice(null);
    if (!isFirebaseConfigured) {
      setErrorNotice(
        'Paste your Firebase Web App config (chalmadinatravelandtours@gmail.com) into firebase-portal/firebase-applet-config.json first.'
      );
      return;
    }
    try {
      await startGoogleSignIn(auth, googleProvider);
    } catch (err) {
      setErrorNotice(mapFirebaseAuthError(err));
    }
  };

  const handleSeedCatalog = async () => {
    setErrorNotice(null);
    try {
      const res = await seedCatalogToFirestore();
      setStatusNotice(
        `Synced ${res.packagesSeeded} Umrah packages, ${res.flightsSeeded} flights, ${res.reviewsSeeded} reviews, and SEO defaults to Firestore.`
      );
      if (firebaseUser && role === 'admin') {
        void loadDashboardData(role, firebaseUser);
      }
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Catalog sync failed.');
    }
  };

  const callUserAdminApi = async (uid: string, action: string, method = 'POST', body?: unknown) => {
    if (!firebaseUser) throw new Error('Super Admin sign-in required.');
    return apiRequest<{ error?: string; user?: Record<string, unknown> }>(
      `/api/admin/users/${encodeURIComponent(uid)}${action ? `/${action}` : ''}`,
      {
      method,
      body,
      },
    );
  };

  const handleUserAction = async (user: LoggedInUserRecord, action: string) => {
    if (firebaseUser?.email?.toLowerCase() !== PRIMARY_ADMIN_EMAIL.toLowerCase()) {
      setErrorNotice('Only the primary Super Admin can manage Firebase Authentication accounts.');
      return;
    }
    if (action === 'delete' && !window.confirm(`Delete the sign-in account for ${user.fullName}? Booking and payment history will be kept.`)) return;
    setUserActionUid(user.uid);
    setErrorNotice(null);
    try {
      if (action === 'view') {
        const data = await getCustomerProfileAdmin(user.uid);
        setSelectedUserProfile({
          ...data,
          displayName: data.fullName,
          phoneNumber: data.phone,
          profile: data,
        } as unknown as Record<string, unknown>);
      } else if (action === 'edit') {
        const fullName = window.prompt('Customer full name:', user.fullName)?.trim();
        if (!fullName) return;
        await callUserAdminApi(user.uid, '', 'PATCH', { displayName: fullName, phone: user.phone || '' });
      } else if (action === 'delete') {
        await callUserAdminApi(user.uid, '', 'DELETE');
      } else {
        await callUserAdminApi(user.uid, action);
      }
      setStatusNotice(action === 'view' ? `Loaded profile for ${user.fullName}.` : `Completed ${action} for ${user.fullName}.`);
      if (firebaseUser) await loadDashboardData(role, firebaseUser);
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Firebase user management action failed.');
    } finally {
      setUserActionUid(null);
    }
  };

  const logAndSendNotification = async (
    payment: PaymentTransaction,
    nextStatus: 'verified' | 'rejected',
    reason?: string
  ) => {
    const isApproved = nextStatus === 'verified';
    const subject = isApproved
      ? 'Payment Successfully Approved — Chal Madina Travel & Tours'
      : 'Payment Rejected — Chal Madina Travel & Tours';
    const message = isApproved
      ? `Dear ${payment.customerName},\n\nYour payment of PKR ${payment.amountPkr.toLocaleString()} for booking #${payment.bookingRef} has been successfully verified and approved.\n\nYou can view your updated payment status and official receipt through your customer dashboard.\n\nThank you for choosing Chal Madina Travel & Tours.\n\nRegards,\nChal Madina Travel & Tours\nGL-4678`
      : `Dear ${payment.customerName},\n\nYour payment of PKR ${payment.amountPkr.toLocaleString()} for booking #${payment.bookingRef} has been rejected.\n\nReason: ${reason || 'Invalid or unverified payment proof'}\n\nPlease upload valid payment proof again through your customer dashboard or contact our support team for assistance.\n\nRegards,\nChal Madina Travel & Tours\nGL-4678`;

    let status: 'accepted' | 'failed' = 'failed';
    let failureReason: string | undefined;
    try {
      if (!firebaseUser) throw new Error('Admin sign-in required to notify the customer.');
      const data = await apiRequest<{ dispatched?: boolean; error?: string; notice?: string }>('/api/admin/send-email', {
        method: 'POST',
        body: {
          to: payment.userEmail,
          subject,
          text: message,
        },
      });
      if (data.dispatched === true) {
        status = 'accepted';
      } else {
        failureReason = data.error || data.notice || 'The SMTP provider did not accept the email.';
      }
    } catch (err) {
      failureReason = err instanceof Error ? err.message : 'SMTP delivery failed.';
    }

    const entry = {
      id: `notif-${Date.now()}`,
      customerName: payment.customerName,
      email: payment.userEmail,
      bookingRef: payment.bookingRef,
      type: (isApproved ? 'payment_approved' : 'payment_rejected') as
        | 'payment_approved'
        | 'payment_rejected',
      subject,
      message,
      sentAt: new Date().toISOString(),
      channel: 'Email (SMTP)' as const,
      status,
      failureReason,
    };
    setNotifications((prev) => {
      const updated = [entry, ...prev];
      try {
        localStorage.setItem('chal_madina_notifications_v1', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
    return { status, failureReason };
  };

  const handleReviewPayment = async (
    payment: PaymentTransaction,
    nextStatus: 'verified' | 'rejected',
    reason?: string
  ) => {
    setErrorNotice(null);
    setProcessingPaymentId(payment.id);
    try {
      const shouldNotify = payment.status !== nextStatus;
      await reviewPaymentAdmin({
        payment,
        nextStatus,
        adminNote:
          nextStatus === 'verified'
            ? `Verified by ${firebaseUser?.email || 'Admin'}`
            : `Rejected by ${firebaseUser?.email || 'Admin'}: ${reason || 'Check TID'}`,
      });
      const notification = shouldNotify
        ? await logAndSendNotification(payment, nextStatus, reason)
        : null;
      const notificationMessage = !shouldNotify
        ? ' No duplicate notification was sent.'
        : notification?.status === 'accepted'
          ? ' Email provider accepted the notification.'
          : ` Notification failed: ${notification?.failureReason || 'email provider did not accept it'}.`;
      setStatusNotice(
        !shouldNotify
          ? `Payment ${payment.id} is already ${nextStatus}.${notificationMessage}`
          : nextStatus === 'verified'
          ? `Verified ${payment.id} (${formatPkr(payment.amountPkr)}).${notificationMessage}`
          : `Rejected payment submission ${payment.id}.${notificationMessage}`
      );
      if (firebaseUser) {
        await loadDashboardData(role, firebaseUser);
      }
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Payment review failed.');
    } finally {
      setProcessingPaymentId(null);
    }
  };

  const handlePackageImageImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 800;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setPkgImageUrl(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let compressed = canvas.toDataURL('image/jpeg', 0.72);
        if (compressed.length > 350000) {
          compressed = canvas.toDataURL('image/jpeg', 0.55);
        }
        if (compressed.length > 350000) {
          compressed = canvas.toDataURL('image/jpeg', 0.4);
        }
        setPkgImageUrl(compressed);
      };
      img.onerror = () => {};
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSavePackage = async (e: FormEvent) => {
    e.preventDefault();
    if (!pkgTitle.trim() || !pkgMakkahHotel.trim()) return;
    const base = editingPkg || packages[0];
    const nextPkg: UmrahPackage = {
      ...base,
      id: editingPkg ? editingPkg.id : `pkg-${Date.now().toString().slice(-6)}`,
      slug: pkgTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      title: pkgTitle.trim(),
      tier: pkgTier,
      makkahHotel: pkgMakkahHotel.trim(),
      madinahHotel: pkgMadinahHotel.trim() || 'Diyar Al Safa Madinah',
      basePriceSharingPkr: pkgSharingPrice,
      basePriceQuadPkr: pkgQuadPrice,
      basePriceTriplePkr: pkgTriplePrice,
      basePriceTwinPkr: pkgTwinPrice,
      mealsIncludedLabel: pkgMealsLabel,
      imageUrl: pkgImageUrl.trim() || '/assets/images/hero-haram.jpg',
      featured: true,
      isActive: true,
    };
    await savePackageAdmin(nextPkg);
    setStatusNotice(`Saved package "${nextPkg.title}" to Firestore.`);
    setEditingPkg(null);
    setPkgTitle('');
    setPkgMakkahHotel('');
    setPkgMadinahHotel('');
    setPkgImageUrl('/assets/images/hero-haram.jpg');
  };

  const handleSaveFlight = async (e: FormEvent) => {
    e.preventDefault();
    const newFlt: FlightSchedule = {
      id: editingFlight ? editingFlight.id : `flt-${Date.now().toString().slice(-6)}`,
      airline: fltAirline,
      flightNo: fltNo.trim(),
      fromCode: fltFrom,
      fromCity:
        fltFrom === 'KHI'
          ? 'Karachi'
          : fltFrom === 'LHE'
            ? 'Lahore'
            : fltFrom === 'ISB'
              ? 'Islamabad'
              : 'Multan',
      toCode: fltTo,
      toCity: fltTo === 'MED' ? 'Madinah' : 'Jeddah',
      tripSupport: 'both',
      cabinClass: 'Economy',
      flightType: 'Direct Non-Stop',
      departureDate: '2026-12-23',
      returnDate: '2027-01-06',
      departureTime: '04:15 PKT',
      arrivalTime: '07:00 AST',
      duration: '4h 45m',
      baggageAllowance: '2 x 23 kg + 5L Zamzam',
      zamzamIncluded: true,
      frequency: 'Company Group PNR',
      oneWayFarePkr: fltOneWay,
      startingFarePkr: fltRoundTrip,
      pnrBatchCode: fltPnr.trim(),
      availableSeats: fltSeats,
      occupiedSeats: editingFlight?.occupiedSeats || ['1A', '1B'],
      source: 'company-pnr',
      isActive: true,
    };
    await saveFlightAdmin(newFlt);
    setStatusNotice(`Saved flight inventory ${newFlt.airline} ${newFlt.flightNo}.`);
    setEditingFlight(null);
  };

  const handleAdvanceBooking = async (
    booking: BookingRecord,
    nextStage: BookingStage,
    pnr: string,
    evisa: string,
    dispatchEmail: boolean
  ) => {
    try {
      await updateBookingAndTrackerAdmin({
        booking,
        currentStage: nextStage,
        pnrCode: pnr || booking.pnrCode || 'Confirmed PNR',
        evisaNumber: evisa || booking.evisaNumber || 'Saudi eVisa Linked',
        assignedAgentEmail: firebaseUser?.email || PRIMARY_ADMIN_EMAIL,
        assignedAgentName: firebaseUser?.displayName || 'Chal Madina Desk',
        notes: booking.notes || '',
      });
      setStatusNotice(`Updated ${booking.referenceCode} to stage "${nextStage}".`);
      if (dispatchEmail && booking.email) {
        const body = smtpCfg.evisaTemplate
          .replace(/{{customerName}}/g, booking.customerName)
          .replace(/{{referenceCode}}/g, booking.referenceCode)
          .replace(/{{currentStage}}/g, nextStage)
          .replace(/{{pnrCode}}/g, pnr || booking.pnrCode || 'Confirmed')
          .replace(/{{evisaNumber}}/g, evisa || booking.evisaNumber || 'Processing');
        const emailResult = await apiRequest<{ dispatched?: boolean; notice?: string }>('/api/email/send', {
          method: 'POST',
          body: {
            toEmail: booking.email,
            subject: `Status Update: ${booking.referenceCode} — ${nextStage}`,
            messageText: body,
            smtpOverride: smtpCfg,
          },
        });
        if (!emailResult.dispatched) setErrorNotice(emailResult.notice || 'Booking status saved, but the email provider did not accept the message.');
      }
      if (firebaseUser) {
        void loadDashboardData(role, firebaseUser);
      }
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to update booking.');
    }
  };

  const handleBookingAlert = async (
    booking: BookingRecord,
    mode: 'payment_pending' | 'payment_verified' | 'seats_unavailable'
  ) => {
    setErrorNotice(null);
    const noteText =
      mode === 'payment_pending'
        ? 'Payment Pending — awaiting online transfer/TID verification.'
        : mode === 'payment_verified'
          ? 'Payment Verified — Booking Logged and queued for ticketing.'
          : 'Seats Unavailable on requested batch — please contact Karachi desk for alternative dates.';

    const nextStage: BookingStage =
      mode === 'payment_verified' ? 'booking_logged' : booking.currentStage;

    try {
      let notificationError: string | null = null;
      await updateBookingAndTrackerAdmin({
        booking,
        currentStage: nextStage,
        pnrCode:
          mode === 'seats_unavailable'
            ? 'Seats Unavailable'
            : booking.pnrCode || 'Pending Allocation',
        evisaNumber: booking.evisaNumber || 'Pending',
        assignedAgentEmail: firebaseUser?.email || PRIMARY_ADMIN_EMAIL,
        assignedAgentName: firebaseUser?.displayName || 'Chal Madina Desk',
        notes: noteText,
      });

      const subject =
        mode === 'payment_pending'
          ? `Payment Pending — Booking ${booking.referenceCode}`
          : mode === 'payment_verified'
            ? `Payment Received & Booking Logged — ${booking.referenceCode}`
            : `Seat Availability Update — ${booking.referenceCode}`;

      const messageText =
        mode === 'payment_pending'
          ? `Assalamu Alaikum ${booking.customerName},\n\nYour booking ${booking.referenceCode} (${booking.title}) is currently marked as PAYMENT PENDING.\nPlease complete your online payment via one of our official bank accounts, JazzCash, EasyPaisa, or Card and share your transfer reference so we can confirm your Booking Logged status.`
          : mode === 'payment_verified'
            ? `Assalamu Alaikum ${booking.customerName},\n\nAlhamdulillah! Your payment for ${booking.referenceCode} (${booking.title}) has been received and verified.\nYour request status is now: BOOKING LOGGED.\nTrack anytime at Chal Madina Tracker (PIN: ${booking.verificationPin}).`
            : `Assalamu Alaikum ${booking.customerName},\n\nRegarding your request ${booking.referenceCode} (${booking.title}): seats are currently unavailable on the selected batch. Please reply on WhatsApp (${OFFICE_INFO.phoneDisplay}) so we can offer the next available dates/seats.`;

      if (booking.email) {
        try {
          const emailResult = await apiRequest<{ dispatched?: boolean; notice?: string }>('/api/email/send', {
            method: 'POST',
            body: {
            toEmail: booking.email,
            subject,
            messageText,
            smtpOverride: smtpCfg,
            },
          });
          if (!emailResult.dispatched) throw new Error(emailResult.notice || 'SMTP provider did not accept the email.');
        } catch (emailErr) {
          notificationError = emailErr instanceof Error ? emailErr.message : 'Booking update saved, but email failed.';
        }
      }

      if (notificationError) {
        setErrorNotice(`${booking.referenceCode} update was saved. Email failed: ${notificationError}`);
      } else {
        setStatusNotice(`${booking.referenceCode}: ${noteText}${booking.email ? ' Email provider accepted the notification.' : ''}`);
      }
      if (firebaseUser) void loadDashboardData(role, firebaseUser);
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to send booking alert.');
    }
  };

  const handleDeleteBooking = async (booking: BookingRecord) => {
    if (role !== 'admin') {
      setErrorNotice('Only Administrators can delete bookings.');
      return;
    }
    if (
      !window.confirm(
        `Delete booking ${booking.referenceCode} (${booking.customerName})? This will remove the booking and tracker record.`,
      )
    ) {
      return;
    }
    setErrorNotice(null);
    setStatusNotice(null);
    try {
      await deleteBookingAndTrackerAdmin(booking.id);
      setBookings((prev) => prev.filter((item) => item.id !== booking.id));
      setStatusNotice(`Booking ${booking.referenceCode} deleted.`);
      if (firebaseUser) void loadDashboardData(role, firebaseUser);
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Unable to delete booking.');
    }
  };

  const handleSaveAgent = async (e: FormEvent) => {
    e.preventDefault();
    if (!agentEmail.trim() || !agentName.trim()) return;
    await saveAgentAdmin({
      email: agentEmail.trim(),
      fullName: agentName.trim(),
      role: agentRole,
      branch: agentBranch.trim(),
      phone: agentPhone.trim(),
      commissionRatePercent: agentCommission,
      active: true,
    });
    setStatusNotice(`Saved ${agentRole.toUpperCase()} account for ${agentEmail.trim()}.`);
    setAgentName('');
    setAgentEmail('');
    if (firebaseUser) {
      void loadDashboardData(role, firebaseUser);
    }
  };

  const handleSaveSmtp = async (e: FormEvent) => {
    e.preventDefault();
    await saveSmtpConfigAdmin(smtpCfg);
    setStatusNotice('SMTP host/sender settings and email templates saved to Firestore.');
  };

  const handleSendTestEmail = async () => {
    if (!firebaseUser) return;
    setErrorNotice(null);
    try {
    const data = await apiRequest<{ dispatched?: boolean; notice?: string }>('/api/email/send', {
      method: 'POST',
      body: {
        isAdminTest: true,
        toEmail: testEmailRecipient,
        subject: 'Chal Madina SMTP Verification Test',
        messageText:
          'Assalamu Alaikum! This is a verified test alert from Chal Madina Admin Studio (GL-4678).',
        smtpOverride: smtpCfg,
      },
    });
    if (data.dispatched) {
      setStatusNotice(data.notice || 'SMTP provider accepted the test email.');
    } else {
      setErrorNotice(data.notice || 'SMTP provider did not accept the test email.');
    }
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Test email failed.');
    }
  };

  const handleSaveSeo = async (e: FormEvent) => {
    e.preventDefault();
    await saveSeoConfigAdmin(seoForm);
    setStatusNotice('SEO, GEO AI summary, and AEO FAQPage schema updated live.');
  };

  const handleSaveHomepage = async (e: FormEvent) => {
    e.preventDefault();
    setSavingHomepage(true);
    setErrorNotice(null);
    try {
      await saveHomePageContentAdmin(homepageForm);
      setStatusNotice(import.meta.env.DEV
        ? 'Homepage preview isi browser mein save ho gaya hai. Live website/Firebase update nahi hui.'
        : 'Homepage content Firestore mein publish ho gaya hai.');
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Homepage content save nahi ho saka.');
    } finally {
      setSavingHomepage(false);
    }
  };

  if (checkingRole) {
    return (
      <div className="min-h-screen w-full bg-[#fafafa] p-6 sm:p-10">
        <div className="max-w-6xl mx-auto flex flex-col gap-6 animate-pulse">
          <div className="h-12 w-64 rounded-xl bg-slate-200" />
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 p-5" />
            ))}
          </div>
          <div className="h-64 rounded-2xl bg-white border border-slate-200" />
        </div>
      </div>
    );
  }

  if (!firebaseUser || (role !== 'admin' && role !== 'agent')) {
    return (
      <div className="min-h-screen w-full bg-[#fafafa] flex flex-col items-center justify-center px-4 py-12">
        <div className="max-w-lg w-full rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm flex flex-col items-center text-center gap-4">
          <BrandMark compact />

          <div className="w-12 h-12 rounded-2xl bg-[#142454] text-emerald-300 flex items-center justify-center mt-1">
            <ShieldCheck className="w-6 h-6" />
          </div>

          <h1 className="font-headline-md text-2xl font-bold text-slate-900">
            Chal Madina Admin &amp; Finance Studio
          </h1>

          <p className="text-sm text-slate-600 leading-relaxed">
            Sign in with Google using the authorized Admin account (
            <strong>{PRIMARY_ADMIN_EMAIL}</strong>) or an approved branch Agent email to manage
            client wallets, online payment verifications, reviews, Umrah packages, PNRs, and eVisas.
          </p>

          {staffKeyUnlocked && (
            <div className="w-full p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 text-left">
              <strong>Staff Access Key verified for this session.</strong> Complete the 1-click
              Google Admin Sign-In below to authorize live Firestore bookings, wallet &amp; payment
              reads.
            </div>
          )}

          {firebaseUser && (
            <div className="w-full p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Signed in as <strong>{firebaseUser.email}</strong> (Customer account). Staff studio
              access is limited to authorized admins or branch agents.
            </div>
          )}

          {errorNotice && (
            <div className="w-full p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {errorNotice}
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              className="px-5 py-3 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              <span>Sign In with Google (Admin / Agent)</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
            {firebaseUser && (
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
              >
                Switch Account
              </button>
            )}
          </div>

          {/* Admin Access Key Gate / First-Time Setup */}
          <div className="w-full mt-3 pt-4 border-t border-slate-100 text-left flex flex-col gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <KeyRound className="w-3.5 h-3.5 text-secondary" />
              <span>Admin Access Key Verification</span>
            </div>

            {gateKeyError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {gateKeyError}
              </div>
            )}

            {newGeneratedKey && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col gap-1.5">
                <span className="text-[11px] font-bold text-emerald-900">
                  Generated Admin Key (copy and save safely — shown once):
                </span>
                <div className="flex items-center justify-between gap-2 bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5">
                  <code className="text-xs font-mono font-bold text-slate-900 select-all break-all">
                    {newGeneratedKey}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(newGeneratedKey);
                      setCopiedKey(true);
                    }}
                    className="p-1.5 rounded-md hover:bg-slate-100 text-secondary cursor-pointer shrink-0"
                    aria-label="Copy generated admin key"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={(e) => void handleVerifyStaffKey(e)} className="flex gap-2">
              <input
                type="password"
                value={gateKeyInput}
                onChange={(e) => setGateKeyInput(e.target.value)}
                placeholder="Enter CM-ADM-... key"
                autoComplete="off"
                className="flex-1 h-10 bg-slate-50 border border-slate-200 px-3 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:border-secondary"
              />
              <button
                type="submit"
                disabled={gateKeyLoading || !gateKeyInput.trim()}
                className="h-10 px-4 rounded-xl bg-[#142454] hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {gateKeyLoading ? 'Checking...' : 'Verify Key'}
              </button>
            </form>

            {keyConfigured === false && !newGeneratedKey && (
              <button
                type="button"
                disabled={gateKeyLoading}
                onClick={() => void handleClaimFirstKey()}
                className="w-full py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-secondary text-xs font-bold cursor-pointer"
              >
                Generate First-Time Admin Access Key
              </button>
            )}
          </div>

          {onExitToSite && (
            <button
              type="button"
              onClick={onExitToSite}
              className="mt-1 text-xs font-semibold text-slate-500 hover:text-secondary transition-colors cursor-pointer"
            >
              ← Return to Public Website
            </button>
          )}
        </div>
      </div>
    );
  }

  const navGroups: {
    group: string;
    items: { id: AdminTab; label: string; icon: typeof LayoutDashboard; badge?: number }[];
  }[] = [
    {
      group: 'Operations',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'bookings', label: 'Bookings & eVisa', icon: FileText, badge: bookings.length },
        ...(role === 'admin'
          ? [
              {
                id: 'payments' as AdminTab,
                label: 'Online Payments',
                icon: CreditCard,
                badge: pendingPayments.length || undefined,
              },
              {
                id: 'users' as AdminTab,
                label: 'Logged-in Users',
                icon: Users,
                badge: loggedInUsers.length || undefined,
              },
            ]
          : []),
      ],
    },
    ...(role === 'admin'
      ? [
          {
            group: 'Catalog & Team',
            items: [
              { id: 'packages' as AdminTab, label: 'Umrah Packages', icon: Package },
              { id: 'hajj' as AdminTab, label: 'Hajj Packages', icon: Package },
              { id: 'flights' as AdminTab, label: 'Company Flights', icon: Plane },
              { id: 'promos' as AdminTab, label: 'Promo Codes (5K)', icon: DollarSign },
              {
                id: 'reviews' as AdminTab,
                label: 'Reviews & Ratings',
                icon: Star,
                badge: pendingReviews.length || undefined,
              },
              { id: 'agents' as AdminTab, label: 'Branch Agents & Key', icon: Users },
            ],
          },
          {
            group: 'System',
            items: [
              { id: 'notifications' as AdminTab, label: 'Notifications', icon: Mail, badge: notifications.filter((n) => n.status === 'failed').length || undefined },
              { id: 'smtp' as AdminTab, label: 'SMTP & Emails', icon: Mail },
              { id: 'homepage' as AdminTab, label: 'Homepage Content', icon: LayoutDashboard },
              { id: 'seo' as AdminTab, label: 'SEO / GEO / AEO', icon: Globe },
              { id: 'help' as AdminTab, label: 'Admin Help Guide', icon: AlertCircle },
            ],
          },
        ]
      : []),
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const currentSectionLabel =
    allNavItems.find((i) => i.id === activeTab)?.label || 'Overview';

  const userDisplayName = firebaseUser.displayName || 'Chal Madina Admin';
  const userInitials = (firebaseUser.displayName || firebaseUser.email || 'CM')
    .slice(0, 2)
    .toUpperCase();

  const renderSidebarContent = () => (
    <>
      <div className="flex flex-col gap-5">
        <div className="px-2 pt-1 flex flex-col gap-2">
          <div className="min-w-0">
            <BrandMark compact />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-500 truncate">
              Operations Studio
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-50 text-secondary border border-emerald-200 shrink-0 whitespace-nowrap">
              {role}
            </span>
          </div>
        </div>

        <nav aria-label="Admin Sidebar Navigation" className="flex flex-col gap-5">
          {navGroups.map((grp) => (
            <div key={grp.group} className="flex flex-col gap-1">
              <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                {grp.group}
              </div>
              {grp.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`h-10 px-3 rounded-xl flex items-center justify-between gap-2 text-sm tracking-tight transition-all cursor-pointer border ${
                      active
                        ? 'bg-white border-slate-200/90 font-semibold text-slate-900 shadow-[1px_2px_12px_rgba(15,23,42,0.06)]'
                        : 'border-transparent text-slate-600 hover:bg-white/70 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-[17px] h-[17px] shrink-0 ${
                          active ? 'text-secondary' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md tabular-nums shrink-0 ${
                          item.id === 'payments' || item.id === 'reviews'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Sidebar Profile Footer */}
      <div className="pt-4 mt-4 border-t border-slate-200/80 flex flex-col gap-2">
        <div className="rounded-xl bg-white border border-slate-200/90 p-2.5 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#142454] text-white text-xs font-bold flex items-center justify-center shrink-0">
            {userInitials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-slate-900 truncate">{userDisplayName}</div>
            <div className="text-[11px] text-slate-500 truncate">{firebaseUser.email}</div>
          </div>
        </div>
        {onExitToSite && (
          <button
            type="button"
            onClick={onExitToSite}
            className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Public Website</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => void signOut(auth)}
          className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 text-xs font-semibold text-slate-700 hover:text-red-700 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out Console</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="w-full min-h-screen bg-white text-slate-900 flex">
      {/* Desktop Sticky Full-Height Scrollable Sidebar */}
      <aside className="hidden lg:flex sticky top-0 h-screen overflow-y-auto w-64 shrink-0 flex-col justify-between bg-[#fafafa] border-r border-slate-200/80 p-4">
        {renderSidebarContent()}
      </aside>

      {/* Mobile / Tablet Slide-In Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Admin Navigation Menu">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-[#fafafa] border-r border-slate-200 p-4 overflow-y-auto flex flex-col justify-between shadow-2xl">
            <div className="flex items-center justify-end mb-2">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close admin sidebar"
                className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col bg-white">
        {/* Sticky Admin Topbar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3 bg-white/95 backdrop-blur-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open admin navigation drawer"
              className="lg:hidden w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="hidden sm:flex w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-secondary items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>

            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                <span className="hidden sm:inline">Chal Madina Studio</span>
                <span className="hidden sm:inline">/</span>
                <span className="text-slate-900 font-semibold truncate">{currentSectionLabel}</span>
              </div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
                {currentSectionLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ref, client, TID..."
                aria-label="Search admin records"
                className="h-9 w-40 sm:w-56 pl-8 pr-3 rounded-xl bg-[#fafafa] border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-secondary focus:bg-white"
              />
            </div>

            <button
              type="button"
              onClick={() => firebaseUser && void loadDashboardData(role, firebaseUser)}
              disabled={refreshing}
              className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            {role === 'admin' && (
              <button
                type="button"
                onClick={() => void handleSeedCatalog()}
                className="h-9 px-3.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Sync Catalog
              </button>
            )}

            {/* Admin Topbar User Menu */}
            <div ref={topbarMenuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setTopbarMenuOpen((prev) => !prev)}
                aria-expanded={topbarMenuOpen}
                aria-haspopup="menu"
                aria-label="Open staff user menu"
                className="h-9 pl-1.5 pr-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                <span className="w-6 h-6 rounded-lg bg-[#142454] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  {userInitials}
                </span>
                <span className="hidden md:inline max-w-[110px] truncate">{userDisplayName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {topbarMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-slate-200 shadow-xl p-2 z-50 flex flex-col gap-1"
                >
                  <div className="px-2.5 py-2 border-b border-slate-100">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {userDisplayName}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-secondary border border-emerald-200 shrink-0 whitespace-nowrap">
                        {role}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {firebaseUser.email}
                    </div>
                  </div>
                  {onExitToSite && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTopbarMenuOpen(false);
                        onExitToSite();
                      }}
                      className="w-full px-2.5 py-2 rounded-xl hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-2 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-secondary" />
                      <span>Return to Public Site</span>
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setTopbarMenuOpen(false);
                      void signOut(auth);
                    }}
                    className="w-full px-2.5 py-2 rounded-xl hover:bg-red-50 text-xs font-semibold text-red-600 flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Workspace Canvas */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8 pb-12 bg-[#fafafa]/50 flex flex-col gap-6">
          {statusNotice && (
            <div
              role="status"
              className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-center justify-between gap-2"
            >
              <span>{statusNotice}</span>
              <button type="button" onClick={() => setStatusNotice(null)} className="cursor-pointer">
                ✕
              </button>
            </div>
          )}

          {errorNotice && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800 flex items-center justify-between gap-2"
            >
              <span>{errorNotice}</span>
              <button type="button" onClick={() => setErrorNotice(null)} className="cursor-pointer">
                ✕
              </button>
            </div>
          )}

          {Object.keys(sectionErrors).length > 0 && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex flex-col gap-0.5">
                <span className="font-bold">Some Firestore panels returned an error:</span>
                <span>
                  {Object.entries(sectionErrors)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(' · ')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => firebaseUser && void loadDashboardData(role, firebaseUser)}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer shrink-0"
              >
                Retry Sync
              </button>
            </div>
          )}

          {/* TAB: OVERVIEW (Bionis-Dashboard Style 4-KPI + 3 Tinted Insight Cards + Ledger) */}
          {activeTab === 'overview' && (
            <div className="flex flex-col gap-6">
              {refreshing && !initialLoaded ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <div className="rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">
                        Verified Online Revenue
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-emerald-50 text-secondary flex items-center justify-center">
                        <CreditCard className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                      {formatPkr(verifiedRevenuePkr)}
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Settled across Raast, JazzCash, EasyPaisa &amp; Card
                    </span>
                  </div>

                  <div className="rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">
                        Logged-in Users
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-emerald-50 text-secondary flex items-center justify-center">
                        <Users className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="text-2xl font-extrabold text-secondary tabular-nums">
                      {loggedInUsers.length}
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      Synced from Firebase Auth
                    </span>
                  </div>

                  <div className="rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">
                        Active Bookings &amp; eVisas
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-slate-100 text-[#142454] flex items-center justify-center">
                        <FileText className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                      {bookings.length} bookings
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {pipelineCounts.evisa_approved} eVisas approved · {pendingPayments.length}{' '}
                      payment checks
                    </span>
                  </div>

                  <div className="rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-500">
                        Live Catalog &amp; PNRs
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                        <Plane className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="flex items-baseline gap-4 text-slate-900 tabular-nums">
                      <span className="text-xl font-extrabold">
                        {packages.length}{' '}
                        <span className="text-xs font-semibold text-slate-500">packages</span>
                      </span>
                      <span className="text-xl font-extrabold">
                        {flights.length}{' '}
                        <span className="text-xs font-semibold text-slate-500">flights</span>
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {reviews.filter((r) => r.status === 'published').length || 0} published
                      reviews live
                    </span>
                  </div>
                </div>
              )}

              {/* 3 Bionis-Style Top-Gradient Insight Panels */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                {/* Panel 1: Payments & Finance Pulse */}
                <div className="rounded-2xl border border-emerald-200/80 bg-[linear-gradient(180deg,rgba(5,108,77,0.08)_0%,#ffffff_55%)] p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-secondary text-white flex items-center justify-center">
                        <CreditCard className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">
                          Online Payments Health
                        </h2>
                        <span className="text-[11px] text-slate-500">Live Firestore Ledger</span>
                      </div>
                    </div>
                    <span className="rounded-xl bg-white border border-slate-200/70 px-2.5 py-1 text-[11px] font-semibold text-secondary tabular-nums">
                      {payments.length} txns
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="rounded-xl bg-white border border-slate-200/60 p-3 flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-600">
                        Pending Verification Queue
                      </span>
                      <span
                        className={`text-sm font-extrabold tabular-nums ${
                          pendingPayments.length > 0 ? 'text-amber-600' : 'text-secondary'
                        }`}
                      >
                        {pendingPayments.length}
                      </span>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200/60 p-3 flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-600">
                        Verified Payments Total
                      </span>
                      <span className="text-sm font-extrabold text-secondary tabular-nums">
                        {formatPkr(verifiedRevenuePkr)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Panel 2: Pilgrimage Fulfillment Pipeline */}
                <div className="rounded-2xl border border-indigo-200/80 bg-[linear-gradient(180deg,rgba(20,36,84,0.08)_0%,#ffffff_55%)] p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-[#142454] text-white flex items-center justify-center">
                        <Activity className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">
                          Booking &amp; eVisa Stages
                        </h2>
                        <span className="text-[11px] text-slate-500">5-Step Tracker Sync</span>
                      </div>
                    </div>
                    <span className="rounded-xl bg-white border border-slate-200/70 px-2.5 py-1 text-[11px] font-semibold text-[#142454] tabular-nums">
                      {bookings.length} total
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="rounded-xl bg-white border border-slate-200/60 p-3 flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-600">
                        New &amp; Passport Check
                      </span>
                      <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                        {pipelineCounts.booking_logged + pipelineCounts.passport_verified}
                      </span>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200/60 p-3 flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-600">
                        Hotels &amp; PNRs Issued
                      </span>
                      <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                        {pipelineCounts.hotel_vouchered + pipelineCounts.flight_ticketed}
                      </span>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200/60 p-3 flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-600">
                        Saudi eVisa Approved
                      </span>
                      <span className="text-sm font-extrabold text-secondary tabular-nums">
                        {pipelineCounts.evisa_approved}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Panel 3: Recommended Actions */}
                <div className="rounded-2xl border border-teal-200/80 bg-[linear-gradient(180deg,rgba(20,184,166,0.09)_0%,#ffffff_55%)] p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-teal-600 text-white flex items-center justify-center">
                        <Sparkles className="w-3.5 h-3.5" />
                      </span>
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">Quick Desk Actions</h2>
                        <span className="text-[11px] text-slate-500">Priority Operations</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    {role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => selectTab('payments')}
                        className="rounded-xl bg-slate-100/80 hover:bg-white border border-transparent hover:border-slate-200 px-3 py-2.5 text-left transition-all flex items-start gap-2.5 cursor-pointer"
                      >
                        <AlertCircle
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            pendingPayments.length > 0 ? 'text-amber-600' : 'text-secondary'
                          }`}
                        />
                        <div>
                          <div className="text-xs font-bold text-slate-900">
                            {pendingPayments.length > 0
                              ? `Verify ${pendingPayments.length} Pending Online Payments`
                              : 'Inspect Client Wallets & Ledger'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Approve Raast, JazzCash, EasyPaisa &amp; wallet top-ups
                          </div>
                        </div>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => selectTab('bookings')}
                      className="rounded-xl bg-slate-100/80 hover:bg-white border border-transparent hover:border-slate-200 px-3 py-2.5 text-left transition-all flex items-start gap-2.5 cursor-pointer"
                    >
                      <FileText className="w-4 h-4 mt-0.5 shrink-0 text-[#142454]" />
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          Manage Bookings &amp; eVisa Milestones
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Update live PNR codes &amp; dispatch pilgrim alerts
                        </div>
                      </div>
                    </button>

                    {role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => selectTab('packages')}
                        className="rounded-xl bg-slate-100/80 hover:bg-white border border-transparent hover:border-slate-200 px-3 py-2.5 text-left transition-all flex items-start gap-2.5 cursor-pointer"
                      >
                        <Package className="w-4 h-4 mt-0.5 shrink-0 text-secondary" />
                        <div>
                          <div className="text-xs font-bold text-slate-900">
                            Update Umrah Packages &amp; Fares
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Edit 5-Bed, Quad, Triple &amp; Double rates live
                          </div>
                        </div>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Recent Transactions Summary Table */}
              {role === 'admin' && (
                <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        Recent Online Payments &amp; Wallet Activity
                      </h2>
                      <p className="text-xs text-slate-500">
                        Latest Raast, JazzCash, EasyPaisa, Card &amp; Pilgrim Wallet settlements
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectTab('payments')}
                      className="text-xs font-semibold text-secondary hover:underline cursor-pointer"
                    >
                      Open Full Ledger →
                    </button>
                  </div>
                  {payments.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      No payments yet. Client wallet deposits and online booking payments appear here
                      automatically.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-[#fafafa] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            <th className="py-2.5 px-4">Client</th>
                            <th className="py-2.5 px-4">Type / Ref</th>
                            <th className="py-2.5 px-4">Channel &amp; TID</th>
                            <th className="py-2.5 px-4 text-right">Amount</th>
                            <th className="py-2.5 px-4 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {payments.slice(0, 5).map((p) => (
                            <tr key={p.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4">
                                <div className="font-bold text-slate-900">{p.customerName}</div>
                                <div className="text-[11px] text-slate-500">{p.userEmail}</div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-semibold text-slate-800">{p.bookingRef}</div>
                                <div className="text-[11px] text-slate-500 uppercase">{p.type}</div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="text-slate-800">{formatPaymentMethodLabel(p.method)}</div>
                                <div className="text-[11px] font-mono text-slate-500">
                                  {p.transactionRef}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right font-extrabold tabular-nums">
                                {formatPkr(p.amountPkr)}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                    p.status === 'verified'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : p.status === 'rejected'
                                        ? 'bg-red-50 text-red-700'
                                        : 'bg-amber-50 text-amber-700'
                                  }`}
                                >
                                  {formatPaymentStatusLabel(p.status)}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB: PAYMENTS & CLIENT WALLETS */}
          {activeTab === 'payments' && role === 'admin' && (
            <div className="flex flex-col gap-6">
              {/* Online Payments Verification Queue */}
              <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Online Payment &amp; Top-Up Verification Queue
                    </h2>
                    <p className="text-xs text-slate-500">
                      Approving a Top-Up automatically credits the client&apos;s PKR Wallet
                      balance in Firestore.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800 tabular-nums">
                    {pendingPayments.length} pending
                  </span>
                </div>

                {filteredPayments.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    No payments yet. Client top-ups and booking transactions will appear here.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-[#fafafa] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="py-3 px-4">Receipt &amp; Client</th>
                          <th className="py-3 px-4">Purpose / Booking</th>
                          <th className="py-3 px-4">Method &amp; TID</th>
                          <th className="py-3 px-4 text-right">Amount</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredPayments.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50/60">
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900">{p.customerName}</div>
                              <div className="text-[11px] text-slate-500">{p.userEmail}</div>
                              <div className="text-[10px] font-mono text-slate-400">{p.id}</div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-900">{p.bookingRef}</div>
                              <div className="text-[11px] text-slate-500 uppercase">{p.type}</div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-slate-800">
                                {formatPaymentMethodLabel(p.method)}
                              </div>
                              <div className="text-[11px] font-mono text-secondary font-semibold">
                                {p.transactionRef}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right font-extrabold tabular-nums text-slate-900">
                              {formatPkr(p.amountPkr)}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold ${
                                  p.status === 'verified'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : p.status === 'rejected'
                                      ? 'bg-red-50 text-red-700'
                                      : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {p.status === 'verified' ? (
                                  <CheckCircle2 className="w-3 h-3" />
                                ) : p.status === 'rejected' ? (
                                  <XCircle className="w-3 h-3" />
                                ) : (
                                  <Clock className="w-3 h-3" />
                                )}
                                {formatPaymentStatusLabel(p.status)}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5 justify-end">
                                <button
                                  type="button"
                                  onClick={() => setReceiptPayment(p)}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#142454] text-[11px] font-semibold cursor-pointer"
                                >
                                  Receipt
                                </button>
                                {p.status === 'pending_verification' ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={processingPaymentId === p.id}
                                    onClick={() => void handleReviewPayment(p, 'verified')}
                                    className="px-2.5 py-1.5 rounded-lg bg-secondary hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={processingPaymentId === p.id}
                                    onClick={() => {
                                      setRejectingPayment(p);
                                      setRejectionReason('');
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold cursor-pointer disabled:opacity-60"
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-slate-400">Processed</span>
                              )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: LOGGED-IN USERS */}
          {activeTab === 'users' && role === 'admin' && (
            <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-base text-slate-900">
                    Logged-in Users ({filteredUsers.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Every client who signs in via Google or Email/Password is logged here automatically.
                  </p>
                </div>
              </div>
              {selectedUserProfile && (
                <div className="m-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 text-xs text-slate-700">
                  <div className="flex items-center justify-between">
                    <strong>Customer profile: {String(selectedUserProfile.displayName || selectedUserProfile.uid || '')}</strong>
                    <button type="button" onClick={() => setSelectedUserProfile(null)} className="font-semibold text-slate-500">Close</button>
                  </div>
                  <p className="mt-2">ID: {String(selectedUserProfile.uid || '—')} · Email: {String(selectedUserProfile.email || '—')} · Phone: {String(selectedUserProfile.phoneNumber || '—')}</p>
                  <p className="mt-1">Registered: {String(selectedUserProfile.createdAt || selectedUserProfile.creationTime || '—')} · Last login: {String(selectedUserProfile.lastLoginAt || selectedUserProfile.lastSignInTime || '—')} · Account: {selectedUserProfile.disabled ? 'Disabled' : String((selectedUserProfile.profile as Record<string, unknown> | null)?.accountStatus || 'Active')}</p>
                  <p className="mt-1">Bookings: {Array.isArray(selectedUserProfile.bookings) ? selectedUserProfile.bookings.length : 0} · Payment records: {Array.isArray(selectedUserProfile.payments) ? selectedUserProfile.payments.length : 0} · Verified spending: {formatPkr(Number(selectedUserProfile.totalSpendingPkr) || 0)} · Outstanding: {formatPkr(Number(selectedUserProfile.outstandingBalancePkr) || 0)}</p>
                </div>
              )}
              {filteredUsers.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  No logged-in users recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#fafafa] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">User</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Phone</th>
                        <th className="py-3 px-4">Provider</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Last Login</th>
                        {firebaseUser?.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase() && <th className="py-3 px-4">Account Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredUsers.map((u) => (
                        <tr key={u.uid} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-bold text-slate-900">{u.fullName}</td>
                          <td className="py-3 px-4 text-slate-700">{u.email}</td>
                          <td className="py-3 px-4 text-slate-600 tabular-nums">
                            {u.phone || '—'}
                          </td>
                          <td className="py-3 px-4 uppercase text-[11px] font-semibold text-slate-500">
                            {u.provider || 'firebase'}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  u.accountStatus === 'disabled' || u.accountStatus === 'deletion_pending' || u.accountStatus === 'deleted' || u.accountStatus === 'archived'
                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                    : u.emailVerified
                                  ? 'bg-emerald-50 text-secondary border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {u.accountStatus || (u.emailVerified ? 'Verified' : 'Unverified')}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right text-slate-500 tabular-nums">
                            {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : '—'}
                          </td>
                          {firebaseUser?.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase() && (
                            <td className="py-2 px-3">
                              <div className="flex max-w-[420px] flex-wrap gap-1.5">
                                {(u.accountStatus === 'deleted' ? ['view'] as const : ['view', 'edit', u.accountStatus === 'disabled' ? 'enable' : 'disable', u.accountStatus === 'archived' ? 'restore' : 'archive', 'revoke-sessions', 'delete'] as const).map((action) => (
                                  <button key={action} type="button" disabled={userActionUid === u.uid || (u.uid === firebaseUser.uid && ['disable', 'archive', 'delete'].includes(action))} onClick={() => void handleUserAction(u, action)} className="rounded-md border border-slate-200 px-2 py-1 text-[10px] font-semibold capitalize text-slate-700 disabled:opacity-50">
                                    {userActionUid === u.uid ? 'Working…' : action.replace('-', ' ')}
                                  </button>
                                ))}
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB: BOOKINGS & EVISA DESK */}
          {activeTab === 'bookings' && (
            <div className="flex flex-col gap-3">
              {filteredBookings.length === 0 ? (
                <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
                  No bookings yet. New package, custom builder, and flight reservations appear here.
                </div>
              ) : (
                filteredBookings.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-secondary tabular-nums">
                        <span>{b.referenceCode}</span>
                        <span className="text-slate-300">·</span>
                        <span>PIN {b.verificationPin}</span>
                        <span className="text-slate-300">·</span>
                        <span className="uppercase">{b.serviceType}</span>
                        {b.paymentMethod && (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              b.paymentStatus === 'verified'
                                ? 'bg-emerald-50 text-emerald-700'
                                : b.paymentStatus === 'pending_verification'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {formatPaymentMethodLabel(b.paymentMethod)} ·{' '}
                            {formatPaymentStatusLabel(b.paymentStatus)}
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-base text-slate-900 mt-1">{b.title}</h3>
                      <p className="text-xs text-slate-600 mt-1">
                        {b.customerName} · {b.phone} · {b.email} · {b.travelers} Pax ·{' '}
                        <strong className="tabular-nums">{formatPkr(b.totalAmountPkr)}</strong>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Seats: {b.selectedSeatsSummary || 'Standard'} · PNR: {b.pnrCode || 'Pending'}{' '}
                        · eVisa: {b.evisaNumber || 'Pending'}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {BOOKING_STAGES.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() =>
                              void handleAdvanceBooking(
                                b,
                                st.id,
                                b.pnrCode || `CM-${b.referenceCode.slice(-4)}`,
                                st.id === 'evisa_approved'
                                  ? `KSA-EV-${b.referenceCode.slice(-5)}`
                                  : b.evisaNumber || 'In Progress',
                                true
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                              b.currentStage === st.id
                                ? 'bg-secondary text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleBookingAlert(b, 'payment_pending')}
                          className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-800 text-[11px] font-bold cursor-pointer"
                        >
                          Mark Payment Pending
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleBookingAlert(b, 'payment_verified')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-secondary text-[11px] font-bold cursor-pointer"
                        >
                          Payment Received → Booking Logged
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleBookingAlert(b, 'seats_unavailable')}
                          className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 hover:bg-red-100 text-red-700 text-[11px] font-bold cursor-pointer"
                        >
                          Seats Unavailable
                        </button>
                        {role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteBooking(b)}
                            className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB: PACKAGES CRUD */}
          {activeTab === 'packages' && role === 'admin' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSavePackage}
                className="lg:col-span-5 rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col gap-3"
              >
                <h2 className="font-bold text-base text-slate-900">
                  {editingPkg ? `Edit: ${editingPkg.title}` : 'Add / Update Umrah Package'}
                </h2>
                <input
                  type="text"
                  value={pkgTitle}
                  onChange={(e) => setPkgTitle(e.target.value)}
                  placeholder="Package Title"
                  required
                  className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                />
                <select
                  value={pkgTier}
                  onChange={(e) => setPkgTier(e.target.value as 'economy' | 'family' | 'executive')}
                  className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                >
                  <option value="economy">Economy</option>
                  <option value="family">Standard / Family</option>
                  <option value="executive">5-Star Executive</option>
                </select>
                <input
                  type="text"
                  value={pkgMakkahHotel}
                  onChange={(e) => setPkgMakkahHotel(e.target.value)}
                  placeholder="Makkah Hotel & Distance"
                  required
                  className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                />
                <input
                  type="text"
                  value={pkgMadinahHotel}
                  onChange={(e) => setPkgMadinahHotel(e.target.value)}
                  placeholder="Madinah Hotel & Distance"
                  className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                />
                <input
                  type="text"
                  value={pkgMealsLabel}
                  onChange={(e) => setPkgMealsLabel(e.target.value)}
                  placeholder="Meals / Inclusions Highlight"
                  className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                />
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-semibold text-slate-500">
                    Package Cover Image
                  </label>
                  <select
                    value={pkgImageUrl}
                    onChange={(e) => setPkgImageUrl(e.target.value)}
                    className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-xs"
                  >
                    <option value="/assets/images/hero-haram.jpg">Masjid al-Haram (Hero)</option>
                    <option value="/assets/images/clock-tower.jpg">Makkah Clock Tower</option>
                    <option value="/assets/images/nabawi-green-dome.jpg">Madinah Green Dome</option>
                    <option value="/assets/images/haram-minarets.jpg">Haram Minarets</option>
                    <option value="/assets/images/hajj-kaaba.jpg">Holy Kaaba</option>
                    <option value="/assets/aistudio/image_648754a8.png">Economy Winter Flyer</option>
                    <option value="/assets/aistudio/image_9ecacfb5.png">Standard Winter Flyer</option>
                  </select>
                  <label className="flex items-center justify-center gap-2 cursor-pointer rounded-xl border border-dashed border-emerald-400 bg-emerald-50/60 hover:bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition-colors">
                    <span>Import Image from Device (JPG / PNG / WebP)</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePackageImageImport}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={pkgImageUrl}
                    onChange={(e) => setPkgImageUrl(e.target.value)}
                    placeholder="/assets/images/hero-haram.jpg or https://..."
                    className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-xs"
                  />
                  {pkgImageUrl && (
                    <div className="h-28 rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                      <SafeImage
                        src={pkgImageUrl}
                        alt="Package preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">5-Bed Sharing</label>
                    <input
                      type="number"
                      value={pkgSharingPrice}
                      onChange={(e) => setPkgSharingPrice(Number(e.target.value))}
                      className="w-full bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">Quad Rate</label>
                    <input
                      type="number"
                      value={pkgQuadPrice}
                      onChange={(e) => setPkgQuadPrice(Number(e.target.value))}
                      className="w-full bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">Triple Rate</label>
                    <input
                      type="number"
                      value={pkgTriplePrice}
                      onChange={(e) => setPkgTriplePrice(Number(e.target.value))}
                      className="w-full bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">Double Rate</label>
                    <input
                      type="number"
                      value={pkgTwinPrice}
                      onChange={(e) => setPkgTwinPrice(Number(e.target.value))}
                      className="w-full bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm tabular-nums"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Save Package to Live Site
                </button>
              </form>

              <div className="lg:col-span-7 flex flex-col gap-3">
                {packages.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl bg-white border border-slate-200/90 p-4 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-20 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                        <SafeImage
                          src={p.imageUrl}
                          alt={p.imageAlt || p.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-secondary">{p.durationLabel}</div>
                        <div className="font-bold text-slate-900 truncate">{p.title}</div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          5-Bed: {formatPkr(p.basePriceSharingPkr ?? p.basePriceQuadPkr)} · Quad:{' '}
                          {formatPkr(p.basePriceQuadPkr)}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPkg(p);
                          setPkgTitle(p.title);
                          setPkgTier(p.tier);
                          setPkgMakkahHotel(p.makkahHotel);
                          setPkgMadinahHotel(p.madinahHotel);
                          setPkgSharingPrice(p.basePriceSharingPkr ?? p.basePriceQuadPkr);
                          setPkgQuadPrice(p.basePriceQuadPkr);
                          setPkgTriplePrice(p.basePriceTriplePkr);
                          setPkgTwinPrice(p.basePriceTwinPkr);
                          setPkgMealsLabel(p.mealsIncludedLabel || '');
                          setPkgImageUrl(p.imageUrl || '/assets/images/hero-haram.jpg');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void deletePackageAdmin(p.id)}
                        className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: FLIGHTS & PNR CRUD */}
          {activeTab === 'flights' && role === 'admin' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSaveFlight}
                className="lg:col-span-5 rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col gap-3"
              >
                <h2 className="font-bold text-base text-slate-900">
                  Add / Update Company Flight PNR Fare
                </h2>
                <select
                  value={fltAirline}
                  onChange={(e) => setFltAirline(e.target.value)}
                  className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                >
                  {AIRLINE_PARTNERS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={fltNo}
                    onChange={(e) => setFltNo(e.target.value)}
                    placeholder="Flight No (PK 731)"
                    className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  />
                  <input
                    type="text"
                    value={fltPnr}
                    onChange={(e) => setFltPnr(e.target.value)}
                    placeholder="PNR Batch Code"
                    className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  />
                </div>
                <datalist id="admin-world-airports">
                  <option value="KHI">Karachi, Pakistan (KHI)</option>
                  <option value="LHE">Lahore, Pakistan (LHE)</option>
                  <option value="ISB">Islamabad, Pakistan (ISB)</option>
                  <option value="MUX">Multan, Pakistan (MUX)</option>
                  <option value="PEW">Peshawar, Pakistan (PEW)</option>
                  <option value="SKT">Sialkot, Pakistan (SKT)</option>
                  <option value="LYP">Faisalabad, Pakistan (LYP)</option>
                  <option value="UET">Quetta, Pakistan (UET)</option>
                  <option value="JED">Jeddah, Saudi Arabia (JED)</option>
                  <option value="MED">Madinah, Saudi Arabia (MED)</option>
                  <option value="RUH">Riyadh, Saudi Arabia (RUH)</option>
                  <option value="DMM">Dammam, Saudi Arabia (DMM)</option>
                  <option value="DXB">Dubai, UAE (DXB)</option>
                  <option value="AUH">Abu Dhabi, UAE (AUH)</option>
                  <option value="SHJ">Sharjah, UAE (SHJ)</option>
                  <option value="DOH">Doha, Qatar (DOH)</option>
                  <option value="MCT">Muscat, Oman (MCT)</option>
                  <option value="BAH">Manama, Bahrain (BAH)</option>
                  <option value="KWI">Kuwait City, Kuwait (KWI)</option>
                  <option value="IST">Istanbul, Turkey (IST)</option>
                  <option value="ESB">Ankara, Turkey (ESB)</option>
                  <option value="LHR">London, UK (LHR)</option>
                  <option value="MAN">Manchester, UK (MAN)</option>
                  <option value="JFK">New York, USA (JFK)</option>
                  <option value="YYZ">Toronto, Canada (YYZ)</option>
                  <option value="KUL">Kuala Lumpur, Malaysia (KUL)</option>
                  <option value="CGK">Jakarta, Indonesia (CGK)</option>
                  <option value="CAI">Cairo, Egypt (CAI)</option>
                  <option value="AMM">Amman, Jordan (AMM)</option>
                  <option value="GYD">Baku, Azerbaijan (GYD)</option>
                  <option value="BKK">Bangkok, Thailand (BKK)</option>
                  <option value="SIN">Singapore (SIN)</option>
                  <option value="CDG">Paris, France (CDG)</option>
                  <option value="FRA">Frankfurt, Germany (FRA)</option>
                  <option value="SYD">Sydney, Australia (SYD)</option>
                </datalist>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    list="admin-world-airports"
                    type="text"
                    value={fltFrom}
                    onChange={(e) => setFltFrom(e.target.value.toUpperCase() as 'KHI' | 'LHE' | 'ISB' | 'MUX')}
                    placeholder="From City / Country (e.g. KHI)"
                    className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  />
                  <input
                    list="admin-world-airports"
                    type="text"
                    value={fltTo}
                    onChange={(e) => setFltTo(e.target.value.toUpperCase() as 'JED' | 'MED')}
                    placeholder="To City / Country (e.g. JED)"
                    className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">1-Way PKR</label>
                    <input
                      type="number"
                      value={fltOneWay}
                      onChange={(e) => setFltOneWay(Number(e.target.value))}
                      className="w-full bg-[#fafafa] border border-slate-200 px-2.5 py-2 rounded-xl text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">2-Way PKR</label>
                    <input
                      type="number"
                      value={fltRoundTrip}
                      onChange={(e) => setFltRoundTrip(Number(e.target.value))}
                      className="w-full bg-[#fafafa] border border-slate-200 px-2.5 py-2 rounded-xl text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">Seats</label>
                    <input
                      type="number"
                      value={fltSeats}
                      onChange={(e) => setFltSeats(Number(e.target.value))}
                      className="w-full bg-[#fafafa] border border-slate-200 px-2.5 py-2 rounded-xl text-sm tabular-nums"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Save Live Flight Inventory
                </button>
              </form>

              <div className="lg:col-span-7 flex flex-col gap-3">
                {flights.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-2xl bg-white border border-slate-200/90 p-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-xs font-bold text-secondary">
                        {f.airline} · {f.pnrBatchCode || 'Company Block'}
                      </div>
                      <div className="font-bold text-slate-900">
                        {f.flightNo}: {f.fromCode} → {f.toCode}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        1-Way: {formatPkr(f.oneWayFarePkr || f.startingFarePkr * 0.56)} · Return:{' '}
                        {formatPkr(f.startingFarePkr)} · {f.availableSeats ?? 20} seats
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteFlightAdmin(f.id)}
                      className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: REVIEWS & RATINGS CRUD */}
          {activeTab === 'reviews' && role === 'admin' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={(e) => void handleSaveReview(e)}
                className="lg:col-span-5 rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold text-base text-slate-900">
                    {editingReview ? `Edit Review: ${editingReview.name}` : 'Add Pilgrim Review'}
                  </h2>
                  {editingReview && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReview(null);
                        setRevName('');
                        setRevLocation('');
                        setRevQuote('');
                        setRevRating(5);
                        setRevStatus('published');
                        setRevFeatured(true);
                      }}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  value={revName}
                  onChange={(e) => setRevName(e.target.value)}
                  placeholder="Pilgrim Full Name"
                  required
                  className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                />
                <input
                  type="text"
                  value={revLocation}
                  onChange={(e) => setRevLocation(e.target.value)}
                  placeholder="City / Group Batch (e.g., Clifton Karachi · Winter Umrah)"
                  required
                  className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                />
                <input
                  type="text"
                  value={revPackageTitle}
                  onChange={(e) => setRevPackageTitle(e.target.value)}
                  placeholder="Package Title (optional)"
                  className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                />

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                      Rating (1–5 Stars)
                    </label>
                    <select
                      value={revRating}
                      onChange={(e) => setRevRating(Number(e.target.value))}
                      className="w-full bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} Star{n > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500 block mb-1">
                      Publish Status
                    </label>
                    <select
                      value={revStatus}
                      onChange={(e) => setRevStatus(e.target.value as ReviewStatus)}
                      className="w-full bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                    >
                      <option value="published">Published (Live)</option>
                      <option value="pending">Pending Moderation</option>
                      <option value="hidden">Hidden</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer py-1">
                  <input
                    type="checkbox"
                    checked={revFeatured}
                    onChange={(e) => setRevFeatured(e.target.checked)}
                    className="rounded border-slate-300 text-secondary"
                  />
                  <span>Feature on Homepage Reviews Grid</span>
                </label>

                <textarea
                  rows={4}
                  value={revQuote}
                  onChange={(e) => setRevQuote(e.target.value)}
                  placeholder="Pilgrim feedback / testimonial quote (min 10 characters)..."
                  required
                  className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                />

                <button
                  type="submit"
                  disabled={revSaving}
                  className="py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                >
                  {revSaving
                    ? 'Saving...'
                    : editingReview
                      ? 'Update Review'
                      : 'Save Review to Live Site'}
                </button>
              </form>

              <div className="lg:col-span-7 flex flex-col gap-3">
                <div className="rounded-2xl bg-white border border-slate-200/90 p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['all', 'published', 'pending', 'hidden'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setReviewFilterStatus(st)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                          reviewFilterStatus === st
                            ? 'bg-secondary text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-slate-500 tabular-nums">
                    {filteredReviews.length} review{filteredReviews.length === 1 ? '' : 's'}
                  </span>
                </div>

                {filteredReviews.length === 0 ? (
                  <div className="rounded-2xl bg-white border border-slate-200/90 p-8 text-center text-sm text-slate-500">
                    No reviews yet in this filter. Click &quot;Sync Catalog&quot; above to seed
                    verified reviews or add a new review on the left.
                  </div>
                ) : (
                  filteredReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-2xl bg-white border border-slate-200/90 p-4 flex flex-col gap-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-amber-500 text-xs tracking-wider">
                              {'★'.repeat(Math.max(1, Math.min(5, rev.rating)))}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                                rev.status === 'published'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : rev.status === 'pending'
                                    ? 'bg-amber-50 text-amber-800'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {rev.status}
                            </span>
                            {rev.featured && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#142454]/10 text-[#142454]">
                                Featured
                              </span>
                            )}
                          </div>
                          <div className="font-bold text-slate-900 mt-1">{rev.name}</div>
                          <div className="text-xs text-slate-500">
                            {rev.location}
                            {rev.packageTitle ? ` · ${rev.packageTitle}` : ''}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {rev.status !== 'published' ? (
                            <button
                              type="button"
                              onClick={() => void handleQuickReviewUpdate(rev, { status: 'published' })}
                              className="px-2.5 py-1.5 rounded-lg bg-secondary hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              Publish
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleQuickReviewUpdate(rev, { status: 'hidden' })}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                            >
                              Hide
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              void handleQuickReviewUpdate(rev, { featured: !rev.featured })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                          >
                            {rev.featured ? 'Unfeature' : 'Feature'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingReview(rev);
                              setRevName(rev.name);
                              setRevLocation(rev.location);
                              setRevPackageTitle(rev.packageTitle || '');
                              setRevRating(rev.rating);
                              setRevQuote(rev.quote);
                              setRevStatus(rev.status);
                              setRevFeatured(rev.featured);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteReview(rev.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-[11px] font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">&ldquo;{rev.quote}&rdquo;</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB: AGENTS, COMMISSIONS & ADMIN ACCESS KEY */}
          {activeTab === 'agents' && role === 'admin' && (
            <div className="flex flex-col gap-6">
              {/* Server Admin Access Key Card */}
              <div className="rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-secondary shrink-0" />
                    <h2 className="font-bold text-sm text-slate-900">
                      Staff &amp; Footer Admin Access Key
                    </h2>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                        keyConfigured
                          ? 'bg-emerald-50 text-secondary border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {keyConfigured ? `Active (${keySource})` : 'Not Set'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Stored only as a scrypt hash on the server (or via <code>ADMIN_ACCESS_KEY</code>{' '}
                    env). Use this key in the Footer &quot;Staff Key&quot; modal to reveal &amp;
                    open Admin Studio cleanly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRotateAdminKey()}
                  className="px-4 py-2.5 rounded-xl bg-[#142454] hover:bg-slate-800 text-white text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap"
                >
                  {keyConfigured ? 'Rotate Admin Key' : 'Generate Admin Key'}
                </button>
              </div>

              {newGeneratedKey && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-emerald-900">
                      New Admin Access Key (save securely — shown once):
                    </div>
                    <code className="text-sm font-mono font-extrabold text-slate-900 select-all break-all">
                      {newGeneratedKey}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(newGeneratedKey);
                      setCopiedKey(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white border border-emerald-300 text-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey ? 'Copied' : 'Copy Key'}</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleSaveAgent}
                  className="lg:col-span-5 rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col gap-3"
                >
                  <h2 className="font-bold text-base text-slate-900">Authorize Agent or Co-Admin</h2>
                  <input
                    type="text"
                    value={agentName}
                    onChange={(e) => setAgentName(e.target.value)}
                    placeholder="Agent Full Name"
                    required
                    className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  />
                  <input
                    type="email"
                    value={agentEmail}
                    onChange={(e) => setAgentEmail(e.target.value)}
                    placeholder="Google Sign-In Email"
                    required
                    className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={agentPhone}
                      onChange={(e) => setAgentPhone(e.target.value)}
                      placeholder="Phone / WhatsApp"
                      className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                    />
                    <input
                      type="number"
                      step="0.5"
                      value={agentCommission}
                      onChange={(e) => setAgentCommission(Number(e.target.value))}
                      placeholder="Commission %"
                      className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm tabular-nums"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={agentBranch}
                      onChange={(e) => setAgentBranch(e.target.value)}
                      placeholder="Branch Location"
                      className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                    />
                    <select
                      value={agentRole}
                      onChange={(e) => setAgentRole(e.target.value as 'agent' | 'admin')}
                      className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                    >
                      <option value="agent">Branch Agent</option>
                      <option value="admin">Co-Admin</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
                  >
                    Save Agent Credentials
                  </button>
                </form>

                <div className="lg:col-span-7 flex flex-col gap-3">
                  {agents.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-slate-200/90 p-8 text-center text-sm text-slate-500">
                      No additional agents or co-admins added yet.
                    </div>
                  ) : (
                    agents.map((ag) => (
                      <div
                        key={ag.id}
                        className="rounded-2xl bg-white border border-slate-200/90 p-4 flex items-center justify-between gap-4"
                      >
                        <div>
                          <div className="text-xs font-bold text-secondary uppercase">
                            {ag.role} · {ag.commissionRatePercent}% Commission
                          </div>
                          <div className="font-bold text-slate-900">{ag.fullName}</div>
                          <div className="text-xs text-slate-500">
                            {ag.email} · {ag.branch} · {ag.phone}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteAgentAdmin(ag.id)}
                          className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold cursor-pointer"
                        >
                          Revoke
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB: SMTP & EMAIL TEMPLATES */}
          {activeTab === 'smtp' && role === 'admin' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {firebaseUser?.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase() && (
                <section className="lg:col-span-12 rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 w-9 h-9 rounded-xl flex items-center justify-center ${
                      firebaseAdminConnection?.status === 'connected'
                        ? 'bg-emerald-50 text-emerald-700'
                        : firebaseAdminConnection?.status === 'connection_failed'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-amber-50 text-amber-700'
                    }`}>
                      {firebaseAdminConnection?.status === 'connected' ? <CheckCircle2 className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
                    </div>
                    <div>
                      <h2 className="font-bold text-base text-slate-900">Firebase Admin SDK</h2>
                      <p className={`mt-1 text-sm font-semibold ${
                        firebaseAdminConnection?.status === 'connected'
                          ? 'text-emerald-700'
                          : firebaseAdminConnection?.status === 'connection_failed'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}>
                        {firebaseAdminConnection?.status === 'connected'
                          ? 'Connected'
                          : firebaseAdminConnection?.status === 'connection_failed'
                            ? 'Connection Failed'
                            : firebaseAdminConnection?.status === 'checking'
                              ? 'Checking…'
                              : 'Not Configured'}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {firebaseAdminConnection?.projectId
                          ? `Project: ${firebaseAdminConnection.projectId}`
                          : firebaseAdminConnection?.message || 'Status is checked using read-only Firebase Auth and Firestore requests.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void refreshFirebaseAdminConnection()}
                    disabled={checkingFirebaseAdminConnection}
                    className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checkingFirebaseAdminConnection ? 'animate-spin' : ''}`} />
                    Check Connection
                  </button>
                </section>
              )}
              <form
                onSubmit={handleSaveSmtp}
                className="lg:col-span-7 rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col gap-3"
              >
                <h2 className="font-bold text-base text-slate-900">
                  Configurable SMTP Server &amp; Live Email Templates
                </h2>
                <p className="text-xs text-slate-500">
                  Server SMTP password (`SMTP_PASS`) remains strictly in server environment secrets.
                  Host, port, sender identity, and automated templates are editable here.
                </p>

                {smtpEnvStatus && (
                  <div className="p-3 rounded-xl bg-[#fafafa] border border-slate-200 text-xs text-slate-700">
                    Server Secrets Status: Host ({smtpEnvStatus.envHostConfigured ? 'Ready' : 'Fallback'}
                    ) · User ({smtpEnvStatus.envUserConfigured ? 'Ready' : 'Not set'}) · Password (
                    {smtpEnvStatus.envPassConfigured ? 'Ready' : 'Set SMTP_PASS in Secrets'})
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={smtpCfg.smtpHost}
                    onChange={(e) => setSmtpCfg({ ...smtpCfg, smtpHost: e.target.value })}
                    placeholder="SMTP Host (smtp.gmail.com)"
                    className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  />
                  <input
                    type="number"
                    value={smtpCfg.smtpPort}
                    onChange={(e) => setSmtpCfg({ ...smtpCfg, smtpPort: Number(e.target.value) })}
                    placeholder="Port (587)"
                    className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm tabular-nums"
                  />
                  <input
                    type="text"
                    value={smtpCfg.smtpUser}
                    onChange={(e) => setSmtpCfg({ ...smtpCfg, smtpUser: e.target.value })}
                    placeholder="SMTP Username"
                    className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={smtpCfg.fromName}
                    onChange={(e) => setSmtpCfg({ ...smtpCfg, fromName: e.target.value })}
                    placeholder="Sender Name"
                    className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  />
                  <input
                    type="email"
                    value={smtpCfg.fromEmail}
                    onChange={(e) => setSmtpCfg({ ...smtpCfg, fromEmail: e.target.value })}
                    placeholder="From Email"
                    className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Booking Receipt Template
                  </label>
                  <textarea
                    rows={4}
                    value={smtpCfg.bookingTemplate}
                    onChange={(e) => setSmtpCfg({ ...smtpCfg, bookingTemplate: e.target.value })}
                    className="w-full bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    eVisa &amp; PNR Update Template
                  </label>
                  <textarea
                    rows={4}
                    value={smtpCfg.evisaTemplate}
                    onChange={(e) => setSmtpCfg({ ...smtpCfg, evisaTemplate: e.target.value })}
                    className="w-full bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-xs font-mono"
                  />
                </div>

                <button
                  type="submit"
                  className="py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Save SMTP Configuration
                </button>
              </form>

              <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col gap-3">
                <h3 className="font-bold text-base text-slate-900">Send Verified Test Email</h3>
                <p className="text-xs text-slate-500">
                  Dispatches a test alert through `/api/email/send` using your active SMTP settings.
                </p>
                <input
                  type="email"
                  value={testEmailRecipient}
                  onChange={(e) => setTestEmailRecipient(e.target.value)}
                  placeholder="Recipient Email"
                  className="bg-[#fafafa] border border-slate-200 px-3 py-2 rounded-xl text-sm"
                />
                <button
                  type="button"
                  onClick={() => void handleSendTestEmail()}
                  className="py-2.5 rounded-xl bg-[#142454] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
                >
                  Send Test Email Now
                </button>
              </div>
            </div>
          )}

          {activeTab === 'homepage' && role === 'admin' && (
            <form
              onSubmit={(e) => void handleSaveHomepage(e)}
              className="rounded-2xl bg-white border border-slate-200/90 p-6 flex flex-col gap-4"
            >
              <div>
                <h2 className="font-bold text-base text-slate-900">Homepage Hero Content</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Yahan se homepage ka heading, description aur teen hero buttons update karein.{' '}
                  {import.meta.env.DEV
                    ? 'Local preview mode: Save sirf isi browser mein rakhega; live Firebase ko touch nahi karega.'
                    : 'Save ke baad homepage content Firestore par publish hoga.'}
                </p>
              </div>
              <div>
                <label htmlFor="homepage-headline" className="text-xs font-semibold text-slate-600 block mb-1">Main Heading</label>
                <input
                  id="homepage-headline"
                  required
                  maxLength={180}
                  value={homepageForm.headline}
                  onChange={(e) => setHomepageForm({ ...homepageForm, headline: e.target.value })}
                  className="w-full bg-[#fafafa] border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm"
                />
              </div>
              <div>
                <label htmlFor="homepage-description" className="text-xs font-semibold text-slate-600 block mb-1">Description</label>
                <textarea
                  id="homepage-description"
                  required
                  maxLength={600}
                  rows={4}
                  value={homepageForm.description}
                  onChange={(e) => setHomepageForm({ ...homepageForm, description: e.target.value })}
                  className="w-full bg-[#fafafa] border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="homepage-primary-cta" className="text-xs font-semibold text-slate-600 block mb-1">Primary Button</label>
                  <input
                    id="homepage-primary-cta"
                    required
                    maxLength={48}
                    value={homepageForm.primaryCtaLabel}
                    onChange={(e) => setHomepageForm({ ...homepageForm, primaryCtaLabel: e.target.value })}
                    className="w-full bg-[#fafafa] border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="homepage-secondary-cta" className="text-xs font-semibold text-slate-600 block mb-1">Tours Button</label>
                  <input
                    id="homepage-secondary-cta"
                    required
                    maxLength={48}
                    value={homepageForm.secondaryCtaLabel}
                    onChange={(e) => setHomepageForm({ ...homepageForm, secondaryCtaLabel: e.target.value })}
                    className="w-full bg-[#fafafa] border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="homepage-hajj-cta" className="text-xs font-semibold text-slate-600 block mb-1">Hajj Button</label>
                  <input
                    id="homepage-hajj-cta"
                    required
                    maxLength={48}
                    value={homepageForm.hajjCtaLabel}
                    onChange={(e) => setHomepageForm({ ...homepageForm, hajjCtaLabel: e.target.value })}
                    className="w-full bg-[#fafafa] border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingHomepage}
                className="px-6 py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold w-fit cursor-pointer disabled:opacity-50"
              >
                {savingHomepage ? 'Saving…' : 'Save Homepage Changes'}
              </button>
            </form>
          )}

          {/* TAB: SEO / GEO / AEO STUDIO */}
          {activeTab === 'seo' && role === 'admin' && (
            <form
              onSubmit={handleSaveSeo}
              className="rounded-2xl bg-white border border-slate-200/90 p-6 flex flex-col gap-4"
            >
              <h2 className="font-bold text-base text-slate-900">
                SEO, GEO (Generative Engine Optimization) &amp; AEO Schema Editor
              </h2>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">
                  Document Title Tag
                </label>
                <input
                  type="text"
                  value={seoForm.siteTitle}
                  onChange={(e) => setSeoForm({ ...seoForm, siteTitle: e.target.value })}
                  className="w-full bg-[#fafafa] border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">
                  Meta Description
                </label>
                <textarea
                  rows={2}
                  value={seoForm.metaDescription}
                  onChange={(e) => setSeoForm({ ...seoForm, metaDescription: e.target.value })}
                  className="w-full bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">
                  GEO / AI Answer Engine Overview Summary
                </label>
                <textarea
                  rows={3}
                  value={seoForm.aiOverviewSummary}
                  onChange={(e) => setSeoForm({ ...seoForm, aiOverviewSummary: e.target.value })}
                  className="w-full bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">
                  AEO FAQPage Structured JSON
                </label>
                <textarea
                  rows={6}
                  value={seoForm.faqsJson}
                  onChange={(e) => setSeoForm({ ...seoForm, faqsJson: e.target.value })}
                  className="w-full bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold w-fit cursor-pointer"
              >
                Publish SEO &amp; AEO Changes
              </button>
            </form>
          )}

          {activeTab === 'hajj' && role === 'admin' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs">
                <h2 className="font-headline-sm text-lg font-bold text-[#142454] mb-1">
                  Add Hajj Scheme / Public Hajj Package
                </h2>
                <p className="text-xs text-slate-500 mb-4">
                  Added schemes appear directly on the public Hajj Services &amp; Dossier page.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newHajj.title.trim() || !newHajj.makkahHotel.trim() || !newHajj.madinahHotel.trim()) return;
                    const created: HajjScheme = {
                      id: `hajj-${Date.now()}`,
                      title: newHajj.title.trim(),
                      category: newHajj.category.trim() || 'Short Shifting',
                      durationDays: Number(newHajj.durationDays) || 20,
                      pricePkr: Number(newHajj.pricePkr) || 1450000,
                      maktabZone: newHajj.maktab.trim() || 'Category B',
                      makkahHotel: newHajj.makkahHotel.trim(),
                      madinahHotel: newHajj.madinahHotel.trim(),
                      shiftingType: newHajj.shiftingType,
                      quotaStatus: newHajj.quotaStatus,
                      highlights: newHajj.highlights
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    };
                    const updated = [created, ...hajjSchemes];
                    setHajjSchemes(updated);
                    saveStoredHajjSchemes(updated);
                    setNewHajj({
                      title: '',
                      category: 'Short Shifting',
                      durationDays: 20,
                      pricePkr: 1450000,
                      maktab: 'Category B — Azizia & Mina',
                      makkahHotel: '',
                      madinahHotel: '',
                      shiftingType: 'Short-Stay Executive',
                      quotaStatus: 'Open for 1447 AH',
                      highlights: 'Direct Saudia Flight, Buffet Meals, Maktab Transport',
                    });
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
                >
                  <input
                    type="text"
                    required
                    placeholder="Scheme Title (e.g. Hajj 2026 Short VIP)"
                    value={newHajj.title}
                    onChange={(e) => setNewHajj({ ...newHajj, title: e.target.value })}
                    className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Category (Short Shifting / Long)"
                    value={newHajj.category}
                    onChange={(e) => setNewHajj({ ...newHajj, category: e.target.value })}
                    className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Duration Days"
                    value={newHajj.durationDays}
                    onChange={(e) =>
                      setNewHajj({ ...newHajj, durationDays: Number(e.target.value) })
                    }
                    className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Price (PKR)"
                    value={newHajj.pricePkr}
                    onChange={(e) => setNewHajj({ ...newHajj, pricePkr: Number(e.target.value) })}
                    className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Maktab / Zone"
                    value={newHajj.maktab}
                    onChange={(e) => setNewHajj({ ...newHajj, maktab: e.target.value })}
                    className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                  />
                  <input type="text" required placeholder="Makkah Hotel" value={newHajj.makkahHotel} onChange={(e) => setNewHajj({ ...newHajj, makkahHotel: e.target.value })} className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm" />
                  <input type="text" required placeholder="Madinah Hotel" value={newHajj.madinahHotel} onChange={(e) => setNewHajj({ ...newHajj, madinahHotel: e.target.value })} className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm" />
                  <select value={newHajj.shiftingType} onChange={(e) => setNewHajj({ ...newHajj, shiftingType: e.target.value as HajjScheme['shiftingType'] })} className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm">
                    <option>Non-Shifting Platinum</option><option>Non-Shifting Gold</option><option>Short-Stay Executive</option>
                  </select>
                  <select value={newHajj.quotaStatus} onChange={(e) => setNewHajj({ ...newHajj, quotaStatus: e.target.value as HajjScheme['quotaStatus'] })} className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm">
                    <option>Open for 1447 AH</option><option>Limited Seats</option><option>Priority Waitlist</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Highlights (comma separated)"
                    value={newHajj.highlights}
                    onChange={(e) => setNewHajj({ ...newHajj, highlights: e.target.value })}
                    className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 lg:col-span-3 px-5 py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold w-fit cursor-pointer"
                  >
                    + Add Hajj Package
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {hajjSchemes.map((scheme) => (
                  <div
                    key={scheme.id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-secondary bg-emerald-50 px-2.5 py-0.5 rounded-full">
                          {scheme.durationDays} Days
                        </span>
                        <span className="text-sm font-extrabold text-[#142454] tabular-nums">
                          {formatPkr(scheme.pricePkr)}
                        </span>
                      </div>
                      <h3 className="font-bold text-[#142454] mt-2">{scheme.title}</h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {scheme.category} · {scheme.maktabZone}
                      </p>
                      {scheme.highlights && scheme.highlights.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2.5">
                          {scheme.highlights.map((h) => (
                            <span
                              key={h}
                              className="text-[11px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md"
                            >
                              {h}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setNewHajj({
                            title: scheme.title,
                            category: scheme.category || 'Short Shifting',
                            durationDays: scheme.durationDays,
                            pricePkr: scheme.pricePkr,
                            maktab: scheme.maktabZone,
                            makkahHotel: scheme.makkahHotel,
                            madinahHotel: scheme.madinahHotel,
                            shiftingType: scheme.shiftingType,
                            quotaStatus: scheme.quotaStatus,
                            highlights: (scheme.highlights || []).join(', '),
                          });
                          const updated = hajjSchemes.filter((s) => s.id !== scheme.id);
                          setHajjSchemes(updated);
                          saveStoredHajjSchemes(updated);
                        }}
                        className="text-xs font-semibold text-[#142454] hover:text-secondary cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = hajjSchemes.filter((s) => s.id !== scheme.id);
                          setHajjSchemes(updated);
                          saveStoredHajjSchemes(updated);
                        }}
                        className="text-xs font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'promos' && role === 'admin' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs">
                <h2 className="font-headline-sm text-lg font-bold text-[#142454] mb-1">
                  Promo Codes &amp; Client Discounts (PKR 5,000 Off)
                </h2>
                <p className="text-xs text-slate-500 mb-4">
                  Clients can apply these promo codes at checkout to receive instant PKR discounts.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const code = newPromo.code.trim().toUpperCase();
                    if (!code) return;
                    const val = Number(newPromo.value) || 5000;
                    const created: PromoDeal = {
                      code,
                      title: newPromo.title.trim() || `${code} — PKR ${val.toLocaleString()} Off`,
                      subtitle: `Flat PKR ${val.toLocaleString()} discount for clients.`,
                      partnerTag: 'Chal Madina',
                      discountType: 'flat',
                      value: val,
                      minSpendPkr: Number(newPromo.minSpendPkr) || 25000,
                      maxDiscountPkr: val,
                      category: newPromo.category,
                      validTill: newPromo.validTill || '2026-12-31',
                      badge: `PKR ${val.toLocaleString()} OFF`,
                    };
                    const updated = [created, ...promoDeals.filter((d) => d.code !== code)];
                    setPromoDeals(updated);
                    saveStoredPromoDeals(updated);
                    setNewPromo({
                      code: '',
                      title: '',
                      value: 5000,
                      minSpendPkr: 25000,
                      category: 'all',
                      validTill: '2026-12-31',
                    });
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
                >
                  <input
                    type="text"
                    required
                    placeholder="Promo Code (e.g. CHALMADINA5K)"
                    value={newPromo.code}
                    onChange={(e) =>
                      setNewPromo({ ...newPromo, code: e.target.value.toUpperCase() })
                    }
                    className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm uppercase font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Title (e.g. 5,000 PKR Client Discount)"
                    value={newPromo.title}
                    onChange={(e) => setNewPromo({ ...newPromo, title: e.target.value })}
                    className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Discount Amount (PKR)"
                    value={newPromo.value}
                    onChange={(e) => setNewPromo({ ...newPromo, value: Number(e.target.value) })}
                    className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                  />
                  <input
                    type="number"
                    placeholder="Min Spend (PKR)"
                    value={newPromo.minSpendPkr}
                    onChange={(e) =>
                      setNewPromo({ ...newPromo, minSpendPkr: Number(e.target.value) })
                    }
                    className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                  />
                  <select
                    value={newPromo.category}
                    onChange={(e) =>
                      setNewPromo({
                        ...newPromo,
                        category: e.target.value as PromoDeal['category'],
                      })
                    }
                    className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                  >
                    <option value="all">All Services</option>
                    <option value="umrah">Umrah</option>
                    <option value="flights">Flights</option>
                    <option value="hotels">Hotels</option>
                    <option value="buses">Buses</option>
                    <option value="tours">Tours</option>
                  </select>
                  <input
                    type="date"
                    value={newPromo.validTill}
                    onChange={(e) => setNewPromo({ ...newPromo, validTill: e.target.value })}
                    className="bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-sm"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 lg:col-span-3 px-5 py-2.5 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold w-fit cursor-pointer"
                  >
                    + Save Promo Code
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {promoDeals.map((deal) => (
                  <div
                    key={deal.code}
                    className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-[#142454] bg-slate-100 px-2.5 py-0.5 rounded-lg">
                          {deal.code}
                        </span>
                        <span className="text-[11px] font-bold text-secondary bg-emerald-50 px-2 py-0.5 rounded-full">
                          {deal.discountType === 'flat'
                            ? `PKR ${deal.value.toLocaleString()} OFF`
                            : `${deal.value}% OFF`}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-700 mt-1">{deal.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{deal.description || deal.subtitle}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Category: {deal.category.toUpperCase()} · Min Spend: {formatPkr(deal.minSpendPkr)} · Valid till {deal.validTill}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setNewPromo({
                            code: deal.code,
                            title: deal.title,
                            value: deal.value,
                            minSpendPkr: deal.minSpendPkr,
                            category: deal.category,
                            validTill: deal.validTill || '2026-12-31',
                          });
                        }}
                        className="text-xs font-semibold text-[#142454] hover:text-secondary cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = promoDeals.filter((d) => d.code !== deal.code);
                          setPromoDeals(updated);
                          saveStoredPromoDeals(updated);
                        }}
                        className="text-xs font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'notifications' && role === 'admin' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
              <div>
                <h2 className="font-headline-sm text-lg font-bold text-[#142454]">
                  Notification Delivery Logs
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automatic payment approval and rejection notifications sent to customers.
                </p>
              </div>
              {notifications.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No notifications logged yet. Approve or reject a payment to trigger automatic notifications.
                </p>
              ) : (
                <div className="space-y-3">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-xs text-[#142454]">{n.customerName}</span>
                          <span className="text-[11px] text-slate-500">{n.email}</span>
                          <span className="font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-slate-200">
                            #{n.bookingRef}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              n.status === 'accepted'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {n.status}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-800">{n.subject}</div>
                        {n.failureReason && (
                          <div className="text-[11px] text-red-600">{n.failureReason}</div>
                        )}
                        <div className="text-[10px] text-slate-400">
                          {n.channel} · {new Date(n.sentAt).toLocaleString()}
                        </div>
                      </div>
                      {n.status === 'failed' && (
                        <button
                          type="button"
                          onClick={async () => {
                            let nextStatus: 'accepted' | 'failed' = 'failed';
                            let nextErr: string | undefined;
                            try {
                              if (!firebaseUser) throw new Error('Admin sign-in required to resend this notification.');
                              const data = await apiRequest<{ dispatched?: boolean; error?: string; notice?: string }>('/api/admin/send-email', {
                                method: 'POST',
                                body: {
                                  to: n.email,
                                  subject: n.subject,
                                  text: n.message,
                                },
                              });
                              if (data.dispatched === true) {
                                nextStatus = 'accepted';
                              } else {
                                nextErr = data.error || data.notice || 'SMTP provider did not accept the email.';
                              }
                            } catch (err) {
                              nextErr = err instanceof Error ? err.message : 'Resend failed.';
                            }
                            setNotifications((prev) => {
                              const updated = prev.map((item) =>
                                item.id === n.id
                                  ? {
                                      ...item,
                                      status: nextStatus,
                                      failureReason: nextErr,
                                      sentAt: new Date().toISOString(),
                                    }
                                  : item
                              );
                              try {
                                localStorage.setItem(
                                  'chal_madina_notifications_v1',
                                  JSON.stringify(updated)
                                );
                              } catch {
                                // ignore
                              }
                              return updated;
                            });
                          }}
                          className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
                        >
                          Resend
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'help' && role === 'admin' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
              <div>
                <h2 className="font-headline-sm text-lg font-bold text-[#142454]">
                  Admin Help Guide (Asaan Rahnumai)
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Simple step-by-step instructions for operating every section without any technical knowledge.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1">
                  <div className="font-bold text-[#142454]">1. Bookings &amp; Payments (Receipts)</div>
                  <p className="text-slate-600">
                    Har customer ki booking aur payment yahan aati hai. <strong>Receipt</strong> button par click kar ke aap official receipt dekh aur <strong>Print</strong> kar sakte hain, aur <strong>Approve / Reject</strong> se payment verify kar sakte hain.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1">
                  <div className="font-bold text-[#142454]">2. Umrah &amp; Hajj Packages</div>
                  <p className="text-slate-600">
                    Naye Umrah ya Hajj packages add karein, purane packages ko <strong>Edit</strong> ya <strong>Delete</strong> karein. Jo bhi change aap yahan karenge wo foran public website par show hoga.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1">
                  <div className="font-bold text-[#142454]">3. Promo Codes (PKR 5,000 Off)</div>
                  <p className="text-slate-600">
                    <strong>CHALMADINA5K</strong> pehle se active hai (PKR 5,000 discount). Aap naye promo codes bana, edit ya delete kar sakte hain.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1">
                  <div className="font-bold text-[#142454]">4. Live Google Flights (+1% Markup)</div>
                  <p className="text-slate-600">
                    Flights page par <strong>Search Live Google Flights</strong> dabane se real-time PKR fares aate hain aur backend par automatically <strong>1% Chal Madina commission</strong> add hota hai.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Quiet Compliance Footer */}
          <div className="pt-2 text-[11px] text-slate-400 flex items-center justify-between border-t border-slate-200/70">
            <span>
              Chal Madina Operations Studio · Govt. License {OFFICE_INFO.licenseNumber}
            </span>
            <span>Karachi Head Office</span>
          </div>
        </div>
      </div>

      {rejectingPayment && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="font-bold text-[#142454] text-base">
              Reject Payment — #{rejectingPayment.bookingRef}
            </h3>
            <p className="text-xs text-slate-600">
              Enter the rejection reason for {rejectingPayment.customerName} (PKR{' '}
              {rejectingPayment.amountPkr.toLocaleString()}). This reason will be sent to the customer.
            </p>
            <textarea
              rows={3}
              required
              placeholder="e.g. Transaction ID not found in bank statement, please upload clear screenshot."
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full bg-[#fafafa] border border-slate-200 px-3.5 py-2 rounded-xl text-xs"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingPayment(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rejectionReason.trim() || processingPaymentId === rejectingPayment.id}
                onClick={async () => {
                  const p = rejectingPayment;
                  const r = rejectionReason.trim();
                  setRejectingPayment(null);
                  await handleReviewPayment(p, 'rejected', r);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Confirm Reject &amp; Notify
              </button>
            </div>
          </div>
        </div>
      )}

      {receiptPayment && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <img src="/images/logo.png" alt="Chal Madina" className="w-9 h-9 object-contain" />
                <div>
                  <h3 className="font-bold text-[#142454] text-sm">Official Payment Receipt</h3>
                  <p className="text-[11px] text-slate-500">Chal Madina Travel &amp; Tours · GL-4678</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceiptPayment(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Client Name</span>
                <span className="font-bold text-slate-900">{receiptPayment.customerName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Client Email</span>
                <span className="text-slate-700">{receiptPayment.userEmail}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Receipt / Payment ID</span>
                <span className="font-mono text-[11px] text-slate-600">{receiptPayment.id}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Booking Ref &amp; Type</span>
                <span className="font-mono font-bold text-[#142454]">
                  {receiptPayment.bookingRef} ({receiptPayment.type.toUpperCase()})
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Method</span>
                <span className="font-semibold text-slate-800">{formatPaymentMethodLabel(receiptPayment.method)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Transaction ID (TID)</span>
                <span className="font-mono text-secondary font-semibold">{receiptPayment.transactionRef}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500">Amount</span>
                <span className="font-extrabold text-base text-[#142454]">{formatPkr(receiptPayment.amountPkr)}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Status</span>
                <span className="font-bold uppercase text-secondary">{formatPaymentStatusLabel(receiptPayment.status)}</span>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                Print Receipt
              </button>
              <button
                type="button"
                onClick={() => setReceiptPayment(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
