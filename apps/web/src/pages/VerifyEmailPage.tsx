import type { OtpRequestResult } from '@landsadda/shared-types';
import { otpRequestSchema, otpVerifySchema } from '@landsadda/validation';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthShell, FormAlert } from '../components/auth/AuthShell';
import { Seo } from '../components/seo/Seo';
import { authApi } from '../features/auth/api';
import { errorMessage } from '../lib/form-errors';
import { buttonPrimary, buttonSecondary, fieldErrorClass, inputClass, labelClass } from '../lib/styles';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(searchParams.get('email')?.trim() ?? '');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [otpInfo, setOtpInfo] = useState<OtpRequestResult | null>(null);
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);

  async function sendCode() {
    setFormError(null);
    setEmailError(null);
    setCodeError(null);

    const parsed = otpRequestSchema.safeParse({
      identifier: email,
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
    });

    if (!parsed.success) {
      const issue = parsed.error.issues.find((item) => item.path[0] === 'identifier');
      setEmailError(issue?.message ?? 'Enter a valid email address');
      return;
    }

    setBusy(true);
    try {
      const result = await authApi.requestOtp(parsed.data);
      setEmail(parsed.data.identifier);
      setOtpInfo(result);
      setCode('');
      setStep('verify');
    } catch (error) {
      setFormError(errorMessage(error, 'Could not send the verification code. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setCodeError(null);

    const parsed = otpVerifySchema.safeParse({
      identifier: email,
      channel: 'EMAIL',
      purpose: 'EMAIL_VERIFICATION',
      code,
    });

    if (!parsed.success) {
      const issue = parsed.error.issues.find((item) => item.path[0] === 'code');
      setCodeError(issue?.message ?? 'Enter the 6-digit code');
      return;
    }

    setBusy(true);
    try {
      await authApi.verifyOtp(parsed.data);
      setVerified(true);
    } catch (error) {
      setFormError(errorMessage(error, 'The code could not be verified. Request a new code and try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Seo
        meta={{
          title: 'Verify email | LANDSADDA',
          description: 'Verify the email address linked to your LANDSADDA account.',
          path: '/verify-email',
          robots: 'noindex,follow',
        }}
      />
      <AuthShell
        title="Verify your email"
        description="Confirm your email address with a 6-digit code so we can keep your account secure."
        footer={
          <p>
            <Link to="/login" className="font-semibold text-white underline underline-offset-4">
              Back to sign in
            </Link>
          </p>
        }
      >
        {verified ? (
          <div className="space-y-5">
            <FormAlert kind="success">
              <span className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Your email address is verified. Sign in to continue to your account.
              </span>
            </FormAlert>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link to="/login" className={buttonPrimary + ' flex-1'}>
                Sign in
              </Link>
              <Link to="/account" className={buttonSecondary + ' flex-1'}>
                Go to account
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {formError ? <FormAlert>{formError}</FormAlert> : null}

            {step === 'request' ? (
              <form
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  void sendCode();
                }}
                className="space-y-4"
              >
                <div>
                  <label htmlFor="verify-email" className={labelClass}>
                    Email address
                  </label>
                  <input
                    id="verify-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    aria-invalid={emailError ? true : undefined}
                    className={inputClass}
                  />
                  {emailError ? <p className={fieldErrorClass}>{emailError}</p> : null}
                </div>

                <button type="submit" disabled={busy} className={buttonPrimary + ' w-full'}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  {busy ? 'Sending code…' : 'Send verification code'}
                </button>
              </form>
            ) : (
              <form onSubmit={(event) => void verifyCode(event)} noValidate className="space-y-4">
                <FormAlert kind="info">
                  A 6-digit code was sent to <strong>{email}</strong>. It expires in{' '}
                  {Math.max(1, Math.round((otpInfo?.expiresInSeconds ?? 600) / 60))} minutes.
                  {otpInfo?.devCode ? (
                    <>
                      {' '}
                      Development code: <strong className="tracking-[0.2em]">{otpInfo.devCode}</strong>
                    </>
                  ) : null}
                </FormAlert>

                <div>
                  <label htmlFor="verify-code" className={labelClass}>
                    Verification code
                  </label>
                  <input
                    id="verify-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder="6-digit code"
                    aria-invalid={codeError ? true : undefined}
                    className={inputClass + ' tracking-[0.3em]'}
                  />
                  {codeError ? <p className={fieldErrorClass}>{codeError}</p> : null}
                </div>

                <button type="submit" disabled={busy} className={buttonPrimary + ' w-full'}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                  {busy ? 'Verifying…' : 'Verify email'}
                </button>

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => void sendCode()}
                    disabled={busy}
                    className="font-semibold text-navy underline-offset-4 hover:underline disabled:opacity-60"
                  >
                    Resend code
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('request');
                      setOtpInfo(null);
                      setCode('');
                      setFormError(null);
                    }}
                    className="font-medium text-slate-500 underline-offset-4 hover:text-navy hover:underline"
                  >
                    Use a different email
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </AuthShell>
    </>
  );
}
