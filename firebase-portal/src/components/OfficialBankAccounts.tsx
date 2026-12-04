import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { OFFICIAL_BANK_ACCOUNTS, type OfficialBankAccount } from '../data/pilgrimageData';

interface OfficialBankAccountsProps {
  accounts?: OfficialBankAccount[];
}

export function OfficialBankAccounts({
  accounts = OFFICIAL_BANK_ACCOUNTS,
}: OfficialBankAccountsProps) {
  const [copiedValue, setCopiedValue] = useState<string | null>(null);

  const copyValue = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedValue(value);
      window.setTimeout(() => setCopiedValue((current) => current === value ? null : current), 1800);
    } catch {
      // Clipboard may be unavailable; the bank details remain selectable.
    }
  };

  return (
    <div className="flex flex-col gap-2.5" aria-label="Official bank accounts">
      {accounts.map((account) => (
        <section key={account.bankName} className="rounded-lg border border-slate-200 bg-white p-3 flex flex-col gap-2">
          <div>
            <h3 className="text-xs font-bold text-slate-900">{account.bankName}</h3>
            <p className="text-[11px] text-slate-500">{account.branch}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wide text-slate-500">Account Title</p>
            <p className="text-[11px] font-semibold text-slate-800">{account.accountTitle}</p>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {[
              { label: 'Account Number', value: account.accountNumber },
              { label: 'IBAN', value: account.iban },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wide text-slate-500">{item.label}</p>
                  <code className="block break-all text-xs font-bold text-secondary tabular-nums">{item.value}</code>
                </div>
                <button
                  type="button"
                  aria-label={`Copy ${item.label} for ${account.bankName}`}
                  onClick={() => void copyValue(item.value)}
                  className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-700 hover:border-secondary inline-flex items-center gap-1"
                >
                  {copiedValue === item.value ? <Check className="h-3 w-3 text-secondary" /> : <Copy className="h-3 w-3" />}
                  {copiedValue === item.value ? 'Copied' : 'Copy'}
                </button>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
