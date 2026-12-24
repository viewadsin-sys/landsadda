import { registerSchema } from '@landsadda/validation';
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

interface RegisterValues {
  name: string;
  email: string;
  phone: string;
  password: string;
}

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const redirect = safeRedirect(searchParams.get('redirect'));
  const { register: createSession, status } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    defaultValues: { name: '', email: '', phone: '', password: '' },
  });

  if (status === 'authenticated') {
    return <Navigate to={redirect} replace />;
  }

  async function onSubmit(values: RegisterValues) {
    setFormError(null);
    const parsed = registerSchema.safeParse({
      name: values.name,
      email: values.email,
      phone: values.phone.trim() ? values.phone : undefined,
      password: values.password,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'name' || key === 'email' || key === 'phone' || key === 'password') {
          setError(key, { type: 'validation', message: issue.message });
        }
      }
      return;
    }

    try {
      await createSession(parsed.data);
      navigate(redirect, { replace: true });
    } catch (error) {
      const fields = fieldErrorsFrom(error);
      let hasFieldError = false;
      for (const key of ['name', 'email', 'phone', 'password'] as const) {
        if (fields[key]) {
          setError(key, { type: 'server', message: fields[key] });
          hasFieldError = true;
        }
      }
      if (!hasFieldError) {
        setFormError(errorMessage(error, 'Could not create your account. Please try again.'));
      }
    }
  }

  const loginHref = redirect !== '/account' ? `/login?redirect=${encodeURIComponent(redirect)}` : '/login';

  return (
    <>
      <Seo
        meta={{
          title: 'Create an account | LANDSADDA',
          description: 'Create a free LANDSADDA account to save properties, track enquiries and get notifications.',
          path: '/register',
          robots: 'noindex,follow',
        }}
      />
      <AuthShell
        title="Create your account"
        description="Save your shortlist, track enquiries and get updates from the LANDSADDA team."
        footer={
          <p>
            Already have an account?{' '}
            <Link to={loginHref} className="font-semibold text-white underline underline-offset-4">
              Sign in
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
            <label htmlFor="register-name" className={labelClass}>
              Full name
            </label>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              placeholder="Your name"
              aria-invalid={errors.name ? true : undefined}
              className={inputClass}
              {...register('name')}
            />
            {errors.name ? <p className={fieldErrorClass}>{errors.name.message}</p> : null}
          </div>

          <div>
            <label htmlFor="register-email" className={labelClass}>
              Email address
            </label>
            <input
              id="register-email"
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
            <label htmlFor="register-phone" className={labelClass}>
              Mobile number <span className="font-normal normal-case text-slate-400">(optional)</span>
            </label>
            <input
              id="register-phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="10-digit mobile number"
              aria-invalid={errors.phone ? true : undefined}
              className={inputClass}
              {...register('phone')}
            />
            {errors.phone ? <p className={fieldErrorClass}>{errors.phone.message}</p> : null}
          </div>

          <div>
            <label htmlFor="register-password" className={labelClass}>
              Password
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="At least 8 characters with a letter and a number"
                aria-invalid={errors.password ? true : undefined}
                aria-describedby="register-password-hint"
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
            <p id="register-password-hint" className="mt-1 text-xs text-slate-500">
              Use at least 8 characters with one letter and one number.
            </p>
            {errors.password ? <p className={fieldErrorClass}>{errors.password.message}</p> : null}
          </div>

          <button type="submit" disabled={isSubmitting} className={buttonPrimary + ' w-full'}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </button>

          <p className="text-xs leading-relaxed text-slate-500">
            By creating an account you agree to our{' '}
            <Link to="/terms-of-use" className="font-medium text-navy underline underline-offset-2">
              Terms of Use
            </Link>{' '}
            and{' '}
            <Link to="/privacy-policy" className="font-medium text-navy underline underline-offset-2">
              Privacy Policy
            </Link>
            .
          </p>
        </form>
      </AuthShell>
    </>
  );
}
