import { loginSchema } from '@landsadda/validation';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthShell, FormAlert } from '../components/auth/AuthShell';
import { Seo } from '../components/seo/Seo';
import { useAuth } from '../features/auth/AuthProvider';
import { safeRedirect } from '../features/auth/ProtectedRoute';
import { errorMessage, fieldErrorsFrom } from '../lib/form-errors';
import { buttonPrimary, fieldErrorClass, inputClass, labelClass } from '../lib/styles';

interface LoginValues {
  email: string;
  password: string;
}

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const redirect = safeRedirect(searchParams.get('redirect'));
  const { login, status } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ defaultValues: { email: '', password: '' } });

  if (status === 'authenticated') {
    return <Navigate to={redirect} replace />;
  }

  async function onSubmit(values: LoginValues) {
    setFormError(null);
    const parsed = loginSchema.safeParse(values);

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'email' || key === 'password') {
          setError(key, { type: 'validation', message: issue.message });
        }
      }
      return;
    }

    try {
      await login(parsed.data);
      navigate(redirect, { replace: true });
    } catch (error) {
      const fields = fieldErrorsFrom(error);
      if (fields.email) setError('email', { type: 'server', message: fields.email });
      if (fields.password) setError('password', { type: 'server', message: fields.password });
      if (!fields.email && !fields.password) {
        setFormError(errorMessage(error, 'Could not sign in. Check your email and password.'));
      }
    }
  }

  const registerHref = redirect !== '/account' ? `/register?redirect=${encodeURIComponent(redirect)}` : '/register';

  return (
    <>
      <Seo
        meta={{
          title: 'Sign in | LANDSADDA',
          description: 'Sign in to your LANDSADDA account to manage enquiries, favourites and notifications.',
          path: '/login',
          robots: 'noindex,follow',
        }}
      />
      <AuthShell
        title="Welcome back"
        description="Sign in to see your saved properties, enquiries and notifications."
        footer={
          <p>
            New to LANDSADDA?{' '}
            <Link to={registerHref} className="font-semibold text-white underline underline-offset-4">
              Create an account
            </Link>
          </p>
        }
      >
        {formError ? (
          <div className="mb-4">
            <FormAlert>{formError}</FormAlert>
          </div>
        ) : null}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <div>
            <label htmlFor="login-email" className={labelClass}>
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={errors.email ? true : undefined}
              className={inputClass}
              {...register('email')}
            />
            {errors.email ? <p className={fieldErrorClass}>{errors.email.message}</p> : null}
          </div>

          <div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="login-password" className={labelClass}>
                Password
              </label>
              <Link
                to="/forgot-password"
                className="mb-1.5 text-xs font-semibold text-navy hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                aria-invalid={errors.password ? true : undefined}
                className={inputClass + ' pr-11'}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-slate-500 hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
              >
                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
            {errors.password ? <p className={fieldErrorClass}>{errors.password.message}</p> : null}
          </div>

          <button type="submit" disabled={isSubmitting} className={buttonPrimary + ' w-full'}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <Link
            to="/verify-email"
            className="text-sm font-medium text-slate-600 underline-offset-4 hover:text-navy hover:underline"
          >
            Need to verify your email address?
          </Link>
        </div>
      </AuthShell>
    </>
  );
}
