import type { EnquirySourceValue } from '@landsadda/shared-types';
import { createEnquirySchema } from '@landsadda/validation';
import { AlertCircle, CheckCircle2, Loader2, Send } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../../features/auth/AuthProvider';
import { submitEnquiry } from '../../features/enquiries/api';
import { errorMessage, fieldErrorsFrom } from '../../lib/form-errors';
import { buttonPrimary, cardClass, fieldErrorClass, inputClass, labelClass } from '../../lib/styles';

type EnquiryField = 'name' | 'phone' | 'email' | 'message';

interface EnquiryFormValues {
  name: string;
  phone: string;
  email: string;
  message: string;
  website: string;
}

export interface EnquiryFormProps {
  propertyId?: string;
  propertyReference?: string;
  source: EnquirySourceValue;
  defaultMessage?: string;
  title?: string;
  description?: string;
}

const FIELD_NAMES: EnquiryField[] = ['name', 'phone', 'email', 'message'];

export function EnquiryForm({
  propertyId,
  propertyReference,
  source,
  defaultMessage = '',
  title = 'Send an enquiry',
  description = 'Share your details and the team will get back to you about this property.',
}: EnquiryFormProps) {
  const { user } = useAuth();
  const [result, setResult] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EnquiryFormValues>({
    defaultValues: {
      name: user?.name ?? '',
      phone: user?.phone ?? '',
      email: user?.email ?? '',
      message: defaultMessage,
      website: '',
    },
  });

  async function onSubmit(values: EnquiryFormValues) {
    setResult(null);

    const parsed = createEnquirySchema.safeParse({
      name: values.name,
      phone: values.phone,
      email: values.email,
      message: values.message,
      website: values.website,
      source,
      ...(propertyId ? { propertyId } : {}),
      ...(propertyReference ? { propertyReference } : {}),
    });

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (typeof key === 'string' && (FIELD_NAMES as string[]).includes(key)) {
          setError(key as EnquiryField, { type: 'validation', message: issue.message });
        }
      }
      return;
    }

    try {
      const created = await submitEnquiry(parsed.data);
      setResult({
        kind: 'success',
        message: `Thank you, ${created.name.split(' ')[0]}. Your enquiry has been sent. The team will contact you soon.`,
      });
      reset({
        name: values.name,
        phone: values.phone,
        email: values.email,
        message: '',
        website: '',
      });
    } catch (error) {
      const fields = fieldErrorsFrom(error);
      let hasFieldError = false;

      for (const field of FIELD_NAMES) {
        const message = fields[field];
        if (message) {
          setError(field, { type: 'server', message });
          hasFieldError = true;
        }
      }

      if (!hasFieldError) {
        setResult({ kind: 'error', message: errorMessage(error) });
      }
    }
  }

  return (
    <section className={`${cardClass} p-6 sm:p-7`} aria-labelledby="enquiry-form-title">
      <h2 id="enquiry-form-title" className="text-lg font-semibold text-navy">
        {title}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{description}</p>

      {result ? (
        <div
          role={result.kind === 'error' ? 'alert' : 'status'}
          className={[
            'mt-5 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm',
            result.kind === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700',
          ].join(' ')}
        >
          {result.kind === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <p>{result.message}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="enquiry-name" className={labelClass}>
              Full name
            </label>
            <input
              id="enquiry-name"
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
            <label htmlFor="enquiry-phone" className={labelClass}>
              Mobile number
            </label>
            <input
              id="enquiry-phone"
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
        </div>

        <div>
          <label htmlFor="enquiry-email" className={labelClass}>
            Email address
          </label>
          <input
            id="enquiry-email"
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
          <label htmlFor="enquiry-message" className={labelClass}>
            Message
          </label>
          <textarea
            id="enquiry-message"
            rows={4}
            placeholder="Tell us what you are looking for, your budget and when you plan to visit."
            aria-invalid={errors.message ? true : undefined}
            className={inputClass + ' resize-y'}
            {...register('message')}
          />
          {errors.message ? <p className={fieldErrorClass}>{errors.message.message}</p> : null}
        </div>

        {/* Honeypot field: hidden from people, visible to simple bots. */}
        <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
          <label htmlFor="enquiry-website">Leave this field empty</label>
          <input
            id="enquiry-website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            {...register('website')}
          />
        </div>

        <button type="submit" disabled={isSubmitting} className={buttonPrimary + ' w-full sm:w-auto'}>
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          {isSubmitting ? 'Sending…' : 'Send enquiry'}
        </button>

        <p className="text-xs leading-relaxed text-slate-500">
          By sending this enquiry you agree to our{' '}
          <a href="/privacy-policy" className="font-medium text-navy underline underline-offset-2">
            Privacy Policy
          </a>
          . We share your enquiry only with the team that handles this property.
        </p>
      </form>
    </section>
  );
}
