/* Page renderers. Each returns an HTML string; app.js wires the events. */
window.CRD = window.CRD || {};

CRD.views = (() => {
  const C = CRD.C;
  const S = CRD.Store;
  const { esc, link, statusBadge, demoBadge, chip, chips, txt, multiline, fmtDate, initials, options } = CRD.ui;

  /* ---------------- shared state ---------------- */
  const state = {
    filters: { q: '', industry: '', category: '', city: '', classification: '', status: '', presence: '' },
    sort: 'priority',
    adFilters: { q: '', competitor: '', format: '', status: '', delivery: '' },
    insightFilter: { competitor: '', completeness: '' },
    compare: []
  };

  const presenceBadge = p => {
    const cls = p === C.EG_PHYSICAL ? 'st-verified' : p === C.EG_ONLINE ? 'st-partial' : p === C.EG_OUTSIDE ? 'st-intl' : 'st-unverified';
    const label = p === C.EG_PHYSICAL ? 'Egypt: physical presence verified' : p === C.EG_ONLINE ? 'Egypt: online only (verified)'
      : p === C.EG_OUTSIDE ? 'Outside Egypt' : 'Egypt presence unverified';
    return `<span class="badge ${cls}">${esc(label)}</span>`;
  };

  const logo = (c, size) => {
    const src = CRD.Images.get(c.logoImageId) || c.logoUrl;
    return src
      ? `<img class="avatar ${size || ''}" src="${src}" alt="${esc(c.brandName)} logo">`
      : `<span class="avatar ${size || ''} avatar-ph" aria-hidden="true">${esc(initials(c.brandName))}</span>`;
  };

  const cityLine = c => (c.city && c.cityVerified)
    ? `<span dir="auto">${esc(c.city)}</span>`
    : `<span class="muted">${c.city ? esc(c.city) + ' (unverified)' : 'City not verified'}</span>`;

  /* ---------------- filtering ---------------- */
  function haystack(c) {
    const parts = [c.brandName, c.city, c.businessType, c.industry, c.classification, c.targetAudience, c.researchNotes,
      c.opportunities, c.searchKeyword, c.egyptEvidence, c.serviceCategories.map(C.categoryName).join(' '), c.trainingFormats.join(' ')];
    c.offers.forEach(o => parts.push(o.name, o.description, o.format, o.price, o.discount, C.categoryName(o.category)));
    c.ads.forEach(a => parts.push(a.headline, a.adText, a.hook, a.offer, a.angle, a.cta, a.searchKeyword));
    return parts.join(' \u0001 ').toLowerCase();
  }

  function filterCompetitors(list, f) {
    const q = (f.q || '').trim().toLowerCase();
    return list.filter(c =>
      (!q || haystack(c).includes(q)) &&
      (!f.industry || c.industry === f.industry) &&
      (!f.category || c.serviceCategories.includes(f.category) || c.offers.some(o => o.category === f.category)) &&
      (!f.city || (f.city === '__unknown' ? !(c.city && c.cityVerified) : (c.cityVerified && c.city === f.city))) &&
      (!f.classification || c.classification === f.classification) &&
      (!f.status || c.verificationStatus === f.status) &&
      (!f.presence || c.egyptPresence === f.presence));
  }

  const filtersActive = f => Object.values(f).some(Boolean);

  function filterBar(prominent) {
    const f = state.filters;
    const cities = [...new Set(S.all().filter(c => c.city && c.cityVerified).map(c => c.city))].sort();
    return `
      <section class="filter-bar ${prominent ? 'prominent' : ''}" aria-label="Search and filters">
        <div class="search-wrap">
          <span aria-hidden="true">⌕</span>
          <input type="search" data-filter="q" value="${esc(f.q)}" dir="auto"
            placeholder="Search brands, courses, ad hooks, keywords, notes… (Arabic or English)" aria-label="Search competitors">
        </div>
        <div class="filters">
          <select data-filter="industry" aria-label="Industry">${options(C.INDUSTRIES, f.industry, 'All industries')}</select>
          <select data-filter="category" aria-label="Service category">${options(C.CATEGORIES.map(c => ({ id: c.id, label: c.name })), f.category, 'All service categories')}</select>
          <select data-filter="city" aria-label="City">${options(cities, f.city, 'All verified cities')}<option value="__unknown"${f.city === '__unknown' ? ' selected' : ''}>City not verified</option></select>
          <select data-filter="classification" aria-label="Classification">${options(C.CLASSIFICATIONS, f.classification, 'All classifications')}</select>
          <select data-filter="status" aria-label="Verification status">${options(C.STATUSES, f.status, 'All verification statuses')}</select>
          <select data-filter="presence" aria-label="Egyptian market presence">${options(C.EGYPT_PRESENCE, f.presence, 'Any Egypt presence')}</select>
          <button class="btn btn-ghost btn-sm" data-action="clear-filters" ${filtersActive(f) ? '' : 'disabled'}>Clear filters</button>
        </div>
      </section>`;
  }

  /* ---------------- banners ---------------- */
  function banners() {
    const out = [];
    const m = S.meta();
    const st = S.stats();
    if (m.showDemo && st.demoCount)
      out.push(`<div class="notice notice-demo"><strong>Demo examples are shown.</strong> ${st.demoCount} invented record(s) marked
        <em>DEMO EXAMPLE</em> show how the dashboard works. They are left out of every statistic.
        <button class="link-btn" data-action="toggle-demo-off">Hide demo examples</button></div>`);
    if (st.total) {
      const last = m.lastBackupAt ? new Date(m.lastBackupAt) : null;
      const days = last ? Math.floor((Date.now() - last) / 86400000) : null;
      if (!last || days >= 7)
        out.push(`<div class="notice notice-warn"><strong>${last ? `Last backup was ${days} days ago.` : 'You have not exported a backup yet.'}</strong>
          Research is stored only in this browser.
          <button class="link-btn" data-action="export-backup">Export a full backup now</button></div>`);
    }
    return out.join('');
  }

  /* ---------------- cards ---------------- */
  function competitorCard(c) {
    const services = c.offers.filter(o => o.type === 'service').map(o => o.name);
    const trainingCats = [...new Set(c.offers.filter(o => o.type !== 'service').map(o => C.categoryName(o.category)).filter(Boolean))];
    const mainServices = services.length ? services : c.serviceCategories.map(C.categoryName);
    const inCompare = state.compare.includes(c.id);
    return `
      <article class="card comp-card ${c.isDemo ? 'is-demo' : ''}">
        <header class="comp-head">
          ${logo(c)}
          <div class="comp-title">
            <h3 dir="auto"><a href="#/competitor/${esc(c.id)}">${esc(c.brandName)}</a></h3>
            <div class="badges">${demoBadge(c)}${statusBadge(c.verificationStatus)}</div>
          </div>
        </header>
        <div class="badges">${presenceBadge(c.egyptPresence)}${c.classification ? chip(c.classification, 'chip-outline') : ''}</div>
        <dl class="facts">
          <div><dt>City</dt><dd>${cityLine(c)}</dd></div>
          <div><dt>Facebook</dt><dd>${link(c.facebookUrl, 'Open Page') || '<span class="muted">Not recorded</span>'}</dd></div>
          <div><dt>Main services</dt><dd>${mainServices.length ? esc(mainServices.slice(0, 3).join(' · ')) + (mainServices.length > 3 ? ` <span class="muted">+${mainServices.length - 3}</span>` : '') : '<span class="muted">—</span>'}</dd></div>
          <div><dt>Course &amp; workshop categories</dt><dd class="chips">${chips(trainingCats.slice(0, 4))}</dd></div>
          <div><dt>Training format</dt><dd class="chips">${chips(c.trainingFormats.slice(0, 4), 'chip-soft')}</dd></div>
        </dl>
        <footer class="comp-foot">
          <span class="counts"><strong>${c.ads.length}</strong> ad${c.ads.length === 1 ? '' : 's'} · <strong>${c.offers.length}</strong> offer${c.offers.length === 1 ? '' : 's'}</span>
          <label class="compare-toggle"><input type="checkbox" data-action="toggle-compare" data-id="${esc(c.id)}" ${inCompare ? 'checked' : ''}> Compare</label>
          <a class="btn btn-sm btn-primary" href="#/competitor/${esc(c.id)}">Open profile</a>
        </footer>
      </article>`;
  }

  const emptyState = (title, body, actions) =>
    `<div class="empty"><h3>${title}</h3><p>${body}</p><div class="row-gap">${actions || ''}</div></div>`;

  function sortList(list) {
    if (state.sort === 'name') return list.slice().sort((a, b) => a.brandName.localeCompare(b.brandName));
    if (state.sort === 'updated') return list.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (state.sort === 'added') return list.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return list; /* S.visible() already puts verified Egyptian competitors first */
  }

  function competitorResults() {
    const list = sortList(filterCompetitors(S.visible(), state.filters));
    const egypt = list.filter(c => !S.isInternational(c));
    const intl = list.filter(c => S.isInternational(c));
    const verifiedEg = egypt.filter(c => c.egyptPresence === C.EG_PHYSICAL || c.egyptPresence === C.EG_ONLINE);
    const unverifiedEg = egypt.filter(c => !(c.egyptPresence === C.EG_PHYSICAL || c.egyptPresence === C.EG_ONLINE));
    if (!list.length) {
      return S.visible().length
        ? emptyState('No competitors match these filters', 'Try clearing a filter or searching another keyword.', '<button class="btn" data-action="clear-filters">Clear filters</button>')
        : emptyState('No competitors yet', 'Add your first competitor, import a CSV/JSON file, or start from the research keywords.',
          '<button class="btn btn-primary" data-action="add-competitor">+ Add competitor</button><a class="btn" href="#/research">Research keywords</a><a class="btn" href="#/data">Import data</a>');
    }
    return `
      <p class="result-count">${egypt.length} Egyptian-market record${egypt.length === 1 ? '' : 's'}
        (${verifiedEg.length} with verified Egyptian presence, ${unverifiedEg.length} unverified)${intl.length ? ` · ${intl.length} international` : ''}</p>
      <h2 class="section-title">Verified Egyptian presence <span class="muted small">address, city or venue confirmed by an ad or an independent source</span></h2>
      <div class="grid cards">${verifiedEg.map(competitorCard).join('') || '<p class="muted">No verified records match.</p>'}</div>
      ${unverifiedEg.length ? `<h2 class="section-title">Egyptian presence unverified <span class="muted small">Egyptian-market advertisers whose location is not yet confirmed</span></h2>
        <div class="grid cards">${unverifiedEg.map(competitorCard).join('')}</div>` : ''}
      ${intl.length ? `<h2 class="section-title">International inspiration <span class="muted small">Not in Egypt, so kept out of the competitor list and statistics</span></h2>
        <div class="grid cards">${intl.map(competitorCard).join('')}</div>` : ''}`;
  }

  /* ---------------- dashboard ---------------- */
  function bars(rows, total, emptyMsg) {
    if (!rows.length || !total) return `<p class="muted">${emptyMsg}</p>`;
    const max = Math.max(...rows.map(r => r[1]), 1);
    return `<ul class="bars">${rows.map(([k, v]) => `
      <li><span class="bar-label" dir="auto">${esc(k)}</span>
        <span class="bar-track"><span class="bar-fill" style="width:${(v / max) * 100}%"></span></span>
        <span class="bar-val">${v}</span></li>`).join('')}</ul>`;
  }

  function miniList(list, field) {
    if (!list.length) return '<p class="muted">Nothing yet.</p>';
    return `<ul class="mini-list">${list.map(c => `
      <li><a href="#/competitor/${esc(c.id)}" dir="auto">${esc(c.brandName)}</a>
        ${statusBadge(c.verificationStatus)}<span class="muted small">${fmtDate(c[field])}</span></li>`).join('')}</ul>`;
  }

  function dashboard() {
    const st = S.stats();
    const kpi = (label, value, sub) => `<div class="kpi"><span class="kpi-label">${label}</span><span class="kpi-value">${value}</span>${sub ? `<span class="kpi-sub">${sub}</span>` : ''}</div>`;
    const fActive = filtersActive(state.filters);
    return `
      ${banners()}
      ${filterBar(true)}
      <div id="results" ${fActive ? '' : 'hidden'}>${fActive ? competitorResults() : ''}</div>
      <section class="kpis" aria-label="Key numbers">
        ${kpi('Egyptian-market competitors', st.total, st.international ? `${st.international} international kept separately` : 'Real records only, demos excluded')}
        ${kpi('Verified competitors', st.verified, `${st.partial} partially verified`)}
        ${kpi('Egypt presence verified', st.egyptPhysical + st.egyptOnline, `${st.egyptPhysical} physical · ${st.egyptOnline} online only · ${st.egyptUnverified} unverified`)}
        ${kpi('Collected ads', st.ads, `${st.adsDeliveredEG} confirmed delivered in Egypt`)}
        ${kpi('Documented offers', st.offers, 'Courses, workshops and services')}
        ${kpi('Ads fully analysed', st.adsAnalysed, 'All 12 insight fields filled')}
      </section>
      ${st.total === 0 ? emptyState('No verified research stored yet',
        'All numbers on this page come from your saved records, so they stay at zero until you add real competitors. Demo examples are never counted.',
        '<button class="btn btn-primary" data-action="add-competitor">+ Add competitor</button><a class="btn" href="#/research">Open research keywords</a><a class="btn" href="#/data">Import CSV / JSON</a>') : ''}
      <div class="grid two">
        <section class="card"><h2 class="card-title">Competitors by industry</h2>${bars(st.byIndustry, st.total, 'No competitors recorded yet.')}</section>
        <section class="card"><h2 class="card-title">Competitors by city <span class="muted small">verified cities only</span></h2>
          ${bars(st.byCity, st.byCity.length, 'No verified cities yet.')}
          ${st.total ? `<p class="muted small">${st.cityUnknown} competitor(s) without a verified city.</p>` : ''}</section>
        <section class="card"><h2 class="card-title">Competitors by service category</h2>${bars(st.byCategory.filter(r => r[1]), st.total, 'No categories assigned yet.')}</section>
        <section class="card"><h2 class="card-title">Verification status</h2>${bars(st.byStatus, st.total, 'No competitors recorded yet.')}</section>
        <section class="card"><h2 class="card-title">Recently added</h2>${miniList(st.recentAdded, 'createdAt')}</section>
        <section class="card"><h2 class="card-title">Recently updated research</h2>${miniList(st.recentUpdated, 'updatedAt')}</section>
      </div>`;
  }

  /* ---------------- competitors list ---------------- */
  function competitors() {
    return `
      ${banners()}
      ${filterBar(false)}
      <div class="toolbar">
        <label class="inline">Sort
          <select data-action="sort">${options([
            { id: 'priority', label: 'Verified Egyptian first' }, { id: 'updated', label: 'Recently updated' },
            { id: 'added', label: 'Recently added' }, { id: 'name', label: 'Name A–Z' }], state.sort)}</select></label>
        <span class="muted small">Order never reflects quality: no ranking by ad or follower count.</span>
      </div>
      <div id="results">${competitorResults()}</div>`;
  }

  /* ---------------- ad cards & preview ---------------- */
  const adSrc = a => CRD.Images.get(a.imageId) || a.imageUrl || '';
  function adThumb(a, big) {
    const src = adSrc(a);
    return src
      ? `<img class="${big ? 'preview-img' : 'ad-img'}" src="${src}" alt="Ad screenshot${a.headline ? ': ' + esc(a.headline.slice(0, 80)) : ''}" loading="lazy">`
      : `<div class="${big ? 'preview-img' : 'ad-img'} ad-ph"><span>No screenshot uploaded</span></div>`;
  }

  function adCard(c, a) {
    const n = S.insightCount(a);
    return `
      <article class="card ad-card ${c.isDemo ? 'is-demo' : ''}">
        <button class="ad-open" data-action="preview-ad" data-ad="${esc(a.id)}" aria-label="Open larger preview">${adThumb(a)}</button>
        <div class="ad-body">
          <div class="badges">${demoBadge(c)}${statusBadge(a.verificationStatus)}${a.creativeFormat ? chip(a.creativeFormat, 'chip-soft') : ''}</div>
          <a class="ad-comp" href="#/competitor/${esc(c.id)}" dir="auto">${esc(c.brandName)}</a>
          <p class="ad-hook" dir="auto">${esc(a.hook || a.headline || 'No hook recorded')}</p>
          <div class="ad-meta">
            <span>${a.status === 'Active' ? '● Active' : a.status === 'Inactive' ? '○ Inactive' : 'Status unknown'}</span>
            <span title="Delivered in Egypt">${a.deliveryEgypt === C.DELIVERY_EG[1] ? 'EG ✓' : a.deliveryEgypt === C.DELIVERY_EG[2] ? 'Not EG' : 'EG ?'}</span>
            <span class="${n === 12 ? 'ok-text' : ''}">${n}/12 insights</span>
          </div>
          ${link(a.adLibraryUrl, 'View in Meta Ads Library', 'ext small')}
        </div>
      </article>`;
  }

  function insightBlock(a, compact) {
    const AR = C.AR;
    return `<div class="insights ${compact ? 'compact' : ''}" dir="rtl" lang="ar">${C.INSIGHT_FIELDS.map((f, i) => {
      const x = a.insights[f.id] || {};
      const basis = C.BASIS.find(b => b.id === x.basis);
      const claim = x.text && C.CLAIM_WORDS.test(x.text);
      return `<div class="insight ${x.text ? '' : 'empty-insight'}">
        <div class="insight-head"><span class="insight-n">${i + 1}</span><strong>${esc(AR.insightLabels[f.id] || f.label)}</strong>
          ${basis ? `<span class="basis basis-${basis.id}">${esc(AR.t('basis', basis.id))}</span>` : ''}
          ${f.id === 'evidence' && x.confidence ? `<span class="basis">مستوى الثقة: ${esc(AR.t('confidence', x.confidence))}</span>` : ''}</div>
        ${x.text ? `<p class="pre" dir="auto">${esc(x.text)}</p>` : `<p class="muted small">${esc(AR.insightQuestions[f.id] || f.q)}</p>`}
        ${claim ? '<p class="claim-warn">⚠ يذكر أداءً (ROAS أو أرباح أو Conversions). مكتبة الإعلانات لا تُظهر ذلك، فاحتفظ به فقط إذا كان لديك دليل خارجي.</p>' : ''}
      </div>`;
    }).join('')}
    ${a.myConclusions ? `<div class="insight mine"><div class="insight-head"><strong>استنتاجاتي (My Conclusions)</strong></div><p class="pre" dir="auto">${esc(a.myConclusions)}</p></div>` : ''}
    </div>`;
  }

  function adDetails(c, a) {
    const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    return `<dl class="facts facts-wide">
      ${row('Competitor', `<a href="#/competitor/${esc(c.id)}" data-close-modal dir="auto">${esc(c.brandName)}</a> ${demoBadge(c)}`)}
      ${row('Ad Library link', link(a.adLibraryUrl) || '<span class="muted">Not recorded</span>')}
      ${row('Original source link', link(a.sourceUrl) || '<span class="muted">Not recorded</span>')}
      ${row('Headline', txt(a.headline))}
      ${row('Ad text', multiline(a.adText))}
      ${row('Main hook', txt(a.hook))}
      ${row('Offer', txt(a.offer))}
      ${row('Price', txt(a.price))}
      ${row('CTA', txt(a.cta))}
      ${row('Creative format', txt(a.creativeFormat))}
      ${row('Campaign message / angle', txt(a.angle))}
      ${row('Delivered in Egypt', txt(a.deliveryEgypt))}
      ${row('Ad status', txt(a.status))}
      ${row('Start date', a.startDate ? fmtDate(a.startDate) : '<span class="muted">Not recorded</span>')}
      ${row('Last checked', a.lastChecked ? fmtDate(a.lastChecked) : '<span class="muted">Not recorded</span>')}
      ${row('Date collected', a.dateCollected ? fmtDate(a.dateCollected) : '<span class="muted">Not recorded</span>')}
      ${row('Search keyword', txt(a.searchKeyword))}
      ${row('Verification', statusBadge(a.verificationStatus) + (a.verificationNotes ? `<div class="pre small" dir="auto">${esc(a.verificationNotes)}</div>` : ''))}
    </dl>`;
  }

  function adPreviewBody(c, a) {
    const siblings = c.ads;
    const idx = siblings.findIndex(x => x.id === a.id);
    return `
      <div class="preview">
        <div class="preview-media">
          ${adSrc(a) ? `<a href="${esc(adSrc(a))}" target="_blank" rel="noopener" title="Open full size">${adThumb(a, true)}</a>` : adThumb(a, true)}
          <div class="row-gap">
            <button class="btn btn-sm" data-action="upload-ad-image" data-cid="${esc(c.id)}" data-ad="${esc(a.id)}">${adSrc(a) ? 'Replace screenshot' : 'Upload screenshot'}</button>
            ${siblings.length > 1 ? `<span class="muted small">Ad ${idx + 1} of ${siblings.length}</span>
              <button class="btn btn-sm" data-action="preview-ad" data-ad="${esc(siblings[(idx - 1 + siblings.length) % siblings.length].id)}">‹ Prev</button>
              <button class="btn btn-sm" data-action="preview-ad" data-ad="${esc(siblings[(idx + 1) % siblings.length].id)}">Next ›</button>` : ''}
          </div>
        </div>
        <div class="preview-info">
          ${adDetails(c, a)}
          <h3 class="section-sub" dir="rtl" lang="ar">تحليلات الإعلان (Advertising Insights) <span class="muted small">${S.insightCount(a)}/12 حقل مكتمل</span></h3>
          ${insightBlock(a, true)}
        </div>
      </div>`;
  }

  function adsPage() {
    const f = state.adFilters;
    const comps = S.visible();
    const q = f.q.trim().toLowerCase();
    const items = [];
    comps.forEach(c => c.ads.forEach(a => {
      if (f.competitor && c.id !== f.competitor) return;
      if (f.format && a.creativeFormat !== f.format) return;
      if (f.status && a.status !== f.status) return;
      if (f.delivery && a.deliveryEgypt !== f.delivery) return;
      if (q && ![a.headline, a.adText, a.hook, a.offer, a.angle, a.cta, a.searchKeyword, c.brandName].join(' ').toLowerCase().includes(q)) return;
      items.push(adCard(c, a));
    }));
    return `
      ${banners()}
      <section class="filter-bar" aria-label="Ad filters">
        <div class="search-wrap"><span aria-hidden="true">⌕</span>
          <input type="search" data-adfilter="q" value="${esc(f.q)}" dir="auto" placeholder="Search ad text, hooks, offers, CTAs…" aria-label="Search ads"></div>
        <div class="filters">
          <select data-adfilter="competitor" aria-label="Competitor">${options(comps.map(c => ({ id: c.id, label: c.brandName })), f.competitor, 'All competitors')}</select>
          <select data-adfilter="format" aria-label="Creative format">${options(C.CREATIVE_FORMATS, f.format, 'All formats')}</select>
          <select data-adfilter="status" aria-label="Ad status">${options(C.AD_STATUSES, f.status, 'Any status')}</select>
          <select data-adfilter="delivery" aria-label="Delivered in Egypt">${options(C.DELIVERY_EG, f.delivery, 'Any delivery')}</select>
        </div>
      </section>
      <p class="result-count">${items.length} ad${items.length === 1 ? '' : 's'}. Click an ad for a larger preview.</p>
      ${items.length ? `<div class="grid ads">${items.join('')}</div>` :
        emptyState('No ads here yet', 'Open a competitor profile and add ads from the Meta Ads Library (country: Egypt). Upload a screenshot when the creative cannot be downloaded.', '<a class="btn" href="#/competitors">Go to competitors</a>')}`;
  }

  /* ---------------- insights page ---------------- */
  function tally(ads, key) {
    const m = new Map();
    ads.forEach(a => { const v = (a[key] || '').trim(); if (v) m.set(v, (m.get(v) || 0) + 1); });
    return [...m.entries()].sort((x, y) => y[1] - x[1]).slice(0, 8);
  }

  function insightsPage() {
    const f = state.insightFilter;
    const comps = S.visible();
    const realAds = [];
    S.real().filter(c => !S.isInternational(c)).forEach(c => c.ads.forEach(a => realAds.push(a)));
    const rows = [];
    comps.forEach(c => c.ads.forEach(a => {
      if (f.competitor && c.id !== f.competitor) return;
      const n = S.insightCount(a);
      if (f.completeness === 'complete' && n < 12) return;
      if (f.completeness === 'incomplete' && n === 12) return;
      rows.push(`
        <article class="card insight-card ${c.isDemo ? 'is-demo' : ''}">
          <header class="insight-card-head">
            <button class="thumb-btn" data-action="preview-ad" data-ad="${esc(a.id)}" aria-label="Preview ad">${adThumb(a)}</button>
            <div>
              <div class="badges">${demoBadge(c)}${statusBadge(a.verificationStatus)}<span class="chip ${n === 12 ? 'chip-ok' : ''}">${n}/12 insights</span></div>
              <h3 dir="auto"><a href="#/competitor/${esc(c.id)}">${esc(c.brandName)}</a></h3>
              <p class="muted" dir="auto">${esc(a.headline || a.hook || 'Untitled ad')}</p>
            </div>
            <button class="btn btn-sm btn-primary" data-action="edit-insights" data-cid="${esc(c.id)}" data-ad="${esc(a.id)}">Edit insights</button>
          </header>
          ${insightBlock(a, true)}
        </article>`);
    }));
    const pat = (title, key) => `<section class="card"><h3 class="card-title">${title}</h3>${bars(tally(realAds, key), realAds.length, 'No real ads recorded yet.')}</section>`;
    return `
      ${banners()}
      <div class="notice" dir="rtl" lang="ar"><strong>كيف تقرأ التحليلات:</strong> كل حقل مُصنَّف كـ <span class="basis basis-observed">حقيقة ملاحَظة</span>
        أو <span class="basis basis-interpretation">تفسير</span> أو <span class="basis basis-hypothesis">فرضية</span>.
        مكتبة الإعلانات لا تُظهر النتائج، لذلك لا تسجّل أي إعلان على أنه مربح أو بـ ROAS مرتفع أو يحقق Conversions دون دليل خارجي.</div>
      <h2 class="section-title" dir="rtl" lang="ar">الأنماط المتكررة في الإعلانات المجمّعة <span class="muted small">إعلانات حقيقية من السوق المصري فقط</span></h2>
      <div class="grid three" dir="rtl" lang="ar">${pat('أشكال الـ Creative', 'creativeFormat')}${pat('الـ CTAs', 'cta')}${pat('زوايا الحملات (Creative Angles)', 'angle')}</div>
      <section class="filter-bar compact-bar">
        <div class="filters">
          <select data-insfilter="competitor" aria-label="Competitor">${options(comps.map(c => ({ id: c.id, label: c.brandName })), f.competitor, 'All competitors')}</select>
          <select data-insfilter="completeness" aria-label="Completeness">${options([{ id: 'incomplete', label: 'Incomplete analysis' }, { id: 'complete', label: 'Complete (12/12)' }], f.completeness, 'All ads')}</select>
        </div>
      </section>
      ${rows.length ? `<div class="stack">${rows.join('')}</div>` : emptyState('No ads to analyse', 'Add ads to a competitor first. Each ad gets a 12-part structured analysis.', '')}`;
  }

  /* ---------------- profile ---------------- */
  const NR = '<span class="muted">غير مسجّل</span>';
  const arTxt = (v, multi) => (v ? (multi ? `<div class="pre" dir="auto">${esc(v)}</div>` : `<span dir="auto">${esc(v)}</span>`) : NR);

  function offerRow(c, o) {
    return `
      <article class="offer">
        <header class="offer-head">
          <div><h4 dir="auto">${esc(o.name)}</h4>
            <div class="badges">${chip(C.AR.t('offerTypes', o.type), 'chip-outline')}${o.category ? chip(C.AR.t('categories', o.category), 'chip-soft') : ''}</div></div>
          <div class="row-gap">
            <button class="btn btn-sm" data-action="edit-offer" data-cid="${esc(c.id)}" data-offer="${esc(o.id)}">Edit</button>
            <button class="btn btn-sm btn-ghost-danger" data-action="delete-offer" data-cid="${esc(c.id)}" data-offer="${esc(o.id)}">Delete</button>
          </div>
        </header>
        <dl class="facts facts-wide" dir="rtl" lang="ar">
          <div><dt>الوصف</dt><dd>${arTxt(o.description, true)}</dd></div>
          <div><dt>الأنشطة العملية / شكل التدريب</dt><dd>${o.format ? `<span dir="auto">${esc(o.format)}</span> ${o.formatVerified ? '<span class="badge st-verified">موثّق</span>' : '<span class="badge st-unverified">غير موثّق</span>'}` : NR}</dd></div>
          <div><dt>السعر المنشور</dt><dd>${arTxt(o.price)}</dd></div>
          <div><dt>الخصم / العرض الخاص (Offers & Discounts)</dt><dd>${arTxt(o.discount)}</dd></div>
          <div><dt>طريقة التسجيل</dt><dd>${arTxt(o.registrationMethod)}</dd></div>
          <div><dt>المصدر</dt><dd>${link(o.sourceUrl) || '<span class="muted">لا يوجد رابط مصدر</span>'}</dd></div>
        </dl>
      </article>`;
  }

  function profile(id) {
    const c = S.get(id);
    if (!c) return { title: 'Not found', html: emptyState('Competitor not found', 'It may have been deleted.', '<a class="btn" href="#/competitors">Back to competitors</a>') };
    const services = c.offers.filter(o => o.type === 'service');
    const training = c.offers.filter(o => o.type !== 'service');
    const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    const noLink = '<span class="muted">Not recorded</span>';
    const arNR = '<span class="muted">غير مسجّل</span>';
    const html = `
      ${c.isDemo ? '<div class="notice notice-demo"><strong>DEMO EXAMPLE.</strong> This record is invented to show the layout. It is not research and is left out of all statistics.</div>' : ''}
      ${S.isInternational(c) ? '<div class="notice"><strong>International inspiration.</strong> This business is recorded as outside Egypt, so it is kept out of the Egyptian competitor list and statistics.</div>' : ''}
      <header class="profile-head card">
        ${logo(c, 'lg')}
        <div class="profile-title">
          <h2 dir="auto">${esc(c.brandName)}</h2>
          <div class="badges">${demoBadge(c)}${statusBadge(c.verificationStatus)}${presenceBadge(c.egyptPresence)}${c.classification ? chip(c.classification, 'chip-outline') : ''}</div>
          <div class="row-gap links">${link(c.facebookUrl, 'Facebook Page')}${link(c.instagramUrl, 'Instagram')}${link(c.websiteUrl, 'Website')}${link(c.adLibraryUrl, 'Ads Library')}</div>
        </div>
        <div class="profile-actions">
          <button class="btn btn-primary" data-action="edit-competitor" data-cid="${esc(c.id)}">Edit profile</button>
          <label class="compare-toggle btn"><input type="checkbox" data-action="toggle-compare" data-id="${esc(c.id)}" ${state.compare.includes(c.id) ? 'checked' : ''}> Compare</label>
          <button class="btn btn-ghost-danger" data-action="delete-competitor" data-cid="${esc(c.id)}">Delete</button>
        </div>
      </header>

      <nav class="subnav" aria-label="Profile sections">
        <a href="#sec-overview" data-scroll>أ. نظرة عامة</a><a href="#sec-offers" data-scroll>ب. العروض (${c.offers.length})</a>
        <a href="#sec-ads" data-scroll>C. Ads (${c.ads.length})</a><a href="#sec-insights" data-scroll>د. التحليلات</a>
        <a href="#sec-sources" data-scroll>E. Sources &amp; verification</a><a href="#sec-notes" data-scroll>F. Private notes</a>
      </nav>

      <section class="card" id="sec-overview" dir="rtl" lang="ar">
        <h2 class="card-title">أ. نظرة عامة على النشاط (Business Overview)</h2>
        <dl class="facts facts-grid">
          ${row('اسم البراند', `<span dir="auto">${esc(c.brandName)}</span>`)}
          ${row('صفحة فيسبوك', link(c.facebookUrl) || arNR)}
          ${row('إنستجرام', link(c.instagramUrl) || arNR)}
          ${row('الموقع الإلكتروني', link(c.websiteUrl) || arNR)}
          ${row('صفحة Meta Ads Library', link(c.adLibraryUrl) || arNR)}
          ${row('الموقع الجغرافي', (c.city && c.cityVerified) ? `<span dir="auto">${esc(c.city)}</span>` : `<span class="muted" dir="auto">${c.city ? esc(c.city) + ' (غير موثّقة)' : 'المدينة غير موثّقة'}</span>`)}
          ${row('الوجود في السوق المصري', `<span class="badge ${c.egyptPresence === C.EG_PHYSICAL ? 'st-verified' : c.egyptPresence === C.EG_ONLINE ? 'st-partial' : c.egyptPresence === C.EG_OUTSIDE ? 'st-intl' : 'st-unverified'}">${esc(C.AR.t('presence', c.egyptPresence))}</span>` + (c.egyptEvidence ? `<div class="pre small" dir="auto">${esc(c.egyptEvidence)}</div>` : ''))}
          ${row('نوع النشاط (Business Model)', c.businessType ? esc(C.AR.t('businessTypes', c.businessType)) : arNR)}
          ${row('المجال', c.industry ? esc(C.AR.t('industries', c.industry)) : arNR)}
          ${row('فئات الخدمات', `<span class="chips">${chips(c.serviceCategories.map(x => C.AR.t('categories', x)))}</span>`)}
          ${row('أشكال التدريب', `<span class="chips">${chips(c.trainingFormats.map(x => C.AR.t('formats', x)), 'chip-soft')}</span>`)}
          ${row('الجمهور المستهدف (Target Audience)', c.targetAudience ? `<div class="pre" dir="auto">${esc(c.targetAudience)}</div>` : arNR)}
        </dl>
        <dl class="facts facts-wide">
          ${row('ملاحظات البحث', c.researchNotes ? `<div class="pre" dir="auto">${esc(c.researchNotes)}</div>` : arNR)}
          ${row('الفرص لاستراتيجيتي (Positioning)', c.opportunities ? `<div class="pre" dir="auto">${esc(c.opportunities)}</div>` : arNR)}
        </dl>
      </section>

      <section class="card" id="sec-offers">
        <div class="card-title-row"><h2 class="card-title" dir="rtl" lang="ar">ب. ماذا يقدّمون (What They Offer)</h2>
          <button class="btn btn-sm btn-primary" data-action="add-offer" data-cid="${esc(c.id)}">+ Add offer</button></div>
        <h3 class="section-sub" dir="rtl" lang="ar">المنتجات التدريبية <span class="muted small">كورسات، ورش، دبلومات</span></h3>
        ${training.length ? training.map(o => offerRow(c, o)).join('') : '<p class="muted" dir="rtl">لا توجد منتجات تدريبية مسجّلة.</p>'}
        <h3 class="section-sub" dir="rtl" lang="ar">الخدمات</h3>
        ${services.length ? services.map(o => offerRow(c, o)).join('') : '<p class="muted" dir="rtl">لا توجد خدمات مسجّلة.</p>'}
      </section>

      <section class="card" id="sec-ads">
        <div class="card-title-row"><h2 class="card-title">C. Their advertisements</h2>
          <button class="btn btn-sm btn-primary" data-action="add-ad" data-cid="${esc(c.id)}">+ Add ad</button></div>
        ${c.ads.length ? `<div class="grid ads">${c.ads.map(a => `
          <div class="ad-wrap">${adCard(c, a)}
            <div class="row-gap ad-actions">
              <button class="btn btn-sm" data-action="edit-ad" data-cid="${esc(c.id)}" data-ad="${esc(a.id)}">Edit ad</button>
              <button class="btn btn-sm" data-action="edit-insights" data-cid="${esc(c.id)}" data-ad="${esc(a.id)}">Insights</button>
              <button class="btn btn-sm btn-ghost-danger" data-action="delete-ad" data-cid="${esc(c.id)}" data-ad="${esc(a.id)}">Delete</button>
            </div></div>`).join('')}</div>`
          : `<p class="muted">No ads collected. Search the <a class="ext" href="${esc(C.adLibrarySearchUrl(c.brandName.replace(/\[DEMO\]/, '').trim()))}" target="_blank" rel="noopener">Meta Ads Library (Egypt, all ads)</a> for this brand.</p>`}
      </section>

      <section class="card" id="sec-insights" dir="rtl" lang="ar">
        <h2 class="card-title">د. تحليلات الإعلانات (Advertising Insights)</h2>
        ${c.ads.length ? c.ads.map((a, i) => `
          <details class="insight-details" ${i === 0 ? 'open' : ''}>
            <summary><span><span>إعلان ${i + 1}: </span><bdi dir="auto">${esc(a.headline || a.hook || 'بدون عنوان')}</bdi></span><span class="muted small">${S.insightCount(a)}/12</span></summary>
            <p class="small muted">زاوية الحملة (Creative Angle): <bdi dir="auto">${esc(a.angle || '—')}</bdi></p>
            <div class="row-gap"><button class="btn btn-sm btn-primary" data-action="edit-insights" data-cid="${esc(c.id)}" data-ad="${esc(a.id)}">تعديل التحليلات</button></div>
            ${insightBlock(a)}
          </details>`).join('') : '<p class="muted">تظهر التحليلات بعد إضافة الإعلانات.</p>'}
      </section>

      <section class="card" id="sec-sources">
        <h2 class="card-title">E. Sources &amp; verification</h2>
        <dl class="facts facts-grid">
          ${row('Verification status', statusBadge(c.verificationStatus))}
          ${row('Date collected', c.dateCollected ? fmtDate(c.dateCollected) : noLink)}
          ${row('Last verification', c.lastVerified ? fmtDate(c.lastVerified) : noLink)}
          ${row('Original search keyword', txt(c.searchKeyword))}
        </dl>
        <dl class="facts facts-wide">
          ${row('Verification evidence', multiline(c.verificationNotes))}
          ${row('Source URLs', c.sourceUrls.length ? `<ul class="plain">${c.sourceUrls.map(u => `<li>${link(u)}</li>`).join('')}</ul>` : '<span class="muted">No source URLs recorded</span>')}
        </dl>
      </section>

      <section class="card" id="sec-notes">
        <h2 class="card-title">F. Private research notes</h2>
        <textarea id="private-notes" rows="5" dir="auto" placeholder="Your own notes about this competitor…">${esc(c.privateNotes)}</textarea>
        <div class="row-gap"><button class="btn btn-primary btn-sm" data-action="save-notes" data-cid="${esc(c.id)}">Save notes</button>
          <span class="muted small">Last updated ${fmtDate(c.updatedAt)}</span></div>
      </section>`;
    return { title: c.brandName, html };
  }

  /* ---------------- compare ---------------- */
  function compare() {
    const comps = S.visible();
    const sel = state.compare.map(S.get).filter(Boolean);
    const picker = `
      <section class="card">
        <h2 class="card-title">Select competitors to compare <span class="muted small">${sel.length} selected</span></h2>
        <div class="pick-list">${comps.map(c => `
          <label class="pick ${state.compare.includes(c.id) ? 'on' : ''}"><input type="checkbox" data-action="toggle-compare" data-id="${esc(c.id)}" ${state.compare.includes(c.id) ? 'checked' : ''}>
            <span dir="auto">${esc(c.brandName)}</span>${c.isDemo ? '<span class="badge badge-demo">DEMO</span>' : ''}${S.isInternational(c) ? '<span class="badge st-intl">Intl</span>' : ''}</label>`).join('') || '<p class="muted">No competitors yet.</p>'}</div>
        ${sel.length ? '<button class="btn btn-sm btn-ghost" data-action="clear-compare">Clear selection</button>' : ''}
      </section>`;
    if (sel.length < 2) return picker + emptyState('Pick at least two competitors', 'Items that only one competitor has are highlighted. Items every selected competitor shares are dimmed.', '');

    const uniq = arr => [...new Set(arr.map(x => String(x).trim()).filter(Boolean))];
    const dims = [
      ['Egyptian presence', c => [c.egyptPresence]],
      ['City (verified)', c => (c.city && c.cityVerified ? [c.city] : [])],
      ['Services', c => c.offers.filter(o => o.type === 'service').map(o => o.name)],
      ['Course & workshop types', c => c.offers.filter(o => o.type !== 'service').map(o => `${C.offerTypeLabel(o.type)}: ${C.categoryName(o.category) || o.name}`)],
      ['Training formats', c => c.trainingFormats],
      ['Published prices', c => c.offers.filter(o => o.price).map(o => `${o.name}: ${o.price}`).concat(c.ads.filter(a => a.price).map(a => `Ad: ${a.price}`))],
      ['Offers & bonuses', c => c.offers.map(o => o.discount).concat(c.ads.map(a => a.offer))],
      ['Target audiences', c => [c.targetAudience].concat(c.ads.map(a => a.insights.audience.text))],
      ['Advertising angles', c => c.ads.map(a => a.angle)],
      ['Creative formats', c => c.ads.map(a => a.creativeFormat)],
      ['CTAs', c => c.ads.map(a => a.cta)],
      ['Evidence of practical training', c => c.offers.filter(o => o.format).map(o => `${o.format}${o.formatVerified ? ' (verified)' : ' (unverified)'}`)],
      ['Ads collected (not a quality signal)', c => [String(c.ads.length)]],
      ['Potential market opportunities', c => [c.opportunities]]
    ];
    const head = `<tr><th scope="col">Dimension</th>${sel.map(c => `<th scope="col"><a href="#/competitor/${esc(c.id)}" dir="auto">${esc(c.brandName)}</a>${c.isDemo ? ' <span class="badge badge-demo">DEMO</span>' : ''}</th>`).join('')}</tr>`;
    const body = dims.map(([label, fn]) => {
      const vals = sel.map(c => uniq(fn(c)));
      const freq = new Map();
      vals.forEach(v => v.forEach(x => freq.set(x.toLowerCase(), (freq.get(x.toLowerCase()) || 0) + 1)));
      const cells = vals.map(v => `<td>${v.length ? v.map(x => {
        const n = freq.get(x.toLowerCase());
        const cls = label.startsWith('Ads collected') ? '' : n === sel.length ? 'cmp-common' : n === 1 ? 'cmp-unique' : '';
        return `<span class="cmp-item ${cls}" dir="auto">${esc(x)}</span>`;
      }).join('') : '<span class="muted">—</span>'}</td>`).join('');
      return `<tr><th scope="row">${label}</th>${cells}</tr>`;
    }).join('');
    const covered = new Set();
    sel.forEach(c => { c.serviceCategories.forEach(x => covered.add(x)); c.offers.forEach(o => covered.add(o.category)); });
    const gaps = C.CATEGORIES.filter(cat => !covered.has(cat.id));
    return picker + `
      <section class="card">
        <div class="legend"><span class="cmp-item cmp-unique">Only one competitor</span><span class="cmp-item cmp-common">Shared by all selected</span>
          <span class="muted small">No competitor is ranked as better. Counts of ads or followers say nothing about results.</span></div>
        <div class="table-scroll"><table class="compare-table"><thead>${head}</thead><tbody>${body}</tbody></table></div>
      </section>
      <section class="card"><h2 class="card-title">Research categories none of the selected competitors cover</h2>
        ${gaps.length ? `<div class="chips">${gaps.map(g => chip(g.name, 'chip-gap')).join('')}</div>
          <p class="muted small">This is based only on what you have recorded. A gap may mean missing research, not a real market gap.</p>` : '<p class="muted">Every research category is covered by at least one selected competitor.</p>'}</section>`;
  }

  /* ---------------- research ---------------- */
  function researchLog() {
    const info = S.publishedInfo();
    if (!info || !Array.isArray(info.searchLog)) {
      return `<div class="notice">No published research log is available. Every keyword link below opens the official Ads Library with
        <strong>country = Egypt</strong> and <strong>ad category = All ads</strong>.</div>`;
    }
    const groups = [...new Set(info.searchLog.map(r => r.group))];
    const s = info.summary || {};
    return `
      <div class="notice"><strong>Live research completed ${fmtDate(info.collectedAt)}.</strong> ${esc(info.method || '')}</div>
      ${s.keywordsSearched ? `<section class="kpis" aria-label="Research summary">
        <div class="kpi"><span class="kpi-label">Keywords searched</span><span class="kpi-value">${s.keywordsSearched}</span></div>
        <div class="kpi"><span class="kpi-label">Unique advertisers reviewed</span><span class="kpi-value">${s.uniqueAdvertisers}</span></div>
        <div class="kpi"><span class="kpi-label">Qualified Egyptian competitors</span><span class="kpi-value">${s.qualifiedCompetitors}</span></div>
        <div class="kpi"><span class="kpi-label">Ads recorded</span><span class="kpi-value">${s.adsRecorded}</span></div>
      </section>` : ''}
      <section class="card" style="margin-top:16px">
        <h2 class="card-title">Search log <span class="muted small">Meta Ads Library · country = Egypt · All ads</span></h2>
        <div class="table-scroll"><table class="compare-table log-table">
          <thead><tr><th>Group</th><th>Keyword</th><th>Results shown</th><th>Relevant advertisers found</th><th>Checked</th></tr></thead>
          <tbody>${groups.map(g => info.searchLog.filter(r => r.group === g).map((r, i) => `
            <tr>${i === 0 ? `<th scope="rowgroup" rowspan="${info.searchLog.filter(x => x.group === g).length}">${esc(g)}</th>` : ''}
              <td><a class="ext" href="${esc(C.adLibrarySearchUrl(r.keyword))}" target="_blank" rel="noopener noreferrer" dir="auto">${esc(r.keyword)}</a></td>
              <td>${esc(r.results)}</td>
              <td dir="auto">${r.relevant && r.relevant.length ? esc(r.relevant.join(', ')) : '<span class="muted">None relevant</span>'}</td>
              <td>${fmtDate(r.checkedAt)}</td></tr>`).join('')).join('')}</tbody>
        </table></div>
        ${info.limitations ? `<h3 class="section-sub">Limitations</h3><ul>${info.limitations.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
      </section>`;
  }

  function research() {
    const kwCount = kw => S.real().filter(c => c.searchKeyword === kw || c.ads.some(a => a.searchKeyword === kw)).length;
    const kwLink = kw => `<li><a class="kw" href="${esc(C.adLibrarySearchUrl(kw))}" target="_blank" rel="noopener noreferrer" dir="auto">${esc(kw)}</a>
      <span class="muted small">${kwCount(kw)} record(s)</span></li>`;
    return `
      ${researchLog()}
      <section class="card">
        <h2 class="card-title">Research workflow for the Egyptian market</h2>
        <ol class="steps">
          <li>Open a keyword below. Check that the Ads Library filters show <em>Egypt</em> and <em>All ads</em>.</li>
          <li>Treat every result as a lead, not a competitor. Arabic text or Egyptian followers do <strong>not</strong> prove a business is Egyptian.</li>
          <li>Confirm Egyptian presence with the official Page, website, address, map listing or workshop announcements. Note the evidence in <em>Egyptian market presence</em>.</li>
          <li>Record where the <strong>business is based</strong> and whether each <strong>ad was delivered in Egypt</strong> separately. They are different facts.</li>
          <li>Save the competitor's Facebook Page URL and the original Ads Library URL. Both are required before a record can be marked <em>Verified</em>.</li>
          <li>Add each ad with its Ad Library link. If the creative cannot be downloaded, upload a screenshot.</li>
          <li>Fill in the 12 insight fields and label each one as observed fact, interpretation or hypothesis.</li>
          <li>Put businesses that operate only outside Egypt under <em>International inspiration</em>, never as direct competitors.</li>
          <li>Export a backup after every research session (Data &amp; backup).</li>
        </ol>
      </section>
      <div class="grid two">${C.CATEGORIES.map(cat => `
        <section class="card">
          <h3 class="card-title">${esc(cat.name)}</h3>
          ${cat.ar.length ? `<p class="kw-lang">Arabic</p><ul class="kw-list" dir="rtl">${cat.ar.map(kwLink).join('')}</ul>` : ''}
          ${cat.en.length ? `<p class="kw-lang">English</p><ul class="kw-list">${cat.en.map(kwLink).join('')}</ul>` : ''}
          <p class="muted small">${S.real().filter(c => c.serviceCategories.includes(cat.id)).length} competitor(s) tagged with this category</p>
        </section>`).join('')}</div>`;
  }

  /* ---------------- data ---------------- */
  function dataPage() {
    const m = S.meta();
    const st = S.stats();
    const kb = n => (n / 1024 < 1024 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
    return `
      <div class="notice notice-warn"><strong>About browser storage:</strong> research is saved in this browser's <code>localStorage</code>, and screenshots in IndexedDB.
        It is <strong>specific to this browser on this device</strong>. It does not sync to your other devices or to other people, and clearing site data deletes it.
        Export a full backup regularly and import it to move your research.</div>
      <div class="grid two">
        <section class="card">
          <h2 class="card-title">Export</h2>
          <div class="stack-sm">
            <button class="btn btn-primary" data-action="export-backup">Full backup (JSON + screenshots)</button>
            <button class="btn" data-action="export-json">Research data (JSON, no images)</button>
            <button class="btn" data-action="export-csv-competitors">Competitors (CSV)</button>
            <button class="btn" data-action="export-csv-offers">Offers (CSV)</button>
            <button class="btn" data-action="export-csv-ads">Ads + insights (CSV)</button>
          </div>
          <p class="muted small">Last full backup: ${m.lastBackupAt ? fmtDate(m.lastBackupAt) : 'never'} · Last saved: ${m.lastSavedAt ? new Date(m.lastSavedAt).toLocaleString('en-GB') : '—'}</p>
        </section>
        <section class="card">
          <h2 class="card-title">Import</h2>
          <p>Import a backup or JSON export from this app, or a competitors CSV. Every row is validated, and rows with problems are skipped and listed.</p>
          <div class="field"><span>When a record already exists</span>
            <label class="radio"><input type="radio" name="import-mode" value="merge" checked> Merge: update matching records and add new ones</label>
            <label class="radio"><input type="radio" name="import-mode" value="replace"> Replace everything with the file</label></div>
          <div class="row-gap"><button class="btn btn-primary" data-action="import">Choose JSON or CSV file…</button>
            <button class="btn btn-ghost" data-action="csv-template">Download CSV template</button></div>
          <p class="muted small">CSV lists (categories, formats, source URLs) use “;” between items. Imported records are treated as research, never as demo data.</p>
          <div id="import-report"></div>
        </section>
        <section class="card">
          <h2 class="card-title">Storage</h2>
          <dl class="facts">
            <div><dt>Research records</dt><dd>${st.total + st.international} competitor record(s)</dd></div>
            <div><dt>Text data</dt><dd>${kb(S.storageBytes())} of roughly 5 MB available</dd></div>
            <div><dt>Uploaded screenshots</dt><dd>${CRD.Images.all().length} image(s), ${kb(CRD.Images.bytes())}${CRD.Images.isAvailable() ? '' : ' <span class="badge st-rejected">IndexedDB unavailable: images will not persist</span>'}</dd></div>
          </dl>
        </section>
        <section class="card">
          <h2 class="card-title">Published research</h2>
          ${S.publishedInfo() ? `<p>The site ships with researched records in <code>data/competitors.json</code>
            (version ${esc(S.publishedInfo().researchVersion)}, collected ${fmtDate(S.publishedInfo().collectedAt)}).
            They load automatically, and your local edits are kept when the published data changes.</p>` : '<p class="muted">The published research file could not be loaded.</p>'}
          <div class="row-gap">
            <button class="btn" data-action="restore-published">Restore published research records</button>
            ${st.demoCount ? '<button class="btn btn-ghost" data-action="remove-demo">Delete old demo examples</button>' : ''}
          </div>
          <h3 class="section-sub">Danger zone</h3>
          <button class="btn btn-danger" data-action="reset-all">Delete all research in this browser…</button>
        </section>
      </div>`;
  }

  return { state, dashboard, competitors, competitorResults, profile, adsPage, insightsPage, compare, research, dataPage,
    adPreviewBody, filtersActive, insightBlock, presenceBadge };
})();
