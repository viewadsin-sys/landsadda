import { resetPasswordSchema } from '@landsadda/validation';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthShell, FormAlert } from '../components/auth/AuthShell';
import { Seo } from '../components/seo/Seo';
import { authApi } from '../features/auth/api';
import { errorMessage, fieldErrorsFrom } from '../lib/form-errors';
import { buttonPrimary, fieldErrorClass, inputClass, labelClass } from '../lib/styles';

interface ResetValues {
  email: string;
  code: string;
  newPassword: string;
  confirmPassword: string;
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const initialEmail = searchParams.get('email') ?? '';
  const initialCode = searchParams.get('code') ?? '';
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    defaultValues: { email: initialEmail, code: initialCode, newPassword: '', confirmPassword: '' },
  });

  async function onSubmit(values: ResetValues) {
    setFormError(null);

    if (values.newPassword !== values.confirmPassword) {
      setError('confirmPassword', { type: 'validation', message: 'Passwords do not match' });
      return;
    }

    const parsed = resetPasswordSchema.safeParse({
      email: values.email,
      code: values.code,
      newPassword: values.newPassword,
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'email' || key === 'code' || key === 'newPassword') {
          setError(key, { type: 'validation', message: issue.message });
        }
      }
      return;
    }

    try {
      await authApi.resetPassword(parsed.data);
      setDone(true);
    } catch (error) {
      const fields = fieldErrorsFrom(error);
      let hasFieldError = false;
      for (const key of ['email', 'code', 'newPassword'] as const) {
        if (fields[key]) {
          setError(key, { type: 'server', message: fields[key] });
          hasFieldError = true;
        }
      }
      if (!hasFieldError) {
        setFormError(errorMessage(error, 'Could not reset your password. Please try again.'));
      }
    }
  }

  return (
    <>
      <Seo
        meta={{
          title: 'Reset password | LANDSADDA',
          description: 'Enter your reset code and choose a new password for your LANDSADDA account.',
          path: '/reset-password',
          robots: 'noindex,follow',
        }}
      />
      <AuthShell
        title="Choose a new password"
        description="Enter the 6-digit code from your reset email and set a new password."
        footer={
          <p>
            <Link to="/login" className="font-semibold text-white underline underline-offset-4">
              Back to sign in
            </Link>
          </p>
        }
      >
        {done ? (
          <div className="space-y-5">
            <FormAlert kind="success">
              <span className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Your password has been reset. You can now sign in with your new password.
              </span>
            </FormAlert>
            <Link to="/login" className={buttonPrimary + ' w-full'}>
              Sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {formError ? <FormAlert>{formError}</FormAlert> : null}

            <div>
              <label htmlFor="reset-email" className={labelClass}>
                Email address
              </label>
              <input
                id="reset-email"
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
              <label htmlFor="reset-code" className={labelClass}>
                Reset code
              </label>
              <input
                id="reset-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="6-digit code"
                aria-invalid={errors.code ? true : undefined}
                className={inputClass + ' tracking-[0.3em]'}
                {...register('code')}
              />
              {errors.code ? <p className={fieldErrorClass}>{errors.code.message}</p> : null}
            </div>

            <div>
              <label htmlFor="reset-password" className={labelClass}>
                New password
              </label>
              <input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters with a letter and a number"
                aria-invalid={errors.newPassword ? true : undefined}
                className={inputClass}
                {...register('newPassword')}
              />
              {errors.newPassword ? <p className={fieldErrorClass}>{errors.newPassword.message}</p> : null}
            </div>

            <div>
              <label htmlFor="reset-confirm" className={labelClass}>
                Confirm new password
              </label>
              <input
                id="reset-confirm"
                type="password"
                autoComplete="new-password"
                placeholder="Enter the new password again"
                aria-invalid={errors.confirmPassword ? true : undefined}
                className={inputClass}
                {...register('confirmPassword')}
              />
              {errors.confirmPassword ? <p className={fieldErrorClass}>{errors.confirmPassword.message}</p> : null}
            </div>

            <button type="submit" disabled={isSubmitting} className={buttonPrimary + ' w-full'}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {isSubmitting ? 'Resetting password…' : 'Reset password'}
            </button>
          </form>
        )}
      </AuthShell>
    </>
  );
}
