import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ShieldCheck, ArrowRight, KeyRound } from 'lucide-react';
import { authApi } from '../../api/auth.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import { useAppDispatch } from '../../store/hooks';
import { setCredentials } from '../../store/slices/authSlice';
import { pushToast } from '../../store/slices/uiSlice';
import { Button, Card } from '../../components/ui/UiPrimitives';

const loginSchema = z.object({
  email: z.string().email('Valid work email is required'),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginForm) => {
    setError('');
    try {
      const data = await authApi.login(values);
      dispatch(setCredentials(data));
      dispatch(pushToast({ type: 'success', title: `Welcome back, ${data.user.firstName}` }));
      navigate('/dashboard');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid credentials'));
    }
  };

  const fillDemo = (email: string) => {
    setValue('email', email);
    setValue('password', 'Enterprise@123');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold text-lg shadow-sm">
            VC
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Sign in to VerdictCLM
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Enterprise Contract Lifecycle Management Platform
          </p>
        </div>

        <Card className="p-6">
          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Work Email
              </label>
              <input
                type="email"
                {...register('email')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                placeholder="name@company.com"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                {...register('password')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                placeholder="••••••••"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
              Sign In <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-5 border-t border-slate-200 pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Demo Workspace Quick Fill (Acme Enterprise Corp)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'Org Admin', email: 'admin@acme-clms.com' },
                { label: 'Legal Manager', email: 'legal.manager@acme-clms.com' },
                { label: 'Contract Mgr', email: 'contract.manager@acme-clms.com' },
                { label: 'Viewer', email: 'viewer@acme-clms.com' },
              ].map((d) => (
                <button
                  key={d.email}
                  type="button"
                  onClick={() => fillDemo(d.email)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </Card>

        <p className="text-center text-xs text-slate-600">
          Setting up a new enterprise tenant?{' '}
          <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Register Organization
          </Link>
        </p>
      </div>
    </div>
  );
}

const registerOrgSchema = z.object({
  organizationName: z.string().min(2, 'Organization name is required'),
  industry: z.string().optional(),
  defaultCurrency: z.string().length(3, '3-letter currency code'),
  firstName: z.string().min(1, 'First name required'),
  lastName: z.string().min(1, 'Last name required'),
  email: z.string().email('Valid email required'),
  password: z
    .string()
    .min(8, 'Min 8 characters')
    .regex(/[A-Z]/, 'Include an uppercase letter')
    .regex(/[0-9]/, 'Include a number'),
});

type RegisterOrgForm = z.infer<typeof registerOrgSchema>;

export function RegisterOrganizationPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterOrgForm>({
    resolver: zodResolver(registerOrgSchema),
    defaultValues: { defaultCurrency: 'USD' },
  });

  const onSubmit = async (values: RegisterOrgForm) => {
    setError('');
    try {
      const data = await authApi.registerOrganization(values);
      dispatch(setCredentials(data));
      dispatch(pushToast({ type: 'success', title: 'Organization workspace provisioned' }));
      navigate('/dashboard');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold shadow-sm">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">Provision Organization</h1>
          <p className="mt-1 text-sm text-slate-500">
            Creates an isolated tenant with default departments, contract types, and RBAC roles.
          </p>
        </div>

        <Card className="p-6">
          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Organization Name *
                </label>
                <input
                  {...register('organizationName')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Global Corp Inc."
                />
                {errors.organizationName && (
                  <p className="mt-1 text-xs text-rose-600">{errors.organizationName.message}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Currency</label>
                <select
                  {...register('defaultCurrency')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                  <option value="INR">INR</option>
                  <option value="CAD">CAD</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Industry</label>
              <input
                {...register('industry')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Financial Services, SaaS, Healthcare..."
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Admin First Name *
                </label>
                <input
                  {...register('firstName')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.firstName && (
                  <p className="mt-1 text-xs text-rose-600">{errors.firstName.message}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Admin Last Name *
                </label>
                <input
                  {...register('lastName')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {errors.lastName && (
                  <p className="mt-1 text-xs text-rose-600">{errors.lastName.message}</p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Admin Email *
              </label>
              <input
                type="email"
                {...register('email')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password *
              </label>
              <input
                type="password"
                {...register('password')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Min 8 chars, 1 uppercase, 1 number"
              />
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
              Create Organization Workspace
            </Button>
          </form>
        </Card>

        <p className="text-center text-xs text-slate-600">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ message: string; devResetToken?: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authApi.forgotPassword({ email });
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md p-6">
        <div className="flex items-center gap-2 text-slate-900 mb-2">
          <KeyRound className="h-5 w-5 text-indigo-600" />
          <h1 className="text-lg font-bold">Reset Password</h1>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          Enter your work email to receive a password reset token.
        </p>

        {result ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              {result.message}
            </div>
            {result.devResetToken && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs">
                <div className="font-semibold text-amber-900">Dev Mode Reset Token:</div>
                <code className="mt-1 block break-all font-mono text-[11px] text-amber-800">
                  {result.devResetToken}
                </code>
                <Link
                  to={`/reset-password?token=${encodeURIComponent(result.devResetToken)}`}
                  className="mt-2 inline-block font-semibold text-indigo-600 hover:underline"
                >
                  Proceed to Reset Password →
                </Link>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <Button type="submit" className="w-full" loading={loading}>
              Request Reset Token
            </Button>
          </form>
        )}
        <div className="mt-4 text-center">
          <Link to="/login" className="text-xs font-medium text-indigo-600 hover:underline">
            Back to Sign In
          </Link>
        </div>
      </Card>
    </div>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const params = new URLSearchParams(window.location.search);
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authApi.resetPassword({ token, newPassword });
      dispatch(pushToast({ type: 'success', title: 'Password updated. Please sign in.' }));
      navigate('/login');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md p-6">
        <h1 className="text-lg font-bold text-slate-900 mb-1">Set New Password</h1>
        <p className="text-xs text-slate-500 mb-4">
          Password must be at least 8 characters with 1 uppercase letter and 1 number.
        </p>
        {error && (
          <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Reset Token</label>
            <input
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <Button type="submit" className="w-full" loading={loading}>
            Reset Password
          </Button>
        </form>
      </Card>
    </div>
  );
}
