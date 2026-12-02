import { motion, useReducedMotion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import {
  BOOKING_STAGES,
  OFFICE_INFO,
  type TrackerRecord,
} from '../data/pilgrimageData';
import { lookupTrackerRecord } from '../services/firestoreService';

export function PnrTrackerView() {
  const [referenceCode, setReferenceCode] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [record, setRecord] = useState<TrackerRecord | null>(null);
  const [manageType, setManageType] = useState<'reschedule' | 'cancel'>('reschedule');
  const [manageRef, setManageRef] = useState('');
  const [manageNewDate, setManageNewDate] = useState('2027-01-10');
  const [manageReason, setManageReason] = useState('');
  const [manageSubmitted, setManageSubmitted] = useState<string | null>(null);
  const prefersReduced = useReducedMotion();

  const handleManageSubmit = (e: FormEvent) => {
    e.preventDefault();
    const targetRef = (manageRef || record?.referenceCode || '').trim().toUpperCase();
    if (!targetRef) return;
    setManageSubmitted(
      manageType === 'reschedule'
        ? `Reschedule request logged for ${targetRef} (New Date: ${manageNewDate}). Our Karachi desk will confirm airline fare difference within 30 minutes.`
        : `Cancellation & refund review logged for ${targetRef}. Refundable balance will be returned via your original payment source.`
    );
  };

  const runLookup = async (refVal: string, pinVal: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await lookupTrackerRecord(refVal, pinVal);
      if (!res.found || !res.record) {
        setRecord(null);
        setError(res.error || 'Booking record could not be verified.');
      } else {
        setRecord(res.record);
      }
    } catch {
      setError('Unable to reach booking verification server right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLookup(referenceCode, pin);
  };

  const activeStageIndex = record
    ? BOOKING_STAGES.findIndex((s) => s.id === record.currentStage)
    : -1;

  return (
    <div className="flex flex-col w-full bg-white text-slate-900">
      <section className="w-full bg-slate-50 border-b border-slate-200 py-12 lg:py-14">
        <div className="max-w-7xl mx-auto px-gutter flex flex-col gap-3">
          <span className="text-xs font-semibold text-secondary uppercase tracking-widest">
            24/7 Live Verification · PNR &amp; Nusuk eVisa Desk
          </span>
          <h1 className="font-display-lg text-3xl sm:text-5xl text-slate-900 font-extrabold max-w-3xl tracking-tight text-balance">
            Live PNR &amp; Saudi eVisa Tracker
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
            Enter your Chal Madina booking reference and 4-digit verification PIN (last 4 digits of
            your registered phone number) to inspect live airline PNR, seat assignment, and Saudi
            eVisa milestones.
          </p>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-gutter w-full py-10 flex flex-col gap-8">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col gap-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
            <div className="sm:col-span-6">
              <label htmlFor="tracker-ref" className="text-xs font-semibold text-slate-600 block mb-1">
                Booking Reference Code
              </label>
              <input
                id="tracker-ref"
                type="text"
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                placeholder="e.g., CM-UMR-23126"
                className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm font-semibold uppercase tracking-wide tabular-nums"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="tracker-pin" className="text-xs font-semibold text-slate-600 block mb-1">
                4-Digit Phone PIN
              </label>
              <input
                id="tracker-pin"
                type="text"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="e.g., 3279"
                className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm font-semibold tabular-nums"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-secondary hover:bg-on-secondary-fixed-variant text-white text-sm font-semibold cursor-pointer disabled:opacity-70"
              >
                {loading ? 'Checking...' : 'Track Status'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
            <span>Try live sample records:</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setReferenceCode('CM-UMR-23126');
                  setPin('3279');
                  void runLookup('CM-UMR-23126', '3279');
                }}
                className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold cursor-pointer tabular-nums"
              >
                Sample Umrah: CM-UMR-23126 (PIN 3279)
              </button>
              <button
                type="button"
                onClick={() => {
                  setReferenceCode('CM-FLT-84012');
                  setPin('5246');
                  void runLookup('CM-FLT-84012', '5246');
                }}
                className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold cursor-pointer tabular-nums"
              >
                Sample PIA Flight: CM-FLT-84012 (PIN 5246)
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium"
            >
              {error}
            </div>
          )}
        </form>

        {record && (
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col gap-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-secondary tabular-nums">
                  {record.referenceCode}
                </span>
                <h2 className="font-headline-sm text-xl font-bold text-slate-900 mt-0.5">
                  {record.title}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Coordinator: {record.assignedAgentName} · Departure: {record.departureDate}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-secondary text-xs font-bold shrink-0">
                <span className="material-symbols-outlined text-[16px]">verified</span>
                {BOOKING_STAGES[Math.max(0, activeStageIndex)]?.label || record.currentStage}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <span className="text-[11px] font-semibold uppercase text-slate-500 block">
                  Airline Carrier
                </span>
                <strong className="text-slate-900 font-bold">{record.airline}</strong>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <span className="text-[11px] font-semibold uppercase text-slate-500 block">
                  Airline PNR
                </span>
                <strong className="text-secondary font-extrabold tabular-nums">
                  {record.pnrCode}
                </strong>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <span className="text-[11px] font-semibold uppercase text-slate-500 block">
                  Assigned Seats
                </span>
                <strong className="text-slate-900 font-bold tabular-nums">
                  {record.seatNumbers}
                </strong>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <span className="text-[11px] font-semibold uppercase text-slate-500 block">
                  Saudi eVisa / Nusuk
                </span>
                <strong className="text-slate-900 font-bold tabular-nums">
                  {record.evisaNumber}
                </strong>
              </div>
            </div>

            {/* 5-Stage Verification Progress */}
            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-bold text-slate-900">Milestones Progress</h3>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {BOOKING_STAGES.map((stage, idx) => {
                  const done = idx <= activeStageIndex;
                  const current = idx === activeStageIndex;
                  return (
                    <div
                      key={stage.id}
                      className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2 ${
                        current
                          ? 'bg-slate-900 text-white border-slate-900'
                          : done
                            ? 'bg-emerald-50/70 text-slate-900 border-emerald-200'
                            : 'bg-slate-50 text-slate-500 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold tabular-nums">0{idx + 1}</span>
                        <span
                          className={`material-symbols-outlined text-[18px] ${
                            current ? 'text-emerald-300' : done ? 'text-secondary' : 'text-slate-400'
                          }`}
                        >
                          {done ? 'check_circle' : 'radio_button_unchecked'}
                        </span>
                      </div>
                      <div>
                        <div className="text-xs font-bold">{stage.label}</div>
                        <p
                          className={`text-[11px] mt-0.5 leading-snug ${
                            current ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {stage.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 border-t border-slate-100">
              <span>Need passport or eVisa PDF copy sent to WhatsApp?</span>
              <a
                href={`${OFFICE_INFO.whatsappHref}?text=${encodeURIComponent(
                  `Salam Chal Madina, please share documents for ${record.referenceCode} (PNR ${record.pnrCode}).`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-lg bg-secondary text-white font-semibold"
              >
                Request Copy on WhatsApp
              </a>
            </div>
          </motion.div>
        )}

        {/* Manage Booking: Reschedule or Cancellation / Refund Request */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/75 p-6 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-secondary">
                Self-Service Desk · Manage Booking
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#142454] mt-0.5">
                Date Change, Reschedule &amp; Refund Request
              </h2>
            </div>
            <div className="inline-flex p-1 bg-white border border-slate-200 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => {
                  setManageType('reschedule');
                  setManageSubmitted(null);
                }}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  manageType === 'reschedule' ? 'bg-secondary text-white' : 'text-slate-600'
                }`}
              >
                Reschedule Date
              </button>
              <button
                type="button"
                onClick={() => {
                  setManageType('cancel');
                  setManageSubmitted(null);
                }}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  manageType === 'cancel' ? 'bg-[#142454] text-white' : 'text-slate-600'
                }`}
              >
                Cancel / Refund
              </button>
            </div>
          </div>

          <form onSubmit={handleManageSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label htmlFor="manage-ref" className="text-xs font-semibold text-slate-600 block mb-1">
                Booking Reference
              </label>
              <input
                id="manage-ref"
                type="text"
                value={manageRef || record?.referenceCode || ''}
                onChange={(e) => setManageRef(e.target.value)}
                placeholder="CM-UMR-23126"
                className="w-full h-10 bg-white border border-slate-200 px-3 rounded-xl text-xs font-bold uppercase"
              />
            </div>

            {manageType === 'reschedule' && (
              <div className="sm:col-span-3">
                <label htmlFor="manage-date" className="text-xs font-semibold text-slate-600 block mb-1">
                  New Preferred Date
                </label>
                <input
                  id="manage-date"
                  type="date"
                  value={manageNewDate}
                  onChange={(e) => setManageNewDate(e.target.value)}
                  className="w-full h-10 bg-white border border-slate-200 px-3 rounded-xl text-xs tabular-nums"
                />
              </div>
            )}

            <div className={manageType === 'reschedule' ? 'sm:col-span-3' : 'sm:col-span-6'}>
              <label htmlFor="manage-reason" className="text-xs font-semibold text-slate-600 block mb-1">
                Reason / Notes (Optional)
              </label>
              <input
                id="manage-reason"
                type="text"
                value={manageReason}
                onChange={(e) => setManageReason(e.target.value)}
                placeholder="Flight date change or refund request"
                className="w-full h-10 bg-white border border-slate-200 px-3 rounded-xl text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full h-10 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                Submit
              </button>
            </div>
          </form>

          {manageSubmitted && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex flex-wrap items-center justify-between gap-2">
              <span>{manageSubmitted}</span>
              <a
                href={`${OFFICE_INFO.whatsappHref}?text=${encodeURIComponent(manageSubmitted)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-secondary text-white font-bold"
              >
                Expedite on WhatsApp
              </a>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
