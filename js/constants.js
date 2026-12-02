/* Static reference lists used across the app. */
window.CRD = window.CRD || {};

CRD.C = {
  SCHEMA_VERSION: 1,

  STATUSES: ['Unverified', 'Partially Verified', 'Verified', 'Rejected'],

  INDUSTRIES: [
    'Photography training',
    'Video editing training',
    'Content creation training',
    'Filmmaking training',
    'Multi-discipline academy',
    'Production studio',
    'Studio rental',
    'Agency / services',
    'Other'
  ],

  CLASSIFICATIONS: [
    'Direct competitor',
    'Indirect competitor',
    'Potential competitor',
    'Reference / inspiration',
    'International inspiration'
  ],

  /* Where the BUSINESS is based. This is separate from where its ads are delivered. */
  EGYPT_PRESENCE: [
    'Unverified',
    'Verified: physically based in Egypt',
    'Verified: serves Egypt online only',
    'Outside Egypt (international)'
  ],
  EG_PHYSICAL: 'Verified: physically based in Egypt',
  EG_ONLINE: 'Verified: serves Egypt online only',
  EG_OUTSIDE: 'Outside Egypt (international)',

  /* Whether a specific AD was delivered in Egypt (Ads Library, country = EG). */
  DELIVERY_EG: ['Unknown', 'Yes: found with country = Egypt', 'No / not in Egypt'],

  BUSINESS_TYPES: [
    'Training academy', 'Independent trainer', 'Production studio', 'Studio rental',
    'Creative agency', 'Online platform', 'University / institute', 'Other'
  ],

  TRAINING_FORMATS: [
    'In-person', 'Online live', 'Recorded / self-paced', 'Hybrid',
    'Hands-on studio workshop', '1:1 coaching', 'Bootcamp / intensive'
  ],

  OFFER_TYPES: [
    { id: 'course', label: 'Course', training: true },
    { id: 'workshop', label: 'Practical workshop', training: true },
    { id: 'diploma', label: 'Diploma / program', training: true },
    { id: 'service', label: 'Service', training: false }
  ],

  REGISTRATION_METHODS: [
    'WhatsApp', 'Messenger', 'Website form', 'Phone call', 'Google Form', 'In person', 'Instagram DM'
  ],

  CREATIVE_FORMATS: ['Single image', 'Carousel', 'Video', 'Reel / vertical video', 'Collection', 'Text-only', 'Other'],

  AD_STATUSES: ['Active', 'Inactive', 'Unknown'],

  CTAS: ['Send message', 'Send WhatsApp message', 'Learn more', 'Sign up', 'Book now', 'Call now', 'Apply now', 'Shop now', 'Contact us', 'Get offer'],

  CITIES: [
    'Cairo', 'Giza', 'Alexandria', 'New Cairo', 'Nasr City', 'Heliopolis', 'Maadi', 'Mohandessin', 'Dokki',
    '6th of October', 'Sheikh Zayed', 'Mansoura', 'Tanta', 'Zagazig', 'Ismailia', 'Port Said', 'Suez',
    'Damanhour', 'Assiut', 'Minya', 'Sohag', 'Luxor', 'Aswan', 'Hurghada', 'Online only'
  ],

  CATEGORIES: [
    { id: 'photo', name: 'Photography & product photography',
      ar: ['كورسات تصوير', 'كورس تصوير', 'كورس تصوير فوتوغرافي', 'كورس تصوير منتجات', 'دبلومة تصوير'],
      en: ['photography course Egypt', 'product photography workshop Egypt', 'product photography course'] },
    { id: 'photo-workshop', name: 'Photography workshops & lighting',
      ar: ['ورشة تصوير', 'ورش تصوير في القاهرة', 'ورشة إضاءة'],
      en: ['photography workshop Cairo', 'photography workshop'] },
    { id: 'editing', name: 'Video editing',
      ar: ['كورسات مونتاج', 'كورس مونتاج للمبتدئين', 'كورس مونتاج', 'دبلومة مونتاج'],
      en: ['video editing course Egypt', 'video editing course'] },
    { id: 'premiere-davinci', name: 'Premiere Pro, After Effects & DaVinci Resolve',
      ar: ['كورس Adobe Premiere Pro', 'كورس After Effects', 'كورس بريمير', 'كورس دافينشي'],
      en: ['Premiere Pro course', 'DaVinci Resolve course'] },
    { id: 'content-reels', name: 'Content creation & Reels',
      ar: ['ورشة صناعة محتوى', 'كورسات صناعة المحتوى', 'كورس صناعة محتوى', 'صناعة الريلز', 'كورس كونتنت كريتور', 'تصوير ريلز بالموبايل'],
      en: ['content creation course Egypt', 'content production workshop Egypt', 'reels course'] },
    { id: 'writing', name: 'Content writing & copywriting',
      ar: ['كورس كتابة محتوى', 'ورشة كتابة إعلانية', 'كورسات كتابة المحتوى', 'كورس كتابة سكريبت'],
      en: ['content writing workshop Egypt', 'copywriting course Egypt'] },
    { id: 'filmmaking', name: 'Filmmaking & cinematography',
      ar: ['ورشة صناعة أفلام'],
      en: ['filmmaking workshop Cairo', 'cinematography course', 'videography course'] },
    { id: 'studio', name: 'Studio training & practical production',
      ar: ['استوديو تصوير وكورسات', 'مركز تدريب تصوير ومونتاج', 'أكاديمية تصوير', 'إيجار استوديو تصوير'],
      en: ['creative academy Egypt', 'media production training Egypt'] }
  ],

  INSIGHT_FIELDS: [
    { id: 'hook', label: 'Hook', q: 'How does the ad attract attention?' },
    { id: 'painPoint', label: 'Customer pain point', q: 'What problem or desire does it address?' },
    { id: 'audience', label: 'Target audience hypothesis', q: 'Who does the message appear to target, and what evidence supports this?' },
    { id: 'valueProp', label: 'Value proposition', q: 'What benefit is being promised?' },
    { id: 'offer', label: 'Offer', q: 'What makes the offer attractive?' },
    { id: 'creative', label: 'Creative strategy', q: 'How are visuals, demonstrations, testimonials or behind-the-scenes footage used?' },
    { id: 'cta', label: 'CTA', q: 'What action is the viewer encouraged to take?' },
    { id: 'strengths', label: 'Strengths', q: 'What appears strategically effective about the ad?' },
    { id: 'weaknesses', label: 'Weaknesses / open questions', q: 'What could be improved, based on the visible creative?' },
    { id: 'lesson', label: 'Actionable insight', q: 'What lesson could another marketer learn from this ad?' },
    { id: 'testIdea', label: 'Test idea', q: 'What alternative hook, offer, creative or audience could be tested?' },
    { id: 'evidence', label: 'Evidence & confidence', q: 'Which observations are directly visible, and which conclusions are hypotheses?' }
  ],

  BASIS: [
    { id: 'observed', label: 'Observed fact' },
    { id: 'interpretation', label: 'Interpretation' },
    { id: 'hypothesis', label: 'Hypothesis' }
  ],

  CONFIDENCE: ['Low', 'Medium', 'High'],

  /* Words that suggest performance claims which Ads Library data cannot prove. */
  CLAIM_WORDS: /(roas|profitab|high[- ]?convert|conversion rate|best[- ]?perform|winning ad|\bconverts\b|sales volume)/i,

  adLibrarySearchUrl(q) {
    return 'https://www.facebook.com/ads/library/?active_status=all&ad_type=all&country=EG&q=' +
      encodeURIComponent(q) + '&search_type=keyword_unordered&media_type=all';
  },

  allKeywords() {
    const out = [];
    CRD.C.CATEGORIES.forEach(c => { c.ar.forEach(k => out.push(k)); c.en.forEach(k => out.push(k)); });
    return out;
  },

  categoryName(id) {
    const c = CRD.C.CATEGORIES.find(x => x.id === id);
    return c ? c.name : id;
  },

  offerTypeLabel(id) {
    const t = CRD.C.OFFER_TYPES.find(x => x.id === id);
    return t ? t.label : id;
  }
};
