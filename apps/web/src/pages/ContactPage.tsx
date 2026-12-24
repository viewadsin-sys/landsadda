import { Clock, Mail, MapPin, MessageSquareText } from 'lucide-react';
import { useMemo } from 'react';
import { EnquiryForm } from '../components/enquiry/EnquiryForm';
import { Seo } from '../components/seo/Seo';
import { PageHero } from '../components/ui/States';
import { appConfig } from '../config/env';
import {
  breadcrumbStructuredData,
  organizationStructuredData,
  webPageStructuredData,
  type PageMeta,
} from '../lib/seo';
import { cardClass } from '../lib/styles';

export function ContactPage() {
  const meta = useMemo<PageMeta>(() => {
    const description =
      'Contact the LANDSADDA team for help with property search, listings or site visits in Hyderabad and Telangana.';
    return {
      title: 'Contact LANDSADDA | Property Enquiries and Support',
      description,
      path: '/contact',
      jsonLd: [
        breadcrumbStructuredData(
          [
            { name: 'Home', path: '/' },
            { name: 'Contact', path: '/contact' },
          ],
          appConfig.siteUrl,
        ),
        organizationStructuredData(appConfig.siteUrl),
        webPageStructuredData('Contact LANDSADDA', description, '/contact', appConfig.siteUrl),
      ],
    };
  }, []);

  return (
    <>
      <Seo meta={meta} />
      <PageHero
        eyebrow="Contact"
        title="Talk to the LANDSADDA team"
        description="Have a question about a property, your enquiry or your account? Send a message and we will get back to you."
      />

      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div className="space-y-5">
            <div className={`${cardClass} p-6`}>
              <h2 className="text-lg font-semibold text-navy">How to reach us</h2>
              <ul className="mt-5 space-y-5 text-sm">
                <li className="flex gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy text-gold-light">
                    <Mail className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block font-semibold text-navy">Email</span>
                    <a href="mailto:hello@landsadda.com" className="mt-0.5 block text-slate-600 hover:underline">
                      hello@landsadda.com
                    </a>
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy text-gold-light">
                    <MapPin className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block font-semibold text-navy">Service area</span>
                    <span className="mt-0.5 block text-slate-600">Hyderabad and Telangana, India</span>
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy text-gold-light">
                    <Clock className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block font-semibold text-navy">Office hours</span>
                    <span className="mt-0.5 block text-slate-600">Monday to Saturday, 9:30 am to 6:30 pm</span>
                  </span>
                </li>
              </ul>
            </div>

            <div className={`${cardClass} p-6`}>
              <div className="flex items-center gap-2 text-sm font-semibold text-navy">
                <MessageSquareText className="h-4 w-4 text-gold" aria-hidden="true" />
                Sending an enquiry about a property?
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                Use the enquiry form on the property page. It includes the property reference so the
                team can see exactly which listing you mean.
              </p>
            </div>

            <div className={`${cardClass} p-6`}>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Before you contact us
              </h2>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600">
                <li>· Include your budget, preferred location and timeline.</li>
                <li>· Mention the property title or link if your question is about a listing.</li>
                <li>· Do not share OTPs, passwords or bank details in an enquiry message.</li>
              </ul>
            </div>
          </div>

          <EnquiryForm
            source="CONTACT_PAGE"
            title="Send us a message"
            description="Fill in the form and the LANDSADDA team will reply by email or phone. Fields are checked before the message is sent."
          />
        </div>
      </section>
    </>
  );
}
