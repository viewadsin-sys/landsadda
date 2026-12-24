export interface BlogSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readingMinutes: number;
  publishedAt: string;
  updatedAt?: string;
  author: string;
  sections: BlogSection[];
  relatedLinks?: Array<{ label: string; href: string }>;
}

/**
 * Editorial articles written for the LANDSADDA launch. Sprint 7 will connect
 * the WordPress content API. Until then these posts are bundled with the app so
 * the blog works during server rendering and static hosting.
 */
export const BLOG_POSTS: BlogPost[] = [
  {
    slug: 'hmda-dtcp-rera-approvals-explained',
    title: 'HMDA, DTCP and RERA approvals: what buyers should check in Telangana',
    excerpt:
      'Approval labels appear on almost every plot listing. Here is what HMDA, DTCP and RERA each cover, and which papers you should ask to see before you pay a token amount.',
    category: 'Buying Guide',
    readingMinutes: 6,
    publishedAt: '2026-11-18',
    author: 'LANDSADDA Editorial',
    sections: [
      {
        heading: 'Why the approval type matters',
        paragraphs: [
          'In Telangana, the approval on a layout decides whether the land can be sold as a plotted development and what rules apply to roads, open space and plot sizes. Two layouts can sit on the same road and carry very different paperwork.',
          'Treat the approval label as a starting point. Always match the label to the certificate, the layout plan and the survey numbers before you pay any amount.',
        ],
      },
      {
        heading: 'HMDA-approved layouts',
        paragraphs: [
          'The Hyderabad Metropolitan Development Authority (HMDA) approves layouts inside the Hyderabad Metropolitan Region. A valid HMDA approval usually comes with an approved layout plan that shows plot numbers, road widths and reserved open space.',
          'Ask for the approval letter, the sanctioned layout plan and the latest status of the layout. Check that the plot number and survey number on the plan match the documents the seller shows you.',
        ],
      },
      {
        heading: 'DTCP-approved layouts',
        paragraphs: [
          'Outside the HMDA region, layouts are generally approved by the Director of Town and Country Planning (DTCP) or the district-level authority. DTCP approvals follow similar rules for roads and open space, but the issuing office is different.',
          'Because the approving authority is different, verify the certificate with the office named on it. Do not accept a photocopy where the layout name, village and survey numbers are hard to read.',
        ],
      },
      {
        heading: 'RERA registration',
        paragraphs: [
          'The Real Estate (Regulation and Development) Act, 2016 requires many projects to register with the Telangana Real Estate Regulatory Authority (TS RERA). Registered projects receive a RERA number that is published on the project page.',
          'A RERA number alone does not prove that the land title is clean. It tells you the project is registered. Check the RERA record together with the title documents and the layout approval.',
        ],
      },
      {
        heading: 'A simple document checklist',
        paragraphs: [
          'Before you commit, collect and review the following papers. A lawyer who reviews land documents in Telangana can help you read them together.',
        ],
        bullets: [
          'Layout approval letter and sanctioned plan from HMDA, DTCP or the named authority',
          'RERA registration details for the project, if it is registered',
          'Title deed chain and encumbrance certificate for the survey numbers',
          'Latest adangal or pahani extracts for the land',
          'Layout and plot boundaries marked on the ground during a site visit',
          'Receipts and a clear payment schedule linked to registration milestones',
        ],
      },
      {
        heading: 'Use LANDSADDA to compare',
        paragraphs: [
          'Each property page on LANDSADDA shows the approval type, RERA number when provided by the seller and the location details. Use the filters on the properties page to compare HMDA, DTCP and RERA-approved options side by side.',
        ],
        // Links are rendered in the article footer.
      },
    ],
    relatedLinks: [
      { label: 'Browse HMDA-approved properties', href: '/properties?approvalType=HMDA' },
      { label: 'Browse open plots in Hyderabad', href: '/properties?category=OPEN_PLOTS' },
    ],
  },
  {
    slug: 'shadnagar-vs-kadthal-plot-buying-guide',
    title: 'Shadnagar or Kadthal: how to compare two growth corridors near Hyderabad',
    excerpt:
      'Both corridors sit along the southern growth belt of Hyderabad. Compare travel time, current listings and approval types instead of relying on sales claims.',
    category: 'Locations',
    readingMinutes: 5,
    publishedAt: '2026-12-02',
    author: 'LANDSADDA Editorial',
    sections: [
      {
        heading: 'Start with your daily travel',
        paragraphs: [
          'The best location is the one that fits your routine. Check the drive to your workplace at the same time of day you would travel. A short distance on a map can mean a long commute in peak hours.',
          'Use the location pages on LANDSADDA to see the properties listed in each corridor and compare the prices per square yard.',
        ],
      },
      {
        heading: 'Shadnagar in focus',
        paragraphs: [
          'Shadnagar is a growing town with a railway station, schools and a busy local market. Listings here range from gated villa plots to open plots near the highway.',
          'Ask sellers how water and electricity connections reach the plot, and check how internal roads are maintained. Visit during the rainy season if you can, so you can see drainage at first hand.',
        ],
      },
      {
        heading: 'Kadthal in focus',
        paragraphs: [
          'Kadthal sits close to the highway corridor south of the airport and has seen several plotted developments. Its appeal is often the combination of access and lower entry prices compared with areas closer to the city.',
          'Check the road frontage, the width of approach roads and whether the layout has a clear approval. Smaller layouts can have narrow internal roads, so read the sanctioned plan.',
        ],
      },
      {
        heading: 'Compare like with like',
        paragraphs: [
          'Price per square yard is a useful common measure. It becomes more useful when you also compare plot size, road width, approval type and distance from the main road. A cheaper plot on a narrow road may not be the better buy.',
        ],
        bullets: [
          'Compare price per square yard, not only the total price',
          'Check the approval type for each layout',
          'Visit at least one project at the same time on the same day',
          'Speak to two or three local owners about water and transport',
          'Confirm the survey numbers and boundaries on the ground',
        ],
      },
      {
        heading: 'Make a shortlist, then visit',
        paragraphs: [
          'Shortlist three or four plots on LANDSADDA, note the questions you want to ask, and plan site visits in one trip. A single day of visits gives you better comparison than weeks of phone calls.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Explore locations in Telangana', href: '/locations' },
      { label: 'View properties in Hyderabad', href: '/properties?location=hyderabad' },
    ],
  },
  {
    slug: 'first-time-plot-buyer-checklist',
    title: 'A first-time plot buyer checklist for Telangana',
    excerpt:
      'A practical list of questions to ask, documents to read and steps to follow from your first enquiry to the final registration.',
    category: 'Buying Guide',
    readingMinutes: 7,
    publishedAt: '2026-12-10',
    author: 'LANDSADDA Editorial',
    sections: [
      {
        heading: 'Before you shortlist',
        paragraphs: [
          'Decide your budget, including stamp duty and registration charges, and the amount you can pay upfront. Keep a reserve for boundary marking, fencing and any development work the seller does not cover.',
          'Set your travel limit and the amenities you will actually use. A long list of features can hide the details that matter, like road access and water.',
        ],
      },
      {
        heading: 'Questions for the seller or agent',
        paragraphs: [
          'Ask the same questions for every plot so you can compare answers easily.',
        ],
        bullets: [
          'What is the approval type and who issued it?',
          'Is the project registered with RERA? What is the number?',
          'What are the exact survey numbers and the plot boundaries?',
          'How wide is the road in front of the plot and inside the layout?',
          'How did the current owner get the land, and is the title chain complete?',
          'Are there any pending dues, loans or court cases on the land?',
          'What is the payment schedule and what does registration cost?',
          'Who maintains common areas and roads, and at what cost?',
        ],
      },
      {
        heading: 'Documents to review',
        paragraphs: [
          'Read the documents with a property lawyer before you pay a large amount. The lawyer should verify the title chain and check the approval records at the concerned office.',
          'Collect copies of the layout approval, sanctioned plan, RERA records, title deed chain, encumbrance certificate, latest pahani or adangal and tax receipts.',
        ],
      },
      {
        heading: 'The site visit',
        paragraphs: [
          'Walk the plot and its boundaries. Check the approach road, water sources, power lines, nearby developments and access to public transport. Speak to people living nearby about the area.',
          'Confirm that the plot seen on the ground matches the layout plan and the survey numbers in the documents.',
        ],
      },
      {
        heading: 'Payment and registration',
        paragraphs: [
          'Pay through banking channels and get a receipt for every payment. Link payments to clear milestones such as agreement, registration and handover.',
          'Register the sale deed at the sub-registrar office and collect the original registered deed. Update the land records and keep digital copies of every document.',
        ],
      },
      {
        heading: 'Keep comparing',
        paragraphs: [
          'You can keep shortlisted properties on LANDSADDA and send an enquiry from any property page. A clear written record of what you asked and what you were told will help you later.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Browse all properties', href: '/properties' },
      { label: 'Read the buyer enquiry guide', href: '/contact' },
    ],
  },
  {
    slug: 'villa-plots-and-apartments-how-to-choose',
    title: 'Villa plots and apartments: how to choose the right option for your family',
    excerpt:
      'Both formats can build long-term value. The right choice depends on how you plan to use the property, your timeline and how much maintenance you want to manage.',
    category: 'Investment',
    readingMinutes: 5,
    publishedAt: '2026-12-20',
    author: 'LANDSADDA Editorial',
    sections: [
      {
        heading: 'Think about how you will use it',
        paragraphs: [
          'A plot gives you the freedom to build at your own pace and design. An apartment gives you a ready home with shared upkeep. If you plan to rent out soon, check rental demand in the area for both formats.',
        ],
      },
      {
        heading: 'Plot ownership comes with work',
        paragraphs: [
          'With a plot you may need to pay for fencing, boundary marking, taxes and upkeep until you build. Check the rules of the layout about construction time limits and common area charges.',
          'Ask about water and electricity connections, drainage and road maintenance. These details affect the cost and comfort of living there later.',
        ],
      },
      {
        heading: 'What to check in an apartment',
        paragraphs: [
          'Check the approval and RERA registration, the carpet area and the maintenance charges. Read the builder agreement for handover dates, penalties and the amenities promised.',
          'Visit an existing project by the same builder if one is available. It can show you how the builder maintains common areas after handover.',
        ],
      },
      {
        heading: 'Compare on total cost',
        paragraphs: [
          'Include stamp duty, registration, maintenance deposit, parking and any development charges. A lower sticker price can carry higher overall costs.',
        ],
        bullets: [
          'Compare price per square yard for plots and price per square foot for apartments',
          'Ask for the all-inclusive cost in writing',
          'Check the approval type and RERA status',
          'Review the payment schedule before you sign',
        ],
      },
      {
        heading: 'Use the filters that fit your plan',
        paragraphs: [
          'On LANDSADDA you can filter by category, approval type, facing and price range. Save your shortlist and send an enquiry when you are ready to speak to the seller or agent.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Find villa plots', href: '/properties?category=VILLA_PLOTS' },
      { label: 'Find apartments', href: '/properties?category=APARTMENTS' },
    ],
  },
];

export function getBlogPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}

export function sortedBlogPosts(): BlogPost[] {
  return [...BLOG_POSTS].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
