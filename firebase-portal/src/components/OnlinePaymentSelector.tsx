import { Check, Copy, CreditCard, Landmark, Smartphone, Store } from 'lucide-react';
import { useState } from 'react';
import { ONLINE_PAYMENT_CHANNELS, type PaymentMethod } from '../data/pilgrimageData';
import { OfficialBankAccounts } from './OfficialBankAccounts';

interface OnlinePaymentSelectorProps {
  totalAmountPkr: number;
  method: PaymentMethod;
  transactionRef: string;
  onChangeMethod: (method: PaymentMethod) => void;
  onChangeTransactionRef: (ref: string) => void;
  error?: string;
}

const METHOD_OPTIONS: {
  id: PaymentMethod;
  label: string;
  badge: string;
  icon: typeof Landmark;
}[] = [
  { id: 'raast_bank', label: 'Bank Transfer', badge: 'IBAN', icon: Landmark },
  { id: 'jazzcash', label: 'JazzCash', badge: 'Mobile', icon: Smartphone },
  { id: 'easypaisa', label: 'EasyPaisa', badge: 'Mobile', icon: Smartphone },
  { id: 'card', label: 'Visa / Card', badge: 'Online', icon: CreditCard },
  { id: 'office_cash', label: 'Pay Later', badge: 'Office', icon: Store },
];

export function OnlinePaymentSelector({
  method,
  transactionRef,
  onChangeMethod,
  onChangeTransactionRef,
  error,
}: OnlinePaymentSelectorProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const selectedChannel = ONLINE_PAYMENT_CHANNELS.find((c) => c.id === method);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
          Trusted Online Payment Method
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {METHOD_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = method === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeMethod(opt.id)}
              className={`px-2 py-2 rounded-lg border text-left transition-colors cursor-pointer flex flex-col gap-0.5 ${
                active
                  ? 'border-secondary bg-emerald-50/70 text-slate-900'
                  : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-secondary' : 'text-slate-500'}`} />
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  {opt.badge}
                </span>
              </div>
              <span className="text-[11px] font-bold truncate">{opt.label}</span>
            </button>
          );
        })}
      </div>

      {selectedChannel && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 flex flex-col gap-2">
          {selectedChannel.bankAccounts?.length ? (
            <OfficialBankAccounts accounts={selectedChannel.bankAccounts} />
          ) : (
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-900">{selectedChannel.bankOrRail}</div>
                <div className="text-[11px] text-slate-600 truncate">
                  {selectedChannel.accountTitle}
                </div>
                <div className="text-xs font-mono font-bold text-secondary mt-0.5 tabular-nums">
                  {selectedChannel.accountNumber}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(selectedChannel.accountNumber, selectedChannel.id)}
                className="px-2 py-1 rounded-md bg-white border border-slate-200 hover:border-secondary text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copiedId === selectedChannel.id ? (
                  <>
                    <Check className="w-3 h-3 text-secondary" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          )}

          <input
            type="text"
            value={transactionRef}
            onChange={(e) => onChangeTransactionRef(e.target.value)}
            placeholder={
              method === 'card'
                ? 'Card Authorization / 3DS Reference (e.g., VISA-8842)'
                : 'Enter bank transfer reference / RRN'
            }
            className="w-full bg-white border border-slate-200 px-3 py-2 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-secondary"
          />
          <p className="text-[11px] text-slate-500 leading-snug">{selectedChannel.instructions}</p>
        </div>
      )}

      {method === 'office_cash' && (
        <p className="text-[11px] text-slate-500 leading-snug">
          Seat reservation logs immediately. Complete payment via cash, Raast, or card at Ayesha
          Manzil Head Office (GL-4678).
        </p>
      )}

      {error && (
        <span role="alert" className="text-xs font-medium text-red-600">
          {error}
        </span>
      )}
    </div>
  );
}
