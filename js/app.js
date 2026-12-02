/* Router + event wiring. */
(() => {
  const S = CRD.Store;
  const V = CRD.views;
  const F = CRD.forms;
  const { toast, confirm, download, openModal, esc } = CRD.ui;
  const view = document.getElementById('view');
  const titleEl = document.getElementById('page-title');
  let previewModal = null;

  const ROUTES = {
    dashboard: ['Dashboard', V.dashboard],
    competitors: ['Competitors', V.competitors],
    ads: ['Ad gallery', V.adsPage],
    insights: ['Ad insights', V.insightsPage],
    compare: ['Compare competitors', V.compare],
    research: ['Research keywords', V.research],
    data: ['Data & backup', V.dataPage]
  };

  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const [page, id] = h.split('/');
    return { page: page || 'dashboard', id: id ? decodeURIComponent(id) : '' };
  }

  function render(keepScroll) {
    const { page, id } = parseHash();
    const y = window.scrollY;
    let title, html;
    if (page === 'competitor') {
      const r = V.profile(id);
      title = r.title; html = r.html;
    } else {
      const route = ROUTES[page] || ROUTES.dashboard;
      title = route[0]; html = route[1]();
    }
    titleEl.textContent = title;
    document.title = title + ' · Competitor Research';
    view.innerHTML = html;
    const navKey = page === 'competitor' ? 'competitors' : (ROUTES[page] ? page : 'dashboard');
    document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === navKey));
    document.getElementById('compare-count').textContent = V.state.compare.length ? V.state.compare.length : '';
    window.scrollTo(0, keepScroll ? y : 0);
  }

  const rerender = () => render(true);

  /* Only refresh the results list, so the search box keeps its focus. */
  function refreshResults() {
    const box = document.getElementById('results');
    if (!box) return;
    const active = V.filtersActive(V.state.filters);
    const onDash = parseHash().page === 'dashboard';
    box.hidden = onDash && !active;
    box.innerHTML = (!onDash || active) ? V.competitorResults() : '';
    const clear = document.querySelector('[data-action="clear-filters"]');
    if (clear) clear.disabled = !active;
  }
  const refreshDebounced = CRD.ui.debounce(refreshResults, 120);

  /* ---------------- mobile nav ---------------- */
  const sidebar = document.getElementById('sidebar');
  const scrim = document.getElementById('scrim');
  const menuBtn = document.getElementById('menu-btn');
  const setNav = open => {
    sidebar.classList.toggle('open', open);
    scrim.hidden = !open;
    menuBtn.setAttribute('aria-expanded', open);
  };
  menuBtn.addEventListener('click', () => setNav(!sidebar.classList.contains('open')));
  scrim.addEventListener('click', () => setNav(false));
  document.getElementById('nav').addEventListener('click', () => setNav(false));


  /* ---------------- ad preview ---------------- */
  function previewAd(adId) {
    const found = S.findAd(adId);
    if (!found) return;
    const { competitor: c, ad: a } = found;
    const footer = `<button class="btn btn-ghost-danger" data-action="delete-ad" data-cid="${esc(c.id)}" data-ad="${esc(a.id)}">Delete ad</button>
      <span class="spacer"></span>
      <button class="btn" data-action="edit-ad" data-cid="${esc(c.id)}" data-ad="${esc(a.id)}">Edit ad</button>
      <button class="btn btn-primary" data-action="edit-insights" data-cid="${esc(c.id)}" data-ad="${esc(a.id)}">Edit insights</button>`;
    if (previewModal) previewModal.close();
    previewModal = openModal({ title: 'Ad preview · ' + c.brandName, size: 'xl', body: V.adPreviewBody(c, a), footer,
      onClose: () => { previewModal = null; } });
    previewModal.el.querySelectorAll('[data-close-modal]').forEach(l => l.addEventListener('click', () => previewModal && previewModal.close()));
  }

  function closePreview() { if (previewModal) previewModal.close(); }

  /* Upload or replace a screenshot straight from the preview. */
  function quickUpload(cid, adId) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/png,image/jpeg,image/webp,image/gif';
    inp.addEventListener('change', async () => {
      const f = inp.files[0];
      if (!f) return;
      try {
        const found = S.findAd(adId);
        const imgId = await CRD.Images.fromFile(f, 1600);
        const res = S.saveAd(cid, Object.assign({}, found.ad, { imageId: imgId }));
        if (!res.ok) { await CRD.Images.remove(imgId); return toast(res.errors.join(' '), 'error'); }
        toast('Screenshot saved.');
        rerender();
        previewAd(adId);
      } catch (e) { toast(e.message, 'error'); }
    });
    inp.click();
  }

  /* ---------------- import / export ---------------- */
  const stamp = () => new Date().toISOString().slice(0, 10);

  function exportBackup() {
    download(`competitor-research-backup-${stamp()}.json`, JSON.stringify(S.exportObject(true), null, 2), 'application/json');
    S.markBackup();
    toast('Full backup exported (data and screenshots).');
    rerender();
  }

  async function handleImport(file) {
    const mode = (document.querySelector('[name="import-mode"]:checked') || {}).value || 'merge';
    const reportBox = document.getElementById('import-report');
    if (file.size > 60 * 1024 * 1024) return toast('File is too large (max 60 MB).', 'error');
    const text = await file.text();
    const isJson = /\.json$/i.test(file.name) || /^\s*[[{]/.test(text);
    if (mode === 'replace') {
      const ok = await confirm({ title: 'Replace all research?', danger: true, confirmLabel: 'Replace everything',
        message: 'This deletes every record currently stored in this browser and replaces it with the file. Export a backup first if you are unsure.' });
      if (!ok) return;
    }
    try {
      let payload = text;
      if (isJson) {
        try { payload = JSON.parse(text); } catch (e) { throw new Error('The file is not valid JSON.'); }
      }
      const r = await S.importParsed(isJson ? 'json' : 'csv', payload, mode);
      const msg = `Imported: ${r.added} added, ${r.updated} updated${r.images ? `, ${r.images} image(s)` : ''}${r.skipped.length ? `, ${r.skipped.length} skipped` : ''}.`;
      rerender();
      const box = document.getElementById('import-report');
      if (box) box.innerHTML = `<div class="notice ${r.skipped.length ? 'notice-warn' : ''}"><strong>${esc(msg)}</strong>
        ${r.skipped.length ? `<ul>${r.skipped.slice(0, 30).map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}</div>`;
      toast(msg, r.added + r.updated ? 'ok' : 'error');
    } catch (e) {
      if (reportBox) reportBox.innerHTML = `<div class="notice notice-error">${esc(e.message)}</div>`;
      toast(e.message, 'error');
    }
  }

  const importInput = document.getElementById('import-file');
  importInput.addEventListener('change', () => {
    const f = importInput.files[0];
    importInput.value = '';
    if (f) handleImport(f);
  });

  /* ---------------- delegated actions ---------------- */
  const actions = {
    'add-competitor': () => F.competitor(null, c => { location.hash = '#/competitor/' + encodeURIComponent(c.id); render(); }),
    'edit-competitor': d => F.competitor(d.cid, rerender),
    'delete-competitor': async d => {
      const c = S.get(d.cid);
      if (!c) return;
      const ok = await confirm({ title: 'Delete competitor?', danger: true, confirmLabel: 'Delete permanently',
        message: `Delete <strong>${esc(c.brandName)}</strong> with its ${c.offers.length} offer(s), ${c.ads.length} ad(s) and screenshots? This cannot be undone.` });
      if (!ok) return;
      await S.deleteCompetitor(c.id);
      V.state.compare = V.state.compare.filter(x => x !== c.id);
      toast('Competitor deleted.');
      location.hash = '#/competitors';
      render();
    },
    'add-offer': d => F.offer(d.cid, null, rerender),
    'edit-offer': d => F.offer(d.cid, d.offer, rerender),
    'delete-offer': async d => {
      if (!(await confirm({ title: 'Delete offer?', danger: true, confirmLabel: 'Delete', message: 'This offer will be removed from the profile.' }))) return;
      S.deleteOffer(d.cid, d.offer); toast('Offer deleted.'); rerender();
    },
    'add-ad': d => F.ad(d.cid, null, 'details', rerender),
    'edit-ad': d => { closePreview(); F.ad(d.cid, d.ad, 'details', rerender); },
    'edit-insights': d => { closePreview(); F.ad(d.cid, d.ad, 'insights', rerender); },
    'delete-ad': async d => {
      if (!(await confirm({ title: 'Delete ad?', danger: true, confirmLabel: 'Delete', message: 'The ad, its screenshot and its insights will be removed.' }))) return;
      closePreview();
      await S.deleteAd(d.cid, d.ad); toast('Ad deleted.'); rerender();
    },
    'preview-ad': d => previewAd(d.ad),
    'upload-ad-image': d => quickUpload(d.cid, d.ad),
    'save-notes': d => {
      const t = document.getElementById('private-notes').value;
      if (S.setPrivateNotes(d.cid, t)) toast('Private notes saved.');
    },
    'clear-filters': () => {
      Object.keys(V.state.filters).forEach(k => { V.state.filters[k] = ''; });
      rerender();
    },
    'toggle-demo-off': () => { S.setShowDemo(false); rerender(); },
    'clear-compare': () => { V.state.compare = []; rerender(); },
    'export-backup': exportBackup,
    'export-json': () => { download(`competitor-research-${stamp()}.json`, JSON.stringify(S.exportObject(false), null, 2), 'application/json'); toast('JSON exported.'); },
    'export-csv-competitors': () => { download(`competitors-${stamp()}.csv`, S.csvCompetitors(), 'text/csv;charset=utf-8'); toast('Competitors CSV exported.'); },
    'export-csv-offers': () => { download(`offers-${stamp()}.csv`, S.csvOffers(), 'text/csv;charset=utf-8'); toast('Offers CSV exported.'); },
    'export-csv-ads': () => { download(`ads-insights-${stamp()}.csv`, S.csvAds(), 'text/csv;charset=utf-8'); toast('Ads CSV exported.'); },
    'csv-template': () => download('competitors-template.csv', S.csvTemplate(), 'text/csv;charset=utf-8'),
    'import': () => importInput.click(),
    'remove-demo': async () => {
      if (!(await confirm({ title: 'Delete demo examples?', confirmLabel: 'Delete demos', message: 'Only records labelled DEMO EXAMPLE are removed. Your research is not affected.' }))) return;
      const n = await S.removeDemo(); toast(`${n} demo example(s) deleted.`); rerender();
    },
    'restore-published': async () => {
      if (!(await confirm({ title: 'Restore published research?', confirmLabel: 'Restore', message: 'Published research records are reset to the version shipped with the site, replacing your local edits to those records. Records you added yourself are not affected.' }))) return;
      const n = S.restorePublished();
      toast(n >= 0 ? `${n} published record(s) restored.` : 'The published research file is not available.', n >= 0 ? 'ok' : 'error');
      rerender();
    },
    'reset-all': async () => {
      const ok = await confirm({ title: 'Delete ALL research?', danger: true, confirmLabel: 'Delete everything',
        message: 'Every competitor, ad, insight and screenshot in this browser will be permanently deleted. Export a backup first.' });
      if (!ok) return;
      await S.resetAll(); V.state.compare = []; toast('All research deleted from this browser.'); rerender();
    }
  };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    if (!el || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type === 'checkbox')) {
      const sc = e.target.closest('a[data-scroll]');
      if (sc) { e.preventDefault(); const t = document.querySelector(sc.getAttribute('href')); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      return;
    }
    const fn = actions[el.dataset.action];
    if (fn) { e.preventDefault(); fn(el.dataset); }
  });

  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.action === 'toggle-compare') {
      const id = el.dataset.id;
      V.state.compare = el.checked ? [...new Set(V.state.compare.concat(id))] : V.state.compare.filter(x => x !== id);
      if (parseHash().page === 'compare') rerender();
      else document.getElementById('compare-count').textContent = V.state.compare.length || '';
      return;
    }
    if (el.dataset.action === 'sort') { V.state.sort = el.value; refreshResults(); return; }
    if (el.dataset.filter && el.tagName === 'SELECT') { V.state.filters[el.dataset.filter] = el.value; refreshResults(); return; }
    if (el.dataset.adfilter && el.tagName === 'SELECT') { V.state.adFilters[el.dataset.adfilter] = el.value; rerender(); return; }
    if (el.dataset.insfilter) { V.state.insightFilter[el.dataset.insfilter] = el.value; rerender(); }
  });

  document.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.filter === 'q') { V.state.filters.q = el.value; refreshDebounced(); }
    if (el.dataset.adfilter === 'q') {
      V.state.adFilters.q = el.value;
      clearTimeout(el._t);
      el._t = setTimeout(() => {
        const pos = el.selectionStart;
        rerender();
        const ni = document.querySelector('[data-adfilter="q"]');
        if (ni) { ni.focus(); ni.setSelectionRange(pos, pos); }
      }, 200);
    }
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (CRD.ui.hasModal()) CRD.ui.closeTop();
      else setNav(false);
    }
  });

  window.addEventListener('hashchange', () => { closePreview(); render(); });

  /* Keep tabs in sync if the data changes in another tab. */
  window.addEventListener('storage', e => { if (e.key === 'crd.research.v1') { S.load(); rerender(); } });

  /* ---------------- boot ---------------- */
  (async () => {
    await CRD.Images.init();
    await S.fetchPublished();
    S.load();
    render();
    if (!CRD.Images.isAvailable()) toast('Image storage (IndexedDB) is unavailable in this browser, so screenshots will not be saved.', 'error');
  })();
})();
