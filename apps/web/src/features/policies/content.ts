export interface PolicySection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface PolicyDocument {
  slug: string;
  title: string;
  summary: string;
  updatedAt: string;
  sections: PolicySection[];
}

export const POLICY_UPDATED_AT = '2026-12-24';

export const POLICIES: PolicyDocument[] = [
  {
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    summary:
      'How LANDSADDA collects, uses and protects the personal details you share when you browse properties or send an enquiry.',
    updatedAt: POLICY_UPDATED_AT,
    sections: [
      {
        heading: 'Information we collect',
        paragraphs: [
          'We collect the details you give us directly, such as your name, email address, phone number and message when you create an account, send an enquiry or contact us.',
          'We also collect limited technical information automatically, such as your IP address, browser type and pages visited, to keep the service secure and understand how it is used.',
        ],
      },
      {
        heading: 'How we use your information',
        paragraphs: [
          'We use your details to create and manage your account, respond to your enquiries, share updates about properties you ask about and keep the platform safe.',
          'We do not sell your personal information. We share enquiry details only with the relevant seller, developer or agent so they can respond to your request, and with service providers who help us run the platform under appropriate safeguards.',
        ],
        bullets: [
          'To provide and improve the LANDSADDA website and services',
          'To route your property enquiry to the right seller, developer or agent',
          'To send service messages about your account or enquiries',
          'To detect fraud, abuse and security incidents',
          'To meet legal and regulatory requirements',
        ],
      },
      {
        heading: 'Cookies and local storage',
        paragraphs: [
          'We use browser storage to keep you signed in and remember basic preferences. You can clear this storage from your browser at any time, but some features may stop working.',
        ],
      },
      {
        heading: 'Data retention and security',
        paragraphs: [
          'We keep personal data only for as long as needed for the purposes described in this policy or as required by law. We use reasonable technical and organisational measures to protect it. No method of transmission or storage is fully secure, so please use a strong, unique password.',
        ],
      },
      {
        heading: 'Your rights',
        paragraphs: [
          'You may ask to access, correct or delete your personal information, or ask us to stop sending marketing messages. Send your request to hello@landsadda.com and we will respond as required by applicable law.',
        ],
      },
      {
        heading: 'Grievance contact',
        paragraphs: [
          'For privacy questions or complaints, write to hello@landsadda.com with the subject line "Privacy request". We will acknowledge your message and work with you to resolve the issue.',
        ],
      },
    ],
  },
  {
    slug: 'terms-of-use',
    title: 'Terms of Use',
    summary:
      'The rules for using LANDSADDA, including acceptable use, listing information and limits of our responsibility.',
    updatedAt: POLICY_UPDATED_AT,
    sections: [
      {
        heading: 'Acceptance of these terms',
        paragraphs: [
          'By using LANDSADDA, you agree to these Terms of Use and our Privacy Policy. If you do not agree, please do not use the platform.',
        ],
      },
      {
        heading: 'What LANDSADDA does',
        paragraphs: [
          'LANDSADDA is a discovery platform that helps people find and compare property listings in Telangana. We are not a party to any sale, purchase, rent or development agreement between users and sellers, developers or agents.',
          'Listing information is provided by sellers, developers and agents. We review listings but cannot guarantee that every detail is accurate, complete or current. Always verify documents, approvals and title independently before you pay money.',
        ],
      },
      {
        heading: 'Using your account',
        paragraphs: [
          'You must give accurate details when you create an account and keep your password safe. You are responsible for activity under your account. Tell us at once if you think someone else has access to it.',
        ],
      },
      {
        heading: 'Acceptable use',
        paragraphs: [
          'You agree not to misuse the platform. In particular, do not:',
        ],
        bullets: [
          'Send false, misleading or unlawful enquiries or listings',
          'Harass sellers, agents, developers or other users',
          'Scrape or copy the platform without written permission',
          'Attempt to break into the platform or interfere with its operation',
          'Use the platform for spam or automated bulk messages',
        ],
      },
      {
        heading: 'Content and intellectual property',
        paragraphs: [
          'The LANDSADDA name, logo, design and original content belong to us or our licensors. You may not copy or reuse them without permission. Sellers, developers and agents keep ownership of the content they upload and grant us permission to display it on the platform.',
        ],
      },
      {
        heading: 'Limitation of liability',
        paragraphs: [
          'To the extent permitted by law, LANDSADDA is not liable for indirect or consequential losses, or for losses arising from transactions or communications between users and sellers, developers or agents. Nothing in these terms limits rights that cannot be limited under applicable law.',
        ],
      },
      {
        heading: 'Changes to the service and these terms',
        paragraphs: [
          'We may update the platform and these terms from time to time. We will post the updated version on this page with a new date. Continued use after a change means you accept the updated terms.',
        ],
      },
      {
        heading: 'Governing law',
        paragraphs: [
          'These terms are governed by the laws of India. Courts in Hyderabad, Telangana have exclusive jurisdiction over disputes, subject to applicable law.',
        ],
      },
    ],
  },
  {
    slug: 'disclaimer',
    title: 'Disclaimer',
    summary:
      'Important notes about property information, approvals, prices and third-party links shown on LANDSADDA.',
    updatedAt: POLICY_UPDATED_AT,
    sections: [
      {
        heading: 'Information is for general guidance',
        paragraphs: [
          'Property listings, prices, areas, images, approval labels and descriptions on LANDSADDA are shared by sellers, developers and agents for general information. They are not an offer, invitation or legal advice.',
          'Prices and availability can change without notice. Always confirm current details directly with the seller, developer or agent before you act.',
        ],
      },
      {
        heading: 'Verify approvals and title',
        paragraphs: [
          'We show approval types and RERA numbers as provided in listing records. We do not guarantee that a layout, project or title is valid. Before paying any amount, verify the approval certificate, RERA registration, title documents and survey records with the concerned authority and a qualified lawyer.',
        ],
      },
      {
        heading: 'No guarantee of returns',
        paragraphs: [
          'LANDSADDA does not promise or guarantee any return, rental income or increase in value for any property. Any investment decision is yours alone. Consider your financial position and speak to a qualified adviser if needed.',
        ],
      },
      {
        heading: 'Images and third-party links',
        paragraphs: [
          'Images may be representative and may not show the exact current state of a property. The platform may link to third-party websites or services. We do not control those sites and are not responsible for their content or practices.',
        ],
      },
      {
        heading: 'Limitation of responsibility',
        paragraphs: [
          'To the extent permitted by law, LANDSADDA and its team are not liable for any loss or damage that results from relying on information on this platform or from any dealing with a seller, developer or agent. Use your own checks and professional advice before making a property decision.',
        ],
      },
      {
        heading: 'Report an issue',
        paragraphs: [
          'If you find a listing that looks wrong, misleading or unlawful, write to hello@landsadda.com. We will review the listing and take appropriate action.',
        ],
      },
    ],
  },
];

export function getPolicy(slug: string): PolicyDocument | undefined {
  return POLICIES.find((policy) => policy.slug === slug);
}
