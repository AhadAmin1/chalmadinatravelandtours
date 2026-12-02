import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiFetch } from '../lib/apiClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Must be at least 8 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  });

export function AccountPage() {
  const { user } = useAuth();
  const { notify } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: z.infer<typeof schema>) => {
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        }),
      });
      reset();
      notify('Password changed successfully', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to change password', 'error');
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
        <h2 className="text-base font-bold">Profile Summary</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
          <div>
            <span className="text-slate-500 block">Name</span>
            <span className="font-semibold">{user?.name}</span>
          </div>
          <div>
            <span className="text-slate-500 block">Role</span>
            <span className="font-semibold uppercase">{user?.role}</span>
          </div>
          <div className="col-span-2">
            <span className="text-slate-500 block">Email</span>
            <span className="font-semibold">{user?.email}</span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
        <h2 className="text-base font-bold">Change Password</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Must be 8+ characters with at least one uppercase letter and one number.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Current Password</label>
            <input
              type="password"
              {...register('currentPassword')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            {errors.currentPassword ? (
              <p className="mt-1 text-xs text-rose-600">{errors.currentPassword.message}</p>
            ) : null}
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">New Password</label>
            <input
              type="password"
              {...register('newPassword')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            {errors.newPassword ? (
              <p className="mt-1 text-xs text-rose-600">{errors.newPassword.message}</p>
            ) : null}
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Confirm New Password</label>
            <input
              type="password"
              {...register('confirmPassword')}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            {errors.confirmPassword ? (
              <p className="mt-1 text-xs text-rose-600">{errors.confirmPassword.message}</p>
            ) : null}
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2.5 rounded-lg bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs font-semibold disabled:opacity-50"
          >
            {isSubmitting ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
