import { useState, type FormEvent } from 'react';
import {
  HAJJ_PIPELINE_STEPS,
  HOTLINK_IMAGES,
  OFFICE_INFO,
} from '../data/pilgrimageData';
import { createBookingAndTracker } from '../services/firestoreService';
import {
  extractVerificationPin,
  formatPkr,
  generateBookingReference,
  getStoredHajjSchemes,
  validateInquiryForm,
} from '../utils/pilgrimageLogic';
import { SafeImage } from './SafeImage';
import { FadeInView } from './ui/motion-primitives';
import { Pipeline } from './ui/pipeline';
import { ReceiptPrinter } from './ui/receipt-printer';
import { ShaderCard } from './ui/shader-card';

interface HajjServicesViewProps {
  onOpenDossier: () => void;
  onSaveInquiry: (record: {
    id: string;
    type: string;
    title: string;
    customerName: string;
    phone: string;
    date: string;
    travelers: number;
  }) => void;
}

export function HajjServicesView({ onOpenDossier, onSaveInquiry }: HajjServicesViewProps) {
  const hajjSchemes = getStoredHajjSchemes();
  const [selectedSchemeId, setSelectedSchemeId] = useState(hajjSchemes[0]?.id || '');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [travelers, setTravelers] = useState(2);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmationRef, setConfirmationRef] = useState<string | null>(null);

  const selectedScheme =
    hajjSchemes.find((s) => s.id === selectedSchemeId) || hajjSchemes[0];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateInquiryForm({
      fullName,
      phone,
      email,
      category: selectedScheme.title,
      departureHub: 'KHI',
      departureDate: '2026-05-25',
      travelers,
    });

    if (!validation.valid) {
      setErrors(validation.errors as Record<string, string>);
      return;
    }

    const refId = generateBookingReference('HAJ');
    const pin = extractVerificationPin(phone);
    void createBookingAndTracker({
      booking: {
        id: refId,
        referenceCode: refId,
        verificationPin: pin,
        serviceType: 'hajj-scheme',
        title: selectedScheme.title,
        customerName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        departureDate: '2026-05-25',
        travelers,
        totalAmountPkr: selectedScheme.pricePkr * travelers,
        selectedSeatsSummary: 'Mashair Quota Allocation',
        pnrCode: 'Hajj Quota Pending',
        evisaNumber: 'Nusuk Masar Queued',
        notes: `${selectedScheme.maktabZone} | ${selectedScheme.shiftingType}`,
      },
      airline: 'Saudia Airlines Direct Hajj',
    });
    void fetch('/api/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toEmail: email.trim(),
        subject: `Chal Madina Hajj Pre-Registration ${refId}`,
        messageText: `Assalamu Alaikum ${fullName.trim()},\n\nYour Hajj priority pre-registration ${refId} for ${selectedScheme.title} (${travelers} Haji) has been received.\nVerification PIN: ${pin}\n\nVisit Shop No. 3, Naimat Center, FB Area Block 7, Ayesha Manzil, Karachi or WhatsApp 0312-2123279.`,
      }),
    }).catch(() => {});
    onSaveInquiry({
      id: refId,
      type: 'Hajj 1447 AH',
      title: selectedScheme.title,
      customerName: fullName.trim(),
      phone: phone.trim(),
      date: 'Hajj Season 1447 AH / 2026',
      travelers,
    });
    setConfirmationRef(refId);
    setErrors({});
  };

  return (
    <div className="flex flex-col w-full bg-white text-slate-900">
      {/* Hero Banner */}
      <section className="w-full bg-slate-50 border-b border-slate-200 py-12 lg:py-14">
        <div className="max-w-7xl mx-auto px-gutter grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 flex flex-col gap-4">
            <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
              Ministry Accredited · Govt. License GL-4678 · DTS · TAAP · IATA
            </span>
            <h1 className="font-display-lg text-3xl sm:text-5xl text-slate-900 font-extrabold tracking-tight text-balance">
              Hajj 1447 AH / 2026 Private &amp; Non-Shifting Schemes
            </h1>
            <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
              Curated Mashair Maktab A &amp; A+ camps, non-shifting 5-star Haram-front hotels,
              Haramain High-Speed Rail transfers, and senior Karachi Ulama leading every step of
              Manasik.
            </p>
            <p className="text-xs sm:text-sm text-secondary font-semibold">
              Mashair Assurance: Maktab A &amp; A+ Private Camps · Haramain High-Speed Bullet Rail ·
              Karachi Ulama &amp; Medical Support
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenDossier}
                className="px-6 py-3 rounded-full bg-secondary hover:bg-on-secondary-fixed-variant text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">description</span>
                <span>Open Hajj 2026 Dossier</span>
              </button>
              <a
                href="#hajj-registration"
                className="px-6 py-3 rounded-full bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold border border-slate-300 transition-colors"
              >
                Pre-Register Quota Seat
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl overflow-hidden aspect-[4/3] border border-slate-200 shadow-sm bg-white">
              <SafeImage
                src={HOTLINK_IMAGES.hajjKaaba}
                alt="Holy Kaaba during Hajj twilight prayers"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Schemes Grid */}
      <section className="max-w-7xl mx-auto px-gutter w-full py-12 lg:py-14">
        <div className="mb-8">
          <h2 className="font-headline-lg text-2xl sm:text-3xl text-slate-900 font-bold tracking-tight">
            Official 1447 AH Hajj Schemes
          </h2>
          <p className="text-base text-slate-600 mt-1">
            Select a scheme below to inspect Mashair Maktab specifications or reserve your priority
            slot.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {hajjSchemes.map((scheme) => {
            const isSelected = scheme.id === selectedSchemeId;
            return (
              <ShaderCard
                key={scheme.id}
                variant="light"
                className={isSelected ? 'ring-2 ring-secondary shadow-md' : 'shadow-xs'}
                innerClassName="p-6 flex flex-col justify-between gap-5"
                intensity={isSelected ? 0.9 : 0.65}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-secondary uppercase tracking-wider">
                      {scheme.category}
                    </span>
                    <span className="text-xs text-slate-600 font-semibold">
                      {scheme.quotaStatus}
                    </span>
                  </div>
                  <h3 className="text-lg text-slate-900 font-bold">{scheme.title}</h3>
                  <div className="text-sm text-slate-500 flex items-center gap-2 tabular-nums">
                    <span>{scheme.durationDays} Days</span>
                    <span aria-hidden="true">·</span>
                    <span>{scheme.shiftingType}</span>
                  </div>

                  <div className="py-3 border-y border-slate-100 text-sm text-slate-600 flex flex-col gap-1.5">
                    <div>
                      <strong className="text-slate-900">Makkah:</strong> {scheme.makkahHotel}
                    </div>
                    <div>
                      <strong className="text-slate-900">Madinah:</strong> {scheme.madinahHotel}
                    </div>
                    <div>
                      <strong className="text-slate-900">Mina &amp; Arafat:</strong>{' '}
                      {scheme.maktabZone}
                    </div>
                  </div>

                  <ul className="flex flex-col gap-2 pt-1">
                    {scheme.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm text-slate-600">
                        <span className="material-symbols-outlined text-secondary text-[18px] shrink-0 mt-0.5">
                          check_circle
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-col gap-3">
                  <div>
                    <span className="text-xs text-slate-500 block">
                      All-Inclusive Package Investment
                    </span>
                    <span className="text-2xl text-slate-900 font-extrabold tabular-nums">
                      {formatPkr(scheme.pricePkr)}
                    </span>
                    <span className="text-xs text-slate-500"> / per Haji</span>
                  </div>
                  <a
                    href="#hajj-registration"
                    onClick={() => setSelectedSchemeId(scheme.id)}
                    className={`w-full py-3 rounded-xl text-sm font-semibold text-center transition-colors ${
                      isSelected
                        ? 'bg-secondary text-white'
                        : 'bg-slate-100 hover:bg-secondary text-slate-900 hover:text-white'
                    }`}
                  >
                    {isSelected ? 'Selected for Registration' : 'Select This Scheme'}
                  </a>
                </div>
              </ShaderCard>
            );
          })}
        </div>

        <Pipeline
          steps={HAJJ_PIPELINE_STEPS}
          title="Hajj 1447 AH Preparation Pipeline"
          subtitle="Accredited end-to-end execution from Ministry quota lock to Maktab A+ tents and Haramain rail."
          className="mt-space-xl"
        />
      </section>

      {/* Registration Form */}
      <section className="max-w-7xl mx-auto px-gutter w-full pb-space-xl" id="hajj-registration">
        <div className="bg-surface-container-lowest rounded-2xl p-space-lg lg:p-space-xl shadow-md border border-surface-container-high grid grid-cols-1 lg:grid-cols-12 gap-space-xl">
          <div className="lg:col-span-5 flex flex-col gap-space-sm justify-center">
            <span className="font-label-sm text-secondary uppercase tracking-widest">
              Priority Quota Allocation
            </span>
            <h2 className="font-headline-md text-on-surface font-bold">
              Pre-Register for Hajj 1447 AH / 2026
            </h2>
            <p className="font-body-md text-on-surface-variant">
              Submit your family details to lock priority seat availability and schedule a private
              consultation at our FB Area Block 7, Ayesha Manzil Karachi office.
            </p>
            <div className="p-space-md rounded-xl bg-surface-container-low text-sm flex flex-col gap-1">
              <span className="font-label-sm text-secondary">Selected Scheme</span>
              <span className="font-title-lg text-on-surface font-bold">
                {selectedScheme.title}
              </span>
              <span className="text-on-surface-variant tabular-nums">
                {formatPkr(selectedScheme.pricePkr)} / pilgrim · {selectedScheme.durationDays} Days
              </span>
            </div>
            <a
              href={`${OFFICE_INFO.whatsappHref}?text=${encodeURIComponent(
                `Salam, I want to register for ${selectedScheme.title}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-secondary font-label-lg hover:underline w-fit mt-2"
            >
              <span className="material-symbols-outlined text-[18px]">chat</span>
              <span>Or message our Hajj Desk directly on WhatsApp</span>
            </a>
          </div>

          <div className="lg:col-span-7">
            {confirmationRef ? (
              <FadeInView
                role="status"
                className="p-space-lg rounded-2xl bg-surface-container-low border border-secondary/30 flex flex-col gap-space-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-secondary">
                    <span className="material-symbols-outlined text-[24px]">verified</span>
                    <h3 className="font-headline-sm font-bold">
                      Hajj Pre-Registration Received
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmationRef(null)}
                    className="px-3.5 py-2 rounded-lg bg-secondary text-on-secondary font-label-sm cursor-pointer"
                  >
                    New Registration
                  </button>
                </div>
                <ReceiptPrinter
                  compact
                  title={selectedScheme.title}
                  subtitle={`${selectedScheme.durationDays} Days · ${selectedScheme.shiftingType}`}
                  referenceCode={confirmationRef}
                  customerName={fullName || 'Hajj Applicant'}
                  items={[
                    { label: 'Makkah Hotel', value: selectedScheme.makkahHotel },
                    { label: 'Madinah Hotel', value: selectedScheme.madinahHotel },
                    { label: 'Mashair Camp', value: selectedScheme.maktabZone },
                    { label: 'Pilgrims', value: `${travelers} Haji(s)` },
                  ]}
                  totalLabel={`EST. (${travelers} PAX)`}
                  totalAmount={formatPkr(selectedScheme.pricePkr * travelers)}
                  footerNote="Ministry Hajj Priority Registration · Chal Madina GL-4678"
                  printTriggerKey={confirmationRef}
                />
              </FadeInView>
            ) : (
              <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-space-md" noValidate>
                <div className="sm:col-span-2 flex flex-col gap-1">
                  <label htmlFor="hajj-scheme-select" className="font-label-sm text-on-surface-variant">
                    Hajj Scheme
                  </label>
                  <select
                    id="hajj-scheme-select"
                    value={selectedSchemeId}
                    onChange={(e) => setSelectedSchemeId(e.target.value)}
                    className="w-full bg-surface-container-low px-space-md py-3 rounded-lg font-body-md text-on-surface"
                  >
                    {hajjSchemes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} ({formatPkr(s.pricePkr)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="hajj-name" className="font-label-sm text-on-surface-variant">
                    Full Name (As per Passport)
                  </label>
                  <input
                    id="hajj-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Muhammad Bilal Siddiqui"
                    className="w-full bg-surface-container-low px-space-md py-3 rounded-lg font-body-md text-on-surface"
                  />
                  {errors.fullName && (
                    <span className="text-xs text-error">{errors.fullName}</span>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="hajj-phone" className="font-label-sm text-on-surface-variant">
                    Phone / WhatsApp Number
                  </label>
                  <input
                    id="hajj-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+92 300 1234567"
                    className="w-full bg-surface-container-low px-space-md py-3 rounded-lg font-body-md text-on-surface"
                  />
                  {errors.phone && <span className="text-xs text-error">{errors.phone}</span>}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="hajj-email" className="font-label-sm text-on-surface-variant">
                    Email Address
                  </label>
                  <input
                    id="hajj-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full bg-surface-container-low px-space-md py-3 rounded-lg font-body-md text-on-surface"
                  />
                  {errors.email && <span className="text-xs text-error">{errors.email}</span>}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="hajj-travelers" className="font-label-sm text-on-surface-variant">
                    Number of Pilgrims
                  </label>
                  <input
                    id="hajj-travelers"
                    type="number"
                    min={1}
                    max={20}
                    value={travelers}
                    onChange={(e) => setTravelers(Number(e.target.value) || 1)}
                    className="w-full bg-surface-container-low px-space-md py-3 rounded-lg font-body-md text-on-surface tabular-nums"
                  />
                </div>

                <div className="sm:col-span-2 pt-2">
                  <button
                    type="submit"
                    className="btn-shimmer w-full py-3.5 rounded-lg bg-secondary hover:bg-on-secondary-fixed-variant text-on-secondary font-label-lg transition-all cursor-pointer"
                  >
                    Submit Hajj 2026 Pre-Registration
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
