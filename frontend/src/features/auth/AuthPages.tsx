import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ShieldCheck, ArrowRight, KeyRound, Sun, Moon } from 'lucide-react';
import { motion } from 'motion/react';
import { authApi } from '../../api/auth.api';
import { getApiErrorMessage } from '../../api/axiosClient';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setCredentials } from '../../store/slices/authSlice';
import { pushToast, toggleTheme } from '../../store/slices/uiSlice';
import { Button, Card } from '../../components/ui/UiPrimitives';
import { TIMINGS } from '../../design-system/motion';

function AuthShell({
  children,
  maxWidth = 'max-w-md',
}: {
  children: React.ReactNode;
  maxWidth?: string;
}) {
  const dispatch = useAppDispatch();
  const theme = useAppSelector((s) => s.ui.theme);

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-app px-4 py-12 text-primary">
      <button
        type="button"
        onClick={() => dispatch(toggleTheme())}
        aria-label="Toggle color theme"
        className="fixed right-5 top-5 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-subtle bg-surface text-secondary hover:bg-hover hover:text-primary transition-colors cursor-pointer"
      >
        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={TIMINGS.page}
        className={`w-full ${maxWidth} space-y-6`}
      >
        {children}
      </motion.div>
    </div>
  );
}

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
    <AuthShell maxWidth="max-w-md">
      <div className="text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-white font-semibold text-base tracking-tight">
          VC
        </div>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-primary">
          Sign in to VerdictCLM
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-secondary">
          Enterprise Contract Lifecycle Management
        </p>
      </div>

      <Card className="p-6 border-strong">
        {error && (
          <div className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">
              Work Email
            </label>
            <input
              type="email"
              {...register('email')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              placeholder="name@company.com"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-danger">{errors.email.message}</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-medium text-secondary">Password</label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-accent hover:text-accent-hover transition-colors"
              >
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              {...register('password')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              placeholder="••••••••"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-danger">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
            Sign In <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="mt-5 border-t border-subtle pt-4">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted mb-2.5">
            Demo Workspace Quick Fill · Acme Enterprise Corp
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
                className="rounded-md border border-subtle bg-elevated px-2.5 py-1 text-xs font-medium text-secondary hover:bg-hover hover:text-primary transition-colors cursor-pointer"
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <p className="text-center text-xs text-secondary">
        Setting up a new enterprise tenant?{' '}
        <Link to="/register" className="font-medium text-accent hover:underline">
          Register Organization
        </Link>
      </p>
    </AuthShell>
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
    <AuthShell maxWidth="max-w-lg">
      <div className="text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-white">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-primary">
          Provision Organization
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-secondary">
          Creates an isolated tenant with default departments, contract types, and RBAC roles.
        </p>
      </div>

      <Card className="p-6 border-strong">
        {error && (
          <div className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Organization Name *
              </label>
              <input
                {...register('organizationName')}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                placeholder="Global Corp Inc."
              />
              {errors.organizationName && (
                <p className="mt-1 text-xs text-danger">{errors.organizationName.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">Currency</label>
              <select
                {...register('defaultCurrency')}
                className="w-full rounded-lg border px-3 py-2 text-sm"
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
            <label className="block text-xs font-medium text-secondary mb-1.5">Industry</label>
            <input
              {...register('industry')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              placeholder="Financial Services, SaaS, Healthcare..."
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Admin First Name *
              </label>
              <input
                {...register('firstName')}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
              {errors.firstName && (
                <p className="mt-1 text-xs text-danger">{errors.firstName.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Admin Last Name *
              </label>
              <input
                {...register('lastName')}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
              {errors.lastName && (
                <p className="mt-1 text-xs text-danger">{errors.lastName.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">
              Admin Email *
            </label>
            <input
              type="email"
              {...register('email')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-danger">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">
              Password *
            </label>
            <input
              type="password"
              {...register('password')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              placeholder="Min 8 chars, 1 uppercase, 1 number"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-danger">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
            Create Organization Workspace
          </Button>
        </form>
      </Card>

      <p className="text-center text-xs text-secondary">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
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
    <AuthShell maxWidth="max-w-md">
      <Card className="p-6 border-strong">
        <div className="flex items-center gap-2.5 text-primary mb-1.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <KeyRound className="h-4 w-4" />
          </div>
          <h1 className="text-base font-semibold">Reset Password</h1>
        </div>
        <p className="text-xs text-secondary mb-4">
          Enter your work email to receive a password reset token.
        </p>

        {result ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-success/30 bg-success-soft p-3 text-xs text-success">
              {result.message}
            </div>
            {result.devResetToken && (
              <div className="rounded-lg border border-warning/30 bg-warning-soft p-3 text-xs">
                <div className="font-medium text-warning">Dev Mode Reset Token</div>
                <code className="mt-1 block break-all font-mono text-[11px] text-primary">
                  {result.devResetToken}
                </code>
                <Link
                  to={`/reset-password?token=${encodeURIComponent(result.devResetToken)}`}
                  className="mt-2 inline-block font-medium text-accent hover:underline"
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
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
            <Button type="submit" className="w-full" loading={loading}>
              Request Reset Token
            </Button>
          </form>
        )}
        <div className="mt-4 text-center">
          <Link to="/login" className="text-xs font-medium text-accent hover:underline">
            Back to Sign In
          </Link>
        </div>
      </Card>
    </AuthShell>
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
    <AuthShell maxWidth="max-w-md">
      <Card className="p-6 border-strong">
        <h1 className="text-base font-semibold text-primary mb-1">Set New Password</h1>
        <p className="text-xs text-secondary mb-4">
          Password must be at least 8 characters with 1 uppercase letter and 1 number.
        </p>
        {error && (
          <div className="mb-3 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-xs text-danger">
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">Reset Token</label>
            <input
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-secondary mb-1.5">New Password</label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
          <Button type="submit" className="w-full" loading={loading}>
            Reset Password
          </Button>
        </form>
      </Card>
    </AuthShell>
  );
}
