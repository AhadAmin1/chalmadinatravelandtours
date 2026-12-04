import { type User } from 'firebase/auth';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Landmark,
  Plus,
  ShieldCheck,
  Smartphone,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ONLINE_PAYMENT_CHANNELS,
  type BookingRecord,
  type PaymentMethod,
  type PaymentTransaction,
  type WalletAccount,
} from '../data/pilgrimageData';
import { OfficialBankAccounts } from './OfficialBankAccounts';
import {
  ensureUserWallet,
  listBookingsForStaff,
  payExistingBookingWithWallet,
  resubmitRejectedPaymentProof,
  submitWalletTopupRequest,
  subscribeUserPayments,
  subscribeUserWallet,
} from '../services/firestoreService';
import {
  formatPaymentMethodLabel,
  formatPaymentStatusLabel,
  formatPkr,
  validatePaymentSubmission,
} from '../utils/pilgrimageLogic';
import type { PilgrimUser } from './Modals';

interface ClientWalletViewProps {
  firebaseUser: User | null;
  currentUser: PilgrimUser | null;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onNavigatePackages: () => void;
}

const TOPUP_PRESETS = [25000, 50000, 150000, 265000];

export function ClientWalletView({
  firebaseUser,
  currentUser,
  onOpenAuth,
  onNavigatePackages,
}: ClientWalletViewProps) {
  const [wallet, setWallet] = useState<WalletAccount | null>(null);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [myBookings, setMyBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [topupMethod, setTopupMethod] = useState<
    Exclude<PaymentMethod, 'wallet' | 'office_cash'>
  >('raast_bank');
  const [topupAmount, setTopupAmount] = useState<number>(50000);
  const [transactionRef, setTransactionRef] = useState('');
  const [accountTitle, setAccountTitle] = useState('');
  const [topupNote, setTopupNote] = useState('');
  const [resubmittingPayment, setResubmittingPayment] = useState<PaymentTransaction | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [payingBookingId, setPayingBookingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isVerifiedAuth = Boolean(firebaseUser && firebaseUser.emailVerified);

  useEffect(() => {
    if (!firebaseUser || !isVerifiedAuth) {
      setWallet(null);
      setTransactions([]);
      setMyBookings([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    let active = true;

    void ensureUserWallet({
      uid: firebaseUser.uid,
      email: firebaseUser.email || currentUser?.email || '',
      fullName: firebaseUser.displayName || currentUser?.fullName || 'Pilgrim Member',
    }).catch(() => {});

    const unsubWallet = subscribeUserWallet(
      firebaseUser.uid,
      (w) => {
        if (active) {
          setWallet(w);
          setLoading(false);
        }
      },
      () => {
        if (active) setLoading(false);
      }
    );

    const unsubPayments = subscribeUserPayments(
      firebaseUser.uid,
      (items) => {
        if (active) setTransactions(items);
      },
      () => {}
    );

    void listBookingsForStaff('customer', firebaseUser.email || '', firebaseUser.uid)
      .then((list) => {
        if (active) setMyBookings(list);
      })
      .catch(() => {});

    return () => {
      active = false;
      unsubWallet();
      unsubPayments();
    };
  }, [firebaseUser, isVerifiedAuth, currentUser?.email, currentUser?.fullName]);

  const pendingAmountPkr = useMemo(
    () =>
      transactions
        .filter((t) => t.type === 'topup' && t.status === 'pending_verification')
        .reduce((acc, t) => acc + t.amountPkr, 0),
    [transactions]
  );

  const unpaidBookings = useMemo(
    () =>
      myBookings.filter(
        (b) => (b.paymentStatus || 'unpaid') === 'unpaid' && (b.totalAmountPkr || 0) >= 500
      ),
    [myBookings]
  );

  const selectedChannel =
    ONLINE_PAYMENT_CHANNELS.find((c) => c.id === topupMethod) ?? ONLINE_PAYMENT_CHANNELS[0];

  const handleCopy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSubmitTopup = async (e: FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isVerifiedAuth) return;
    setErrorMsg(null);
    setNotice(null);

    const check = validatePaymentSubmission({
      method: topupMethod,
      amountPkr: topupAmount,
      transactionRef,
    });
    if (!check.valid) {
      setErrorMsg(check.error || 'Please check payment details.');
      return;
    }

    setSubmitting(true);
    try {
      if (resubmittingPayment) {
        const tx = await resubmitRejectedPaymentProof({
          payment: resubmittingPayment,
          uid: firebaseUser.uid,
          method: topupMethod,
          amountPkr: topupAmount,
          transactionRef,
          accountTitle: accountTitle || currentUser?.fullName || '',
          notes: topupNote,
        });
        setNotice(`Replacement proof ${tx.id} was submitted for ${tx.bookingRef}. The rejected transaction and reason remain in your history.`);
        setResubmittingPayment(null);
      } else {
        const tx = await submitWalletTopupRequest({
          uid: firebaseUser.uid,
          userEmail: firebaseUser.email || currentUser?.email || '',
          customerName: firebaseUser.displayName || currentUser?.fullName || 'Pilgrim Member',
          method: topupMethod,
          amountPkr: topupAmount,
          transactionRef,
          accountTitle: accountTitle || currentUser?.fullName || '',
          notes: topupNote || `Wallet deposit via ${selectedChannel.shortLabel}`,
        });
        setNotice(
          `Top-up receipt ${tx.id} (${formatPkr(tx.amountPkr)}) logged for finance verification. Balance updates once verified.`
        );
      }
      setTransactionRef('');
      setAccountTitle('');
      setTopupNote('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit wallet top-up.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayBookingFromWallet = async (booking: BookingRecord) => {
    if (!firebaseUser || !isVerifiedAuth) return;
    setErrorMsg(null);
    setNotice(null);
    setPayingBookingId(booking.id);
    try {
      await payExistingBookingWithWallet({
        uid: firebaseUser.uid,
        booking,
      });
      setMyBookings((prev) =>
        prev.map((item) =>
          item.id === booking.id
            ? {
                ...item,
                paymentMethod: 'wallet',
                paymentStatus: 'verified',
                paidAmountPkr: item.totalAmountPkr,
              }
            : item
        )
      );
      setNotice(
        `Paid ${formatPkr(booking.totalAmountPkr)} for ${booking.referenceCode} from your Pilgrim Wallet.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Wallet settlement failed.');
    } finally {
      setPayingBookingId(null);
    }
  };

  if (!firebaseUser) {
    return (
      <div className="max-w-2xl mx-auto px-gutter py-16">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-secondary flex items-center justify-center">
            <Wallet className="w-7 h-7" />
          </div>
          <h1 className="font-headline-md text-2xl font-bold text-slate-900">
            Chal Madina Pilgrim Wallet
          </h1>
          <p className="text-sm text-slate-600 max-w-md leading-relaxed">
            Sign in with Google or your Pilgrim Account to view your live PKR balance, deposit via
            our official bank accounts, JazzCash, EasyPaisa, or Card, and settle Umrah or Flight bookings
            in one click.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-6 py-3 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
            >
              Sign In to Open Wallet
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-6 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-[#fafafa] min-h-screen py-8">
      <div className="max-w-6xl mx-auto px-gutter flex flex-col gap-6">
        {/* Top Workspace Header */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-secondary flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-secondary uppercase tracking-wider">
                <span>Pilgrim Escrow Wallet · PKR</span>
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
                {wallet?.fullName || currentUser?.fullName || firebaseUser.email}
              </h1>
              <p className="text-xs text-slate-500">{firebaseUser.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigatePackages}
            className="px-4 py-2.5 rounded-xl bg-[#142454] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            Browse Umrah Packages
          </button>
        </div>

        {notice && (
          <div
            role="status"
            className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-900 flex items-center justify-between gap-2"
          >
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-800 flex items-center justify-between gap-2"
          >
            <span>{errorMsg}</span>
            <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* 4 Clean Bionis-Style Financial KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-emerald-200/80 bg-[linear-gradient(180deg,#f0fdf4_0%,#ffffff_65%)] p-5">
            <span className="text-xs font-semibold text-slate-600">Available Wallet Balance</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-secondary mt-1.5 tabular-nums">
              {loading ? '...' : formatPkr(wallet?.balancePkr ?? 0)}
            </div>
            <span className="text-[11px] text-slate-500 mt-1 block">
              Ready for instant package &amp; ticket checkout
            </span>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <span className="text-xs font-semibold text-slate-500">Pending Verification</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-amber-600 mt-1.5 tabular-nums">
              {formatPkr(pendingAmountPkr)}
            </div>
            <span className="text-[11px] text-slate-500 mt-1 block">
              Awaiting Karachi desk receipt check
            </span>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <span className="text-xs font-semibold text-slate-500">Total Credited</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
              {formatPkr(wallet?.totalCreditedPkr ?? 0)}
            </div>
            <span className="text-[11px] text-slate-500 mt-1 block">
              Verified bank, JazzCash &amp; card deposits
            </span>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <span className="text-xs font-semibold text-slate-500">Total Spent on Trips</span>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1.5 tabular-nums">
              {formatPkr(wallet?.totalSpentPkr ?? 0)}
            </div>
            <span className="text-[11px] text-slate-500 mt-1 block">
              Settled Umrah, Hajj &amp; airline bookings
            </span>
          </div>
        </div>

        {/* Main Grid: Top-Up Form + Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 5 Cols: Add Funds / Online Deposit */}
          <form
            onSubmit={handleSubmitTopup}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col gap-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-secondary text-white flex items-center justify-center">
                <Plus className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {resubmittingPayment ? 'Resubmit Payment Proof' : 'Top Up Pilgrim Wallet'}
                </h2>
                <p className="text-xs text-slate-500">
                  {resubmittingPayment
                    ? `Replacement proof for ${resubmittingPayment.bookingRef}. Enter the corrected transfer details.`
                    : 'Official Bank Accounts, JazzCash, EasyPaisa, or Card'}
                </p>
              </div>
            </div>

            {resubmittingPayment && (
              <button
                type="button"
                onClick={() => setResubmittingPayment(null)}
                className="self-start text-xs font-semibold text-slate-600 underline cursor-pointer"
              >
                Cancel resubmission
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              {ONLINE_PAYMENT_CHANNELS.map((ch) => {
                const active = topupMethod === ch.id;
                const Icon =
                  ch.id === 'raast_bank'
                    ? Landmark
                    : ch.id === 'card'
                      ? CreditCard
                      : Smartphone;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setTopupMethod(ch.id)}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-2 ${
                      active
                        ? 'border-secondary bg-emerald-50/70 text-slate-900'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-secondary' : 'text-slate-500'}`} />
                    <span className="text-xs font-bold truncate">{ch.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-col gap-2">
              {selectedChannel.bankAccounts?.length ? (
                <OfficialBankAccounts accounts={selectedChannel.bankAccounts} />
              ) : (
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">{selectedChannel.bankOrRail}</div>
                    <div className="text-[11px] text-slate-600">{selectedChannel.accountTitle}</div>
                    <div className="text-xs font-mono font-bold text-secondary mt-1 tabular-nums">
                      {selectedChannel.accountNumber}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy(selectedChannel.accountNumber, selectedChannel.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {copiedKey === selectedChannel.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-secondary" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              )}
              <p className="text-[11px] text-slate-500">{selectedChannel.instructions}</p>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                Deposit Amount (PKR)
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {TOPUP_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setTopupAmount(amt)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold tabular-nums border cursor-pointer ${
                      topupAmount === amt
                        ? 'bg-secondary text-white border-secondary'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {formatPkr(amt)}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={500}
                max={25000000}
                value={topupAmount}
                onChange={(e) => setTopupAmount(Number(e.target.value) || 0)}
                className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm font-bold tabular-nums text-slate-900"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Transaction ID / Raast RRN / Auth Code
              </label>
              <input
                type="text"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                placeholder="e.g., TID-9928410 or RAST-202612"
                required
                className="w-full bg-slate-50 border border-slate-200 px-3.5 py-2.5 rounded-xl text-sm text-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={accountTitle}
                onChange={(e) => setAccountTitle(e.target.value)}
                placeholder="Sender Account Title (Optional)"
                className="bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs text-slate-900"
              />
              <input
                type="text"
                value={topupNote}
                onChange={(e) => setTopupNote(e.target.value)}
                placeholder="Note (e.g., Rajab Umrah Advance)"
                className="bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs text-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-secondary hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-70"
            >
              {submitting
                ? 'Submitting Receipt...'
                : resubmittingPayment
                  ? 'Resubmit Proof for Verification'
                  : 'Submit Deposit for Verification'}
            </button>
          </form>

          {/* Right 7 Cols: Unpaid Bookings + Transaction History */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {unpaidBookings.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  Settle Your Pending Bookings via Wallet
                </h2>
                <div className="flex flex-col gap-2.5">
                  {unpaidBookings.map((b) => {
                    const enough = (wallet?.balancePkr ?? 0) >= b.totalAmountPkr;
                    return (
                      <div
                        key={b.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-xs font-bold text-secondary tabular-nums">
                            {b.referenceCode} · {b.departureDate}
                          </div>
                          <div className="text-sm font-bold text-slate-900">{b.title}</div>
                          <div className="text-xs text-slate-600 tabular-nums">
                            Due: <strong>{formatPkr(b.totalAmountPkr)}</strong>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!enough || payingBookingId === b.id}
                          onClick={() => void handlePayBookingFromWallet(b)}
                          className={`px-4 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer ${
                            enough
                              ? 'bg-secondary hover:bg-emerald-700 text-white'
                              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {payingBookingId === b.id
                            ? 'Paying...'
                            : enough
                              ? 'Pay Now via Wallet'
                              : 'Insufficient Balance'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Ledger Table */}
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Wallet &amp; Payment Ledger</h2>
                  <p className="text-xs text-slate-500">
                    All deposits, instant wallet deductions &amp; online transfer receipts
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  {transactions.length} entries
                </span>
              </div>

              {transactions.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No wallet transactions recorded yet. Submit a Raast, JazzCash, EasyPaisa, or Card
                  top-up on the left to fund your Pilgrim Wallet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Transaction</th>
                        <th className="py-3 px-4">Method &amp; Ref</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        <th className="py-3 px-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {transactions.map((tx) => {
                        const isCredit = tx.type === 'topup' || tx.type === 'refund';
                        return (
                          <tr key={tx.id} className="hover:bg-slate-50/60">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                                    isCredit
                                      ? 'bg-emerald-50 text-secondary'
                                      : 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {isCredit ? (
                                    <ArrowDownLeft className="w-3.5 h-3.5" />
                                  ) : (
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                  )}
                                </span>
                                <div>
                                  <div className="font-bold text-slate-900">
                                    {tx.type === 'topup'
                                      ? 'Wallet Top-Up'
                                      : tx.type === 'booking_payment'
                                        ? `Booking ${tx.bookingRef}`
                                        : tx.type === 'refund'
                                          ? 'Wallet Refund'
                                          : 'Admin Adjustment'}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {new Date(tx.createdAt).toLocaleDateString()} · {tx.id}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-slate-800">
                                {formatPaymentMethodLabel(tx.method)}
                              </div>
                              <div className="text-[11px] font-mono text-slate-500">
                                {tx.transactionRef}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right font-extrabold tabular-nums text-slate-900">
                              {isCredit ? '+' : '−'}
                              {formatPkr(tx.amountPkr)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold ${
                                  tx.status === 'verified'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : tx.status === 'rejected'
                                      ? 'bg-red-50 text-red-700'
                                      : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {tx.status === 'verified' ? (
                                  <CheckCircle2 className="w-3 h-3" />
                                ) : tx.status === 'rejected' ? (
                                  <XCircle className="w-3 h-3" />
                                ) : (
                                  <Clock className="w-3 h-3" />
                                )}
                                {formatPaymentStatusLabel(tx.status)}
                              </span>
                              {tx.status === 'rejected' && (tx.rejectionReason || tx.notes) && (
                                <p className="mt-2 max-w-[250px] text-left text-[11px] leading-relaxed text-red-700">
                                  <span className="font-bold">Reason: </span>
                                  {tx.rejectionReason || tx.notes}
                                </p>
                              )}
                              {tx.status === 'rejected' &&
                                (tx.type === 'topup' || tx.type === 'booking_payment') &&
                                tx.method !== 'wallet' &&
                                tx.method !== 'office_cash' && (() => {
                                  const pendingReplacement = transactions.some(
                                    (other) => other.id !== tx.id && other.bookingRef === tx.bookingRef && other.status === 'pending_verification'
                                  );
                                  return (
                                    <button
                                      type="button"
                                      disabled={pendingReplacement}
                                      onClick={() => {
                                        setResubmittingPayment(tx);
                                        setTopupMethod(tx.method as Exclude<PaymentMethod, 'wallet' | 'office_cash'>);
                                        setTopupAmount(tx.amountPkr);
                                        setTransactionRef('');
                                        setAccountTitle('');
                                        setTopupNote('');
                                        setErrorMsg(null);
                                        setNotice(`Enter a new transaction reference for ${tx.bookingRef}.`);
                                      }}
                                      className="mt-2 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                      {pendingReplacement ? 'Replacement Pending' : 'Resubmit Proof'}
                                    </button>
                                  );
                                })()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
