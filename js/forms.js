/* Add / edit forms (modals). */
window.CRD = window.CRD || {};

CRD.forms = (() => {
  const C = CRD.C;
  const S = CRD.Store;
  const { esc, options, openModal, toast, today, uid } = CRD.ui;

  const input = (name, label, value, attrs) =>
    `<label class="field"><span>${label}</span><input name="${name}" value="${esc(value)}" dir="auto" ${attrs || ''}></label>`;
  const area = (name, label, value, rows, ph) =>
    `<label class="field"><span>${label}</span><textarea name="${name}" rows="${rows || 3}" dir="auto" placeholder="${esc(ph || '')}">${esc(value)}</textarea></label>`;
  const select = (name, label, list, value, ph) =>
    `<label class="field"><span>${label}</span><select name="${name}">${options(list, value, ph)}</select></label>`;
  const checks = (name, label, list, values) => `
    <fieldset class="field checks"><legend>${label}</legend><div class="check-grid">${list.map(o => {
      const v = typeof o === 'object' ? o.id : o; const l = typeof o === 'object' ? (o.name || o.label) : o;
      return `<label><input type="checkbox" name="${name}" value="${esc(v)}" ${values.includes(v) ? 'checked' : ''}> ${esc(l)}</label>`;
    }).join('')}</div></fieldset>`;
  const datalist = (id, list) => `<datalist id="${id}">${list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`;

  function read(form) {
    const out = {};
    form.querySelectorAll('[name]').forEach(el => {
      if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; return; }
      if (el.type === 'checkbox') {
        const group = form.querySelectorAll(`[name="${el.name}"]`);
        if (group.length > 1 || el.dataset.list !== undefined) { out[el.name] = out[el.name] || []; if (el.checked) out[el.name].push(el.value); }
        else out[el.name] = el.checked;
        return;
      }
      out[el.name] = el.value;
    });
    return out;
  }

  function showErrors(m, errors) {
    const box = m.el.querySelector('.form-errors');
    box.innerHTML = errors.length ? `<strong>Please fix:</strong><ul>${errors.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : '';
    box.hidden = !errors.length;
    if (errors.length) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  /* Image picker: uploads immediately, and only commits the new id on save. */
  function imagePicker(m, { current, slot, maxDim }) {
    const state = { current, pending: null, removed: false };
    const wrap = m.el.querySelector(`[data-image-slot="${slot}"]`);
    const render = () => {
      const id = state.pending || (state.removed ? '' : state.current);
      const src = CRD.Images.get(id);
      wrap.querySelector('.img-preview').innerHTML = src ? `<img src="${src}" alt="Selected image preview">` : '<span class="muted small">No image</span>';
      wrap.querySelector('[data-img-remove]').hidden = !src;
      wrap.querySelector('[data-img-pick]').textContent = src ? 'Replace image' : 'Upload image';
    };
    const fileInput = wrap.querySelector('input[type=file]');
    wrap.querySelector('[data-img-pick]').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files[0];
      fileInput.value = '';
      if (!f) return;
      try {
        const id = await CRD.Images.fromFile(f, maxDim);
        if (state.pending) await CRD.Images.remove(state.pending);
        state.pending = id; state.removed = false;
        render();
        toast('Image ready. Save to attach it.');
      } catch (e) { toast(e.message || 'Image upload failed', 'error'); }
    });
    wrap.querySelector('[data-img-remove]').addEventListener('click', async () => {
      if (state.pending) { await CRD.Images.remove(state.pending); state.pending = null; }
      state.removed = true;
      render();
    });
    render();
    return {
      value: () => state.pending || (state.removed ? '' : state.current),
      discard: () => { if (state.pending) CRD.Images.remove(state.pending); state.pending = null; },
      committed: () => { state.pending = null; }
    };
  }

  const imageSlot = (slot, label, hint) => `
    <div class="field image-slot" data-image-slot="${slot}">
      <span>${label}</span>
      <div class="img-preview"></div>
      <div class="row-gap"><button type="button" class="btn btn-sm" data-img-pick>Upload image</button>
        <button type="button" class="btn btn-sm btn-ghost-danger" data-img-remove hidden>Remove</button></div>
      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
      ${hint ? `<small class="muted">${hint}</small>` : ''}
    </div>`;

  /* ---------------- competitor ---------------- */
  function competitor(id, onSaved) {
    const c = id ? S.get(id) : null;
    const v = c || { brandName: '', serviceCategories: [], trainingFormats: [], sourceUrls: [], verificationStatus: 'Unverified',
      egyptPresence: 'Unverified', dateCollected: today(), cityVerified: false };
    const body = `
      <form class="form" novalidate>
        <div class="form-errors" hidden role="alert"></div>
        ${c && c.isDemo ? '<div class="notice notice-demo">You are editing a <strong>demo example</strong>. It stays labelled as demo and cannot be marked Verified.</div>' : ''}
        <h3 class="form-sec">Identity</h3>
        <div class="form-grid">
          ${input('brandName', 'Brand name *', v.brandName, 'required maxlength="200" placeholder="Exactly as on their Facebook Page"')}
          ${select('classification', 'Classification', C.CLASSIFICATIONS, v.classification || '', 'Select…')}
          ${input('facebookUrl', 'Facebook Page URL', v.facebookUrl, 'type="url" placeholder="https://www.facebook.com/…"')}
          ${input('instagramUrl', 'Instagram URL', v.instagramUrl, 'type="url" placeholder="https://www.instagram.com/…"')}
          ${input('websiteUrl', 'Website URL', v.websiteUrl, 'type="url" placeholder="https://…"')}
          ${input('adLibraryUrl', 'Meta Ads Library page URL', v.adLibraryUrl, 'type="url" placeholder="https://www.facebook.com/ads/library/?…&country=EG…"')}
          ${select('industry', 'Industry', C.INDUSTRIES, v.industry || '', 'Select…')}
          ${input('businessType', 'Business type', v.businessType, 'list="dl-btype"')}
        </div>
        ${imageSlot('logo', 'Logo or brand image', 'Use the logo from their official Page. Leave empty if it is not available.')}

        <h3 class="form-sec">Egyptian market presence</h3>
        <p class="muted small">This records where the <strong>business</strong> operates. Where each ad was delivered is recorded on the ad. Arabic text or Egyptian followers alone are not evidence.</p>
        <div class="form-grid">
          ${select('egyptPresence', 'Egyptian market presence', C.EGYPT_PRESENCE, v.egyptPresence)}
          ${input('city', 'City / governorate', v.city, 'list="dl-city" placeholder="e.g. Cairo"')}
        </div>
        <label class="check-inline"><input type="checkbox" name="cityVerified" ${v.cityVerified ? 'checked' : ''}> City confirmed by public evidence (address, map listing, workshop location)</label>
        ${area('egyptEvidence', 'Evidence of Egyptian presence', v.egyptEvidence, 2, 'e.g. Address on official Page; workshop venue in Giza announced on …')}

        <h3 class="form-sec">What they do</h3>
        ${checks('serviceCategories', 'Service categories', C.CATEGORIES, v.serviceCategories)}
        ${checks('trainingFormats', 'Training formats', C.TRAINING_FORMATS, v.trainingFormats)}
        ${area('targetAudience', 'Target audience', v.targetAudience, 2)}
        ${area('researchNotes', 'Research notes', v.researchNotes, 3)}
        ${area('opportunities', 'Opportunities for my strategy', v.opportunities, 2)}

        <h3 class="form-sec">Sources &amp; verification</h3>
        <div class="form-grid">
          ${select('verificationStatus', 'Verification status', C.STATUSES, v.verificationStatus)}
          ${input('searchKeyword', 'Original search keyword', v.searchKeyword, 'list="dl-kw"')}
          ${input('dateCollected', 'Date collected', v.dateCollected, 'type="date"')}
          ${input('lastVerified', 'Last verification date', v.lastVerified, 'type="date"')}
        </div>
        ${area('verificationNotes', 'Verification evidence notes', v.verificationNotes, 2, 'Which sources confirm the name, location and offers?')}
        ${area('sourceUrls', 'Source URLs (one per line)', (v.sourceUrls || []).join('\n'), 3, 'https://…')}
        <p class="muted small">To mark a competitor <strong>Verified</strong> you need its Facebook Page URL, the original Ads Library URL, and a confirmed Egyptian presence.</p>
        ${datalist('dl-city', C.CITIES)}${datalist('dl-kw', C.allKeywords())}${datalist('dl-btype', C.BUSINESS_TYPES)}
      </form>`;
    let picker;
    const m = openModal({
      title: c ? 'Edit competitor' : 'Add competitor', size: 'lg', body,
      footer: '<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-save>Save competitor</button>',
      onClose: () => picker && picker.discard()
    });
    picker = imagePicker(m, { current: v.logoImageId || '', slot: 'logo', maxDim: 400 });
    m.el.querySelector('[data-save]').addEventListener('click', () => {
      const f = read(m.el.querySelector('form'));
      f.sourceUrls = f.sourceUrls.split(/\n+/).map(s => s.trim()).filter(Boolean);
      f.logoImageId = picker.value();
      if (c) f.id = c.id;
      const res = S.saveCompetitor(f);
      if (!res.ok) return showErrors(m, res.errors || ['Could not save']);
      picker.committed();
      m.close();
      toast(`Saved “${res.value.brandName}” in this browser.`);
      onSaved && onSaved(res.value);
    });
    m.el.querySelector('form').addEventListener('submit', e => e.preventDefault());
  }

  /* ---------------- offer ---------------- */
  function offer(cid, oid, onSaved) {
    const c = S.get(cid);
    if (!c) return;
    const o = oid ? c.offers.find(x => x.id === oid) : null;
    const v = o || { type: 'course', formatVerified: false };
    const body = `
      <form class="form" novalidate>
        <div class="form-errors" hidden role="alert"></div>
        <p class="muted small">Only record what the competitor has published. Leave price empty if no price is published.</p>
        <div class="form-grid">
          ${select('type', 'Offer type', C.OFFER_TYPES, v.type)}
          ${select('category', 'Category', C.CATEGORIES.map(x => ({ id: x.id, label: x.name })), v.category || '', 'Select…')}
        </div>
        ${input('name', 'Course / workshop / service name *', v.name, 'required')}
        ${area('description', 'Description', v.description, 3)}
        ${input('format', 'Practical activities / training format', v.format, 'placeholder="e.g. Hands-on studio shoot, 6 sessions"')}
        <label class="check-inline"><input type="checkbox" name="formatVerified" ${v.formatVerified ? 'checked' : ''}> Practical format verified (photos or videos of sessions, detailed syllabus…)</label>
        <div class="form-grid">
          ${input('price', 'Published price', v.price, 'placeholder="e.g. 2,500 EGP. Leave empty if not published."')}
          ${input('discount', 'Discount / special offer', v.discount)}
          ${input('registrationMethod', 'Registration method', v.registrationMethod, 'list="dl-reg"')}
          ${input('sourceUrl', 'Source link', v.sourceUrl, 'type="url" placeholder="https://…"')}
        </div>
        ${datalist('dl-reg', C.REGISTRATION_METHODS)}
      </form>`;
    const m = openModal({ title: (o ? 'Edit offer' : 'Add offer') + ' · ' + c.brandName, body,
      footer: '<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-save>Save offer</button>' });
    m.el.querySelector('[data-save]').addEventListener('click', () => {
      const f = read(m.el.querySelector('form'));
      f.id = o ? o.id : uid('off');
      const res = S.saveOffer(cid, f);
      if (!res.ok) return showErrors(m, res.errors);
      m.close();
      toast('Offer saved.');
      onSaved && onSaved();
    });
  }

  /* ---------------- ad (details + insights tabs) ---------------- */
  function ad(cid, adId, tab, onSaved) {
    const c = S.get(cid);
    if (!c) return;
    const a = adId ? c.ads.find(x => x.id === adId) : null;
    const v = a || { status: 'Unknown', verificationStatus: 'Unverified', deliveryEgypt: 'Unknown', dateCollected: today(),
      lastChecked: today(), searchKeyword: c.searchKeyword, insights: S.normInsights({}) };
    const ins = v.insights;
    const insightsHtml = C.INSIGHT_FIELDS.map((f, i) => `
      <div class="insight-edit">
        <div class="insight-edit-head"><span class="insight-n">${i + 1}</span><label for="ins-${f.id}"><strong>${esc(C.AR.insightLabels[f.id] || f.label)}</strong> <span class="muted small">${esc(C.AR.insightQuestions[f.id] || f.q)}</span></label></div>
        <textarea id="ins-${f.id}" name="ins_${f.id}" rows="2" dir="auto">${esc(ins[f.id].text)}</textarea>
        <div class="row-gap">
          <select name="insb_${f.id}" aria-label="${esc(f.label)}: evidence type">${options(C.BASIS.map(b => ({ id: b.id, label: C.AR.basis[b.id] })), ins[f.id].basis, 'نوع الدليل…')}</select>
          ${f.id === 'evidence' ? `<select name="ins_confidence" aria-label="Confidence">${options(C.CONFIDENCE.map(x => ({ id: x, label: C.AR.confidence[x] })), ins.evidence.confidence, 'مستوى الثقة…')}</select>` : ''}
          <span class="claim-warn small" data-claim="${f.id}" hidden>⚠ ادعاءات الأداء (ROAS، الأرباح، Conversions) لا تظهر في مكتبة الإعلانات.</span>
        </div>
      </div>`).join('');
    const body = `
      <form class="form" novalidate>
        <div class="form-errors" hidden role="alert"></div>
        <div class="tabs" role="tablist">
          <button type="button" role="tab" class="tab" data-tab="details">Ad details</button>
          <button type="button" role="tab" class="tab" data-tab="insights">التحليلات (12)</button>
        </div>
        <div class="tab-panel" data-panel="details">
          <p class="muted small">Copy text exactly from the Ads Library. Leave fields empty if you cannot see them. Never reconstruct ad copy from memory.</p>
          ${imageSlot('ad', 'Screenshot / creative', 'If the original creative cannot be downloaded, upload a screenshot and keep the Ad Library link below.')}
          <div class="form-grid">
            ${input('adLibraryUrl', 'Ad Library link', v.adLibraryUrl, 'type="url" placeholder="https://www.facebook.com/ads/library/?id=…"')}
            ${input('sourceUrl', 'Original creative / post link', v.sourceUrl, 'type="url"')}
          </div>
          ${input('headline', 'Headline', v.headline)}
          ${area('adText', 'Ad text (primary text)', v.adText, 4)}
          <div class="form-grid">
            ${input('hook', 'Main hook', v.hook)}
            ${input('angle', 'Campaign message / marketing angle', v.angle)}
            ${input('offer', 'Offer', v.offer)}
            ${input('price', 'Price shown in ad', v.price)}
            ${input('cta', 'CTA', v.cta, 'list="dl-cta"')}
            ${select('creativeFormat', 'Creative format', C.CREATIVE_FORMATS, v.creativeFormat || '', 'Select…')}
            ${select('deliveryEgypt', 'Delivered in Egypt?', C.DELIVERY_EG, v.deliveryEgypt)}
            ${select('status', 'Ad status', C.AD_STATUSES, v.status)}
            ${input('startDate', 'Start date (from Ads Library)', v.startDate, 'type="date"')}
            ${input('lastChecked', 'Date last checked', v.lastChecked, 'type="date"')}
            ${input('dateCollected', 'Date collected', v.dateCollected, 'type="date"')}
            ${input('searchKeyword', 'Search keyword used', v.searchKeyword, 'list="dl-kw2"')}
            ${select('verificationStatus', 'Verification status', C.STATUSES, v.verificationStatus)}
          </div>
          ${area('verificationNotes', 'Verification notes', v.verificationNotes, 2)}
        </div>
        <div class="tab-panel" data-panel="insights" dir="rtl" lang="ar">
          <div class="notice small">صنِّف كل تحليل: <strong>حقيقة ملاحَظة</strong> (ظاهرة في الإعلان)، أو <strong>تفسير</strong> (قراءتك لها)، أو <strong>فرضية</strong> (تحتاج إلى Testing).
            لا تصف أي إعلان بأنه مربح أو بـ ROAS مرتفع أو يحقق Conversions دون دليل خارجي.</div>
          ${insightsHtml}
          ${area('myConclusions', 'استنتاجاتي (My Conclusions)', v.myConclusions, 3, 'استنتاجاتك الخاصة لاستراتيجيتك')}
        </div>
        ${datalist('dl-cta', C.CTAS)}${datalist('dl-kw2', C.allKeywords())}
      </form>`;
    let picker;
    const m = openModal({ title: (a ? 'Edit ad' : 'Add ad') + ' · ' + c.brandName, size: 'lg', body,
      footer: '<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-save>Save ad</button>',
      onClose: () => picker && picker.discard() });
    picker = imagePicker(m, { current: v.imageId || '', slot: 'ad', maxDim: 1600 });

    const setTab = t => {
      m.el.querySelectorAll('.tab').forEach(b => { const on = b.dataset.tab === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
      m.el.querySelectorAll('.tab-panel').forEach(p => { p.hidden = p.dataset.panel !== t; });
    };
    m.el.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
    setTab(tab || 'details');

    const checkClaims = () => C.INSIGHT_FIELDS.forEach(f => {
      const t = m.el.querySelector(`[name="ins_${f.id}"]`).value;
      m.el.querySelector(`[data-claim="${f.id}"]`).hidden = !C.CLAIM_WORDS.test(t);
    });
    m.el.querySelectorAll('[name^="ins_"]').forEach(t => t.addEventListener('input', checkClaims));
    checkClaims();

    m.el.querySelector('[data-save]').addEventListener('click', () => {
      const f = read(m.el.querySelector('form'));
      const insights = {};
      C.INSIGHT_FIELDS.forEach(x => { insights[x.id] = { text: f['ins_' + x.id], basis: f['insb_' + x.id] }; });
      insights.evidence.confidence = f.ins_confidence;
      Object.keys(f).filter(k => k.startsWith('ins')).forEach(k => delete f[k]);
      f.insights = insights;
      f.id = a ? a.id : uid('ad');
      f.imageId = picker.value();
      const res = S.saveAd(cid, f);
      if (!res.ok) { setTab('details'); return showErrors(m, res.errors); }
      picker.committed();
      m.close();
      toast('Ad saved in this browser.');
      onSaved && onSaved(res.value);
    });
  }

  return { competitor, offer, ad };
})();
