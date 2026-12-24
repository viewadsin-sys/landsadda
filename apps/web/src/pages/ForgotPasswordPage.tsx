import type { OtpRequestResult } from '@landsadda/shared-types';
import { forgotPasswordSchema } from '@landsadda/validation';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { AuthShell, FormAlert } from '../components/auth/AuthShell';
import { Seo } from '../components/seo/Seo';
import { authApi } from '../features/auth/api';
import { errorMessage, fieldErrorsFrom } from '../lib/form-errors';
import { buttonPrimary, buttonSecondary, fieldErrorClass, inputClass, labelClass } from '../lib/styles';

interface ForgotValues {
  email: string;
}

export function ForgotPasswordPage() {
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ email: string; result: OtpRequestResult } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({ defaultValues: { email: '' } });

  async function onSubmit(values: ForgotValues) {
    setFormError(null);
    const parsed = forgotPasswordSchema.safeParse(values);

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'email') {
          setError('email', { type: 'validation', message: issue.message });
        }
      }
      return;
    }

    try {
      const result = await authApi.forgotPassword(parsed.data);
      setSent({ email: parsed.data.email, result });
    } catch (error) {
      const fields = fieldErrorsFrom(error);
      if (fields.email) setError('email', { type: 'server', message: fields.email });
      else setFormError(errorMessage(error, 'Could not send the reset code. Please try again.'));
    }
  }

  const resetParams = new URLSearchParams();
  if (sent) {
    resetParams.set('email', sent.email);
    if (sent.result.devCode) resetParams.set('code', sent.result.devCode);
  }
  const resetHref = `/reset-password${resetParams.toString() ? `?${resetParams.toString()}` : ''}`;

  return (
    <>
      <Seo
        meta={{
          title: 'Forgot password | LANDSADDA',
          description: 'Request a password reset code for your LANDSADDA account.',
          path: '/forgot-password',
          robots: 'noindex,follow',
        }}
      />
      <AuthShell
        title="Forgot your password?"
        description="Enter the email address linked to your account. We will send a 6-digit code to reset your password."
        footer={
          <p>
            Remember your password?{' '}
            <Link to="/login" className="font-semibold text-white underline underline-offset-4">
              Back to sign in
            </Link>
          </p>
        }
      >
        {sent ? (
          <div className="space-y-5">
            <FormAlert kind="success">
              If an account exists for <strong>{sent.email}</strong>, a password reset code has been
              sent. The code expires in {Math.max(1, Math.round(sent.result.expiresInSeconds / 60))}{' '}
              minutes.
            </FormAlert>

            {sent.result.devCode ? (
              <FormAlert kind="info">
                Development mode: use code <strong className="tracking-[0.2em]">{sent.result.devCode}</strong>{' '}
                on the next step. In production this code is sent by email.
              </FormAlert>
            ) : null}

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link to={resetHref} className={buttonPrimary + ' flex-1'}>
                Enter reset code
              </Link>
              <button
                type="button"
                onClick={() => setSent(null)}
                className={buttonSecondary + ' flex-1'}
              >
                Use another email
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {formError ? <FormAlert>{formError}</FormAlert> : null}

            <div>
              <label htmlFor="forgot-email" className={labelClass}>
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                aria-invalid={errors.email ? true : undefined}
                className={inputClass}
                {...register('email')}
              />
              {errors.email ? <p className={fieldErrorClass}>{errors.email.message}</p> : null}
            </div>

            <button type="submit" disabled={isSubmitting} className={buttonPrimary + ' w-full'}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {isSubmitting ? 'Sending code…' : 'Send reset code'}
            </button>
          </form>
        )}
      </AuthShell>
    </>
  );
}
