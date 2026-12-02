import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import {
  HAJJ_DOSSIER_SECTIONS,
  OFFICE_INFO,
  type FlightSchedule,
  type PaymentMethod,
  type RoomSharing,
  type UmrahPackage,
} from '../data/pilgrimageData';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import { createBookingAndTracker, lookupTrackerRecord } from '../services/firestoreService';
import type { TrackerRecord } from '../data/pilgrimageData';
import {
  buildPilgrimUser,
  mapFirebaseAuthError,
  startGoogleSignIn,
  verifyAdminAccessKey,
  type StaffUnlockPayload,
} from '../utils/authHelper';
import {
  buildQuotationReceiptData,
  calculatePackageTotal,
  calculateSeatSurcharge,
  extractVerificationPin,
  formatPaymentMethodLabel,
  formatPkr,
  generateBookingReference,
  validateInquiryForm,
  validatePaymentSubmission,
  validatePilgrimAuthForm,
} from '../utils/pilgrimageLogic';
import { OnlinePaymentSelector } from './OnlinePaymentSelector';
import { SafeImage } from './SafeImage';
import { SeatMapSelector } from './SeatMapSelector';
import { ReceiptPrinter } from './ui/receipt-printer';

export interface SavedInquiryRecord {
  id: string;
  type: string;
  title: string;
  customerName: string;
  phone: string;
  date: string;
  travelers: number;
}

export interface PilgrimUser {
  fullName: string;
  email: string;
  phone: string;
  preferredHub?: string;
  memberTier: string;
}

interface PackageDetailModalProps {
  pkg: UmrahPackage | null;
  initialTravelers: number;
  onClose: () => void;
  onSaveInquiry: (record: SavedInquiryRecord) => void;
}

export function PackageDetailModal({
  pkg,
  initialTravelers,
  onClose,
  onSaveInquiry,
}: PackageDetailModalProps) {
  const [sharing, setSharing] = useState<RoomSharing>(
    pkg?.defaultSharingLabel?.toLowerCase().includes('5-bed') ||
      pkg?.defaultSharingLabel?.toLowerCase().includes('sharing /')
      ? 'sharing'
      : pkg?.defaultSharingLabel === 'Twin sharing'
        ? 'twin'
        : pkg?.defaultSharingLabel === 'Triple sharing'
          ? 'triple'
          : 'quad'
  );
  const [travelers, setTravelers] = useState(initialTravelers);
  const [departureDate, setDepartureDate] = useState(pkg?.nextDepartureDates[0] || '2026-12-23');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('office_cash');
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [bookingRef, setBookingRef] = useState<string | null>(null);
  const [bookingPin, setBookingPin] = useState<string>('3279');
  const [receiptTorn, setReceiptTorn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const prefersReduced = useReducedMotion();

  if (!pkg) return null;

  const totals = calculatePackageTotal(pkg, travelers, sharing);

  const handleReserve = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateInquiryForm({
      fullName,
      phone,
      email,
      category: pkg.title,
      departureHub: pkg.departureHubs[0] || 'KHI',
      departureDate,
      travelers: totals.travelersCount,
    });

    const payCheck = validatePaymentSubmission({
      method: paymentMethod,
      amountPkr: totals.totalPkr,
      transactionRef: paymentRef,
    });

    if (!check.valid || !payCheck.valid) {
      setErrors(check.errors as Record<string, string>);
      setPaymentError(payCheck.valid ? null : payCheck.error || 'Check payment selection.');
      return;
    }

    setErrors({});
    setPaymentError(null);
    setSubmitting(true);
    const ref = generateBookingReference('UMR');
    const pin = extractVerificationPin(phone);

    try {
      await createBookingAndTracker({
        booking: {
          id: ref,
          referenceCode: ref,
          verificationPin: pin,
          serviceType: 'umrah-package',
          title: `${pkg.title} (${sharing.toUpperCase()})`,
          customerName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          departureDate,
          travelers: totals.travelersCount,
          totalAmountPkr: totals.totalPkr,
          selectedSeatsSummary: 'Group Block Seat Allocation',
          pnrCode: 'Pending Group Ticketing',
          evisaNumber: 'Queued for Tasheer / Nusuk',
          paymentMethod,
          paymentReference: paymentRef.trim() || undefined,
          paidAmountPkr: paymentMethod === 'office_cash' ? 0 : totals.totalPkr,
          notes: `${pkg.makkahHotel} + ${pkg.madinahHotel} | Payment: ${formatPaymentMethodLabel(paymentMethod)}`,
        },
        airline: pkg.flightLine,
      });

      void fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toEmail: email.trim(),
          subject: `Chal Madina Umrah Seat Hold ${ref}`,
          messageText: `Assalamu Alaikum ${fullName.trim()},\n\nYour Umrah reservation request ${ref} is confirmed in our queue.\nPackage: ${pkg.title}\nRoom Tier: ${sharing.toUpperCase()} (${totals.travelersCount} Pax)\nPayment Method: ${formatPaymentMethodLabel(paymentMethod)}${paymentRef.trim() ? ` (Ref: ${paymentRef.trim()})` : ''}\nTotal Estimate: ${formatPkr(totals.totalPkr)}\nTracker PIN: ${pin}\n\nTrack live status anytime at Chal Madina Tracker.`,
        }),
      }).catch(() => {});

      onSaveInquiry({
        id: ref,
        type: `Umrah (${sharing === 'sharing' ? '5-BED' : sharing.toUpperCase()})`,
        title: pkg.title,
        customerName: fullName.trim(),
        phone: phone.trim(),
        date: departureDate,
        travelers: totals.travelersCount,
      });
      setBookingPin(pin);
      setBookingRef(ref);
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Unable to process reservation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-primary-container/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pkg-modal-title"
    >
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="bg-surface-container-lowest rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-surface-container-high"
      >
        <div className="relative h-56 w-full">
          <SafeImage src={pkg.imageUrl} alt={pkg.imageAlt} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-primary-container via-primary-container/40 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close package details"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-surface-container-lowest text-on-surface flex items-center justify-center shadow-lg hover:bg-surface-container cursor-pointer"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
          <div className="absolute bottom-4 left-6 right-6 text-on-primary">
            <span className="font-label-sm text-tertiary-fixed uppercase tracking-wider">
              {pkg.badgeText} · {pkg.durationLabel} · {pkg.haramProximityLabel}
            </span>
            <h2 id="pkg-modal-title" className="font-headline-md font-bold mt-1">
              {pkg.title}
            </h2>
          </div>
        </div>

        <div className="p-space-lg lg:p-space-xl grid grid-cols-1 lg:grid-cols-12 gap-space-xl">
          <div className="lg:col-span-7 flex flex-col gap-space-md">
            <div>
              <h3 className="font-title-lg text-on-surface font-bold mb-2">Package Inclusions</h3>
              <ul className="flex flex-col gap-2">
                {pkg.inclusions.map((inc) => (
                  <li key={inc} className="flex items-start gap-2 text-sm text-on-surface-variant">
                    <span className="material-symbols-outlined text-secondary text-[18px] shrink-0 mt-0.5">
                      check_circle
                    </span>
                    <span>{inc}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="font-title-lg text-on-surface font-bold mb-2">
                Day-by-Day Sacred Itinerary
              </h3>
              <div className="flex flex-col gap-3">
                {pkg.itinerary.map((step) => (
                  <div
                    key={step.day}
                    className="p-3 rounded-xl bg-surface-container-low border border-surface-container"
                  >
                    <div className="font-label-sm text-secondary">{step.day}</div>
                    <div className="font-title-lg text-on-surface text-base font-bold">
                      {step.title}
                    </div>
                    <p className="text-sm text-on-surface-variant mt-0.5">{step.details}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-surface-container-low rounded-2xl p-space-lg flex flex-col gap-space-md h-fit">
            <h3 className="font-title-lg text-on-surface font-bold">
              Investment Calculator &amp; Hold
            </h3>

            <div>
              <span className="font-label-sm text-on-surface-variant block mb-1.5">
                Room Occupancy Tier
              </span>
              <div className="grid grid-cols-4 gap-1 p-1 bg-surface-container-lowest rounded-lg">
                {(['sharing', 'quad', 'triple', 'twin'] as RoomSharing[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSharing(opt)}
                    className={`py-2 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      sharing === opt
                        ? 'bg-secondary text-on-secondary'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {opt === 'sharing' ? '5-Bed' : opt === 'twin' ? 'Double' : opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="modal-travelers" className="font-label-sm text-on-surface-variant">
                  Pilgrims
                </label>
                <input
                  id="modal-travelers"
                  type="number"
                  min={1}
                  max={25}
                  value={travelers}
                  onChange={(e) => setTravelers(Number(e.target.value) || 1)}
                  className="w-full mt-1 bg-surface-container-lowest px-3 py-2 rounded-lg text-on-surface tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="modal-date" className="font-label-sm text-on-surface-variant">
                  Departure
                </label>
                <select
                  id="modal-date"
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="w-full mt-1 bg-surface-container-lowest px-3 py-2 rounded-lg text-on-surface tabular-nums"
                >
                  {pkg.nextDepartureDates.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-surface-container-lowest border border-surface-container-high flex items-center justify-between">
              <div>
                <span className="text-xs text-on-surface-variant block">
                  Estimated Total ({totals.travelersCount} pilgrim
                  {totals.travelersCount > 1 ? 's' : ''})
                </span>
                <span
                  data-testid="modal-total-pkr"
                  className="font-headline-sm text-secondary font-extrabold tabular-nums"
                >
                  {formatPkr(totals.totalPkr)}
                </span>
              </div>
              <span className="text-xs text-on-surface-variant tabular-nums">
                {formatPkr(totals.perPersonPkr)} / person
              </span>
            </div>

            {bookingRef ? (
              receiptTorn ? (
                <div
                  role="status"
                  className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col gap-2 text-sm"
                >
                  <div className="flex items-center gap-2 font-extrabold text-secondary text-base">
                    <span className="material-symbols-outlined text-[20px]">check_circle</span>
                    <span>Your Request Status: Booking Logged</span>
                  </div>
                  <p className="text-slate-700 text-xs leading-relaxed">
                    Reference <strong className="tabular-nums">{bookingRef}</strong> (PIN{' '}
                    <strong className="tabular-nums">{bookingPin}</strong>) is now logged in our
                    system. You will receive updates when our team verifies your payment or updates
                    your PNR / Visa stage.
                  </p>
                </div>
              ) : (
                <div role="status" className="flex flex-col gap-3">
                  <div className="p-3.5 rounded-xl bg-secondary text-on-secondary flex flex-col gap-1">
                    <div className="font-title-lg font-bold">Reservation Inquiry Logged</div>
                    <p className="text-xs">
                      Reference <strong className="tabular-nums">{bookingRef}</strong> · PIN{' '}
                      <strong className="tabular-nums">{bookingPin}</strong> saved for live PNR &amp;
                      eVisa tracking. Tear off your thermal confirmation slip below:
                    </p>
                  </div>
                  {(() => {
                    const receipt = buildQuotationReceiptData(pkg, totals.travelersCount, sharing, {
                      customerName: fullName.trim() || 'Pilgrim Guest',
                      referenceCode: bookingRef,
                      departureDate,
                    });
                    return (
                      <ReceiptPrinter
                        compact
                        title={receipt.title}
                        subtitle={receipt.subtitle}
                        referenceCode={receipt.referenceCode}
                        customerName={receipt.customerName}
                        items={[
                          ...receipt.items,
                          { label: 'Payment Mode', value: formatPaymentMethodLabel(paymentMethod) },
                        ]}
                        totalLabel={receipt.totalLabel}
                        totalAmount={receipt.totalAmount}
                        footerNote={receipt.footerNote}
                        printTriggerKey={bookingRef}
                        onTearOff={() => setReceiptTorn(true)}
                      />
                    );
                  })()}
                </div>
              )
            ) : (
              <form onSubmit={handleReserve} className="flex flex-col gap-2.5" noValidate>
                <div>
                  <label htmlFor="modal-name" className="sr-only">
                    Full Name
                  </label>
                  <input
                    id="modal-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your Full Name"
                    className="w-full bg-surface-container-lowest px-3 py-2.5 rounded-lg text-sm text-on-surface"
                  />
                  {errors.fullName && (
                    <span className="text-xs text-error block mt-0.5">{errors.fullName}</span>
                  )}
                </div>
                <div>
                  <label htmlFor="modal-phone" className="sr-only">
                    WhatsApp or Phone Number
                  </label>
                  <input
                    id="modal-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone / WhatsApp (+92 300 ...)"
                    className="w-full bg-surface-container-lowest px-3 py-2.5 rounded-lg text-sm text-on-surface"
                  />
                  {errors.phone && (
                    <span className="text-xs text-error block mt-0.5">{errors.phone}</span>
                  )}
                </div>
                <div>
                  <label htmlFor="modal-email" className="sr-only">
                    Email Address
                  </label>
                  <input
                    id="modal-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Address"
                    className="w-full bg-surface-container-lowest px-3 py-2.5 rounded-lg text-sm text-on-surface"
                  />
                  {errors.email && (
                    <span className="text-xs text-error block mt-0.5">{errors.email}</span>
                  )}
                </div>
                <OnlinePaymentSelector
                  totalAmountPkr={totals.totalPkr}
                  method={paymentMethod}
                  transactionRef={paymentRef}
                  onChangeMethod={(m) => {
                    setPaymentMethod(m);
                    setPaymentError(null);
                  }}
                  onChangeTransactionRef={(r) => {
                    setPaymentRef(r);
                    setPaymentError(null);
                  }}
                  error={paymentError || undefined}
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-shimmer w-full py-3 rounded-lg bg-secondary hover:bg-on-secondary-fixed-variant text-on-secondary font-label-lg cursor-pointer mt-1 disabled:opacity-70"
                >
                  {submitting ? 'Processing Reservation...' : 'Request Seat Reservation'}
                </button>
              </form>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

interface HajjDossierModalProps {
  open: boolean;
  onClose: () => void;
  onGoToHajj: () => void;
}

export function HajjDossierModal({ open, onClose, onGoToHajj }: HajjDossierModalProps) {
  const prefersReduced = useReducedMotion();
  if (!open) return null;

  const handleDownloadTextDossier = () => {
    const content = [
      'CHAL MADINA TRAVEL & TOURS PVT. LTD. — HAJJ 1447 AH / 2026 DOSSIER',
      `Accreditation: Ministry of Religious Affairs · ${OFFICE_INFO.licenseNumber}`,
      `Karachi Office: ${OFFICE_INFO.address}`,
      '',
      ...HAJJ_DOSSIER_SECTIONS.map((s) => `${s.chapter}\n${s.summary}\n`),
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Chal-Madina-Hajj-2026-Dossier.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-primary-container/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dossier-title"
    >
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-space-xl shadow-2xl border border-surface-container-high flex flex-col gap-space-md"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="font-label-sm text-secondary uppercase tracking-wider">
              Official Briefing Document
            </span>
            <h2 id="dossier-title" className="font-headline-md text-on-surface font-bold">
              Hajj 1447 AH / 2026 Dossier
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Hajj dossier"
            className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="flex flex-col gap-space-sm">
          {HAJJ_DOSSIER_SECTIONS.map((sec) => (
            <div
              key={sec.chapter}
              className="p-space-md rounded-xl bg-surface-container-low border border-surface-container"
            >
              <h3 className="font-title-lg text-on-surface font-bold">{sec.chapter}</h3>
              <p className="font-body-md text-on-surface-variant mt-1">{sec.summary}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-space-sm pt-2">
          <button
            type="button"
            onClick={handleDownloadTextDossier}
            className="btn-shimmer px-5 py-2.5 rounded-lg bg-secondary text-on-secondary font-label-lg flex items-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            <span>Save Dossier Copy</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoToHajj();
            }}
            className="px-5 py-2.5 rounded-lg bg-surface-container-high text-on-surface font-label-lg cursor-pointer"
          >
            Proceed to Hajj 2026 Schemes
          </button>
        </div>
      </motion.div>
    </div>
  );
}

interface FlightQuoteModalProps {
  flight: FlightSchedule | null;
  initialSelectedSeats?: string[];
  initialTripMode?: 'one-way' | 'round-trip' | 'multi-city';
  onClose: () => void;
  onSaveInquiry: (record: SavedInquiryRecord) => void;
}

export function FlightQuoteModal({
  flight,
  initialSelectedSeats = [],
  initialTripMode = 'round-trip',
  onClose,
  onSaveInquiry,
}: FlightQuoteModalProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [departureDate, setDepartureDate] = useState(flight?.departureDate || '2026-12-23');
  const [tripMode, setTripMode] = useState<'one-way' | 'round-trip' | 'multi-city'>(initialTripMode);
  const [travelers, setTravelers] = useState(Math.max(2, initialSelectedSeats.length || 2));
  const [selectedSeats, setSelectedSeats] = useState<string[]>(initialSelectedSeats);
  const [showSeatPicker, setShowSeatPicker] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('office_cash');
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [refId, setRefId] = useState<string | null>(null);
  const [trackerPin, setTrackerPin] = useState<string>('3279');
  const [receiptTorn, setReceiptTorn] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!flight) return null;

  const unitFare =
    tripMode === 'one-way'
      ? flight.oneWayFarePkr ?? Math.round(flight.startingFarePkr * 0.56)
      : flight.startingFarePkr;
  const seatSurcharge = calculateSeatSurcharge(selectedSeats);
  const totalPkr = unitFare * travelers + seatSurcharge;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateInquiryForm({
      fullName,
      phone,
      email,
      category: `${flight.airline} ${flight.flightNo}`,
      departureHub: flight.fromCode,
      departureDate,
      travelers,
    });
    const payCheck = validatePaymentSubmission({
      method: paymentMethod,
      amountPkr: totalPkr,
      transactionRef: paymentRef,
    });
    if (!check.valid || !payCheck.valid) {
      setErrors(check.errors as Record<string, string>);
      setPaymentError(payCheck.valid ? null : payCheck.error || 'Check payment selection.');
      return;
    }

    setErrors({});
    setPaymentError(null);
    setSubmitting(true);
    const id = generateBookingReference('FLT');
    const pin = extractVerificationPin(phone);
    const seatsText =
      selectedSeats.length > 0 ? selectedSeats.join(', ') : 'Assigned at PNR Ticketing';

    try {
      await createBookingAndTracker({
        booking: {
          id,
          referenceCode: id,
          verificationPin: pin,
          serviceType: 'flight-ticket',
          title: `${flight.airline} ${flight.flightNo} (${flight.fromCode} → ${flight.toCode} · ${tripMode})`,
          customerName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          departureDate,
          travelers,
          totalAmountPkr: totalPkr,
          selectedSeatsSummary: seatsText,
          pnrCode: flight.pnrBatchCode || 'Pending Group PNR',
          evisaNumber: 'Ticket Only',
          paymentMethod,
          paymentReference: paymentRef.trim() || undefined,
          paidAmountPkr: paymentMethod === 'office_cash' ? 0 : totalPkr,
          notes: `Trip Mode: ${tripMode} | Cabin: ${flight.cabinClass || 'Economy'} | Seats: ${seatsText} | Payment: ${formatPaymentMethodLabel(paymentMethod)}`,
        },
        airline: `${flight.airline} (${flight.flightNo})`,
      });

      void fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toEmail: email.trim(),
          subject: `Chal Madina Flight PNR Hold ${id}`,
          messageText: `Assalamu Alaikum ${fullName.trim()},\n\nYour flight hold ${id} on ${flight.airline} ${flight.flightNo} (${flight.fromCode} -> ${flight.toCode}, ${tripMode}) is logged.\nDeparture: ${departureDate}\nSeats: ${seatsText}\nPayment: ${formatPaymentMethodLabel(paymentMethod)}\nTotal Estimate: ${formatPkr(totalPkr)}\nTracker PIN: ${pin}`,
        }),
      }).catch(() => {});

      onSaveInquiry({
        id,
        type: `Flight (${tripMode})`,
        title: `${flight.airline} ${flight.flightNo} (${flight.fromCode} → ${flight.toCode})`,
        customerName: fullName.trim(),
        phone: phone.trim(),
        date: departureDate,
        travelers,
      });
      setTrackerPin(pin);
      setRefId(id);
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : 'Unable to confirm flight hold.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-primary-container/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flight-modal-title"
    >
      <div className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-space-xl shadow-2xl border border-surface-container-high flex flex-col gap-space-md">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="font-label-sm text-secondary uppercase">
              IATA Fare Hold · {flight.pnrBatchCode || 'Live PNR'}
            </span>
            <h2 id="flight-modal-title" className="font-headline-sm text-on-surface font-bold">
              {flight.airline} {flight.flightNo} ({flight.fromCode} → {flight.toCode})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close flight quote modal"
            className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {refId ? (
          receiptTorn ? (
            <div
              role="status"
              className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col gap-2 text-sm"
            >
              <div className="flex items-center gap-2 font-extrabold text-secondary text-base">
                <span className="material-symbols-outlined text-[20px]">check_circle</span>
                <span>Your Request Status: Booking Logged</span>
              </div>
              <p className="text-slate-700 text-xs leading-relaxed">
                Flight Hold <strong className="tabular-nums">{refId}</strong> (PIN{' '}
                <strong className="tabular-nums">{trackerPin}</strong>) is logged. Our desk will
                notify you on email/WhatsApp once payment is verified and PNR is ticketed.
              </p>
            </div>
          ) : (
            <div role="status" className="flex flex-col gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-secondary/25 flex items-center justify-between gap-2">
                <div>
                  <strong className="text-secondary text-sm block">
                    Flight Seat Hold Logged ({refId} · PIN {trackerPin})
                  </strong>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Our IATA desk at Ayesha Manzil will verify PNR &amp; issue ticket on WhatsApp.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg bg-secondary text-on-secondary font-label-sm shrink-0 cursor-pointer"
                >
                  Done
                </button>
              </div>
              <ReceiptPrinter
                compact
                title={`${flight.airline} ${flight.flightNo}`}
                subtitle={`${flight.fromCity} (${flight.fromCode}) → ${flight.toCity} (${flight.toCode}) · ${tripMode}`}
                referenceCode={refId}
                customerName={fullName.trim() || 'Lead Passenger'}
                items={[
                  { label: 'Departure Date', value: departureDate },
                  { label: 'Flight Time', value: `${flight.departureTime} – ${flight.arrivalTime}` },
                  { label: 'Passengers', value: `${travelers} Pax` },
                  {
                    label: 'Selected Seats',
                    value: selectedSeats.length > 0 ? selectedSeats.join(', ') : 'Group Standard',
                  },
                  { label: 'Baggage', value: flight.baggageAllowance },
                  { label: 'Payment', value: formatPaymentMethodLabel(paymentMethod) },
                ]}
                totalLabel={`EST. FARE (${travelers} PAX)`}
                totalAmount={formatPkr(totalPkr)}
                footerNote={`Tracker PIN: ${trackerPin} · Chal Madina GL-4678`}
                printTriggerKey={refId}
                onTearOff={() => setReceiptTorn(true)}
              />
            </div>
          )
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl text-xs">
              {(
                [
                  { id: 'round-trip', label: 'Round-Trip' },
                  { id: 'one-way', label: 'One-Way' },
                  { id: 'multi-city', label: 'Multi-City' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setTripMode(mode.id)}
                  className={`py-2 rounded-lg font-semibold cursor-pointer ${
                    tripMode === mode.id ? 'bg-secondary text-white' : 'text-slate-600'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Passenger Lead Name"
                  className="w-full bg-surface-container-low px-3 py-2.5 rounded-lg text-sm"
                />
                {errors.fullName && <span className="text-xs text-error">{errors.fullName}</span>}
              </div>

              <div>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="WhatsApp / Phone Number"
                  className="w-full bg-surface-container-low px-3 py-2.5 rounded-lg text-sm"
                />
                {errors.phone && <span className="text-xs text-error">{errors.phone}</span>}
              </div>
            </div>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address"
              className="w-full bg-surface-container-low px-3 py-2.5 rounded-lg text-sm"
            />
            {errors.email && <span className="text-xs text-error">{errors.email}</span>}

            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="w-full bg-surface-container-low px-3 py-2.5 rounded-lg text-sm tabular-nums"
              />
              <input
                type="number"
                min={1}
                max={20}
                value={travelers}
                onChange={(e) => {
                  const next = Number(e.target.value) || 1;
                  setTravelers(next);
                  setSelectedSeats((prev) => prev.slice(0, next));
                }}
                className="w-full bg-surface-container-low px-3 py-2.5 rounded-lg text-sm tabular-nums"
              />
            </div>

            <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
              <span>
                Seats:{' '}
                <strong>
                  {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'Auto-Assign Window/Aisle'}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setShowSeatPicker((s) => !s)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
              >
                {showSeatPicker ? 'Hide Cabin Map' : 'Choose / Edit Seats'}
              </button>
            </div>

            {showSeatPicker && (
              <SeatMapSelector
                compact
                flight={flight}
                passengersCount={travelers}
                selectedSeats={selectedSeats}
                onChangeSeats={setSelectedSeats}
              />
            )}

            <div className="p-3 rounded-lg bg-surface-container-low flex items-center justify-between text-sm">
              <span>
                Estimated Total ({travelers} pax · {tripMode})
                {seatSurcharge > 0 ? ` + ${formatPkr(seatSurcharge)} legroom` : ''}
              </span>
              <strong className="text-secondary tabular-nums">{formatPkr(totalPkr)}</strong>
            </div>

            <OnlinePaymentSelector
              totalAmountPkr={totalPkr}
              method={paymentMethod}
              transactionRef={paymentRef}
              onChangeMethod={(m) => {
                setPaymentMethod(m);
                setPaymentError(null);
              }}
              onChangeTransactionRef={(r) => {
                setPaymentRef(r);
                setPaymentError(null);
              }}
              error={paymentError || undefined}
            />

            <button
              type="submit"
              disabled={submitting}
              className="btn-shimmer w-full py-3 rounded-lg bg-secondary text-on-secondary font-label-lg cursor-pointer disabled:opacity-70"
            >
              {submitting ? 'Confirming PNR Hold...' : 'Confirm Seat Hold Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

interface PortalModalProps {
  open: boolean;
  initialMode?: 'login' | 'register';
  user: PilgrimUser | null;
  inquiries: SavedInquiryRecord[];
  onLogin: (
    user: PilgrimUser,
    mode: 'login' | 'register',
    staffUnlock?: StaffUnlockPayload
  ) => void;
  onLogout: () => void;
  onClose: () => void;
  onClearInquiry: (id: string) => void;
}

export function PilgrimPortalModal({
  open,
  initialMode = 'login',
  user,
  inquiries,
  onLogin,
  onLogout,
  onClose,
  onClearInquiry,
}: PortalModalProps) {
  const [authMode, setAuthMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredHub, setPreferredHub] = useState('KHI');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [adminKey, setAdminKey] = useState('');
  const [showAdminKey, setShowAdminKey] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authErrors, setAuthErrors] = useState<Record<string, string>>({});
  const [authErrorBanner, setAuthErrorBanner] = useState<string | null>(null);
  const [authNoticeBanner, setAuthNoticeBanner] = useState<string | null>(null);
  const [authPhase, setAuthPhase] = useState<'idle' | 'verifying' | 'success' | 'loggingOut'>('idle');
  const [expandedQuoteId, setExpandedQuoteId] = useState<string | null>(null);
  const [quoteLoadingId, setQuoteLoadingId] = useState<string | null>(null);
  const [quoteDetailsById, setQuoteDetailsById] = useState<Record<string, TrackerRecord | null>>({});
  const prefersReduced = useReducedMotion();

  const handleToggleQuoteDetails = async (item: SavedInquiryRecord) => {
    if (expandedQuoteId === item.id) {
      setExpandedQuoteId(null);
      return;
    }
    setExpandedQuoteId(item.id);
    if (quoteDetailsById[item.id] !== undefined) return;
    setQuoteLoadingId(item.id);
    try {
      const pin = extractVerificationPin(item.phone);
      const res = await lookupTrackerRecord(item.id, pin);
      setQuoteDetailsById((prev) => ({
        ...prev,
        [item.id]: res.found && res.record ? res.record : null,
      }));
    } catch {
      setQuoteDetailsById((prev) => ({ ...prev, [item.id]: null }));
    } finally {
      setQuoteLoadingId(null);
    }
  };

  if (!open) return null;

  const passwordScore =
    password.length === 0
      ? 0
      : password.length >= 10 && /[A-Za-z]/.test(password) && /\d/.test(password)
        ? 3
        : password.length >= 6
          ? 2
          : 1;

  const resolveOptionalAdminKey = async (): Promise<
    { ok: true; unlock?: StaffUnlockPayload } | { ok: false }
  > => {
    if (!adminKey.trim()) {
      return { ok: true };
    }
    const keyResult = await verifyAdminAccessKey(adminKey);
    if (!keyResult.ok) {
      setAuthErrors((prev) => ({ ...prev, adminKey: keyResult.error }));
      setAuthErrorBanner(keyResult.error);
      return { ok: false };
    }
    return { ok: true, unlock: keyResult.unlock };
  };

  const handlePortalGoogleSignIn = async () => {
    if (authPhase !== 'idle' || googleLoading) return;
    if (!isFirebaseConfigured) {
      setAuthErrorBanner(
        'New Firebase config for chalmadinatravelandtours@gmail.com is pending in firebase-portal/firebase-applet-config.json.'
      );
      return;
    }
    setAuthErrors({});
    setAuthErrorBanner(null);
    setAuthNoticeBanner(null);
    setGoogleLoading(true);
    try {
      const keyCheck = await resolveOptionalAdminKey();
      if (!keyCheck.ok) {
        return;
      }
      const cred = await startGoogleSignIn(auth, googleProvider, keyCheck.unlock);
      if (!cred) {
        return;
      }
      const cleanUser = buildPilgrimUser(cred.user, {
        preferredHub,
        memberTier: keyCheck.unlock ? 'Staff & Google Verified' : 'Google Verified Account',
      });
      onLogin(cleanUser, 'login', keyCheck.unlock);
    } catch (err) {
      setAuthErrorBanner(mapFirebaseAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handlePortalPasswordReset = async () => {
    setAuthErrorBanner(null);
    setAuthNoticeBanner(null);
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setAuthErrors((prev) => ({ ...prev, email: 'Enter your registered email address first.' }));
      return;
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setAuthNoticeBanner(`Password reset link sent to ${cleanEmail}. Check your inbox or spam.`);
    } catch (err) {
      setAuthErrorBanner(mapFirebaseAuthError(err));
    }
  };

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (authPhase !== 'idle' || googleLoading) return;
    setAuthErrorBanner(null);
    setAuthNoticeBanner(null);

    const check = validatePilgrimAuthForm({
      mode: authMode,
      fullName,
      phone,
      email,
      password,
    });
    if (!check.valid) {
      setAuthErrors(check.errors as Record<string, string>);
      return;
    }

    if (!isFirebaseConfigured) {
      setAuthErrorBanner(
        'New Firebase config for chalmadinatravelandtours@gmail.com is pending in firebase-portal/firebase-applet-config.json.'
      );
      return;
    }

    setAuthErrors({});
    setAuthPhase('verifying');

    try {
      const keyCheck = await resolveOptionalAdminKey();
      if (!keyCheck.ok) {
        setAuthPhase('idle');
        return;
      }

      if (authMode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const cleanName = fullName.trim();
        await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
        await sendEmailVerification(cred.user).catch(() => {});
        const cleanUser = buildPilgrimUser(cred.user, {
          fullName: cleanName,
          phone: phone.trim(),
          preferredHub,
          memberTier: keyCheck.unlock ? 'Staff Account (Verify Email)' : 'Registered Pilgrim Member',
        });
        onLogin(cleanUser, 'register', keyCheck.unlock);
        setPassword('');
        setAdminKey('');
        setAuthPhase('idle');
      } else {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const cleanUser = buildPilgrimUser(cred.user, {
          preferredHub,
          memberTier: keyCheck.unlock ? 'Staff Account' : 'Verified Pilgrim Account',
        });
        onLogin(cleanUser, 'login', keyCheck.unlock);
        setPassword('');
        setAdminKey('');
        setAuthPhase('idle');
      }
    } catch (err) {
      setAuthPhase('idle');
      setAuthErrorBanner(mapFirebaseAuthError(err));
    }
  };

  const handleAnimatedLogoutClick = () => {
    if (authPhase !== 'idle') return;
    onLogout();
    setAuthPhase('idle');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-primary-container/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-title"
    >
      <motion.div
        initial={prefersReduced ? false : { opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={prefersReduced ? undefined : { opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="bg-surface-container-lowest rounded-2xl max-w-xl w-full max-h-[88vh] overflow-y-auto shadow-2xl border border-surface-container-high flex flex-col"
      >
        {/* Top Banner */}
        <div className="bg-primary-container text-on-primary p-space-lg flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <motion.div
              key={user ? 'signed-in' : 'signed-out'}
              initial={prefersReduced ? false : { scale: 0.8, rotate: -8 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className="w-11 h-11 rounded-xl bg-secondary text-on-secondary flex items-center justify-center shrink-0"
            >
              <span className="material-symbols-outlined text-[24px]">
                {user ? 'verified_user' : 'account_circle'}
              </span>
            </motion.div>
            <div>
              <span className="font-label-sm text-tertiary-fixed uppercase tracking-wider">
                Chal Madina Pilgrim Portal
              </span>
              <h2 id="portal-title" className="font-headline-sm font-bold">
                {user ? `Assalamu Alaikum, ${user.fullName}` : 'Sign In & Saved Journeys'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pilgrim portal"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="p-space-lg flex flex-col gap-space-lg">
          {/* Account Section */}
          <AnimatePresence mode="wait">
            {user ? (
              <motion.div
                key="portal-user-card"
                initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="p-space-md rounded-xl bg-surface-container-low border border-secondary/25 flex flex-col gap-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-label-sm text-secondary font-semibold">
                      {user.memberTier}
                    </div>
                    <div className="font-title-lg text-on-surface font-bold">{user.fullName}</div>
                    <div className="text-sm text-on-surface-variant">
                      {user.email} · {user.phone}
                      {user.preferredHub ? ` · Hub: ${user.preferredHub}` : ''}
                    </div>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={prefersReduced ? undefined : { scale: 0.96 }}
                    onClick={handleAnimatedLogoutClick}
                    disabled={authPhase === 'loggingOut'}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-surface-container-lowest border border-surface-container-high hover:border-error text-on-surface hover:text-error font-label-sm transition-colors cursor-pointer shrink-0 disabled:opacity-70"
                  >
                    <motion.span
                      animate={authPhase === 'loggingOut' ? { rotate: 360 } : { rotate: 0 }}
                      transition={
                        authPhase === 'loggingOut'
                          ? { duration: 0.6, repeat: Infinity, ease: 'linear' }
                          : undefined
                      }
                      className="material-symbols-outlined text-[16px]"
                    >
                      {authPhase === 'loggingOut' ? 'progress_activity' : 'logout'}
                    </motion.span>
                    <span>{authPhase === 'loggingOut' ? 'Signing Out...' : 'Sign Out'}</span>
                  </motion.button>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-surface-container text-xs text-on-surface-variant">
                  <span className="flex items-center gap-1 text-secondary font-medium">
                    <span className="material-symbols-outlined text-[15px]">verified</span>
                    eVisa Sync Ready
                  </span>
                  <span className="flex items-center gap-1 text-secondary font-medium">
                    <span className="material-symbols-outlined text-[15px]">mosque</span>
                    Nusuk Priority
                  </span>
                  <span className="flex items-center gap-1 text-secondary font-medium">
                    <span className="material-symbols-outlined text-[15px]">support_agent</span>
                    24/7 Concierge
                  </span>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="portal-auth-card"
                initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="rounded-xl border border-surface-container-high p-space-md bg-surface-bright"
              >
                <button
                  type="button"
                  disabled={googleLoading || authPhase !== 'idle'}
                  onClick={() => void handlePortalGoogleSignIn()}
                  className="w-full py-2.5 px-3 mb-3 rounded-xl bg-white border border-slate-300 hover:border-secondary text-slate-900 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-70"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
                </button>

                {authErrorBanner && (
                  <div
                    role="alert"
                    className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
                  >
                    {authErrorBanner}
                  </div>
                )}

                {authNoticeBanner && (
                  <div
                    role="status"
                    className="mb-3 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800"
                  >
                    {authNoticeBanner}
                  </div>
                )}

                <div
                  className="grid grid-cols-2 gap-1 p-1 bg-surface-container-low rounded-xl mb-space-md relative"
                  role="tablist"
                  aria-label="Pilgrim account options"
                >
                  {(['login', 'register'] as const).map((mode) => {
                    const active = authMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setAuthMode(mode);
                          setAuthErrors({});
                          setAuthErrorBanner(null);
                        }}
                        className={`relative py-2.5 rounded-lg font-label-sm transition-colors cursor-pointer z-10 ${
                          active
                            ? 'text-on-secondary font-bold'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="auth-tab-indicator"
                            transition={
                              prefersReduced
                                ? { duration: 0.01 }
                                : { type: 'spring', stiffness: 400, damping: 32 }
                            }
                            className="absolute inset-0 rounded-lg bg-secondary shadow-sm -z-10"
                          />
                        )}
                        {mode === 'login' ? 'Pilgrim Sign In' : 'Create Account'}
                      </button>
                    );
                  })}
                </div>

                <AnimatePresence mode="wait">
                  <motion.form
                    key={authMode}
                    initial={
                      prefersReduced ? false : { opacity: 0, x: authMode === 'register' ? 14 : -14 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReduced ? undefined : { opacity: 0, x: authMode === 'register' ? -14 : 14 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    onSubmit={handleAuthSubmit}
                    className="flex flex-col gap-3"
                    noValidate
                  >
                    {authMode === 'register' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="auth-fullname" className="font-label-sm text-on-surface-variant">
                            Full Name (As per Passport)
                          </label>
                          <input
                            id="auth-fullname"
                            type="text"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Muhammad Tariq"
                            className="w-full mt-1 bg-surface-container-lowest border border-surface-container-high px-3 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40"
                          />
                          {authErrors.fullName && (
                            <span className="text-xs text-error">{authErrors.fullName}</span>
                          )}
                        </div>
                        <div>
                          <label htmlFor="auth-phone" className="font-label-sm text-on-surface-variant">
                            WhatsApp / Phone
                          </label>
                          <input
                            id="auth-phone"
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+92 300 1234567"
                            className="w-full mt-1 bg-surface-container-lowest border border-surface-container-high px-3 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40"
                          />
                          {authErrors.phone && (
                            <span className="text-xs text-error">{authErrors.phone}</span>
                          )}
                        </div>
                        <div className="sm:col-span-2">
                          <label htmlFor="auth-hub" className="font-label-sm text-on-surface-variant">
                            Preferred Departure City
                          </label>
                          <select
                            id="auth-hub"
                            value={preferredHub}
                            onChange={(e) => setPreferredHub(e.target.value)}
                            className="w-full mt-1 bg-surface-container-lowest border border-surface-container-high px-3 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40"
                          >
                            <option value="KHI">Karachi (Jinnah International - Direct)</option>
                            <option value="LHE">Lahore (Allama Iqbal International)</option>
                            <option value="ISB">Islamabad International</option>
                            <option value="MUX">Multan International</option>
                          </select>
                        </div>
                      </div>
                    )}

                    <div>
                      <label htmlFor="auth-email" className="font-label-sm text-on-surface-variant">
                        Email Address
                      </label>
                      <input
                        id="auth-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="pilgrim@karachi.pk"
                        className="w-full mt-1 bg-surface-container-lowest border border-surface-container-high px-3 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40"
                      />
                      {authErrors.email && (
                        <span className="text-xs text-error">{authErrors.email}</span>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <label htmlFor="auth-password" className="font-label-sm text-on-surface-variant">
                          Password
                        </label>
                        {authMode === 'login' && (
                          <button
                            type="button"
                            onClick={() => void handlePortalPasswordReset()}
                            className="text-xs font-semibold text-secondary hover:underline cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative mt-1">
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className="w-full bg-surface-container-lowest border border-surface-container-high px-3 py-2.5 pr-10 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-2.5 text-on-surface-variant hover:text-on-surface cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {showPassword ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                      {authMode === 'register' && password.length > 0 && (
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="flex-1 grid grid-cols-3 gap-1">
                            <span
                              className={`h-1 rounded-full transition-colors ${
                                passwordScore >= 1 ? 'bg-error' : 'bg-surface-container-high'
                              }`}
                            />
                            <span
                              className={`h-1 rounded-full transition-colors ${
                                passwordScore >= 2
                                  ? 'bg-tertiary-container'
                                  : 'bg-surface-container-high'
                              }`}
                            />
                            <span
                              className={`h-1 rounded-full transition-colors ${
                                passwordScore >= 3 ? 'bg-secondary' : 'bg-surface-container-high'
                              }`}
                            />
                          </div>
                          <span className="text-[11px] font-medium text-on-surface-variant">
                            {passwordScore === 3 ? 'Strong' : passwordScore === 2 ? 'Good' : 'Too short'}
                          </span>
                        </div>
                      )}
                      {authErrors.password && (
                        <span className="text-xs text-error">{authErrors.password}</span>
                      )}
                    </div>

                    <div>
                      <label htmlFor="auth-admin-key" className="font-label-sm text-on-surface-variant">
                        Admin Access Key{' '}
                        <span className="font-normal opacity-75">(Optional — Staff Only)</span>
                      </label>
                      <div className="relative mt-1">
                        <input
                          id="auth-admin-key"
                          type={showAdminKey ? 'text' : 'password'}
                          value={adminKey}
                          onChange={(e) => {
                            setAdminKey(e.target.value);
                            if (authErrors.adminKey) {
                              setAuthErrors((prev) => {
                                const next = { ...prev };
                                delete next.adminKey;
                                return next;
                              });
                            }
                          }}
                          placeholder="Leave blank for pilgrim access"
                          autoComplete="off"
                          className="w-full bg-surface-container-lowest border border-surface-container-high px-3 py-2.5 pr-10 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-secondary/40"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAdminKey((s) => !s)}
                          aria-label={showAdminKey ? 'Hide admin key' : 'Show admin key'}
                          className="absolute right-2.5 top-2.5 text-on-surface-variant hover:text-on-surface cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {showAdminKey ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                      {authErrors.adminKey && (
                        <span className="text-xs text-error">{authErrors.adminKey}</span>
                      )}
                    </div>

                    <motion.button
                      type="submit"
                      whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                      disabled={authPhase !== 'idle'}
                      className={`btn-shimmer w-full py-3 rounded-lg font-label-lg cursor-pointer transition-all flex items-center justify-center gap-2 ${
                        authPhase === 'success'
                          ? 'bg-secondary text-on-secondary'
                          : 'bg-secondary hover:bg-on-secondary-fixed-variant text-on-secondary'
                      }`}
                    >
                      {authPhase === 'verifying' ? (
                        <>
                          <motion.span
                            animate={{ rotate: 360 }}
                            transition={{ duration: 0.65, repeat: Infinity, ease: 'linear' }}
                            className="material-symbols-outlined text-[18px]"
                          >
                            progress_activity
                          </motion.span>
                          <span>
                            {authMode === 'login' ? 'Signing In...' : 'Creating Account...'}
                          </span>
                        </>
                      ) : authPhase === 'success' ? (
                        <>
                          <motion.span
                            initial={{ scale: 0.5 }}
                            animate={{ scale: 1 }}
                            transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                            className="material-symbols-outlined text-[19px]"
                          >
                            check_circle
                          </motion.span>
                          <span>Welcome to Chal Madina!</span>
                        </>
                      ) : (
                        <span>
                          {authMode === 'login'
                            ? 'Sign In to Pilgrim Portal'
                            : 'Create Pilgrim Account'}
                        </span>
                      )}
                    </motion.button>
                  </motion.form>
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Saved Inquiries */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-title-lg text-on-surface font-bold">
                Saved Reservations &amp; Quotes
              </h3>
              <span className="font-label-sm text-secondary tabular-nums">
                {inquiries.length} saved
              </span>
            </div>

            {inquiries.length === 0 ? (
              <div className="p-space-lg rounded-xl bg-surface-container-low text-center flex flex-col items-center gap-2">
                <span className="material-symbols-outlined text-[32px] text-secondary">
                  bookmark_border
                </span>
                <p className="font-body-md text-on-surface-variant text-sm">
                  No inquiries submitted yet. Explore an Umrah package, Hajj scheme, or flight
                  route to log your reservation reference here.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {inquiries.map((item) => {
                  const isExpanded = expandedQuoteId === item.id;
                  const live = quoteDetailsById[item.id];
                  const isLoading = quoteLoadingId === item.id;
                  const pin = extractVerificationPin(item.phone);
                  const isSeatAlert = live?.pnrCode?.toLowerCase().includes('unavailable');

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl bg-surface-container-low border border-surface-container overflow-hidden"
                    >
                      <div className="p-space-md flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => void handleToggleQuoteDetails(item)}
                          className="text-left text-sm flex-1 min-w-0 cursor-pointer group"
                        >
                          <div className="font-label-sm text-secondary tabular-nums flex items-center gap-1.5">
                            <span>
                              {item.id} · {item.type}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500 group-hover:text-secondary">
                              ({isExpanded ? 'Hide Details' : 'Click for Live Status & Details'})
                            </span>
                          </div>
                          <div className="font-title-lg text-on-surface font-bold group-hover:text-secondary transition-colors">
                            {item.title}
                          </div>
                          <div className="text-on-surface-variant">
                            {item.customerName} · {item.travelers} pilgrim(s) · {item.date}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onClearInquiry(item.id)}
                          aria-label={`Remove inquiry ${item.id}`}
                          className="text-on-surface-variant hover:text-error p-1 cursor-pointer shrink-0"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="px-space-md pb-space-md pt-3 border-t border-surface-container bg-white/80 text-xs flex flex-col gap-2.5">
                          {isLoading ? (
                            <div className="text-slate-500 font-medium">
                              Fetching live status &amp; notifications...
                            </div>
                          ) : live ? (
                            <>
                              <div
                                className={`p-2.5 rounded-lg border font-semibold ${
                                  isSeatAlert
                                    ? 'bg-red-50 border-red-200 text-red-700'
                                    : 'bg-emerald-50 border-emerald-200 text-secondary'
                                }`}
                              >
                                Status: <span className="uppercase">{live.currentStage.replace(/_/g, ' ')}</span>
                                {isSeatAlert ? ' · Seats Unavailable on requested batch' : ''}
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-slate-700">
                                <div>
                                  <span className="text-slate-500 block text-[11px]">PNR / Allocation</span>
                                  <strong>{live.pnrCode || 'Pending'}</strong>
                                </div>
                                <div>
                                  <span className="text-slate-500 block text-[11px]">eVisa Status</span>
                                  <strong>{live.evisaNumber || 'Pending'}</strong>
                                </div>
                                <div>
                                  <span className="text-slate-500 block text-[11px]">Seats</span>
                                  <strong>{live.seatNumbers || 'Standard'}</strong>
                                </div>
                                <div>
                                  <span className="text-slate-500 block text-[11px]">Tracker PIN</span>
                                  <strong className="tabular-nums">{pin}</strong>
                                </div>
                              </div>
                            </>
                          ) : (
                            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-600">
                              Status: <strong className="text-secondary">Booking Logged</strong> · Tracker
                              PIN: <strong className="tabular-nums">{pin}</strong> · Phone: {item.phone}
                            </div>
                          )}

                          <a
                            href={`${OFFICE_INFO.whatsappHref}?text=${encodeURIComponent(
                              `Salam Chal Madina, please share an update for my saved quote ${item.id} (${item.title}).`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-secondary text-white font-semibold text-xs"
                          >
                            <span>Message Desk on WhatsApp</span>
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
