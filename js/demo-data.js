/*
 * DEMO EXAMPLES ONLY.
 * These records are invented to show how the dashboard is structured.
 * They are flagged with isDemo: true, are never counted in statistics,
 * and use obvious placeholder names, prices and links on purpose.
 * They do NOT describe any real business or advertisement.
 */
window.CRD = window.CRD || {};

CRD.demoData = function () {
  const today = new Date().toISOString().slice(0, 10);
  const ins = (text, basis) => ({ text, basis });
  return [
    {
      id: 'demo-c1',
      isDemo: true,
      brandName: '[DEMO] Example Lens Academy',
      facebookUrl: '', instagramUrl: '', websiteUrl: '',
      city: '', cityVerified: false, egyptPresence: 'Unverified', egyptEvidence: '', adLibraryUrl: '',
      businessType: 'Training academy',
      industry: 'Photography training',
      classification: 'Direct competitor',
      serviceCategories: ['photo', 'photo-workshop', 'studio'],
      trainingFormats: ['In-person', 'Hands-on studio workshop'],
      targetAudience: 'Example only: beginners who own a camera and small online sellers who shoot their own products.',
      researchNotes: 'This is a demo record that shows how a profile is organised. Replace it with verified research or delete it from Data & backup.',
      opportunities: 'Example only: no visible offer for mobile product photography, which could be an opening.',
      privateNotes: '',
      verificationStatus: 'Unverified',
      verificationNotes: 'Demo record: nothing here has been verified.',
      sourceUrls: [],
      searchKeyword: 'كورس تصوير منتجات',
      dateCollected: today, lastVerified: '',
      logoImageId: '',
      createdAt: today + 'T09:00:00.000Z', updatedAt: today + 'T09:00:00.000Z',
      offers: [
        { id: 'demo-o1', type: 'course', name: 'Example: Product Photography Basics', category: 'photo',
          description: 'Placeholder description of a beginner product photography course.',
          format: 'Example: in-person sessions with live product shooting', formatVerified: false,
          price: '[example price]', discount: '[example early-bird offer]', registrationMethod: 'WhatsApp', sourceUrl: '' },
        { id: 'demo-o2', type: 'workshop', name: 'Example: Studio Lighting Workshop', category: 'photo-workshop',
          description: 'Placeholder for a one-day practical lighting workshop.',
          format: 'Example: hands-on with studio strobes', formatVerified: false,
          price: '[example price]', discount: '', registrationMethod: 'Messenger', sourceUrl: '' },
        { id: 'demo-o3', type: 'service', name: 'Example: Studio rental by the hour', category: 'studio',
          description: 'Placeholder for a studio rental service.', format: '', formatVerified: false,
          price: '[example price]', discount: '', registrationMethod: 'Phone call', sourceUrl: '' }
      ],
      ads: [
        {
          id: 'demo-a1', imageId: '', adLibraryUrl: '', sourceUrl: '',
          headline: 'Example headline: Shoot your own products like a pro',
          adText: 'Example ad text. Real ad copy must be copied from the Ads Library, never written here.',
          hook: 'Example: before/after product photo comparison',
          offer: '[example early-bird offer]', price: '[example price]', cta: 'Send message',
          creativeFormat: 'Carousel', angle: 'Example: save money by not hiring a photographer',
          status: 'Unknown', startDate: '', lastChecked: '', dateCollected: today,
          searchKeyword: 'كورس تصوير منتجات', verificationStatus: 'Unverified', verificationNotes: 'Demo ad.',
          insights: {
            hook: ins('Example: a side-by-side of a phone snapshot vs. a lit product shot grabs attention.', 'observed'),
            painPoint: ins('Example: sellers paying for photography or getting low-quality product images.', 'interpretation'),
            audience: ins('Example: small online sellers. Evidence: the product types shown and the "your own products" wording.', 'hypothesis'),
            valueProp: ins('Example: professional-looking product photos without hiring a photographer.', 'observed'),
            offer: ins('Example: early-bird discount creates urgency.', 'interpretation'),
            creative: ins('Example: carousel walks through the setup step by step.', 'observed'),
            cta: ins('Example: Send message, so leads go to Messenger.', 'observed'),
            strengths: ins('Example: the visual proof makes the result concrete.', 'interpretation'),
            weaknesses: ins('Example: no schedule, location or class size shown.', 'observed'),
            lesson: ins('Example: show the transformation, not the equipment.', 'interpretation'),
            testIdea: ins('Example: test a mobile-only version aimed at sellers without cameras.', 'hypothesis'),
            evidence: { text: 'Example: format and CTA are visible. The audience is a hypothesis.', basis: 'observed', confidence: 'Low' }
          },
          myConclusions: ''
        },
        {
          id: 'demo-a2', imageId: '', adLibraryUrl: '', sourceUrl: '',
          headline: 'Example headline: Lighting workshop, limited seats',
          adText: 'Example ad text placeholder.',
          hook: 'Example: behind-the-scenes clip of a studio setup',
          offer: '', price: '[example price]', cta: 'Learn more',
          creativeFormat: 'Reel / vertical video', angle: 'Example: practical, hands-on learning',
          status: 'Unknown', startDate: '', lastChecked: '', dateCollected: today,
          searchKeyword: 'ورشة إضاءة', verificationStatus: 'Unverified', verificationNotes: 'Demo ad.',
          insights: {
            hook: ins('Example: behind-the-scenes footage of lights being set up.', 'observed'),
            painPoint: ins('', ''), audience: ins('', ''), valueProp: ins('', ''), offer: ins('', ''),
            creative: ins('Example: BTS footage shows that the training is practical.', 'interpretation'),
            cta: ins('Example: Learn more.', 'observed'),
            strengths: ins('', ''), weaknesses: ins('', ''), lesson: ins('', ''), testIdea: ins('', ''),
            evidence: { text: '', basis: '', confidence: '' }
          },
          myConclusions: ''
        }
      ]
    },
    {
      id: 'demo-c2',
      isDemo: true,
      brandName: '[DEMO] Example Edit Lab',
      facebookUrl: '', instagramUrl: '', websiteUrl: '',
      city: '', cityVerified: false, egyptPresence: 'Unverified', egyptEvidence: '', adLibraryUrl: '',
      businessType: 'Online platform',
      industry: 'Video editing training',
      classification: 'Indirect competitor',
      serviceCategories: ['editing', 'premiere-davinci', 'content-reels'],
      trainingFormats: ['Online live', 'Recorded / self-paced'],
      targetAudience: 'Example only: students and early-career content creators.',
      researchNotes: 'Demo record that shows an online-only competitor.',
      opportunities: 'Example only: no in-person or studio practice found.',
      privateNotes: '',
      verificationStatus: 'Unverified',
      verificationNotes: 'Demo record: nothing here has been verified.',
      sourceUrls: [],
      searchKeyword: 'video editing course',
      dateCollected: today, lastVerified: '',
      logoImageId: '',
      createdAt: today + 'T08:00:00.000Z', updatedAt: today + 'T08:00:00.000Z',
      offers: [
        { id: 'demo-o4', type: 'course', name: 'Example: Premiere Pro from zero', category: 'premiere-davinci',
          description: 'Placeholder for an online editing course.', format: 'Example: recorded lessons + weekly live Q&A',
          formatVerified: false, price: '[example price]', discount: '[example bundle offer]', registrationMethod: 'Website form', sourceUrl: '' }
      ],
      ads: [
        {
          id: 'demo-a3', imageId: '', adLibraryUrl: '', sourceUrl: '',
          headline: 'Example headline: Edit Reels that keep people watching',
          adText: 'Example ad text placeholder.',
          hook: 'Example: fast-cut montage showing editing tricks',
          offer: '[example bundle offer]', price: '', cta: 'Sign up',
          creativeFormat: 'Video', angle: 'Example: career / freelancing income',
          status: 'Unknown', startDate: '', lastChecked: '', dateCollected: today,
          searchKeyword: 'video editing course', verificationStatus: 'Unverified', verificationNotes: 'Demo ad.',
          insights: {
            hook: ins('Example: fast cuts in the first seconds.', 'observed'),
            painPoint: ins('Example: wanting to earn from freelance editing.', 'interpretation'),
            audience: ins('Example: students. Evidence: casual tone and the "first client" wording.', 'hypothesis'),
            valueProp: ins('', ''), offer: ins('', ''), creative: ins('', ''), cta: ins('Example: Sign up.', 'observed'),
            strengths: ins('', ''), weaknesses: ins('', ''), lesson: ins('', ''), testIdea: ins('', ''),
            evidence: { text: '', basis: '', confidence: '' }
          },
          myConclusions: ''
        }
      ]
    }
  ];
};
