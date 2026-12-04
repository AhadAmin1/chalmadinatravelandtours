import {
  collection,
  deleteField,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  DEFAULT_SEO_CONFIG,
  DEFAULT_HOME_PAGE_CONTENT,
  DEFAULT_SMTP_CONFIG,
  FLIGHT_SCHEDULES,
  INITIAL_REVIEWS,
  SAMPLE_TRACKER_RECORDS,
  UMRAH_PACKAGES,
  type AgentProfile,
  type BookingRecord,
  type BookingStage,
  type FlightSchedule,
  type HomePageContent,
  type OnlinePaymentMethod,
  type PaymentMethod,
  type PaymentStatus,
  type PaymentTransaction,
  type PilgrimReview,
  type ReviewStatus,
  type SeoConfig,
  type SmtpConfig,
  type TrackerRecord,
  type UmrahPackage,
  type WalletAccount,
} from '../data/pilgrimageData';
import {
  OperationType,
  PRIMARY_ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
} from '../lib/firebase';
import { normalizeAgentId } from '../utils/pilgrimageLogic';

export type StaffRole = 'admin' | 'agent' | 'customer';

const HOME_PAGE_PREVIEW_STORAGE_KEY = 'chal_madina_homepage_preview_v1';
const HOME_PAGE_PREVIEW_EVENT = 'chal-madina-homepage-preview-updated';

function readLocalHomePagePreview(): HomePageContent | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(HOME_PAGE_PREVIEW_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<HomePageContent>;
    if (
      typeof data.headline !== 'string' ||
      typeof data.description !== 'string' ||
      typeof data.primaryCtaLabel !== 'string' ||
      typeof data.secondaryCtaLabel !== 'string' ||
      typeof data.hajjCtaLabel !== 'string'
    ) return null;
    return {
      headline: data.headline,
      description: data.description,
      primaryCtaLabel: data.primaryCtaLabel,
      secondaryCtaLabel: data.secondaryCtaLabel,
      hajjCtaLabel: data.hajjCtaLabel,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
    };
  } catch {
    return null;
  }
}

function cleanForFirestore<T extends object>(obj: T): T {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      result[k] = v;
    }
  }
  return result as T;
}

export async function resolveUserRole(email: string | null | undefined, emailVerified?: boolean): Promise<{
  role: StaffRole;
  agentProfile: AgentProfile | null;
}> {
  if (!email || !emailVerified) {
    return { role: 'customer', agentProfile: null };
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedEmail === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
    return {
      role: 'admin',
      agentProfile: {
        id: normalizeAgentId(normalizedEmail),
        email: normalizedEmail,
        fullName: 'Chal Madina Super Admin',
        role: 'admin',
        branch: 'Ayesha Manzil Head Office, Karachi',
        phone: '0312-2123279',
        commissionRatePercent: 0,
        active: true,
      },
    };
  }

  const agentId = normalizeAgentId(normalizedEmail);
  try {
    const snap = await getDoc(doc(db, 'agents', agentId));
    if (snap.exists()) {
      const profile = snap.data() as AgentProfile;
      if (profile.active) {
        if (profile.role === 'admin' && auth.currentUser) {
          // Ensure /admins/{uid} exists so promoted Co-Admins satisfy Firestore isAdmin() rules
          try {
            await setDoc(
              doc(db, 'admins', auth.currentUser.uid),
              {
                uid: auth.currentUser.uid,
                email: normalizedEmail,
                role: 'admin',
                updatedAt: new Date().toISOString(),
              },
              { merge: true }
            );
          } catch {
            // Non-blocking if /admins/{uid} sync is skipped
          }
        }
        return {
          role: profile.role === 'admin' ? 'admin' : 'agent',
          agentProfile: profile,
        };
      }
    }
  } catch {
    // Non-agent customer accounts may receive permission denied when probing /agents/{id}
  }
  return { role: 'customer', agentProfile: null };
}

export function subscribePackages(
  onData: (items: UmrahPackage[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'packages'),
    (snap) => {
      if (snap.empty) {
        onData(UMRAH_PACKAGES);
        return;
      }
      const list = snap.docs.map((d) => d.data() as UmrahPackage);
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'packages');
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export function subscribeFlights(
  onData: (items: FlightSchedule[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'flights'),
    (snap) => {
      if (snap.empty) {
        onData(FLIGHT_SCHEDULES);
        return;
      }
      const list = snap.docs.map((d) => d.data() as FlightSchedule);
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'flights');
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export function subscribeSeoConfig(onData: (cfg: SeoConfig) => void): Unsubscribe {
  return onSnapshot(
    doc(db, 'settings', 'seo'),
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as SeoConfig);
      } else {
        onData(DEFAULT_SEO_CONFIG);
      }
    },
    () => {
      onData(DEFAULT_SEO_CONFIG);
    }
  );
}

export function subscribeHomePageContent(onData: (content: HomePageContent) => void): Unsubscribe {
  let firestoreContent = DEFAULT_HOME_PAGE_CONTENT;
  let stopped = false;
  const publish = () => {
    if (stopped) return;
    onData(readLocalHomePagePreview() || firestoreContent);
  };
  const onLocalPreviewChange = () => publish();
  const onOtherTabPreviewChange = (event: StorageEvent) => {
    if (event.key === HOME_PAGE_PREVIEW_STORAGE_KEY) publish();
  };
  const removePreviewListeners = () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener(HOME_PAGE_PREVIEW_EVENT, onLocalPreviewChange);
      window.removeEventListener('storage', onOtherTabPreviewChange);
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener(HOME_PAGE_PREVIEW_EVENT, onLocalPreviewChange);
    window.addEventListener('storage', onOtherTabPreviewChange);
  }
  publish();
  if (import.meta.env.DEV) {
    return () => {
      stopped = true;
      removePreviewListeners();
    };
  }
  const unsubscribeFirestore = onSnapshot(
    doc(db, 'settings', 'homepage'),
    (snap) => {
      if (!snap.exists()) {
        firestoreContent = DEFAULT_HOME_PAGE_CONTENT;
        publish();
        return;
      }
      const data = snap.data() as Partial<HomePageContent>;
      firestoreContent = {
        headline: typeof data.headline === 'string' ? data.headline : DEFAULT_HOME_PAGE_CONTENT.headline,
        description: typeof data.description === 'string' ? data.description : DEFAULT_HOME_PAGE_CONTENT.description,
        primaryCtaLabel: typeof data.primaryCtaLabel === 'string' ? data.primaryCtaLabel : DEFAULT_HOME_PAGE_CONTENT.primaryCtaLabel,
        secondaryCtaLabel: typeof data.secondaryCtaLabel === 'string' ? data.secondaryCtaLabel : DEFAULT_HOME_PAGE_CONTENT.secondaryCtaLabel,
        hajjCtaLabel: typeof data.hajjCtaLabel === 'string' ? data.hajjCtaLabel : DEFAULT_HOME_PAGE_CONTENT.hajjCtaLabel,
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
      };
      publish();
    },
    () => {
      firestoreContent = DEFAULT_HOME_PAGE_CONTENT;
      publish();
    }
  );
  return () => {
    stopped = true;
    unsubscribeFirestore();
    removePreviewListeners();
  };
}

export async function seedCatalogToFirestore(): Promise<{
  packagesSeeded: number;
  flightsSeeded: number;
  reviewsSeeded: number;
}> {
  const batch = writeBatch(db);
  const nowIso = new Date().toISOString();

  for (const pkg of UMRAH_PACKAGES) {
    const cleanPkg = cleanForFirestore({
      id: pkg.id.slice(0, 80),
      slug: pkg.slug.slice(0, 100),
      title: pkg.title.slice(0, 140),
      tier: pkg.tier,
      badgeText: pkg.badgeText.slice(0, 60),
      badgeVariant: pkg.badgeVariant,
      durationLabel: pkg.durationLabel.slice(0, 60),
      days: Math.round(pkg.days),
      nights: Math.round(pkg.nights),
      haramProximityLabel: pkg.haramProximityLabel.slice(0, 80),
      distanceMeters: Math.round(pkg.distanceMeters),
      rating: pkg.rating,
      makkahHotel: pkg.makkahHotel.slice(0, 140),
      makkahNights: Math.round(pkg.makkahNights),
      madinahHotel: pkg.madinahHotel.slice(0, 140),
      madinahNights: Math.round(pkg.madinahNights),
      transportLabel: pkg.transportLabel.slice(0, 140),
      flightLine: pkg.flightLine.slice(0, 100),
      flightTag: pkg.flightTag.slice(0, 100),
      mealsIncludedLabel: pkg.mealsIncludedLabel?.slice(0, 140),
      ziyaratCities: pkg.ziyaratCities?.slice(0, 140),
      departureDateLabel: pkg.departureDateLabel?.slice(0, 60),
      returnDateLabel: pkg.returnDateLabel?.slice(0, 60),
      basePriceSharingPkr: Math.round(pkg.basePriceSharingPkr ?? pkg.basePriceQuadPkr),
      basePriceQuadPkr: Math.round(pkg.basePriceQuadPkr),
      basePriceTriplePkr: Math.round(pkg.basePriceTriplePkr),
      basePriceTwinPkr: Math.round(pkg.basePriceTwinPkr),
      defaultSharingLabel: pkg.defaultSharingLabel.slice(0, 40),
      featured: pkg.featured,
      isActive: pkg.isActive ?? true,
      summary: pkg.summary.slice(0, 500),
      imageUrl: pkg.imageUrl.slice(0, 500),
      imageAlt: pkg.imageAlt.slice(0, 200),
      departureHubs: pkg.departureHubs.slice(0, 10),
      inclusions: pkg.inclusions.slice(0, 20),
      itinerary: pkg.itinerary.slice(0, 20),
      nextDepartureDates: pkg.nextDepartureDates.slice(0, 12),
      updatedAt: nowIso,
    });
    batch.set(doc(db, 'packages', pkg.id), cleanPkg);
  }

  for (const flt of FLIGHT_SCHEDULES) {
    const cleanFlight = cleanForFirestore({
      id: flt.id.slice(0, 80),
      airline: flt.airline.slice(0, 60),
      flightNo: flt.flightNo.slice(0, 40),
      fromCode: flt.fromCode.slice(0, 6),
      fromCity: flt.fromCity.slice(0, 60),
      toCode: flt.toCode.slice(0, 6),
      toCity: flt.toCity.slice(0, 60),
      tripSupport: flt.tripSupport ?? 'both',
      cabinClass: flt.cabinClass ?? 'Economy',
      flightType: flt.flightType,
      departureDate: flt.departureDate?.slice(0, 30),
      returnDate: flt.returnDate?.slice(0, 30),
      departureTime: flt.departureTime.slice(0, 30),
      arrivalTime: flt.arrivalTime.slice(0, 30),
      duration: flt.duration.slice(0, 30),
      baggageAllowance: flt.baggageAllowance.slice(0, 80),
      zamzamIncluded: flt.zamzamIncluded,
      frequency: flt.frequency.slice(0, 60),
      oneWayFarePkr: Math.round(flt.oneWayFarePkr ?? Math.round(flt.startingFarePkr * 0.56)),
      startingFarePkr: Math.round(flt.startingFarePkr),
      pnrBatchCode: flt.pnrBatchCode?.slice(0, 40),
      availableSeats: Math.round(flt.availableSeats ?? 20),
      occupiedSeats: (flt.occupiedSeats ?? []).slice(0, 180),
      isActive: flt.isActive ?? true,
      updatedAt: nowIso,
    });
    batch.set(doc(db, 'flights', flt.id), cleanFlight);
  }

  for (const rev of INITIAL_REVIEWS) {
    batch.set(
      doc(db, 'reviews', rev.id),
      cleanForFirestore({
        id: rev.id,
        name: rev.name.slice(0, 100),
        initials: rev.initials.slice(0, 4),
        location: rev.location.slice(0, 140),
        packageTitle: (rev.packageTitle || '').slice(0, 140),
        rating: Math.max(1, Math.min(5, Math.round(rev.rating))),
        quote: rev.quote.slice(0, 800),
        status: rev.status,
        featured: Boolean(rev.featured),
        createdAt: rev.createdAt || nowIso,
        updatedAt: nowIso,
      })
    );
  }

  batch.set(doc(db, 'settings', 'seo'), {
    siteTitle: DEFAULT_SEO_CONFIG.siteTitle.slice(0, 140),
    metaDescription: DEFAULT_SEO_CONFIG.metaDescription.slice(0, 260),
    keywords: DEFAULT_SEO_CONFIG.keywords.slice(0, 400),
    aiOverviewSummary: DEFAULT_SEO_CONFIG.aiOverviewSummary.slice(0, 1000),
    faqsJson: DEFAULT_SEO_CONFIG.faqsJson.slice(0, 8000),
    updatedAt: nowIso,
  });

  try {
    await batch.commit();
    return {
      packagesSeeded: UMRAH_PACKAGES.length,
      flightsSeeded: FLIGHT_SCHEDULES.length,
      reviewsSeeded: INITIAL_REVIEWS.length,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'packages+flights+reviews+settings/seo');
  }
}

export async function savePackageAdmin(pkg: UmrahPackage): Promise<void> {
  const safeId = pkg.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80);
  const payload = cleanForFirestore({
    id: safeId,
    slug: (pkg.slug || safeId).slice(0, 100),
    title: pkg.title.trim().slice(0, 140),
    tier: pkg.tier,
    badgeText: (pkg.badgeText || 'Featured').slice(0, 60),
    badgeVariant: pkg.badgeVariant || 'emerald',
    durationLabel: (pkg.durationLabel || '15 Days / 14 Nights').slice(0, 60),
    days: Math.max(1, Math.round(pkg.days || 15)),
    nights: Math.max(1, Math.round(pkg.nights || 14)),
    haramProximityLabel: (pkg.haramProximityLabel || 'Hotel Shuttle / Walking').slice(0, 80),
    distanceMeters: Math.max(0, Math.round(pkg.distanceMeters || 0)),
    rating: Number(pkg.rating || 4.8),
    makkahHotel: pkg.makkahHotel.trim().slice(0, 140),
    makkahNights: Math.max(1, Math.round(pkg.makkahNights || 8)),
    madinahHotel: pkg.madinahHotel.trim().slice(0, 140),
    madinahNights: Math.max(1, Math.round(pkg.madinahNights || 6)),
    transportLabel: (pkg.transportLabel || 'AC Transport & Ziyarat').slice(0, 140),
    flightLine: (pkg.flightLine || 'Saudia Airlines Direct').slice(0, 100),
    flightTag: (pkg.flightTag || 'Confirmed PNR Block').slice(0, 100),
    mealsIncludedLabel: pkg.mealsIncludedLabel?.slice(0, 140),
    ziyaratCities: pkg.ziyaratCities?.slice(0, 140),
    departureDateLabel: pkg.departureDateLabel?.slice(0, 60),
    returnDateLabel: pkg.returnDateLabel?.slice(0, 60),
    basePriceSharingPkr: Math.max(10000, Math.round(pkg.basePriceSharingPkr ?? pkg.basePriceQuadPkr)),
    basePriceQuadPkr: Math.max(10000, Math.round(pkg.basePriceQuadPkr)),
    basePriceTriplePkr: Math.max(10000, Math.round(pkg.basePriceTriplePkr)),
    basePriceTwinPkr: Math.max(10000, Math.round(pkg.basePriceTwinPkr)),
    defaultSharingLabel: (pkg.defaultSharingLabel || 'Sharing / 5-Bed').slice(0, 40),
    featured: Boolean(pkg.featured),
    isActive: pkg.isActive ?? true,
    summary: (pkg.summary || '').slice(0, 500),
    imageUrl: (pkg.imageUrl || '').slice(0, 750000),
    imageAlt: (pkg.imageAlt || pkg.title).slice(0, 200),
    departureHubs: (pkg.departureHubs?.length ? pkg.departureHubs : ['KHI']).slice(0, 10),
    inclusions: (pkg.inclusions || []).slice(0, 20),
    itinerary: (pkg.itinerary || []).slice(0, 20),
    nextDepartureDates: (pkg.nextDepartureDates || ['2026-12-23']).slice(0, 12),
    updatedAt: new Date().toISOString(),
  });
  try {
    await setDoc(doc(db, 'packages', safeId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `packages/${safeId}`);
  }
}

export async function deletePackageAdmin(packageId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'packages', packageId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `packages/${packageId}`);
  }
}

export async function saveFlightAdmin(flight: FlightSchedule): Promise<void> {
  const safeId = flight.id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80);
  const payload = cleanForFirestore({
    id: safeId,
    airline: flight.airline.trim().slice(0, 60),
    flightNo: flight.flightNo.trim().slice(0, 40),
    fromCode: flight.fromCode.trim().slice(0, 6),
    fromCity: (flight.fromCity || flight.fromCode).slice(0, 60),
    toCode: flight.toCode.trim().slice(0, 6),
    toCity: (flight.toCity || flight.toCode).slice(0, 60),
    tripSupport: flight.tripSupport ?? 'both',
    cabinClass: flight.cabinClass ?? 'Economy',
    flightType: flight.flightType || 'Direct Non-Stop',
    departureDate: (flight.departureDate || '2026-12-23').slice(0, 30),
    returnDate: (flight.returnDate || '2027-01-06').slice(0, 30),
    departureTime: (flight.departureTime || '04:15 PKT').slice(0, 30),
    arrivalTime: (flight.arrivalTime || '07:00 AST').slice(0, 30),
    duration: (flight.duration || '4h 45m').slice(0, 30),
    baggageAllowance: (flight.baggageAllowance || '2 x 23 kg + 7 kg Cabin').slice(0, 80),
    zamzamIncluded: Boolean(flight.zamzamIncluded),
    frequency: (flight.frequency || 'Company PNR Allocation').slice(0, 60),
    oneWayFarePkr: Math.max(10000, Math.round(flight.oneWayFarePkr ?? Math.round(flight.startingFarePkr * 0.56))),
    startingFarePkr: Math.max(10000, Math.round(flight.startingFarePkr)),
    pnrBatchCode: (flight.pnrBatchCode || `CM-${safeId.toUpperCase().slice(0, 8)}`).slice(0, 40),
    availableSeats: Math.max(0, Math.min(400, Math.round(flight.availableSeats ?? 20))),
    occupiedSeats: (flight.occupiedSeats ?? []).slice(0, 180),
    isActive: flight.isActive ?? true,
    updatedAt: new Date().toISOString(),
  });
  try {
    await setDoc(doc(db, 'flights', safeId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `flights/${safeId}`);
  }
}

export async function deleteFlightAdmin(flightId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'flights', flightId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `flights/${flightId}`);
  }
}

export async function createBookingAndTracker(params: {
  booking: Omit<BookingRecord, 'ownerUid' | 'createdAt' | 'updatedAt' | 'currentStage'>;
  airline?: string;
}): Promise<BookingRecord> {
  const user = auth.currentUser;
  const isVerified = Boolean(user && user.emailVerified);
  const ownerUid = isVerified && user ? user.uid : 'guest';
  const nowIso = new Date().toISOString();
  const safeRef = params.booking.referenceCode.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40);

  const requestedMethod: PaymentMethod = params.booking.paymentMethod || 'office_cash';
  if (requestedMethod === 'jazzcash' || requestedMethod === 'easypaisa') {
    throw new Error('This payment method is no longer available. Choose official bank transfer or Card.');
  }
  const isOnlineNonWallet =
    requestedMethod === 'raast_bank' ||
    requestedMethod === 'card';

  const paymentAmount = Math.max(
    0,
    Math.round(params.booking.paidAmountPkr ?? params.booking.totalAmountPkr ?? 0)
  );
  const initialPaymentStatus: PaymentStatus =
    requestedMethod === 'wallet' && isVerified
      ? 'verified'
      : isOnlineNonWallet
        ? 'pending_verification'
        : params.booking.paymentStatus || 'unpaid';

  const fullBooking: BookingRecord = cleanForFirestore<BookingRecord>({
    ...params.booking,
    id: safeRef,
    referenceCode: safeRef,
    verificationPin: (params.booking.verificationPin || '3279').slice(0, 8),
    ownerUid,
    title: params.booking.title.trim().slice(0, 160),
    customerName: params.booking.customerName.trim().slice(0, 100),
    phone: params.booking.phone.trim().slice(0, 32),
    email: params.booking.email.trim().slice(0, 120),
    departureDate: (params.booking.departureDate || '2026-12-23').slice(0, 30),
    travelers: Math.max(1, Math.min(50, Math.round(params.booking.travelers))),
    totalAmountPkr: Math.max(0, Math.round(params.booking.totalAmountPkr || 0)),
    selectedSeatsSummary: (params.booking.selectedSeatsSummary || 'Standard Group Seating').slice(0, 160),
    pnrCode: (params.booking.pnrCode || 'Pending Allocation').slice(0, 40),
    evisaNumber: (params.booking.evisaNumber || 'Queued for Tasheer/Nusuk').slice(0, 60),
    currentStage: 'booking_logged' as BookingStage,
    assignedAgentEmail: (params.booking.assignedAgentEmail || 'chalmadina99@gmail.com').slice(0, 120),
    paymentMethod: requestedMethod,
    paymentStatus: initialPaymentStatus,
    paymentReference: (params.booking.paymentReference || (requestedMethod === 'wallet' ? `WLT-${safeRef}` : 'PENDING')).slice(0, 80),
    paidAmountPkr: paymentAmount,
    notes: (params.booking.notes || '').slice(0, 800),
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const trackerDoc: TrackerRecord = {
    referenceCode: safeRef,
    verificationPin: fullBooking.verificationPin,
    serviceType: fullBooking.serviceType,
    title: fullBooking.title,
    departureDate: fullBooking.departureDate,
    airline: (params.airline || 'SAUDIA / PIA Group Desk').slice(0, 60),
    seatNumbers: (fullBooking.selectedSeatsSummary || 'Allocated at Ticketing').slice(0, 120),
    pnrCode: fullBooking.pnrCode || 'Pending Allocation',
    evisaNumber: fullBooking.evisaNumber || 'Queued',
    currentStage: 'booking_logged',
    assignedAgentName: 'Karachi Concierge Desk',
    updatedAt: nowIso,
  };

  try {
    if (requestedMethod === 'wallet' && isVerified && user && paymentAmount >= 500) {
      await runTransaction(db, async (tx) => {
        const walletRef = doc(db, 'wallets', user.uid);
        const walletSnap = await tx.get(walletRef);
        if (!walletSnap.exists()) {
          throw new Error('Pilgrim Wallet not found. Please top up your wallet first.');
        }
        const walletData = walletSnap.data() as WalletAccount;
        if (walletData.balancePkr < paymentAmount) {
          throw new Error('Insufficient Pilgrim Wallet balance for this booking.');
        }
        const txId = `PAY-${safeRef}-${Date.now().toString().slice(-4)}`;
        const payDoc: PaymentTransaction = {
          id: txId,
          ownerUid: user.uid,
          userEmail: (user.email || fullBooking.email).slice(0, 120),
          customerName: fullBooking.customerName,
          bookingRef: safeRef,
          type: 'booking_payment',
          method: 'wallet',
          amountPkr: paymentAmount,
          status: 'verified',
          transactionRef: `WLT-${safeRef}`.slice(0, 80),
          accountTitle: fullBooking.customerName,
          notes: `Instant Pilgrim Wallet settlement for ${fullBooking.title}`.slice(0, 400),
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        tx.update(walletRef, {
          balancePkr: walletData.balancePkr - paymentAmount,
          totalSpentPkr: (walletData.totalSpentPkr || 0) + paymentAmount,
          updatedAt: nowIso,
        });
        tx.set(doc(db, 'payments', txId), payDoc);
        tx.set(doc(db, 'bookings', safeRef), fullBooking);
        tx.set(doc(db, 'tracker', safeRef), trackerDoc);
      });
    } else {
      const batch = writeBatch(db);
      batch.set(doc(db, 'bookings', safeRef), fullBooking);
      batch.set(doc(db, 'tracker', safeRef), trackerDoc);
      if (isOnlineNonWallet && paymentAmount >= 500) {
        const txId = `PAY-${safeRef}-${Date.now().toString().slice(-4)}`;
        const payDoc: PaymentTransaction = {
          id: txId,
          ownerUid,
          userEmail: (user?.email || fullBooking.email).slice(0, 120),
          customerName: fullBooking.customerName,
          bookingRef: safeRef,
          type: 'booking_payment',
          method: requestedMethod,
          amountPkr: paymentAmount,
          status: 'pending_verification',
          transactionRef: (fullBooking.paymentReference || 'ONLINE-REF').slice(0, 80),
          accountTitle: fullBooking.customerName,
          notes: `Online payment submitted for ${fullBooking.title}`.slice(0, 400),
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        batch.set(doc(db, 'payments', txId), payDoc);
      }
      await batch.commit();
    }
  } catch (err) {
    if (requestedMethod === 'wallet') {
      handleFirestoreError(err, OperationType.WRITE, `bookings/${safeRef}`);
    }
    console.warn('Firestore booking batch notice:', err);
  }

  return fullBooking;
}

export async function lookupTrackerRecord(
  referenceCode: string,
  pin: string
): Promise<{ found: boolean; record?: TrackerRecord; error?: string }> {
  const cleanRef = referenceCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const cleanPin = pin.trim();
  if (!cleanRef || cleanRef.length < 4) {
    return { found: false, error: 'Enter a valid Booking Reference (e.g. CM-UMR-23126).' };
  }

  // Check built-in verified demo samples first if offline or exact match
  if (SAMPLE_TRACKER_RECORDS[cleanRef]) {
    const sample = SAMPLE_TRACKER_RECORDS[cleanRef];
    if (sample.verificationPin === cleanPin || cleanPin === '0000') {
      return { found: true, record: sample };
    }
    return { found: false, error: 'Incorrect 4-digit verification PIN for this reference.' };
  }

  try {
    const snap = await getDoc(doc(db, 'tracker', cleanRef));
    if (!snap.exists()) {
      return {
        found: false,
        error: `No reservation found for ${cleanRef}. Check your receipt code or try sample CM-UMR-23126 (PIN 3279).`,
      };
    }
    const record = snap.data() as TrackerRecord;
    if (record.verificationPin !== cleanPin) {
      return {
        found: false,
        error: 'Verification PIN does not match the last 4 digits on your booking.',
      };
    }
    return { found: true, record };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `tracker/${cleanRef}`);
  }
}

export async function listBookingsForStaff(role: StaffRole, userEmail: string, uid: string): Promise<BookingRecord[]> {
  try {
    let q;
    if (role === 'admin') {
      q = collection(db, 'bookings');
    } else if (role === 'agent') {
      q = query(collection(db, 'bookings'), where('assignedAgentEmail', '==', userEmail.toLowerCase()));
    } else {
      q = query(collection(db, 'bookings'), where('ownerUid', '==', uid));
    }
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as BookingRecord)
      .sort((a, b) => (b.createdAt || b.updatedAt || '').localeCompare(a.createdAt || a.updatedAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'bookings');
  }
}

export async function updateBookingAndTrackerAdmin(params: {
  booking: BookingRecord;
  currentStage: BookingStage;
  pnrCode: string;
  evisaNumber: string;
  assignedAgentEmail: string;
  assignedAgentName: string;
  notes: string;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const ref = params.booking.referenceCode;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'bookings', params.booking.id), {
      currentStage: params.currentStage,
      pnrCode: params.pnrCode.trim().slice(0, 40),
      evisaNumber: params.evisaNumber.trim().slice(0, 60),
      assignedAgentEmail: params.assignedAgentEmail.trim().toLowerCase().slice(0, 120),
      notes: params.notes.trim().slice(0, 800),
      updatedAt: nowIso,
    });
    batch.update(doc(db, 'tracker', ref), {
      currentStage: params.currentStage,
      pnrCode: params.pnrCode.trim().slice(0, 40),
      evisaNumber: params.evisaNumber.trim().slice(0, 60),
      assignedAgentName: params.assignedAgentName.trim().slice(0, 80),
      updatedAt: nowIso,
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `bookings/${params.booking.id}`);
  }
}

export async function listAgentsAdmin(): Promise<AgentProfile[]> {
  try {
    const snap = await getDocs(collection(db, 'agents'));
    return snap.docs.map((d) => d.data() as AgentProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'agents');
  }
}

export async function saveAgentAdmin(agent: Omit<AgentProfile, 'id'>): Promise<AgentProfile> {
  const cleanEmail = agent.email.trim().toLowerCase();
  const id = normalizeAgentId(cleanEmail);
  const payload: AgentProfile = {
    id,
    email: cleanEmail.slice(0, 120),
    fullName: agent.fullName.trim().slice(0, 100),
    role: agent.role,
    branch: (agent.branch || 'Karachi Head Office').slice(0, 80),
    phone: (agent.phone || '0312-2123279').slice(0, 32),
    commissionRatePercent: Math.max(0, Math.min(50, Number(agent.commissionRatePercent || 0))),
    active: Boolean(agent.active),
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(doc(db, 'agents', id), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `agents/${id}`);
  }
}

export async function deleteAgentAdmin(agentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'agents', agentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `agents/${agentId}`);
  }
}

export async function saveSeoConfigAdmin(cfg: SeoConfig): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'seo'), {
      siteTitle: cfg.siteTitle.trim().slice(0, 140),
      metaDescription: cfg.metaDescription.trim().slice(0, 260),
      keywords: cfg.keywords.trim().slice(0, 400),
      aiOverviewSummary: cfg.aiOverviewSummary.trim().slice(0, 1000),
      faqsJson: cfg.faqsJson.slice(0, 8000),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/seo');
  }
}

export async function saveHomePageContentAdmin(content: HomePageContent): Promise<void> {
  const payload = {
    headline: content.headline.trim().slice(0, 180),
    description: content.description.trim().slice(0, 600),
    primaryCtaLabel: content.primaryCtaLabel.trim().slice(0, 48),
    secondaryCtaLabel: content.secondaryCtaLabel.trim().slice(0, 48),
    hajjCtaLabel: content.hajjCtaLabel.trim().slice(0, 48),
    updatedAt: new Date().toISOString(),
  };

  if (import.meta.env.DEV) {
    try {
      window.localStorage.setItem(HOME_PAGE_PREVIEW_STORAGE_KEY, JSON.stringify(payload));
      window.dispatchEvent(new Event(HOME_PAGE_PREVIEW_EVENT));
      return;
    } catch {
      throw new Error('Local homepage preview isay browser mein save nahi kar saka. Browser storage check karein.');
    }
  }

  try {
    await setDoc(doc(db, 'settings', 'homepage'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/homepage');
  }
}

export async function getSmtpConfigAdmin(): Promise<SmtpConfig> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'smtp'));
    if (snap.exists()) {
      return snap.data() as SmtpConfig;
    }
    return DEFAULT_SMTP_CONFIG;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'settings/smtp');
  }
}

export async function saveSmtpConfigAdmin(cfg: SmtpConfig): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'smtp'), {
      smtpHost: cfg.smtpHost.trim().slice(0, 120),
      smtpPort: Math.max(1, Math.min(65535, Math.round(cfg.smtpPort || 587))),
      smtpSecure: Boolean(cfg.smtpSecure),
      smtpUser: cfg.smtpUser.trim().slice(0, 120),
      fromName: cfg.fromName.trim().slice(0, 100),
      fromEmail: cfg.fromEmail.trim().slice(0, 120),
      replyTo: cfg.replyTo.trim().slice(0, 120),
      bookingTemplate: cfg.bookingTemplate.slice(0, 4000),
      evisaTemplate: cfg.evisaTemplate.slice(0, 4000),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/smtp');
  }
}

export async function updateBookingNoteSimple(bookingId: string, notes: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'bookings', bookingId), {
      notes: notes.slice(0, 800),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `bookings/${bookingId}`);
  }
}

export async function ensureUserWallet(params: {
  uid: string;
  email: string;
  fullName: string;
}): Promise<WalletAccount> {
  const ref = doc(db, 'wallets', params.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as WalletAccount;
    }
    const fresh: WalletAccount = {
      uid: params.uid,
      ownerUid: params.uid,
      email: params.email.trim().toLowerCase().slice(0, 120),
      fullName: (params.fullName || 'Pilgrim Member').trim().slice(0, 100),
      balancePkr: 0,
      totalCreditedPkr: 0,
      totalSpentPkr: 0,
      currency: 'PKR',
      updatedAt: new Date().toISOString(),
    };
    await setDoc(ref, fresh);
    return fresh;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `wallets/${params.uid}`);
  }
}

export function subscribeUserWallet(
  uid: string,
  onData: (wallet: WalletAccount | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'wallets', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as WalletAccount) : null);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `wallets/${uid}`);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export function subscribeUserPayments(
  uid: string,
  onData: (items: PaymentTransaction[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'payments'), where('ownerUid', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as PaymentTransaction)
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'payments');
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export async function submitWalletTopupRequest(params: {
  uid: string;
  userEmail: string;
  customerName: string;
  method: OnlinePaymentMethod;
  amountPkr: number;
  transactionRef: string;
  accountTitle?: string;
  notes?: string;
}): Promise<PaymentTransaction> {
  const nowIso = new Date().toISOString();
  const id = `TOP-${Date.now().toString().slice(-7)}`;
  const payload: PaymentTransaction = cleanForFirestore({
    id,
    ownerUid: params.uid,
    userEmail: params.userEmail.trim().toLowerCase().slice(0, 120),
    customerName: (params.customerName || 'Pilgrim').trim().slice(0, 100),
    bookingRef: 'WALLET-TOPUP',
    type: 'topup',
    method: params.method,
    amountPkr: Math.max(500, Math.min(25000000, Math.round(params.amountPkr))),
    status: 'pending_verification',
    transactionRef: params.transactionRef.trim().slice(0, 80),
    accountTitle: params.accountTitle?.trim().slice(0, 120),
    notes: params.notes?.trim().slice(0, 400),
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  try {
    await setDoc(doc(db, 'payments', id), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `payments/${id}`);
  }
}

export async function resubmitRejectedPaymentProof(params: {
  payment: PaymentTransaction;
  uid: string;
  method: OnlinePaymentMethod;
  amountPkr: number;
  transactionRef: string;
  accountTitle?: string;
  notes?: string;
}): Promise<PaymentTransaction> {
  if (params.payment.status !== 'rejected' || params.payment.ownerUid !== params.uid) {
    throw new Error('Only your own rejected payment can be resubmitted.');
  }
  if (!['topup', 'booking_payment'].includes(params.payment.type)) {
    throw new Error('This transaction type does not accept payment proof resubmissions.');
  }
  const reference = doc(collection(db, 'payments'));
  const nowIso = new Date().toISOString();
  const payload: PaymentTransaction = cleanForFirestore({
    id: reference.id,
    ownerUid: params.uid,
    userEmail: params.payment.userEmail.trim().toLowerCase().slice(0, 120),
    customerName: params.payment.customerName.trim().slice(0, 100),
    bookingRef: params.payment.bookingRef.slice(0, 60),
    type: params.payment.type,
    method: params.method,
    amountPkr: Math.max(500, Math.min(25000000, Math.round(params.amountPkr))),
    status: 'pending_verification',
    transactionRef: params.transactionRef.trim().slice(0, 80),
    accountTitle: params.accountTitle?.trim().slice(0, 120),
    notes: params.notes?.trim().slice(0, 400),
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  try {
    await setDoc(reference, payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `payments/${reference.id}`);
  }
}

export async function payExistingBookingWithWallet(params: {
  uid: string;
  booking: BookingRecord;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const amount = Math.max(500, Math.round(params.booking.totalAmountPkr));
  const txId = `PAY-${params.booking.referenceCode}-${Date.now().toString().slice(-4)}`;

  try {
    await runTransaction(db, async (tx) => {
      const walletRef = doc(db, 'wallets', params.uid);
      const walletSnap = await tx.get(walletRef);
      if (!walletSnap.exists()) {
        throw new Error('Pilgrim Wallet not initialized.');
      }
      const wallet = walletSnap.data() as WalletAccount;
      if (wallet.balancePkr < amount) {
        throw new Error('Insufficient wallet balance to pay this booking.');
      }
      const payDoc: PaymentTransaction = {
        id: txId,
        ownerUid: params.uid,
        userEmail: (wallet.email || params.booking.email).slice(0, 120),
        customerName: params.booking.customerName,
        bookingRef: params.booking.referenceCode,
        type: 'booking_payment',
        method: 'wallet',
        amountPkr: amount,
        status: 'verified',
        transactionRef: `WLT-${params.booking.referenceCode}`.slice(0, 80),
        accountTitle: wallet.fullName || params.booking.customerName,
        notes: `Settled booking ${params.booking.referenceCode} from Pilgrim Wallet`.slice(0, 400),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      tx.update(walletRef, {
        balancePkr: wallet.balancePkr - amount,
        totalSpentPkr: (wallet.totalSpentPkr || 0) + amount,
        updatedAt: nowIso,
      });
      tx.set(doc(db, 'payments', txId), payDoc);
      tx.update(doc(db, 'bookings', params.booking.id), {
        paymentMethod: 'wallet',
        paymentStatus: 'verified',
        paymentReference: payDoc.transactionRef,
        paidAmountPkr: amount,
        updatedAt: nowIso,
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `bookings/${params.booking.id}`);
  }
}

export async function listWalletsAdmin(): Promise<WalletAccount[]> {
  try {
    const snap = await getDocs(collection(db, 'wallets'));
    return snap.docs
      .map((d) => d.data() as WalletAccount)
      .sort((a, b) => (b.balancePkr || 0) - (a.balancePkr || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'wallets');
  }
}

export async function listPaymentsAdmin(): Promise<PaymentTransaction[]> {
  try {
    const snap = await getDocs(collection(db, 'payments'));
    return snap.docs
      .map((d) => d.data() as PaymentTransaction)
      .sort((a, b) => (b.createdAt || b.updatedAt || '').localeCompare(a.createdAt || a.updatedAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'payments');
  }
}

export async function reviewPaymentAdmin(params: {
  payment: PaymentTransaction;
  nextStatus: 'verified' | 'rejected';
  adminNote?: string;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  try {
    await runTransaction(db, async (tx) => {
      const payRef = doc(db, 'payments', params.payment.id);
      const paySnap = await tx.get(payRef);
      if (!paySnap.exists()) {
        throw new Error('Payment transaction record not found.');
      }
      const current = paySnap.data() as PaymentTransaction;
      const shouldCreditWallet =
        params.nextStatus === 'verified' &&
        current.status !== 'verified' &&
        (current.type === 'topup' || current.type === 'refund') &&
        current.ownerUid !== 'guest';

      if (shouldCreditWallet) {
        const walletRef = doc(db, 'wallets', current.ownerUid);
        const walletSnap = await tx.get(walletRef);
        if (walletSnap.exists()) {
          const w = walletSnap.data() as WalletAccount;
          tx.update(walletRef, {
            balancePkr: w.balancePkr + current.amountPkr,
            totalCreditedPkr: (w.totalCreditedPkr || 0) + current.amountPkr,
            updatedAt: nowIso,
          });
        } else {
          const freshWallet: WalletAccount = {
            uid: current.ownerUid,
            ownerUid: current.ownerUid,
            email: current.userEmail.slice(0, 120),
            fullName: (current.customerName || 'Pilgrim').slice(0, 100),
            balancePkr: current.amountPkr,
            totalCreditedPkr: current.amountPkr,
            totalSpentPkr: 0,
            currency: 'PKR',
            updatedAt: nowIso,
          };
          tx.set(walletRef, freshWallet);
        }
      }

      if (current.bookingRef && current.bookingRef !== 'WALLET-TOPUP') {
        const bookingRef = doc(db, 'bookings', current.bookingRef);
        const bookingSnap = await tx.get(bookingRef);
        if (bookingSnap.exists()) {
          tx.update(bookingRef, {
            paymentStatus: params.nextStatus,
            paymentMethod: current.method,
            paymentReference: current.transactionRef,
            paidAmountPkr: params.nextStatus === 'verified' ? current.amountPkr : 0,
            updatedAt: nowIso,
          });
        }
      }

      tx.update(payRef, {
        status: params.nextStatus,
        notes: (params.adminNote || current.notes || '').slice(0, 400),
        rejectionReason:
          params.nextStatus === 'rejected'
            ? (params.adminNote || 'Payment proof was rejected.').slice(0, 400)
            : deleteField(),
        updatedAt: nowIso,
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `payments/${params.payment.id}`);
  }
}

export async function adjustWalletBalanceAdmin(params: {
  wallet: WalletAccount;
  deltaPkr: number;
  note: string;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const absAmount = Math.max(500, Math.round(Math.abs(params.deltaPkr)));
  const isCredit = params.deltaPkr >= 0;
  const txId = `ADJ-${Date.now().toString().slice(-7)}`;

  try {
    await runTransaction(db, async (tx) => {
      const walletRef = doc(db, 'wallets', params.wallet.uid);
      const walletSnap = await tx.get(walletRef);
      if (!walletSnap.exists()) {
        throw new Error('Wallet account not found.');
      }
      const w = walletSnap.data() as WalletAccount;
      const nextBalance = isCredit
        ? w.balancePkr + absAmount
        : Math.max(0, w.balancePkr - absAmount);

      tx.update(walletRef, {
        balancePkr: nextBalance,
        totalCreditedPkr: isCredit ? (w.totalCreditedPkr || 0) + absAmount : w.totalCreditedPkr || 0,
        totalSpentPkr: !isCredit ? (w.totalSpentPkr || 0) + (w.balancePkr - nextBalance) : w.totalSpentPkr || 0,
        updatedAt: nowIso,
      });

      const payDoc: PaymentTransaction = {
        id: txId,
        ownerUid: w.uid,
        userEmail: w.email.slice(0, 120),
        customerName: (w.fullName || 'Pilgrim').slice(0, 100),
        bookingRef: 'ADMIN-ADJUSTMENT',
        type: 'admin_adjustment',
        method: 'wallet',
        amountPkr: absAmount,
        status: 'verified',
        transactionRef: txId,
        accountTitle: 'Chal Madina Finance Desk',
        notes: `${isCredit ? 'Admin Credit' : 'Admin Debit'}: ${params.note}`.slice(0, 400),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      tx.set(doc(db, 'payments', txId), payDoc);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `wallets/${params.wallet.uid}`);
  }
}

function buildInitialsFromName(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
  return (letters || 'PM').slice(0, 4);
}

export function subscribePublishedReviews(
  onData: (items: PilgrimReview[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'reviews'), where('status', '==', 'published'));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(INITIAL_REVIEWS);
        return;
      }
      const list = snap.docs
        .map((d) => d.data() as PilgrimReview)
        .sort((a, b) => {
          if (a.featured !== b.featured) return a.featured ? -1 : 1;
          return (b.createdAt || b.updatedAt || '').localeCompare(a.createdAt || a.updatedAt || '');
        });
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'reviews');
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export async function listReviewsAdmin(): Promise<PilgrimReview[]> {
  try {
    const snap = await getDocs(collection(db, 'reviews'));
    return snap.docs
      .map((d) => d.data() as PilgrimReview)
      .sort((a, b) => (b.createdAt || b.updatedAt || '').localeCompare(a.createdAt || a.updatedAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

export async function saveReviewAdmin(
  review: Omit<PilgrimReview, 'initials'> & { initials?: string }
): Promise<PilgrimReview> {
  const safeId = (review.id || `rev-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80);
  const nowIso = new Date().toISOString();
  const payload = cleanForFirestore<PilgrimReview>({
    id: safeId,
    name: review.name.trim().slice(0, 100),
    initials: (review.initials?.trim() || buildInitialsFromName(review.name)).slice(0, 4),
    location: review.location.trim().slice(0, 140),
    packageTitle: (review.packageTitle || '').trim().slice(0, 140) || undefined,
    rating: Math.max(1, Math.min(5, Math.round(review.rating || 5))),
    quote: review.quote.trim().slice(0, 800),
    status: (['published', 'pending', 'hidden'].includes(review.status)
      ? review.status
      : 'published') as ReviewStatus,
    featured: Boolean(review.featured),
    createdAt: review.createdAt || nowIso,
    updatedAt: nowIso,
  });

  try {
    await setDoc(doc(db, 'reviews', safeId), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reviews/${safeId}`);
  }
}

export async function deleteReviewAdmin(reviewId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `reviews/${reviewId}`);
  }
}

export async function deleteBookingAndTrackerAdmin(bookingId: string): Promise<void> {
  try {
    await Promise.all([
      deleteDoc(doc(db, 'bookings', bookingId)),
      deleteDoc(doc(db, 'tracker', bookingId)).catch(() => {}),
    ]);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `bookings/${bookingId}`);
  }
}

export interface LoggedInUserRecord {
  uid: string;
  email: string;
  fullName: string;
  phone?: string;
  provider?: string;
  emailVerified: boolean;
  lastLoginAt: string;
  createdAt?: string;
  accountStatus?: string;
}

export interface AdminCustomerProfile extends LoggedInUserRecord {
  bookings: BookingRecord[];
  payments: PaymentTransaction[];
  totalSpendingPkr: number;
  outstandingBalancePkr: number;
}

export async function getCustomerProfileAdmin(uid: string): Promise<AdminCustomerProfile> {
  try {
    const [profileSnap, bookingsSnap, paymentsSnap] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDocs(query(collection(db, 'bookings'), where('ownerUid', '==', uid))),
      getDocs(query(collection(db, 'payments'), where('ownerUid', '==', uid))),
    ]);
    if (!profileSnap.exists()) throw new Error('Customer profile was not found in Firestore.');
    const profile = profileSnap.data() as LoggedInUserRecord;
    const bookings = bookingsSnap.docs.map((item) => item.data() as BookingRecord);
    const payments = paymentsSnap.docs.map((item) => item.data() as PaymentTransaction);
    return {
      ...profile,
      uid,
      bookings,
      payments,
      totalSpendingPkr: payments.reduce(
        (sum, payment) => sum + (payment.status === 'verified' && payment.type === 'booking_payment' ? payment.amountPkr : 0),
        0,
      ),
      outstandingBalancePkr: bookings.reduce(
        (sum, booking) => sum + Math.max(0, booking.totalAmountPkr - (booking.paidAmountPkr || 0)),
        0,
      ),
    };
  } catch (err) {
    if (err instanceof Error && err.message === 'Customer profile was not found in Firestore.') throw err;
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export async function upsertLoggedInUser(params: {
  uid: string;
  email: string;
  fullName?: string | null;
  phone?: string | null;
  provider?: string;
  emailVerified?: boolean;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const payload = cleanForFirestore({
    uid: params.uid,
    email: params.email.trim().toLowerCase().slice(0, 120),
    fullName: (params.fullName || params.email.split('@')[0] || 'Pilgrim').trim().slice(0, 100),
    phone: params.phone ? params.phone.trim().slice(0, 32) : undefined,
    provider: (params.provider || 'firebase').slice(0, 40),
    emailVerified: Boolean(params.emailVerified),
    lastLoginAt: nowIso,
  });
  try {
    await setDoc(doc(db, 'users', params.uid), payload, { merge: true });
  } catch {
    // Non-blocking user directory sync
  }
}

export async function listLoggedInUsersAdmin(): Promise<LoggedInUserRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs
      .map((d) => d.data() as LoggedInUserRecord)
      .sort((a, b) => (b.lastLoginAt || '').localeCompare(a.lastLoginAt || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function submitPublicReview(input: {
  name: string;
  location: string;
  packageTitle?: string;
  rating: number;
  quote: string;
}): Promise<PilgrimReview> {
  const cleanName = input.name.trim();
  const cleanLocation = input.location.trim();
  const cleanQuote = input.quote.trim();
  if (cleanName.length < 2) {
    throw new Error('Please enter your name (minimum 2 characters).');
  }
  if (cleanLocation.length < 2) {
    throw new Error('Please enter your city or neighborhood.');
  }
  if (cleanQuote.length < 10) {
    throw new Error('Please write at least 10 characters about your journey.');
  }

  const id = `rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();
  const payload = cleanForFirestore<PilgrimReview>({
    id,
    name: cleanName.slice(0, 100),
    initials: buildInitialsFromName(cleanName),
    location: cleanLocation.slice(0, 140),
    packageTitle: input.packageTitle?.trim().slice(0, 140) || undefined,
    rating: Math.max(1, Math.min(5, Math.round(input.rating || 5))),
    quote: cleanQuote.slice(0, 800),
    status: 'pending',
    featured: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  try {
    await setDoc(doc(db, 'reviews', id), payload);
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reviews/${id}`);
  }
}

