import { useState, type FormEvent } from 'react';
import { HOTLINK_IMAGES, OFFICE_INFO, type RoutePath } from '../data/pilgrimageData';
import { createBookingAndTracker } from '../services/firestoreService';
import {
  extractVerificationPin,
  generateBookingReference,
  validateInquiryForm,
} from '../utils/pilgrimageLogic';
import { SafeImage } from './SafeImage';
import { FadeInView } from './ui/motion-primitives';
import { ShaderCard } from './ui/shader-card';

interface AboutUsViewProps {
  onNavigate: (route: RoutePath) => void;
}

export function AboutUsView({ onNavigate }: AboutUsViewProps) {
  return (
    <div className="flex flex-col w-full bg-white text-slate-900">
      <section className="w-full bg-slate-50 border-b border-slate-200 py-12 lg:py-14">
        <div className="max-w-7xl mx-auto px-gutter grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 flex flex-col gap-3">
            <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
              GL-4678 · DTS · FBR · TAAP · IATA Accredited
            </span>
            <h1 className="font-display-lg text-3xl sm:text-5xl text-slate-900 font-extrabold tracking-tight text-balance">
              Karachi&apos;s Dedicated Pilgrimage &amp; Ticketing Consultancy
            </h1>
            <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
              Operating from Shop No. 3, Naimat Center, FB Area Block 7, Ayesha Manzil, Karachi,
              Chal Madina Travel &amp; Tours Pvt. Ltd. guides Pakistani families across Umrah, Hajj,
              Ziyarat, and global air ticketing with total clarity.
            </p>
          </div>
          <div className="lg:col-span-5">
            <div className="rounded-3xl overflow-hidden aspect-[4/3] border border-slate-200 shadow-sm bg-white">
              <SafeImage
                src={HOTLINK_IMAGES.officialBanner}
                alt="Chal Madina Travel & Tours Official Accreditation & Airlines Banner"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <FadeInView className="max-w-7xl mx-auto px-gutter w-full py-space-xl grid grid-cols-1 md:grid-cols-3 gap-space-lg">
        <ShaderCard variant="light" innerClassName="p-space-xl flex flex-col gap-2">
          <span className="font-display-lg text-secondary font-black tabular-nums">25,000+</span>
          <h2 className="font-headline-sm text-on-surface font-bold">Blessed Pilgrims Served</h2>
          <p className="font-body-md text-on-surface-variant">
            Multi-generational families, senior citizens, and Winter/Rajab Umrah groups guided
            seamlessly across Hajj and Umrah seasons.
          </p>
        </ShaderCard>

        <ShaderCard variant="light" innerClassName="p-space-xl flex flex-col gap-2">
          <span className="font-display-lg text-secondary font-black tabular-nums">99.8%</span>
          <h2 className="font-headline-sm text-on-surface font-bold">Saudi eVisa Approval</h2>
          <p className="font-body-md text-on-surface-variant">
            Direct integration with official Saudi Nusuk &amp; Ministry of Hajj portals with real-time
            online PNR &amp; eVisa milestone tracking.
          </p>
        </ShaderCard>

        <ShaderCard variant="light" innerClassName="p-space-xl flex flex-col gap-2">
          <span className="font-display-lg text-secondary font-black">9 Carriers</span>
          <h2 className="font-headline-sm text-on-surface font-bold">IATA &amp; Group Ticketing</h2>
          <p className="font-body-md text-on-surface-variant">
            Confirmed allocations across Saudia, PIA, Emirates, Etihad, Gulf Air, AirSial,
            FlyJinnah, flyadeal, and flynas.
          </p>
        </ShaderCard>
      </FadeInView>

      <section className="max-w-7xl mx-auto px-gutter w-full pb-space-xl">
        <div className="bg-surface-container-lowest rounded-2xl p-space-xl shadow-sm border border-surface-container-high flex flex-col md:flex-row items-start md:items-center justify-between gap-space-lg">
          <div className="max-w-2xl flex flex-col gap-2">
            <h2 className="font-headline-md text-on-surface font-bold">
              Visit Our Ayesha Manzil Head Office
            </h2>
            <p className="font-body-md text-on-surface-variant">
              {OFFICE_INFO.address} · Open {OFFICE_INFO.hours}. Bring your family in person to
              review hotel floorplans, seat maps, and December Winter Umrah schedules.
            </p>
          </div>
          <div className="flex flex-wrap gap-space-sm">
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="btn-shimmer px-space-lg py-3 rounded-lg bg-secondary text-on-secondary font-label-lg cursor-pointer"
            >
              Book Office Appointment
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dts-certification')}
              className="px-space-lg py-3 rounded-lg bg-surface-container text-on-surface font-label-lg cursor-pointer"
            >
              Verify Credentials ({OFFICE_INFO.licenseNumber})
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

interface ContactViewProps {
  initialCategory?: string;
  initialHub?: string;
  initialDate?: string;
  initialTravelers?: number;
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

export function ContactView({
  initialCategory = 'December Winter / Rajab Umrah',
  initialHub = 'KHI',
  initialDate = '2026-12-23',
  initialTravelers = 2,
  onSaveInquiry,
}: ContactViewProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const [departureHub, setDepartureHub] = useState(initialHub);
  const [departureDate, setDepartureDate] = useState(initialDate);
  const [travelers, setTravelers] = useState(initialTravelers);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateInquiryForm({
      fullName,
      phone,
      email,
      category,
      departureHub,
      departureDate,
      travelers,
      notes,
    });

    if (!check.valid) {
      setErrors(check.errors as Record<string, string>);
      return;
    }

    const ref = generateBookingReference('CON');
    const pin = extractVerificationPin(phone);

    await createBookingAndTracker({
      booking: {
        id: ref,
        referenceCode: ref,
        verificationPin: pin,
        serviceType: 'inquiry',
        title: `${category} (${departureHub})`,
        customerName: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        departureDate,
        travelers,
        totalAmountPkr: 0,
        notes,
      },
    });

    void fetch('/api/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toEmail: email.trim(),
        subject: `Chal Madina Inquiry Logged (${ref})`,
        messageText: `Assalamu Alaikum ${fullName.trim()},\n\nYour pilgrimage inquiry ${ref} for ${category} (${departureHub}) has been logged.\nTracker Verification PIN: ${pin}\nOur Karachi team will contact you shortly on WhatsApp ${phone.trim()}.`,
      }),
    }).catch(() => {});

    onSaveInquiry({
      id: ref,
      type: 'Custom Inquiry',
      title: `${category} (${departureHub})`,
      customerName: fullName.trim(),
      phone: phone.trim(),
      date: departureDate,
      travelers,
    });
    setSubmittedRef(ref);
    setErrors({});
    setFullName('');
    setPhone('');
    setEmail('');
    setNotes('');
  };

  return (
    <div className="flex flex-col w-full bg-white text-slate-900">
      <section className="w-full bg-slate-50 border-b border-slate-200 py-12 lg:py-14">
        <div className="max-w-7xl mx-auto px-gutter flex flex-col gap-3">
          <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
            Ayesha Manzil Head Office · {OFFICE_INFO.licenseNumber}
          </span>
          <h1 className="font-display-lg text-3xl sm:text-5xl text-slate-900 font-extrabold text-balance tracking-tight max-w-3xl">
            Speak With Our Pilgrimage Consultants
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
            Visit Naimat Center in FB Area Block 7, Ayesha Manzil, or send your dates below for a
            rapid PKR quotation and live PNR hold.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-gutter w-full py-12 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="bg-white rounded-2xl p-6 sm:p-7 shadow-xs border border-slate-200 flex flex-col gap-5">
            <h2 className="text-lg text-slate-900 font-bold">Karachi Head Office</h2>
            <div className="flex flex-col gap-3 text-sm text-slate-600">
              <p className="flex items-start gap-2">
                <span className="material-symbols-outlined text-secondary text-[19px] mt-0.5">
                  location_on
                </span>
                <span>{OFFICE_INFO.address}</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[19px]">call</span>
                <span className="tabular-nums">{OFFICE_INFO.phoneSecondary}</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[19px]">mail</span>
                <span>{OFFICE_INFO.email}</span>
              </p>
              <p className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[19px]">
                  schedule
                </span>
                <span>{OFFICE_INFO.hours}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={OFFICE_INFO.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-xl bg-secondary hover:bg-on-secondary-fixed-variant text-white text-sm font-semibold transition-colors"
              >
                WhatsApp Direct
              </a>
              <a
                href={`https://maps.google.com/?q=${encodeURIComponent(OFFICE_INFO.address)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold transition-colors"
              >
                Open Google Maps
              </a>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 text-slate-900 rounded-2xl p-6 sm:p-7 flex flex-col gap-2">
            <span className="text-xs font-semibold text-secondary uppercase tracking-wider">
              24/7 Hotlines &amp; Support
            </span>
            <h3 className="text-lg font-bold">Call Our Karachi Booking Desk</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Reach our Umrah, Hajj, and airline ticketing specialists directly:
            </p>
            <div className="flex flex-col gap-1 mt-1 text-sm font-bold text-secondary tabular-nums">
              {OFFICE_INFO.phones.map((num) => (
                <a key={num} href={`tel:${num.replace(/[^0-9]/g, '')}`} className="hover:underline">
                  {num}
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl p-space-lg lg:p-space-xl shadow-md border border-surface-container-high">
          <h2 className="font-headline-md text-on-surface font-bold mb-space-md">
            Request Bespoke Pilgrimage Proposal
          </h2>

          {submittedRef ? (
            <div
              role="status"
              className="p-space-xl rounded-2xl bg-surface-container-low border border-secondary/30 flex flex-col gap-space-sm"
            >
              <div className="flex items-center gap-2 text-secondary">
                <span className="material-symbols-outlined text-[28px]">check_circle</span>
                <h3 className="font-headline-sm font-bold">Proposal Request Confirmed</h3>
              </div>
              <p className="font-body-md text-on-surface">
                Thank you. Your inquiry reference is{' '}
                <strong className="tabular-nums">{submittedRef}</strong>. Our Karachi consultancy
                team has logged your request in Firestore and will respond via WhatsApp &amp; email.
              </p>
              <button
                type="button"
                onClick={() => setSubmittedRef(null)}
                className="px-4 py-2.5 rounded-lg bg-secondary text-on-secondary font-label-lg w-fit cursor-pointer"
              >
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-space-md" noValidate>
              <div className="flex flex-col gap-1">
                <label htmlFor="contact-name" className="font-label-sm text-on-surface-variant">
                  Full Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ayesha Siddiqa"
                  className="w-full bg-surface-container-low px-space-md py-3 rounded-lg font-body-md text-on-surface"
                />
                {errors.fullName && <span className="text-xs text-error">{errors.fullName}</span>}
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="contact-phone" className="font-label-sm text-on-surface-variant">
                  Phone / WhatsApp
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0312-2123279"
                  className="w-full bg-surface-container-low px-space-md py-3 rounded-lg font-body-md text-on-surface"
                />
                {errors.phone && <span className="text-xs text-error">{errors.phone}</span>}
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="contact-email" className="font-label-sm text-on-surface-variant">
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ayesha@example.com"
                  className="w-full bg-surface-container-low px-space-md py-3 rounded-lg font-body-md text-on-surface"
                />
                {errors.email && <span className="text-xs text-error">{errors.email}</span>}
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="contact-category" className="font-label-sm text-on-surface-variant">
                  Journey Type
                </label>
                <select
                  id="contact-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-surface-container-low px-space-md py-3 rounded-lg font-body-md text-on-surface"
                >
                  <option value="December Winter / Rajab Umrah">December Winter / Rajab Umrah</option>
                  <option value="Custom Umrah Package">Custom Umrah Package</option>
                  <option value="Hajj Non-Shifting Registration">Hajj Non-Shifting Registration</option>
                  <option value="Ziyarat Group Delegation">Ziyarat Group Delegation</option>
                  <option value="Flight Ticketing & Visa Only">
                    Flight Ticketing &amp; Visa Only
                  </option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="contact-hub" className="font-label-sm text-on-surface-variant">
                  Departure Hub
                </label>
                <select
                  id="contact-hub"
                  value={departureHub}
                  onChange={(e) => setDepartureHub(e.target.value)}
                  className="w-full bg-surface-container-low px-space-md py-3 rounded-lg font-body-md text-on-surface"
                >
                  <option value="KHI">Karachi (KHI - Direct)</option>
                  <option value="LHE">Lahore (LHE)</option>
                  <option value="ISB">Islamabad (ISB)</option>
                  <option value="MUX">Multan (MUX)</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="contact-date" className="font-label-sm text-on-surface-variant">
                  Preferred Departure Date
                </label>
                <input
                  id="contact-date"
                  type="date"
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="w-full bg-surface-container-low px-space-md py-3 rounded-lg font-body-md text-on-surface tabular-nums"
                />
                {errors.departureDate && (
                  <span className="text-xs text-error">{errors.departureDate}</span>
                )}
              </div>

              <div className="sm:col-span-2 flex flex-col gap-1">
                <label htmlFor="contact-travelers" className="font-label-sm text-on-surface-variant">
                  Number of Pilgrims
                </label>
                <input
                  id="contact-travelers"
                  type="number"
                  min={1}
                  max={30}
                  value={travelers}
                  onChange={(e) => setTravelers(Number(e.target.value) || 1)}
                  className="w-full bg-surface-container-low px-space-md py-3 rounded-lg font-body-md text-on-surface tabular-nums"
                />
              </div>

              <div className="sm:col-span-2 flex flex-col gap-1">
                <label htmlFor="contact-notes" className="font-label-sm text-on-surface-variant">
                  Hotel Preferences, Wheelchair Needs or Notes
                </label>
                <textarea
                  id="contact-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Share preferred hotels (e.g., Durrat Al Akhyar, Johani Ajyad, Swissôtel), seat preferences, or sharing..."
                  className="w-full bg-surface-container-low px-space-md py-3 rounded-lg font-body-md text-on-surface"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="btn-shimmer w-full py-3.5 rounded-lg bg-secondary hover:bg-on-secondary-fixed-variant text-on-secondary font-label-lg cursor-pointer"
                >
                  Submit Pilgrimage Inquiry
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

interface LegalViewProps {
  route: 'terms-conditions' | 'privacy-policy' | 'dts-certification';
  onNavigate: (route: RoutePath) => void;
}

export function LegalDocumentView({ route, onNavigate }: LegalViewProps) {
  const contentMap = {
    'terms-conditions': {
      kicker: 'Pilgrim Charter & Service Terms',
      title: 'Terms of Pilgrimage',
      paragraphs: [
        'All Umrah, Hajj, Ziyarat, and ticketing arrangements by Chal Madina Travel & Tours Pvt. Ltd. (GL-4678) comply with the regulations of the Ministry of Religious Affairs (Pakistan) and the Ministry of Hajj & Umrah (Kingdom of Saudi Arabia).',
        'Hotel check-in times in Makkah Mukarramah and Madinah Munawwarah follow international hospitality standards (4:00 PM check-in / 12:00 PM check-out), with luggage assistance managed by our ground staff.',
        'Passport validity must exceed 8 months from the intended return date, and all pilgrims must maintain valid Meningitis ACWY vaccination documentation.',
      ],
    },
    'privacy-policy': {
      kicker: 'Data Protection & Nusuk Compliance',
      title: 'Pilgrim Privacy Policy',
      paragraphs: [
        'Passport scans, CNIC copies, vaccination records, and contact information collected by Chal Madina Travel & Tours Pvt. Ltd. are used exclusively for Saudi eVisa issuance, airline PNR ticketing, and hotel manifest registration.',
        'We never sell, rent, or disclose pilgrim personal records to unauthorized third parties.',
      ],
    },
    'dts-certification': {
      kicker: 'Verified Government & Aviation Credentials',
      title: `License ${OFFICE_INFO.licenseNumber} · DTS · FBR · TAAP · IATA`,
      paragraphs: [
        `Chal Madina Travel & Tours Pvt. Ltd. operates under Government Registration ${OFFICE_INFO.licenseNumber} with Department of Tourist Services (DTS), Federal Board of Revenue (FBR), Travel Agents Association of Pakistan (TAAP), and IATA accreditations.`,
        `Visit our Head Office at ${OFFICE_INFO.address} Monday through Saturday, 10:00 AM to 8:00 PM PKT, or call ${OFFICE_INFO.phoneSecondary}.`,
      ],
    },
  };

  const doc = contentMap[route];

  return (
    <div className="max-w-4xl mx-auto px-gutter py-space-xl">
      <div className="bg-surface-container-lowest rounded-2xl p-space-xl shadow-sm border border-surface-container-high flex flex-col gap-space-md">
        <span className="font-label-sm text-secondary uppercase tracking-widest">{doc.kicker}</span>
        <h1 className="font-headline-lg text-on-surface font-bold">{doc.title}</h1>
        <div className="flex flex-col gap-space-md font-body-lg text-on-surface-variant">
          {doc.paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
        <div className="pt-space-md flex gap-space-sm">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="px-5 py-2.5 rounded-lg bg-secondary text-on-secondary font-label-lg cursor-pointer"
          >
            Return to Home
          </button>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="px-5 py-2.5 rounded-lg bg-surface-container text-on-surface font-label-lg cursor-pointer"
          >
            Contact Karachi Office
          </button>
        </div>
      </div>
    </div>
  );
}
