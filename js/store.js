/*
 * Data layer. All reads/writes go through this module so a backend
 * (REST API, Supabase, Firebase...) can later replace `persist()` / `load()`
 * without touching the UI.
 *
 * Shape (schemaVersion 1):
 * { schemaVersion, meta: {...}, competitors: [Competitor] }
 * Competitor { id, isDemo, brandName, facebookUrl, instagramUrl, websiteUrl, city, cityVerified,
 *   businessType, industry, classification, serviceCategories[], trainingFormats[], targetAudience,
 *   researchNotes, opportunities, privateNotes, verificationStatus, verificationNotes, sourceUrls[],
 *   searchKeyword, dateCollected, lastVerified, logoImageId, createdAt, updatedAt, offers[Offer], ads[Ad] }
 * Offer { id, type, name, category, description, format, formatVerified, price, discount, registrationMethod, sourceUrl }
 * Ad { id, imageId, adLibraryUrl, sourceUrl, headline, adText, hook, offer, price, cta, creativeFormat, angle,
 *   status, startDate, lastChecked, dateCollected, searchKeyword, verificationStatus, verificationNotes,
 *   insights: { <fieldId>: { text, basis, confidence? } }, myConclusions }
 */
window.CRD = window.CRD || {};

CRD.Store = (() => {
  const KEY = 'crd.research.v1';
  const C = CRD.C;
  const { uid } = CRD.ui;
  let data = null;
  const listeners = [];

  /* ---------------- sanitising helpers ---------------- */
  const str = (v, max) => (v === null || v === undefined ? '' : String(v)).replace(/\u0000/g, '').trim().slice(0, max || 500);
  const long = v => str(v, 20000);
  const bool = v => v === true || v === 'true' || v === '1' || v === 1 || v === 'yes' || v === 'Yes';
  const date = v => {
    const s = str(v, 40);
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00'))) return s;
    const d = new Date(s);
    return isNaN(d) ? null : d.toISOString().slice(0, 10);
  };
  const isoTs = v => { const d = new Date(v); return v && !isNaN(d) ? d.toISOString() : new Date().toISOString(); };
  const list = v => (Array.isArray(v) ? v : CRD.CSV.splitList(v)).map(x => str(x, 300)).filter(Boolean);
  const oneOf = (v, allowed, fallback) => { const s = str(v); return allowed.includes(s) ? s : fallback; };
  const catIds = C.CATEGORIES.map(c => c.id);
  const catFrom = v => {
    const s = str(v);
    if (catIds.includes(s)) return s;
    const byName = C.CATEGORIES.find(c => c.name.toLowerCase() === s.toLowerCase());
    return byName ? byName.id : s;
  };

  /* Static images shipped with the site (data/...) or https links. */
  const assetPath = v => { const s = str(v, 500); return /^(data\/[\w./-]+\.(jpe?g|png|webp)|https:\/\/[^\s]+)$/i.test(s) && !s.includes('..') ? s : ''; };

  function url(v, field, errors) {
    const s = str(v, 2000);
    if (!s) return '';
    if (/^https?:\/\/[^\s]+$/i.test(s)) return s;
    if (/^(www\.|facebook\.com|fb\.com|instagram\.com)/i.test(s)) return 'https://' + s;
    errors.push(`${field}: "${s.slice(0, 60)}" is not a valid http(s) link`);
    return '';
  }

  function normInsights(raw) {
    const out = {};
    const r = raw && typeof raw === 'object' ? raw : {};
    C.INSIGHT_FIELDS.forEach(f => {
      const x = r[f.id];
      const obj = typeof x === 'string' ? { text: x } : (x && typeof x === 'object' ? x : {});
      out[f.id] = { text: long(obj.text), basis: oneOf(obj.basis, C.BASIS.map(b => b.id), '') };
      if (f.id === 'evidence') out[f.id].confidence = oneOf(obj.confidence, C.CONFIDENCE, '');
    });
    return out;
  }

  function normOffer(raw, errors) {
    const o = raw || {};
    return {
      id: str(o.id, 80) || uid('off'),
      type: oneOf(o.type, C.OFFER_TYPES.map(t => t.id), 'course'),
      name: str(o.name, 300),
      category: catFrom(o.category),
      description: long(o.description),
      format: str(o.format, 1000),
      formatVerified: bool(o.formatVerified),
      price: str(o.price, 200),
      discount: str(o.discount, 500),
      registrationMethod: str(o.registrationMethod, 200),
      sourceUrl: url(o.sourceUrl, 'Offer source link', errors)
    };
  }

  function normAd(raw, errors) {
    const a = raw || {};
    const d = k => { const v = date(a[k]); if (v === null) { errors.push(`Ad ${k}: invalid date`); return ''; } return v; };
    return {
      id: str(a.id, 80) || uid('ad'),
      imageId: str(a.imageId, 80),
      imageUrl: assetPath(a.imageUrl),
      advertiserName: str(a.advertiserName, 200),
      libraryId: str(a.libraryId, 40),
      adLibraryUrl: url(a.adLibraryUrl, 'Ad Library link', errors),
      sourceUrl: url(a.sourceUrl, 'Ad source link', errors),
      headline: str(a.headline, 1000),
      adText: long(a.adText),
      hook: str(a.hook, 1000),
      offer: str(a.offer, 1000),
      price: str(a.price, 200),
      cta: str(a.cta, 200),
      creativeFormat: str(a.creativeFormat, 100),
      angle: str(a.angle, 1000),
      deliveryEgypt: oneOf(a.deliveryEgypt, C.DELIVERY_EG, 'Unknown'),
      status: oneOf(a.status, C.AD_STATUSES, 'Unknown'),
      startDate: d('startDate'),
      lastChecked: d('lastChecked'),
      dateCollected: d('dateCollected'),
      searchKeyword: str(a.searchKeyword, 200),
      verificationStatus: oneOf(a.verificationStatus, C.STATUSES, 'Unverified'),
      verificationNotes: long(a.verificationNotes),
      insights: normInsights(a.insights),
      myConclusions: long(a.myConclusions)
    };
  }

  /* Returns { value, errors }. errors are blocking problems. */
  function normCompetitor(raw, opts) {
    const r = raw || {};
    const errors = [];
    const d = k => { const v = date(r[k]); if (v === null) { errors.push(`${k}: invalid date`); return ''; } return v; };
    const status = str(r.verificationStatus);
    if (status && !C.STATUSES.includes(status)) errors.push(`Verification status must be one of: ${C.STATUSES.join(', ')}`);
    const value = {
      id: (opts && opts.newId) ? uid('cmp') : (str(r.id, 80) || uid('cmp')),
      isDemo: bool(r.isDemo),
      brandName: str(r.brandName, 200),
      facebookUrl: url(r.facebookUrl, 'Facebook URL', errors),
      instagramUrl: url(r.instagramUrl, 'Instagram URL', errors),
      websiteUrl: url(r.websiteUrl, 'Website URL', errors),
      city: str(r.city, 120),
      cityVerified: bool(r.cityVerified),
      egyptPresence: oneOf(r.egyptPresence, C.EGYPT_PRESENCE, 'Unverified'),
      egyptEvidence: long(r.egyptEvidence),
      adLibraryUrl: url(r.adLibraryUrl, 'Ads Library page URL', errors),
      businessType: str(r.businessType, 120),
      industry: str(r.industry, 120),
      classification: str(r.classification, 120),
      serviceCategories: list(r.serviceCategories).map(catFrom),
      trainingFormats: list(r.trainingFormats),
      targetAudience: long(r.targetAudience),
      researchNotes: long(r.researchNotes),
      opportunities: long(r.opportunities),
      privateNotes: long(r.privateNotes),
      verificationStatus: C.STATUSES.includes(status) ? status : 'Unverified',
      verificationNotes: long(r.verificationNotes),
      sourceUrls: list(r.sourceUrls).map(u => url(u, 'Source URL', errors)).filter(Boolean),
      searchKeyword: str(r.searchKeyword, 200),
      dateCollected: d('dateCollected'),
      lastVerified: d('lastVerified'),
      logoImageId: str(r.logoImageId, 80),
      logoUrl: assetPath(r.logoUrl),
      origin: oneOf(r.origin, ['research', 'user'], 'user'),
      researchVersion: str(r.researchVersion, 40),
      createdAt: isoTs(r.createdAt),
      updatedAt: isoTs(r.updatedAt),
      offers: (Array.isArray(r.offers) ? r.offers : []).map(o => normOffer(o, errors)),
      ads: (Array.isArray(r.ads) ? r.ads : []).map(a => normAd(a, errors))
    };
    if (!value.brandName) errors.push('Brand name is required');
    return { value, errors };
  }

  /* Rules that keep the research honest. */
  function verificationProblems(c) {
    const out = [];
    if (c.isDemo && c.verificationStatus === 'Verified') out.push('Demo examples cannot be marked Verified.');
    if (c.verificationStatus === 'Verified') {
      if (!c.facebookUrl) out.push('A Verified competitor needs its Facebook Page URL.');
      if (!c.adLibraryUrl && !(c.ads || []).some(a => a.adLibraryUrl))
        out.push('A Verified competitor needs the original Meta Ads Library URL (on the profile or on at least one ad).');
      if (c.egyptPresence === 'Unverified') out.push('A Verified competitor needs its Egyptian market presence confirmed (or marked as outside Egypt).');
    }
    if (c.egyptPresence !== 'Unverified' && c.egyptPresence !== C.EG_OUTSIDE && !c.egyptEvidence)
      out.push('Describe the evidence of Egyptian presence (official Page, website, address, workshop announcement...).');
    if (c.egyptPresence === C.EG_OUTSIDE && ['Direct competitor', 'Indirect competitor', 'Potential competitor'].includes(c.classification))
      out.push('Businesses operating only outside Egypt cannot be Egyptian competitors. Classify them as "International inspiration".');
    if (c.cityVerified && c.city && c.egyptPresence === 'Unverified')
      out.push('A city cannot be marked verified while Egyptian presence is still Unverified.');
    return out;
  }
  function adVerificationProblems(a) {
    return a.verificationStatus === 'Verified' && !a.adLibraryUrl
      ? ['An ad marked Verified needs its original Meta Ads Library link.'] : [];
  }

  /* ---------------- persistence ---------------- */
  const blank = () => ({ schemaVersion: C.SCHEMA_VERSION, meta: { lastBackupAt: '', showDemo: false, lastSavedAt: '', researchVersion: '', researchSyncedAt: '', deletedResearchIds: [] }, competitors: [] });

  /* Published research shipped in data/competitors.json. */
  let published = null;
  async function fetchPublished() {
    try {
      const res = await fetch('data/competitors.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      published = {
        version: str(json.researchVersion, 40),
        meta: json,
        competitors: (json.competitors || []).map(c => {
          const v = normCompetitor(Object.assign({}, c, { origin: 'research', researchVersion: json.researchVersion })).value;
          v.isDemo = false;
          return v;
        })
      };
    } catch (e) {
      published = null;
      console.warn('Published research could not be loaded:', e.message);
    }
    return published;
  }

  /*
   * Merge published research into local data:
   * - new published records are added
   * - published records the user has not edited since the last sync are refreshed
   * - records the user edited locally are kept
   * - the old auto-seeded demo examples are removed
   */
  function syncPublished() {
    if (!published) return 0;
    if (data.meta.researchVersion === published.version) return 0;
    const removedIds = new Set(data.meta.deletedResearchIds || []);
    data.competitors = data.competitors.filter(c => !(c.isDemo && /^demo-/.test(c.id)));
    let changed = 0;
    published.competitors.forEach(p => {
      if (removedIds.has(p.id)) return;
      const local = data.competitors.find(c => c.id === p.id);
      if (!local) { data.competitors.push(p); changed++; return; }
      const editedLocally = data.meta.researchSyncedAt && local.updatedAt > data.meta.researchSyncedAt;
      if (!editedLocally) { data.competitors[data.competitors.indexOf(local)] = p; changed++; }
    });
    data.meta.researchVersion = published.version;
    data.meta.researchSyncedAt = new Date().toISOString();
    data.meta.showDemo = false;
    persist();
    return changed;
  }

  function load() {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { /* storage blocked */ }
    if (!raw) {
      data = blank();
      syncPublished();
      persist();
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      data = blank();
      Object.assign(data.meta, parsed.meta || {});
      data.competitors = (parsed.competitors || []).map(c => normCompetitor(c).value);
      syncPublished();
    } catch (e) {
      /* Keep the corrupt copy so nothing is silently lost. */
      try { localStorage.setItem(KEY + '.corrupt.' + Date.now(), raw); } catch (_) { /* ignore */ }
      data = blank();
      data.meta.demoSeeded = true;
      CRD.ui.toast('Saved data could not be read. A copy was kept; please import your latest backup.', 'error');
    }
  }

  function persist() {
    data.meta.lastSavedAt = new Date().toISOString();
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      CRD.ui.toast('Could not save: browser storage is full or blocked. Export a backup now.', 'error');
      return false;
    }
  }

  function commit() {
    const ok = persist();
    listeners.forEach(fn => fn());
    return ok;
  }

  /* ---------------- queries ---------------- */
  const all = () => data.competitors;
  const real = () => data.competitors.filter(c => !c.isDemo);
  const demo = () => data.competitors.filter(c => c.isDemo);
  const rank = c => (c.isDemo ? 100 : 0) + (c.egyptPresence === C.EG_OUTSIDE ? 50 : 0) +
    Math.max(0, C.STATUSES.indexOf(c.verificationStatus) === -1 ? 2 : [2, 1, 0, 3][C.STATUSES.indexOf(c.verificationStatus)]) * 3 +
    (c.egyptPresence === C.EG_PHYSICAL ? 0 : c.egyptPresence === C.EG_ONLINE ? 1 : 2);
  const isInternational = c => c.egyptPresence === C.EG_OUTSIDE || c.classification === 'International inspiration';
  const visible = () => (data.meta.showDemo ? data.competitors : real()).slice().sort((a, b) => rank(a) - rank(b));
  const get = id => data.competitors.find(c => c.id === id) || null;
  function findAd(adId) {
    for (const c of data.competitors) {
      const ad = c.ads.find(a => a.id === adId);
      if (ad) return { competitor: c, ad };
    }
    return null;
  }

  /* ---------------- mutations ---------------- */
  function saveCompetitor(input) {
    const existing = input.id ? get(input.id) : null;
    const merged = Object.assign({}, existing || {}, input);
    if (existing) { merged.offers = existing.offers; merged.ads = existing.ads; merged.isDemo = existing.isDemo; merged.createdAt = existing.createdAt; }
    else { merged.isDemo = false; merged.createdAt = new Date().toISOString(); }
    merged.updatedAt = new Date().toISOString();
    const { value, errors } = normCompetitor(merged);
    const problems = errors.concat(verificationProblems(value));
    if (problems.length) return { ok: false, errors: problems };
    if (existing) data.competitors[data.competitors.indexOf(existing)] = value;
    else data.competitors.unshift(value);
    if (existing && existing.logoImageId && existing.logoImageId !== value.logoImageId) CRD.Images.remove(existing.logoImageId);
    return { ok: commit(), value, errors: [] };
  }

  async function deleteCompetitor(id) {
    const c = get(id);
    if (!c) return;
    if (c.origin === 'research') data.meta.deletedResearchIds = (data.meta.deletedResearchIds || []).concat(c.id);
    data.competitors = data.competitors.filter(x => x.id !== id);
    commit();
    await CRD.Images.remove(c.logoImageId);
    for (const a of c.ads) await CRD.Images.remove(a.imageId);
  }

  function touch(c) { c.updatedAt = new Date().toISOString(); }

  function saveOffer(cid, input) {
    const c = get(cid);
    if (!c) return { ok: false, errors: ['Competitor not found'] };
    const errors = [];
    const value = normOffer(input, errors);
    if (!value.name) errors.push('Offer name is required');
    if (errors.length) return { ok: false, errors };
    const i = c.offers.findIndex(o => o.id === value.id);
    if (i >= 0) c.offers[i] = value; else c.offers.push(value);
    touch(c);
    return { ok: commit(), value, errors: [] };
  }

  function deleteOffer(cid, oid) {
    const c = get(cid);
    if (!c) return;
    c.offers = c.offers.filter(o => o.id !== oid);
    touch(c); commit();
  }

  function saveAd(cid, input) {
    const c = get(cid);
    if (!c) return { ok: false, errors: ['Competitor not found'] };
    const errors = [];
    const value = normAd(input, errors);
    const problems = errors.concat(adVerificationProblems(value));
    if (c.isDemo && value.verificationStatus === 'Verified') problems.push('Demo examples cannot be marked Verified.');
    if (problems.length) return { ok: false, errors: problems };
    const i = c.ads.findIndex(a => a.id === value.id);
    const old = i >= 0 ? c.ads[i] : null;
    if (i >= 0) c.ads[i] = value; else c.ads.push(value);
    touch(c);
    const ok = commit();
    if (old && old.imageId && old.imageId !== value.imageId) CRD.Images.remove(old.imageId);
    return { ok, value, errors: [] };
  }

  async function deleteAd(cid, adId) {
    const c = get(cid);
    if (!c) return;
    const ad = c.ads.find(a => a.id === adId);
    c.ads = c.ads.filter(a => a.id !== adId);
    touch(c); commit();
    if (ad) await CRD.Images.remove(ad.imageId);
  }

  function setPrivateNotes(cid, text) {
    const c = get(cid);
    if (!c) return false;
    c.privateNotes = long(text);
    touch(c);
    return commit();
  }

  function setShowDemo(v) { data.meta.showDemo = !!v; commit(); }

  async function removeDemo() {
    const d = demo();
    data.competitors = real();
    commit();
    for (const c of d) { await CRD.Images.remove(c.logoImageId); for (const a of c.ads) await CRD.Images.remove(a.imageId); }
    return d.length;
  }

  /* Re-adds the published research records (keeps the user's own records). */
  function restorePublished() {
    if (!published) return -1;
    const ids = new Set(published.competitors.map(c => c.id));
    data.competitors = data.competitors.filter(c => !ids.has(c.id)).concat(JSON.parse(JSON.stringify(published.competitors)));
    data.meta.deletedResearchIds = [];
    data.meta.researchVersion = published.version;
    data.meta.researchSyncedAt = new Date().toISOString();
    commit();
    return published.competitors.length;
  }

  async function resetAll() {
    data = blank();
    data.meta.researchVersion = published ? published.version : '';
    data.meta.researchSyncedAt = new Date().toISOString();
    data.meta.deletedResearchIds = published ? published.competitors.map(c => c.id) : [];
    await CRD.Images.clear();
    commit();
  }

  /* ---------------- import / export ---------------- */
  function exportObject(includeImages) {
    const out = {
      app: 'competitor-research-dashboard',
      schemaVersion: C.SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      note: 'Records with isDemo=true are invented examples, not research.',
      competitors: JSON.parse(JSON.stringify(data.competitors))
    };
    if (includeImages) {
      const used = new Set();
      data.competitors.forEach(c => { if (c.logoImageId) used.add(c.logoImageId); c.ads.forEach(a => a.imageId && used.add(a.imageId)); });
      out.images = CRD.Images.all().filter(r => used.has(r.id));
    }
    return out;
  }

  function markBackup() { data.meta.lastBackupAt = new Date().toISOString(); commit(); }

  const COMP_COLS = ['id', 'brandName', 'facebookUrl', 'instagramUrl', 'websiteUrl', 'city', 'cityVerified', 'egyptPresence', 'egyptEvidence', 'adLibraryUrl', 'businessType', 'industry',
    'classification', 'serviceCategories', 'trainingFormats', 'targetAudience', 'verificationStatus', 'verificationNotes',
    'sourceUrls', 'searchKeyword', 'dateCollected', 'lastVerified', 'researchNotes', 'opportunities', 'isDemo'];
  const OFFER_COLS = ['competitorId', 'competitorName', 'id', 'type', 'name', 'category', 'description', 'format', 'formatVerified',
    'price', 'discount', 'registrationMethod', 'sourceUrl'];
  const AD_COLS = ['competitorId', 'competitorName', 'id', 'adLibraryUrl', 'sourceUrl', 'headline', 'adText', 'hook', 'offer', 'price',
    'cta', 'creativeFormat', 'angle', 'deliveryEgypt', 'status', 'startDate', 'lastChecked', 'dateCollected', 'searchKeyword', 'verificationStatus',
    'verificationNotes', 'hasScreenshot']
    .concat(C.INSIGHT_FIELDS.flatMap(f => ['insight_' + f.id, 'insight_' + f.id + '_basis']))
    .concat(['insight_confidence', 'myConclusions']);

  function csvCompetitors() {
    return CRD.CSV.stringify(COMP_COLS, data.competitors.map(c => Object.assign({}, c,
      { serviceCategories: c.serviceCategories.map(C.categoryName) })));
  }
  function csvOffers() {
    const rows = [];
    data.competitors.forEach(c => c.offers.forEach(o => rows.push(Object.assign({ competitorId: c.id, competitorName: c.brandName }, o,
      { category: C.categoryName(o.category), type: o.type }))));
    return CRD.CSV.stringify(OFFER_COLS, rows);
  }
  function csvAds() {
    const rows = [];
    data.competitors.forEach(c => c.ads.forEach(a => {
      const r = Object.assign({ competitorId: c.id, competitorName: c.brandName, hasScreenshot: a.imageId ? 'yes' : 'no' }, a);
      C.INSIGHT_FIELDS.forEach(f => { r['insight_' + f.id] = a.insights[f.id].text; r['insight_' + f.id + '_basis'] = a.insights[f.id].basis; });
      r.insight_confidence = a.insights.evidence.confidence;
      rows.push(r);
    }));
    return CRD.CSV.stringify(AD_COLS, rows);
  }
  const csvTemplate = () => CRD.CSV.stringify(COMP_COLS.filter(c => c !== 'id' && c !== 'isDemo'), []);

  /*
   * Import. mode = 'merge' (update matching ids/brand names, add others) or 'replace'.
   * Imported records are always treated as research (isDemo=false) unless the file says otherwise.
   */
  async function importParsed(kind, payload, mode) {
    let incoming = [];
    const report = { added: 0, updated: 0, skipped: [], images: 0 };
    if (kind === 'json') {
      const arr = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.competitors) ? payload.competitors : null);
      if (!arr) throw new Error('JSON must be a backup file from this app or an array of competitors.');
      incoming = arr;
    } else {
      const { headers, records } = CRD.CSV.parse(payload);
      if (!headers.includes('brandName')) throw new Error('CSV must have a "brandName" column. Download the CSV template from this page.');
      incoming = records;
    }
    if (!incoming.length) throw new Error('The file contains no competitors.');

    const accepted = [];
    incoming.forEach((raw, i) => {
      const { value, errors } = normCompetitor(raw);
      const problems = errors.concat(verificationProblems(value));
      if (problems.length) report.skipped.push(`Row ${i + 1} (${value.brandName || 'no name'}): ${problems.join('; ')}`);
      else accepted.push(value);
    });
    if (!accepted.length) return report;

    if (mode === 'replace') {
      data.competitors = accepted;
      report.added = accepted.length;
    } else {
      accepted.forEach(v => {
        const match = data.competitors.find(c => c.id === v.id) ||
          data.competitors.find(c => !c.isDemo && c.brandName.toLowerCase() === v.brandName.toLowerCase());
        if (match) {
          /* CSV rows have no offers/ads columns: keep the existing ones. */
          if (kind === 'csv') { v.offers = match.offers; v.ads = match.ads; v.logoImageId = match.logoImageId; v.privateNotes = match.privateNotes; v.createdAt = match.createdAt; }
          v.id = match.id;
          v.updatedAt = new Date().toISOString();
          data.competitors[data.competitors.indexOf(match)] = v;
          report.updated++;
        } else {
          data.competitors.unshift(v);
          report.added++;
        }
      });
    }
    if (kind === 'json' && payload && Array.isArray(payload.images)) {
      for (const rec of payload.images) if (await CRD.Images.importRecord(rec)) report.images++;
    }
    commit();
    return report;
  }

  function stats() {
    const all_ = real();
    const r = all_.filter(c => !isInternational(c));
    const ads = r.reduce((n, c) => n + c.ads.length, 0);
    const count = (arr, key) => {
      const m = new Map();
      arr.forEach(x => { const k = key(x); if (k) m.set(k, (m.get(k) || 0) + 1); });
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    const insightComplete = a => C.INSIGHT_FIELDS.every(f => a.insights[f.id].text);
    return {
      total: r.length,
      verified: r.filter(c => c.verificationStatus === 'Verified').length,
      partial: r.filter(c => c.verificationStatus === 'Partially Verified').length,
      ads,
      offers: r.reduce((n, c) => n + c.offers.length, 0),
      adsAnalysed: r.reduce((n, c) => n + c.ads.filter(insightComplete).length, 0),
      byIndustry: count(r, c => c.industry || 'Not set'),
      byCity: count(r.filter(c => c.city && c.cityVerified), c => c.city),
      cityUnknown: r.filter(c => !(c.city && c.cityVerified)).length,
      byStatus: C.STATUSES.map(s => [s, r.filter(c => c.verificationStatus === s).length]),
      byCategory: C.CATEGORIES.map(cat => [cat.name, r.filter(c => c.serviceCategories.includes(cat.id)).length]),
      recentAdded: r.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
      recentUpdated: r.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5),
      demoCount: demo().length,
      international: all_.length - r.length,
      egyptPhysical: r.filter(c => c.egyptPresence === C.EG_PHYSICAL).length,
      egyptOnline: r.filter(c => c.egyptPresence === C.EG_ONLINE).length,
      egyptUnverified: r.filter(c => c.egyptPresence === 'Unverified').length,
      adsDeliveredEG: r.reduce((n, c) => n + c.ads.filter(a => a.deliveryEgypt === C.DELIVERY_EG[1]).length, 0)
    };
  }

  const insightCount = a => C.INSIGHT_FIELDS.filter(f => a.insights[f.id] && a.insights[f.id].text).length;

  return {
    load, all, isInternational, real, demo, visible, get, findAd, stats, insightCount,
    saveCompetitor, deleteCompetitor, saveOffer, deleteOffer, saveAd, deleteAd, setPrivateNotes,
    setShowDemo, removeDemo, restorePublished, resetAll, fetchPublished, publishedInfo: () => published && published.meta,
    exportObject, markBackup, csvCompetitors, csvOffers, csvAds, csvTemplate, importParsed,
    normInsights, meta: () => data.meta, onChange: fn => listeners.push(fn),
    storageBytes: () => { try { return (localStorage.getItem(KEY) || '').length * 2; } catch (e) { return 0; } }
  };
})();
