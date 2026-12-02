import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, MessageCircle, Send } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useLocale } from '../../context/LocaleContext';

const inquirySchema = z.object({
  type: z.enum(['inquiry', 'booking']),
  name: z.string().trim().min(2, 'Please enter your full name'),
  email: z.string().trim().email('Please enter a valid email address'),
  phone: z.string().trim().min(6, 'Please enter a valid phone or WhatsApp number'),
  travelersCount: z.coerce.number().int().min(1, 'At least 1 traveler').max(100),
  preferredDepartureDate: z.string().optional(),
  message: z.string().trim().max(2500).optional(),
  // Honeypot anti-bot field
  website: z.string().max(0).optional(),
});

type InquiryFormValues = z.infer<typeof inquirySchema>;

interface InquiryResponse {
  id: string;
  referenceCode: string;
  type: string;
  status: string;
  whatsappLink: string;
}

interface InquiryFormProps {
  defaultType?: 'inquiry' | 'booking';
  packageId?: string;
  packageTitle?: string;
  sourcePage?: string;
}

export function InquiryForm({
  defaultType = 'inquiry',
  packageId,
  packageTitle,
  sourcePage = '/',
}: InquiryFormProps) {
  const { t } = useLocale();
  const [submitted, setSubmitted] = useState<InquiryResponse | null>(null);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InquiryFormValues>({
    resolver: zodResolver(inquirySchema),
    defaultValues: {
      type: defaultType,
      name: '',
      email: '',
      phone: '',
      travelersCount: 2,
      preferredDepartureDate: '',
      message: packageTitle ? `Inquiry regarding: ${packageTitle}` : '',
      website: '',
    },
  });

  const onSubmit = async (values: InquiryFormValues) => {
    setServerError('');
    try {
      const payload = {
        ...values,
        packageId: packageId || null,
        preferredDepartureDate: values.preferredDepartureDate || null,
        sourcePage,
      };
      const result = await apiFetch<InquiryResponse>('/api/public/inquiries', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSubmitted(result);
      reset();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Submission failed. Please retry.');
    }
  };

  if (submitted) {
    return (
      <div className="p-6 sm:p-8 rounded-xl bg-white/95 border border-[#0F5132]/20 text-center space-y-4">
        <CheckCircle2 className="w-10 h-10 text-[#0F5132] mx-auto" />
        <h3 className="font-serif-display text-2xl text-slate-900 font-bold">
          JazakAllahu Khayran — Request Received
        </h3>
        <p className="text-sm text-slate-600">
          Your reference code is{' '}
          <span className="font-mono-hud font-semibold text-[#0F5132]">{submitted.referenceCode}</span>. Our
          advisors have also sent a confirmation email.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {submitted.whatsappLink ? (
            <a
              href={submitted.whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-sm font-semibold transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Continue on WhatsApp
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => setSubmitted(null)}
            className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50"
          >
            Submit Another Request
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="p-6 sm:p-8 rounded-xl bg-white/95 border border-[#0F5132]/15 space-y-4 shadow-sm"
    >
      {/* Hidden Honeypot Anti-Spam Input */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="website-hp">Website</label>
        <input id="website-hp" type="text" tabIndex={-1} autoComplete="off" {...register('website')} />
      </div>

      {packageTitle ? (
        <div className="pb-3 border-b border-slate-200 text-sm text-[#0F5132] font-medium">
          Selected Package: {packageTitle}
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Request Type</label>
          <select
            {...register('type')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
          >
            <option value="inquiry">General Inquiry / Quote</option>
            <option value="booking">Package Reservation</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Travelers Count</label>
          <input
            type="number"
            min={1}
            max={100}
            {...register('travelersCount')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 tabular-nums"
          />
          {errors.travelersCount ? (
            <p className="text-xs text-red-600 mt-1">{errors.travelersCount.message}</p>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
          <input
            type="text"
            placeholder="Muhammad Abdullah"
            {...register('name')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
          />
          {errors.name ? <p className="text-xs text-red-600 mt-1">{errors.name.message}</p> : null}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Phone / WhatsApp *</label>
          <input
            type="tel"
            placeholder="+92 300 1234567"
            {...register('phone')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
          />
          {errors.phone ? <p className="text-xs text-red-600 mt-1">{errors.phone.message}</p> : null}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Email Address *</label>
          <input
            type="email"
            placeholder="pilgrim@example.com"
            {...register('email')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
          />
          {errors.email ? <p className="text-xs text-red-600 mt-1">{errors.email.message}</p> : null}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Departure Date</label>
          <input
            type="date"
            {...register('preferredDepartureDate')}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">Notes / Room Preference</label>
        <textarea
          rows={3}
          placeholder="Tell us your preferred departure city, room sharing (Quad/Triple/Twin), or wheelchair needs..."
          {...register('message')}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
        />
      </div>

      {serverError ? (
        <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {serverError}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
      >
        <Send className="w-4 h-4" />
        {isSubmitting ? t.sending : t.sendInquiry}
      </button>
    </form>
  );
}
