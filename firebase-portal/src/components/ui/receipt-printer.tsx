import { AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '../../lib/utils';
import type { ReceiptLineItem } from '../../utils/pilgrimageLogic';

export interface ReceiptPrinterProps {
  title: string;
  subtitle?: string;
  referenceCode: string;
  customerName?: string;
  items: ReceiptLineItem[];
  totalLabel: string;
  totalAmount: string;
  footerNote?: string;
  printTriggerKey?: string | number;
  compact?: boolean;
  onTearOff?: (referenceCode: string) => void;
  className?: string;
}

const TEAR_THRESHOLD_PX = 52;

function SerratedEdge({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 8"
      preserveAspectRatio="none"
      className={cn('w-full h-2 block', flip ? 'rotate-180' : '')}
    >
      <polygon
        fill="#fffdf8"
        points="0,8 6,0 12,8 18,0 24,8 30,0 36,8 42,0 48,8 54,0 60,8 66,0 72,8 78,0 84,8 90,0 96,8 102,0 108,8 114,0 120,8 126,0 132,8 138,0 144,8 150,0 156,8 162,0 168,8 174,0 180,8 186,0 192,8 198,0 204,8 210,0 216,8 222,0 228,8 234,0 240,8"
      />
    </svg>
  );
}

const BARCODE_WIDTHS = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1, 2, 1, 3, 2];

export function ReceiptPrinter({
  title,
  subtitle,
  referenceCode,
  customerName = 'Pilgrim Guest',
  items,
  totalLabel,
  totalAmount,
  footerNote = 'GL-4678 · Ministry of Hajj & DTS Accredited',
  printTriggerKey,
  compact = false,
  onTearOff,
  className,
}: ReceiptPrinterProps) {
  const [torn, setTorn] = useState(false);
  const [printing, setPrinting] = useState(true);
  const [printCycle, setPrintCycle] = useState(0);
  const reprintTimerRef = useRef<number | null>(null);
  const prefersReduced = useReducedMotion();

  const dragY = useMotionValue(0);
  const tearOpacity = useTransform(dragY, [0, 80], [1, 0.7]);
  const tearTilt = useTransform(dragY, [0, 90], [0, -2]);

  useEffect(() => {
    setTorn(false);
    setPrinting(true);
    setPrintCycle((c) => c + 1);
    dragY.set(0);
    const timer = window.setTimeout(() => {
      setPrinting(false);
    }, prefersReduced ? 50 : 620);
    return () => window.clearTimeout(timer);
  }, [printTriggerKey, referenceCode, prefersReduced, dragY]);

  useEffect(() => {
    return () => {
      if (reprintTimerRef.current !== null) {
        window.clearTimeout(reprintTimerRef.current);
      }
    };
  }, []);

  const handleTearOff = () => {
    if (torn) return;
    setTorn(true);
    onTearOff?.(referenceCode);
  };

  const handleReprint = () => {
    setTorn(false);
    setPrinting(true);
    setPrintCycle((c) => c + 1);
    dragY.set(0);
    if (reprintTimerRef.current !== null) {
      window.clearTimeout(reprintTimerRef.current);
    }
    reprintTimerRef.current = window.setTimeout(() => {
      setPrinting(false);
      reprintTimerRef.current = null;
    }, prefersReduced ? 50 : 620);
  };

  return (
    <div className={cn('w-full flex flex-col items-center select-none', className)}>
      {/* Sleek Machined Thermal Printer Chassis */}
      <div className="relative z-20 w-full max-w-[360px] rounded-2xl bg-slate-900 border border-slate-800 px-5 pt-4 pb-3.5 shadow-[0_18px_36px_-18px_rgba(15,23,42,0.55)]">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'w-2 h-2 rounded-full transition-colors duration-300',
                printing
                  ? 'bg-emerald-400 animate-pulse'
                  : torn
                    ? 'bg-amber-400'
                    : 'bg-emerald-500'
              )}
            />
            <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-300">
              {printing ? 'Thermal Feed Active' : torn ? 'Receipt Collected' : 'Voucher Ready'}
            </span>
          </div>
          <button
            type="button"
            data-testid="receipt-reprint-btn"
            onClick={handleReprint}
            className="text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[14px]">print</span>
            <span>Reprint</span>
          </button>
        </div>

        {/* Recessed Printer Paper Exit Slot */}
        <div className="relative h-3 w-full rounded-full bg-slate-950 border border-slate-800/90 shadow-inner overflow-hidden">
          <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-[2px] rounded-full bg-slate-800" />
          {printing && !prefersReduced && (
            <motion.div
              initial={{ x: '-40%' }}
              animate={{ x: '130%' }}
              transition={{ duration: 0.65, ease: 'easeInOut' }}
              className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-emerald-400/50 to-transparent"
            />
          )}
        </div>
      </div>

      {/* Extruded Paper Feed Viewport */}
      <div className="relative w-full max-w-[324px] -mt-1.5 overflow-hidden px-1 pb-2">
        <AnimatePresence mode="wait">
          {!torn ? (
            <motion.div
              key={`paper-${printCycle}`}
              data-testid="receipt-printer-paper"
              initial={prefersReduced ? { opacity: 1, y: 0 } : { y: -240, opacity: 0.35 }}
              animate={{ y: 0, opacity: 1 }}
              exit={
                prefersReduced
                  ? { opacity: 0 }
                  : { y: 95, rotate: -2.5, opacity: 0, transition: { duration: 0.28, ease: [0.32, 0, 0.67, 0] } }
              }
              transition={{ type: 'spring', stiffness: 170, damping: 22, mass: 0.9 }}
              drag={prefersReduced ? false : 'y'}
              dragConstraints={{ top: 0, bottom: 110 }}
              dragElastic={0.18}
              onDragEnd={(_, info) => {
                if (info.offset.y >= TEAR_THRESHOLD_PX) {
                  handleTearOff();
                }
              }}
              style={prefersReduced ? undefined : { y: dragY, opacity: tearOpacity, rotate: tearTilt }}
              className="relative cursor-grab active:cursor-grabbing"
            >
              {/* Top paper slot shadow */}
              <div
                aria-hidden="true"
                className="h-3 w-full bg-gradient-to-b from-slate-900/20 to-transparent pointer-events-none"
              />

              {/* Thermal Paper Sheet */}
              <div
                className={cn(
                  'bg-[#fffdf8] text-slate-900 border-x border-slate-200/90 shadow-[0_14px_30px_-14px_rgba(15,23,42,0.22)] font-mono',
                  compact ? 'px-4 pt-2.5 pb-4' : 'px-5 pt-3 pb-4'
                )}
              >
                {/* Header */}
                <div className="text-center border-b border-dashed border-slate-300 pb-2.5">
                  <div className="text-[11px] font-bold tracking-[0.16em] text-slate-900 uppercase">
                    Chal Madina Travel &amp; Tours
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    FB Area Block 7, Ayesha Manzil, Karachi · GL-4678
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-600">
                    <span>REF: {referenceCode}</span>
                    <span className="text-secondary font-bold uppercase">Confirmed Quote</span>
                  </div>
                </div>

                {/* Package & Pilgrim Meta */}
                <div className="py-2.5 border-b border-dashed border-slate-300">
                  <div className="text-xs font-bold text-slate-900 leading-snug">{title}</div>
                  {subtitle && <div className="text-[10px] text-slate-500 mt-0.5">{subtitle}</div>}
                  <div className="text-[10px] text-slate-600 mt-1">
                    PILGRIM: <span className="font-bold text-slate-900">{customerName}</span>
                  </div>
                </div>

                {/* Line Items */}
                <div className="py-2.5 border-b border-dashed border-slate-300 flex flex-col gap-1.5">
                  {items.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-start justify-between gap-3 text-[11px] leading-tight"
                    >
                      <span className="text-slate-500 uppercase shrink-0">{item.label}</span>
                      <span className="text-slate-900 font-semibold text-right truncate max-w-[62%]">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Total Band */}
                <div className="py-2.5 border-b border-dashed border-slate-300 flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                    {totalLabel}
                  </span>
                  <span className="text-base font-extrabold text-secondary tabular-nums">
                    {totalAmount}
                  </span>
                </div>

                {/* Barcode Graphic + Footer Note */}
                <div className="pt-2.5 flex flex-col items-center gap-1.5">
                  <div
                    aria-hidden="true"
                    className="flex items-stretch justify-center gap-[1.5px] h-7 w-44 opacity-85"
                  >
                    {BARCODE_WIDTHS.map((w, idx) => (
                      <span
                        key={idx}
                        className="bg-slate-900 inline-block h-full"
                        style={{ width: `${w * 1.6}px` }}
                      />
                    ))}
                  </div>
                  <p className="text-[9.5px] text-slate-500 text-center leading-snug">
                    {footerNote}
                  </p>
                </div>

                {/* Perforated Tear Action */}
                <div className="mt-3 pt-2.5 border-t border-dotted border-slate-300 flex flex-col items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="receipt-tear-btn"
                    onClick={handleTearOff}
                    className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-secondary text-white font-sans text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px]">content_cut</span>
                    <span>Tear Off Receipt (or Drag Down)</span>
                  </button>
                </div>
              </div>

              {/* Bottom Serrated Edge */}
              <SerratedEdge flip />
            </motion.div>
          ) : (
            <motion.div
              key="torn-state"
              data-testid="receipt-torn-state"
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center flex flex-col items-center gap-2.5"
            >
              <div className="w-10 h-10 rounded-full bg-secondary/10 text-secondary flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">receipt_long</span>
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">
                  Voucher Torn &amp; Saved ({referenceCode})
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Present this reference at our Ayesha Manzil desk or share on WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={handleReprint}
                className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:border-secondary hover:text-secondary text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
              >
                Print Another Copy
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
