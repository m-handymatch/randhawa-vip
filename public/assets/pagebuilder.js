// localconnect.site: "My page" editor. Members pick a page type (personal, real estate agent,
// home services, local business), then customize everything: which sections show and in what
// order, the text in each, colors, fonts and the header layout. The live preview on the right is
// the real page (member.html?edit=1) redrawn from the unsaved draft. "Publish" saves it.
(function () {
  var RV = window.RV, K = window.PageKit;
  if (!RV || !K) return;
  var db = RV.db, state = RV.state;
  var $ = function (id) { return document.getElementById(id); };
  var el = K.el, BASE = K.BASE;

  var site = null;        // saved row
  var draft = null;       // { title, phone, brokerage, license_no, service_area, market_zips, page_type, design }
  var dirty = false, open = false, frameReady = false, tab = 'sections', expanded = null, photos = [];

  var FIELDS = 'slug, title, about, city, state, zip, is_hidden, theme, is_agent, page_type, design, brokerage, license_no, phone, service_area, headshot, market_zips, public_profile, created_at, avatar';
  function hint(text, kind) { var h = $('pb-status'); h.textContent = text || ''; h.className = 'pb-status' + (kind ? ' ' + kind : ''); }
  function siteUrl(slug) { return 'https://' + slug + '.' + BASE + '/'; }
  function cleanSlug(v) { return String(v || '').toLowerCase().trim().replace(/[^a-z0-9-]/g, ''); }
  function slugProblem(s) {
    if (s.length < 3) return 'Use at least 3 characters.';
    if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(s) || /--/.test(s)) return 'Letters, numbers and single dashes; no dash at the start or end.';
    return null;
  }
  function errText(err, fallback) {
    var m = err && (err.message || err.details);
    if (!m) return fallback;
    if (/member_sites_user_id_key|member_sites_user_site_key/i.test(m)) return 'You already have a page on this site.';
    if (/^(Page names can|Please choose a page name)/.test(m)) return m;   // Dec 28: page-name guard rails explain themselves
    if (/duplicate key|member_sites_pkey/i.test(m)) return 'That address is taken. Try another.';
    if (/slug_check|violates check constraint "member_sites_slug/i.test(m)) return 'That address isn’t allowed. Try another.';
    if (/design_check/.test(m)) return 'Your page is too big to save. Shorten some text.';
    return fallback;
  }

  // ---------- Load ----------
  var isNew = false;      // true while showing a ready-made page that isn't saved yet
  function load() {
    if (!state.user) return Promise.resolve(null);
    return db.from('member_sites').select(FIELDS).eq('user_id', state.user.id).eq('site', BASE === 'mylocalcircle.us' ? 'mlc' : 'lc').maybeSingle().then(function (r) {
      site = r.data || null;
      isNew = false;
      if (!site) return starterPage();
      if (site) {
        draft = {
          title: site.title, phone: site.phone || '', brokerage: site.brokerage || '', license_no: site.license_no || '',
          service_area: site.service_area || '', market_zips: site.market_zips || '', page_type: site.page_type || (site.is_agent ? 'agent' : 'personal'),
          design: K.normalize(site.design, site)
        };
        // A hidden number isn't on the page itself; My Page shows the one saved privately.
        if (!draft.phone && draft.design.hero.phonePublic !== true) draft.phone = (state.profile && state.profile.phone) || '';
        dirty = false;
      }
      return site;
    });
  }
  function draftSite() {
    return Object.assign({}, site, {
      title: draft.title || site.title, phone: draft.phone, brokerage: draft.brokerage, license_no: draft.license_no,
      service_area: draft.service_area, market_zips: draft.market_zips, page_type: draft.page_type, is_agent: draft.page_type === 'agent'
    });
  }

  // ---------- A ready-made page for members who don't have one yet ----------
  // Built from their ZIP code (or, without one, the town their connection is in), their name and
  // what's happening in their town. Nothing is saved until they press "Publish my page".
  function whereAmI() {
    var zip = state.profile && state.profile.zip;
    var byZip = zip ? db.from('zip_zcta').select('city, state').eq('zip', zip).maybeSingle().then(function (r) {
      return r.data ? { city: titleCase(r.data.city), state: r.data.state, zip: zip } : null;
    }) : Promise.resolve(null);
    return byZip.then(function (p) {
      if (p) return p;
      return fetch('/api/whereami').then(function (r) { return r.ok ? r.json() : {}; }).then(function (g) {
        return g && g.city ? { city: g.city, state: g.region || null, zip: g.postal || null } : { city: null, state: null, zip: null };
      }).catch(function () { return { city: null, state: null, zip: null }; });
    });
  }
  function titleCase(t) { return String(t || '').toLowerCase().replace(/\b([a-z])/g, function (m) { return m.toUpperCase(); }); }
  function freeSlug(cands) {
    var i = 0;
    function next() {
      if (i >= cands.length) return Promise.resolve(cands[0] + '-' + Math.floor(100 + Math.random() * 900));
      var c = cands[i++];
      if (slugProblem(c)) return next();
      return db.rpc('slug_status', { p: c }).then(function (r) { return !r.error && r.data === 'ok' ? c : next(); }, next);
    }
    return next();
  }
  function starterPage() {
    var pr = state.profile || {};
    var full = [pr.first_name, pr.last_name].filter(Boolean).join(' ');
    var name = (full || pr.display_name || (state.user.email || '').split('@')[0] || 'Neighbor').trim();
    var parts = name.split(/\s+/), firstName = titleCase(parts[0]);
    return whereAmI().then(function (where) {
      var town = where.city ? cleanSlug(where.city.replace(/\s+/g, '-')) : '';
      var cands = [cleanSlug(parts.join('-')), cleanSlug(parts[0]), parts.length > 1 ? cleanSlug(parts[0] + parts[parts.length - 1]) : '', town ? cleanSlug(parts[0] + '-' + town) : '']
        .filter(function (c, k, a) { return c && a.indexOf(c) === k; });
      return freeSlug(cands.length ? cands : ['neighbor']).then(function (slug) {
        isNew = true;
        site = { slug: slug, title: name, about: '', city: where.city, state: where.state, zip: where.zip, page_type: 'personal', is_agent: false,
          created_at: new Date().toISOString(), headshot: null, phone: null,
          public_profile: { avatar_hobby: (pr.hobbies || [])[0] || undefined } };
        var d = K.template('personal', site);
        var placeTxt = where.city ? where.city + (where.state ? ', ' + where.state : '') : '';
        d.sections.forEach(function (x) {
          if (x.type === 'about') x.text = 'Hi, I’m ' + firstName + '! ' + (placeTxt ? 'I live in ' + placeTxt + ' and ' : 'I ') +
            'love getting to know the people and places around me. This is my page on ' + BASE + ': say hello with the Messages button.';
          if (x.type === 'links' && where.city && where.state) x.items = [{ label: 'What’s happening in ' + where.city, url: BASE === 'mylocalcircle.us' && /^\d{5}$/.test(where.zip || '') ? 'https://mylocalcircle.us/' + where.zip : 'https://' + BASE + '/town/' + cleanSlug(where.city.replace(/\s+/g, '-')) + '-' + where.state.toLowerCase() }];
        });
        // Around my town: local headlines and events, right after the weather.
        var wi = d.sections.map(function (x) { return x.type; }).indexOf('weather');
        if (where.city && where.state) d.sections.splice(wi + 1, 0, { id: 'town', type: 'town', on: true, title: 'Around ' + where.city });
        draft = { title: name, phone: '', brokerage: '', license_no: '', service_area: '', market_zips: '', page_type: 'personal', design: d };
        dirty = true;
        return site;
      });
    });
  }

  // ---------- mylocalcircle.us (Dec 30): the editor in the member area's style (editor.css) ----------
  var MLC = window.MLC_MEMBER === 'edit', leaveAfter = false;
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  var I = { back: svg('M14.5 6l-6 6 6 6'), eye: svg('M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400'), pen: svg('M5 19l.8-3.800L16 5a2 2 0 0 1 3 3L8.800 18.200z') };
  if (MLC) {
    var hd = document.querySelector('.pb-head'), cb = $('pb-close');
    cb.innerHTML = I.back + '<span>Member home</span>'; cb.setAttribute('aria-label', 'Back to member home'); hd.insertBefore(cb, hd.firstChild);
    document.querySelector('.pb-tab[data-tab="template"]').hidden = true;   // residents have one kind of page
    hd.insertBefore(document.querySelector('.pb-devices'), $('pb-headbtns')); $('pb-photos').textContent = 'Photos';
    if (window.matchMedia('(max-width: 900px)').matches) hd.appendChild($('pb-newaddr'));   // phones: the address gets its own row
    document.querySelector('.pb-newslug-row span').textContent = '.' + BASE; $('pb-discard').textContent = 'Discard';
    // Leaving with unpublished changes asks first
    var ask = el('dialog', 'pb-leave'); ask.id = 'pb-leave'; ask.setAttribute('aria-labelledby', 'pb-leave-h');
    ask.innerHTML = '<h2 id="pb-leave-h"></h2><p></p><div><button type="button" class="pbl-1" data-l="pub"></button><button type="button" data-l="stay">Keep editing</button><button type="button" class="pbl-x" data-l="go">Leave without publishing</button></div>';
    document.body.appendChild(ask);
    ask.addEventListener('click', function (e) {
      var b = e.target.closest('[data-l]'); if (!b) return; ask.close();
      if (b.dataset.l === 'go') { dirty = false; isNew = false; $('pb').close(); }
      if (b.dataset.l === 'pub') { leaveAfter = true; $('pb-save').click(); }
    });
    $('pb').addEventListener('cancel', function (e) { if (e.target === $('pb')) { e.preventDefault(); close(); } });
    window.addEventListener('beforeunload', function (e) { if (open && dirty) { e.preventDefault(); e.returnValue = ''; } });
  }

  // ---------- Open / close ----------
  // My Page opens on the page itself; "Edit" shows the settings next to it.
  var editing = false;
  function setEditing(on) {
    editing = on;
    $('pb').classList.toggle('pb-viewing', !on);
    if (MLC) $('pb-mode').innerHTML = (on ? I.eye : I.pen) + '<span>' + (on ? 'Preview' : 'Edit') + '</span>'; else $('pb-mode').textContent = on ? '👁 Done editing' : '✏️ Edit';
    $('pb-mode').setAttribute('aria-pressed', String(on));
    if (isNew) hint(on ? 'Change anything you like, pick your address above, then Publish my page.' : 'This is your page. Only you can see it until you press Publish my page.', 'ok');
    else if (!on) hint('');
    push({ now: true });
    markTabBtns();
  }
  $('pb-mode').addEventListener('click', function () { setEditing(!editing); });
  function show() {
    var d = $('pb');
    if (!state.user) return;
    if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
    open = true;
    document.body.classList.add('pb-open');
    hint('');
    setEditing(MLC);
    (draft && site ? Promise.resolve(site) : load()).then(function () {
      if (!site) { showClaim(); return; }
      showEditor();
      if (isNew) hint('This is your page, made from your town. Only you can see it until you press Publish my page.', 'ok');
    });
  }
  function close() {
    var d = $('pb');
    if (MLC && d.open && dirty && draft && site) {
      $('pb-leave-h').textContent = isNew ? 'Your page isn’t published yet' : 'You have unpublished changes';
      document.querySelector('#pb-leave p').textContent = isNew ? 'Publish it so neighbors can see it, or keep working on it. If you leave now, what you changed is lost.' : 'Neighbors still see the old version. If you leave now, what you changed is lost.';
      document.querySelector('#pb-leave .pbl-1').textContent = isNew ? 'Publish my page' : 'Publish changes'; $('pb-leave').showModal(); return;
    }
    if (d.open) d.close();
  }
  $('pb').addEventListener('close', function () { open = false; document.body.classList.remove('pb-open'); });
  $('pb-close').addEventListener('click', close);
  document.addEventListener('pb:open', show);
  // "Get your free web page" card for signed-in members without a page (can be hidden for 30 days).
  function promo(siteNow) {
    var card = $('getpage'); if (!card) return;
    var hiddenUntil = 0; try { hiddenUntil = +localStorage.getItem('rv-getpage-hide') || 0; } catch (e) { /* storage off */ }
    card.hidden = !(state.user && !siteNow && Date.now() > hiddenUntil);
  }
  document.addEventListener('rv:my-site', function (e) { promo(e.detail); ownerCookie(e.detail); openFromLink(e.detail); });
  // Lets the member's own page (<slug>.localconnect.site) show them an "Edit my page" button.
  // It only names the page; editing still needs them signed in here.
  function ownerCookie(siteNow) {
    var dom = /(^|\.)localconnect\.site$/.test(location.hostname) ? '; domain=.localconnect.site' : /(^|\.)mylocalcircle\.us$/.test(location.hostname) ? '; domain=.mylocalcircle.us' : '';
    document.cookie = 'lc_page=' + (siteNow && siteNow.slug ? siteNow.slug : '') + dom + '; path=/; secure; samesite=lax; max-age=' + (siteNow && siteNow.slug ? 31536000 : 0);
  }
  // From that button: localconnect.site/?mypage=edit opens My Page ready to edit.
  var linkOpened = false;
  function openFromLink(siteNow) {
    var m = location.search.match(/[?&]mypage=(edit|view|leads)/);
    if (!m || linkOpened || !state.user) return;
    linkOpened = true;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (err) { /* ignore */ }
    show();
    if (m[1] === 'edit') setTimeout(function () { setEditing(true); }, 400);
    // Activity & Leads: My Page with the customers tab open (the activity panel shows on the page).
    if (m[1] === 'leads') setTimeout(function () { if (!isNew) toggleTab('customers'); }, 400);
  }
  document.addEventListener('rv:signed-out', function () { promo(null); var c = $('getpage'); if (c) c.hidden = true; });
  if ($('getpage-go')) $('getpage-go').addEventListener('click', show);
  if ($('getpage-x')) $('getpage-x').addEventListener('click', function () {
    try { localStorage.setItem('rv-getpage-hide', String(Date.now() + 30 * 864e5)); } catch (e) { /* storage off */ }
    $('getpage').hidden = true;
  });
  document.addEventListener('rv:signed-out', function () { site = null; draft = null; close(); ownerCookie(null); });

  // ---------- Claim a page (first time) ----------
  var claimType = 'personal';
  function showClaim() {
    $('pb-claim').hidden = false; $('pb-editor').hidden = true;
    $('pb-headbtns').hidden = true;
    $('pb-title-text').textContent = 'Make your page';
    $('pb-url').hidden = true; $('pb-unsaved').hidden = true;
    var list = $('pbc-types'); list.innerHTML = '';
    Object.keys(K.TYPES).forEach(function (k) {
      var t = K.TYPES[k];
      var b = el('button', 'pbc-type' + (k === claimType ? ' is-on' : '')); b.type = 'button';
      b.setAttribute('aria-pressed', String(k === claimType));
      b.append(el('span', 'pbc-ico', t.icon), el('b', null, t.name), el('span', 'pbc-blurb', t.blurb));
      b.addEventListener('click', function () { claimType = k; showClaim(); });
      list.appendChild(b);
    });
    if (BASE === 'mylocalcircle.us') { var pn = el('p', 'pbc-blurb pb-pro-note', 'My Local Circle pages are for neighbors. Real estate agents, home services and local businesses can make a professional page on localconnect.site.'); pn.style.margin = '8px 0 0'; list.parentNode.insertBefore(pn, list.nextSibling); }
    var name = state.profile && state.profile.display_name;
    if (!$('pbc-title').value && name) $('pbc-title').value = name;
    if (!$('pbc-slug').value && name) $('pbc-slug').value = cleanSlug(name.split(/\s+/).pop());
  }
  var slugTimer = null;
  $('pbc-slug').addEventListener('input', function (e) {
    var s = cleanSlug(e.target.value);
    if (s !== e.target.value) e.target.value = s;
    clearTimeout(slugTimer);
    var problem = slugProblem(s), h = $('pbc-hint');
    if (problem) { h.textContent = s ? problem : ''; h.className = 'hint' + (s ? ' bad' : ''); return; }
    h.textContent = 'Checking ' + s + '.' + BASE + '…'; h.className = 'hint';
    slugTimer = setTimeout(function () {
      db.rpc('slug_status', { p: s }).then(function (r) {
        if (cleanSlug($('pbc-slug').value) !== s) return;
        var st = r.error ? 'ok' : r.data;
        h.textContent = st === 'taken' ? s + '.' + BASE + ' is taken.' : st === 'reserved' ? 'That name is reserved. Try another.'
          : st === 'invalid' ? (slugProblem(s) || 'Letters, numbers and single dashes only.') : s + '.' + BASE + ' is available.';
        h.className = 'hint ' + (st === 'taken' || st === 'reserved' || st === 'invalid' ? 'bad' : 'ok');
      });
    }, 350);
  });
  $('pbc-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var slug = cleanSlug($('pbc-slug').value), title = $('pbc-title').value.trim(), h = $('pbc-hint');
    var problem = slugProblem(slug);
    if (problem) { h.textContent = problem; h.className = 'hint bad'; return; }
    if (!title) { h.textContent = 'Add the name to show on your page.'; h.className = 'hint bad'; return; }
    var btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
    var p = state.profile || {};
    var base = { slug: slug, title: title, city: p.city, state: p.state };
    db.from('member_sites').insert({ site: BASE === 'mylocalcircle.us' ? 'mlc' : 'lc', slug: slug, title: title, about: '', page_type: claimType, design: K.template(claimType, base) }).then(function (r) {
      if (r.error) throw r.error;
      return load();
    }).then(function () {
      announce();
      showEditor();
      hint('Your page is live at ' + slug + '.' + BASE + '. Customize it, then press Publish.', 'ok');
    }).catch(function (err) {
      h.textContent = errText(err, 'Couldn’t create your page. Try again.'); h.className = 'hint bad';
    }).finally(function () { btn.disabled = false; });
  });
  function announce() { document.dispatchEvent(new CustomEvent('rv:my-site', { detail: site })); }

  // ---------- Editor ----------
  function showEditor() {
    $('pb-claim').hidden = true; $('pb-editor').hidden = false; $('pb-headbtns').hidden = false;
    $('pb-title-text').textContent = 'My Page';
    var a = $('pb-url'); a.href = siteUrl(site.slug); a.textContent = site.slug + '.' + BASE; a.hidden = isNew;
    $('pb-newaddr').hidden = !isNew; $('pb-discard').hidden = isNew; $('pb-photos').hidden = isNew;
    if (isNew) { $('pb-newslug').value = site.slug; $('pb-newhint').textContent = ''; }
    if (site.is_hidden) hint('Your page is hidden by a moderator.', 'bad');
    showTab(tab);
    var f = $('pb-frame');
    if (!f.src || f.dataset.slug !== site.slug) {
      frameReady = false; f.dataset.slug = site.slug;
      f.src = '/member.html?u=' + encodeURIComponent(site.slug) + '&edit=1';
    } else push({ reloadPhotos: true });
    loadPhotos();
    markDirty(dirty);
  }
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === 'pb-ready') { frameReady = true; push({ reloadPhotos: true }); }
    if (e.data.type === 'pb-move' && draft) moveSection(e.data.id, e.data.target, !!e.data.after, e.data.col);
    if (e.data.type === 'pb-step' && draft) stepSection(e.data.id, e.data.dir);
    if (e.data.type === 'pb-media-files' && draft) addMedia(e.data.id, e.data.files);
    if (e.data.type === 'pb-media-caption' && draft) mediaCaption(e.data.id, String(e.data.path || ''), String(e.data.caption || '').slice(0, 120));
    if (e.data.type === 'pb-media-remove' && draft) mediaRemove(e.data.id, String(e.data.path || ''));
    if (e.data.type === 'pb-phone' && draft) savePhoneShown(!!e.data.show);
    if (e.data.type === 'pb-bio' && draft) saveBio(String(e.data.text || '').slice(0, 280));
    if (e.data.type === 'pb-sample' && draft) useSample(String(e.data.id || ''));
    if (e.data.type === 'pb-pic' && draft) openPicture();
    if (e.data.type === 'pb-pic-file' && draft && e.data.file) pictureFromDevice(e.data.file);
    if (e.data.type === 'pb-files' && draft) addPhotosFromDevice(e.data.files);
    // Pencil on a section in the page: open that section in the editor.
    if (e.data.type === 'pb-edit' && draft && typeof e.data.id === 'string') {
      expanded = e.data.id; if (!editing) setEditing(true); showTab('sections');
      setTimeout(function () {
        var open = document.querySelector('#pb-pane .pb-sec-edit'); if (!open) return;
        // Scroll only the settings column (scrollIntoView would also scroll the whole window and hide the top bar).
        var pane = $('pb-pane'), card = open.closest('li') || open;
        pane.scrollTop += card.getBoundingClientRect().top - pane.getBoundingClientRect().top - 8;
        var f = open.querySelector('input, textarea'); if (f) f.focus({ preventScroll: true });
      }, 60);
    }
  });
  var pushTimer = null;
  // The template the page is using, shown in the top bar ("Template: Plumber").
  function showTemplate() {
    var b = $('pb-tpl'); if (!b) return;
    if (!draft) { b.hidden = true; return; }
    var t = K.TYPES[draft.page_type] || K.TYPES.personal;
    var trade = draft.page_type === 'pro' && K.tradeOf ? K.tradeOf(draft.design, draftSite()) : null;
    b.textContent = (trade ? trade.icon : t.icon) + ' Template: ' + (trade ? trade.name : t.name);
    b.hidden = false;
    // Email customers is for business pages, not the personal (about-me) page.
    var noCust = draft.page_type === 'personal' && (MLC || K.wide());
    $('pb-cust').hidden = !!isNew || noCust;
    if (MLC) document.querySelector('.pb-tab[data-tab="customers"]').hidden = $('pb-cust').hidden;
    if (noCust && editing && tab === 'customers') { setEditing(false); markTabBtns(); }
  }
  // Click once to open that part of the editor, click again to close it.
  function toggleTab(name) {
    if (editing && tab === name) { setEditing(false); markTabBtns(); return; }
    if (!editing) setEditing(true);
    showTab(name); markTabBtns();
  }
  function markTabBtns() {
    $('pb-tpl').setAttribute('aria-pressed', String(editing && tab === 'template'));
    $('pb-cust').setAttribute('aria-pressed', String(editing && tab === 'customers'));
    $('pb-tpl').title = editing && tab === 'template' ? 'Close' : 'Your page\'s template. Click to see or change it.';
    $('pb-cust').title = editing && tab === 'customers' ? 'Close' : 'Email the people who contacted you';
  }
  $('pb-tpl').addEventListener('click', function () { toggleTab('template'); });
  $('pb-cust').addEventListener('click', function () { toggleTab('customers'); });
  function push(extra) {
    showTemplate(); rail();
    if (!frameReady || !draft) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      $('pb-frame').contentWindow.postMessage(Object.assign({ type: 'pb-draft', site: draftSite(), design: previewDesign(), view: !editing }, extra || {}), location.origin);
    }, extra && extra.now ? 0 : 120);
  }
  // "Show public" next to Call: a hidden number is kept for the owner but never sent to the public page.
  function savePhoneShown(show) {
    draft.design.hero = draft.design.hero || {};
    draft.design.hero.phonePublic = show; delete draft.design.hero.phoneHidden;
    push({ now: true });
    if (isNew) return changed();
    var phone = draft.phone.trim();
    db.from('member_sites').select('design').eq('slug', site.slug).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      var saved = r.data && r.data.design && typeof r.data.design === 'object' ? r.data.design : JSON.parse(JSON.stringify(draft.design));
      saved.hero = saved.hero || {}; saved.hero.phonePublic = show; delete saved.hero.phoneHidden;
      var jobs = [db.from('member_sites').update({ phone: show ? (phone || null) : null, design: saved }).eq('slug', site.slug)];
      if (!show && phone && state.profile && !state.profile.phone) {
        jobs.push(db.from('profiles').update({ phone: phone }).eq('id', state.user.id));
        state.profile.phone = phone;
      }
      return Promise.all(jobs);
    }).then(function (res) {
      var err = res.filter(function (x) { return x.error; })[0]; if (err) throw err.error;
      site.phone = show ? (phone || null) : null;
      hint(show ? 'Your phone number now shows on your public page.' : 'Your phone number is hidden. Only you see it here.', 'ok');
    }).catch(function () { hint('Couldn’t change that. Try again.', 'bad'); });
  }
  // A number that isn't public is kept in the member's own (private) profile, so My Page still knows it.
  function keepPrivatePhone() {
    var ph = draft.phone.trim();
    if (ph && publicPhone() === null && state.profile && state.profile.phone !== ph) {
      state.profile.phone = ph;
      db.from('profiles').update({ phone: ph }).eq('id', state.user.id).then(function () {});
    }
  }
  function publicPhone() { return draft.design.hero && draft.design.hero.phonePublic === true ? (draft.phone.trim() || null) : null; }
  // About me edited on My Page: goes to the published page (About section) and to the Short bio in My details.
  function saveBio(text) {
    var done = function (ok) { var f = $('pb-frame'); if (f && f.contentWindow) f.contentWindow.postMessage({ type: 'pb-bio-done', ok: ok }, location.origin); };
    if (isNew) { hint('Publish your page first, then save your About text.', 'bad'); return done(false); }
    db.from('member_sites').select('design').eq('slug', site.slug).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      var saved = r.data && r.data.design && Array.isArray(r.data.design.sections) ? r.data.design : JSON.parse(JSON.stringify(draft.design));
      [saved, draft.design].forEach(function (d) {
        var about = d.sections.filter(function (s) { return s.type === 'about'; });
        if (!about.length) { about = [{ id: 'about', type: 'about', title: 'About me' }]; d.sections.unshift(about[0]); }
        about.forEach(function (s) { s.text = text; s.on = true; delete s.private; });
      });
      return Promise.all([
        db.from('member_sites').update({ about: text, design: saved }).eq('slug', site.slug),
        db.from('profiles').update({ bio: text.slice(0, 280) || null }).eq('id', state.user.id)
      ]);
    }).then(function (res) {
      if (res[0].error || res[1].error) throw (res[0].error || res[1].error);
      site.about = text;
      if (state.profile) state.profile.bio = text.slice(0, 280) || null;
      push({ now: true }); done(true);
    }).catch(function () { done(false); });
  }
  // A section kept "only me" has no text in the saved page; My Page shows the member's own bio in it.
  function previewDesign() {
    var d = draft.design;
    if (!d.sections.some(function (s) { return s.private; })) return d;
    d = JSON.parse(JSON.stringify(d));
    var bio = (state.profile && state.profile.bio) || '';
    d.sections.forEach(function (s) { if (s.private && !s.text) s.text = bio; });
    return d;
  }
  function changed(scrollTo) { markDirty(true); push(scrollTo ? { scrollTo: scrollTo } : null); }
  function markDirty(v) {
    dirty = v || isNew;
    $('pb-save').disabled = !dirty;
    $('pb-save').textContent = isNew ? 'Publish my page' : dirty ? 'Publish changes' : 'Published';
    $('pb-unsaved').hidden = !dirty || isNew;
    $('pb').classList.toggle('pb-saved', !dirty);
  }
  // Address for a new page: checked as they type.
  var newSlugTimer = null, newSlugOk = true;
  $('pb-newslug').addEventListener('input', function (e) {
    var v = cleanSlug(e.target.value); if (v !== e.target.value) e.target.value = v;
    var h = $('pb-newhint'); clearTimeout(newSlugTimer);
    var problem = slugProblem(v);
    if (problem) { newSlugOk = false; h.textContent = problem; h.className = 'pb-newhint bad'; return; }
    newSlugOk = false; h.textContent = 'Checking…'; h.className = 'pb-newhint';
    newSlugTimer = setTimeout(function () {
      db.rpc('slug_status', { p: v }).then(function (r) {
        if (cleanSlug($('pb-newslug').value) !== v) return;
        var st = r.error ? 'ok' : r.data;
        newSlugOk = st === 'ok';
        h.textContent = newSlugOk ? 'Available' : st === 'taken' ? 'Taken' : 'Not allowed';
        h.className = 'pb-newhint ' + (newSlugOk ? 'ok' : 'bad');
        if (newSlugOk) { site.slug = v; push(); }
      });
    }, 350);
  });

  function showTab(name) {
    if (name === 'details') { expanded = '__header'; name = 'sections'; }   // name and phone now live in the Header row of Sections
    tab = name;
    setTimeout(markTabBtns, 0);
    [].forEach.call(document.querySelectorAll('.pb-tab'), function (b) {
      var on = b.dataset.tab === name; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on));
    });
    var pane = $('pb-pane'); pane.innerHTML = '';
    ({ template: paneTemplate, sections: paneSections, style: paneStyle, customers: paneCustomers })[name](pane);
  }
  [].forEach.call(document.querySelectorAll('.pb-tab'), function (b) { b.addEventListener('click', function () { showTab(b.dataset.tab); }); });

  // ---------- Customers tab (shared with My Page itself; see customers.js) ----------
  function paneCustomers(pane) {
    var box = el('div'); pane.appendChild(box);
    if (window.LCCustomers) LCCustomers.render(box, { db: db, uid: state.user.id, site: site });
  }

  // Small form helpers
  function field(label, input, help) {
    var w = el('label', 'pb-field');
    w.appendChild(el('span', 'pb-label', label));
    w.appendChild(input);
    if (help) w.appendChild(el('span', 'pb-help', help));
    return w;
  }
  function textInput(value, onInput, opts) {
    opts = opts || {};
    var i = el(opts.long ? 'textarea' : 'input', 'pb-input');
    if (!opts.long) i.type = opts.type || 'text';
    if (opts.long) i.rows = opts.rows || 4;
    i.value = value || ''; if (opts.max) i.maxLength = opts.max; if (opts.placeholder) i.placeholder = opts.placeholder;
    i.addEventListener('input', function () { onInput(i.value); });
    return i;
  }
  function head(text, sub) {
    var w = el('div', 'pb-panehead'); w.appendChild(el('h3', null, text));
    if (sub) w.appendChild(el('p', null, sub));
    return w;
  }

  // ----- Template tab -----
  function paneTemplate(pane) {
    pane.appendChild(head('Page type', 'Each type starts with its own sections. Switching keeps your name, photos and details.'));
    var list = el('div', 'pb-types');
    Object.keys(K.TYPES).forEach(function (k) {
      var t = K.TYPES[k], on = draft.page_type === k;
      var b = el('button', 'pbc-type' + (on ? ' is-on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(on));
      b.append(el('span', 'pbc-ico', t.icon), el('b', null, t.name), el('span', 'pbc-blurb', t.blurb));
      b.addEventListener('click', function () {
        if (on) return;
        if (!window.confirm('Switch to the ' + t.name + ' template? Your sections and About text will be replaced with its starting set and profile (your name, details and photos stay).')) return;
        switchType(k);
      });
      list.appendChild(b);
    });
    pane.appendChild(list);
    var trade = draft.page_type === 'pro' ? K.tradeOf(draft.design, draftSite()) : null;
    if (draft.page_type === 'pro') paneTrades(pane, trade);
    else {
      // The home-services trade templates, ready to pick from any page type.
      pane.appendChild(head('Home services templates', 'A ready-made page for your trade: its own sections, service ideas and tips. Your name, details and photos stay.'));
      var tl = el('div', 'pb-types pb-trades');
      Object.keys(K.TRADES || {}).forEach(function (id) {
        var t = K.TRADES[id];
        var b = el('button', 'pbc-type pb-trade'); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
        b.append(el('span', 'pbc-ico', t.icon), el('b', null, t.name), el('span', 'pbc-blurb', t.blurb));
        b.addEventListener('click', function () {
          if (!window.confirm('Switch to the ' + t.name + ' template? Your sections and About text will be replaced with its starting set and profile (your name, details and photos stay).')) return;
          switchType('pro', id);
        });
        tl.appendChild(b);
      });
      pane.appendChild(tl);
    }
    var reset = el('button', 'pb-link', 'Start over with the ' + (trade ? trade.name : K.TYPES[draft.page_type].name) + ' template'); reset.type = 'button';
    reset.addEventListener('click', function () {
      if (window.confirm('Replace your sections, colors and fonts with the starting template?')) switchType(draft.page_type, trade && trade.id);
    });
    pane.appendChild(reset);
  }
  function switchType(k, trade) {
    // A new template starts with its own short profile; the member edits it on My Page.
    draft.page_type = k;
    draft.design = K.template(k, Object.assign(draftSite(), { about: '' }), trade);
    changed(); showTab('template');
  }

  // Home services: which trade the page is for. Picking one only changes the label on the page;
  // the member's sections stay as they are. "Add the … sections" adds the trade's sections the page
  // doesn't have yet, and never changes or removes existing ones.
  var tradeNote = null;   // { text, kind } shown once under the trade cards after an action
  function paneTrades(pane, trade) {
    pane.appendChild(head('Your trade', 'Shown at the top of your page so visitors know what you do. Picking one doesn’t change your sections.'));
    var list = el('div', 'pb-types pb-trades');
    [''].concat(Object.keys(K.TRADES)).forEach(function (k) {
      var t = k ? K.TRADES[k] : { name: 'General home services', icon: '🛠️', blurb: 'No specific trade.' };
      var on = (trade ? trade.id : '') === k;
      var b = el('button', 'pbc-type pb-trade' + (on ? ' is-on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(on));
      b.append(el('span', 'pbc-ico', t.icon), el('b', null, t.name), el('span', 'pbc-blurb', t.blurb));
      b.addEventListener('click', function () {
        if (on) return;
        if (k) draft.design.trade = k; else delete draft.design.trade;
        // Swap in the trade's starter profile, unless the member has written their own.
        var canned = Object.keys(K.LOOKS).map(function (x) { return K.LOOKS[x].about; });
        var look = K.LOOKS[k || 'pro'];
        draft.design.sections.forEach(function (s) {
          if (s.type === 'about' && look && (!s.text || canned.indexOf(s.text) >= 0)) s.text = look.about;
        });
        if (look) draft.design.mark = look.mark;
        tradeNote = { text: k ? t.name + ' is now shown on your page. Your sections didn’t change.' : 'Your page no longer names a trade.', kind: 'ok' };
        changed(); showTab('template');
      });
      list.appendChild(b);
    });
    pane.appendChild(list);
    if (tradeNote) { pane.appendChild(el('p', 'pb-help pb-trade-note ' + tradeNote.kind, tradeNote.text)); tradeNote = null; }
    if (!trade) return;
    var missing = missingTradeSections(trade.id);
    var add = el('button', 'pb-btn2', missing.length ? 'Add the ' + trade.name.toLowerCase() + ' sections you don’t have yet (' + missing.length + ')' : 'Your page has all the ' + trade.name.toLowerCase() + ' sections');
    add.type = 'button'; add.disabled = !missing.length;
    add.addEventListener('click', function () {
      var secs = draft.design.sections, now = missingTradeSections(trade.id);
      if (!now.length) return;
      var at = secs.map(function (s) { return s.type; }).indexOf('contact');
      Array.prototype.splice.apply(secs, [at < 0 ? secs.length : at, 0].concat(now));
      tradeNote = { text: 'Added: ' + now.map(function (s) { return s.title; }).join(', ') + '. Edit them in Sections.', kind: 'ok' };
      changed(now[0].id); showTab('template');
    });
    pane.appendChild(add);
  }
  // The trade's starting sections that the page doesn't have (same id, or a section of a kind a
  // page can only have once), in the template's order.
  function missingTradeSections(id) {
    var secs = draft.design.sections;
    return K.template('pro', draftSite(), id).sections.filter(function (t) {
      return !secs.some(function (s) { return s.id === t.id || (!K.SECTIONS[t.type].many && s.type === t.type); });
    });
  }

  // ----- Resize the two panels (computers): drag the bar between the settings and the page -----
  (function () {
    var bar = $('pb-resize'), ed = $('pb-editor'), KEY = 'pb-side-w', MIN = 280, DEF = 400;
    function maxW() { return Math.max(MIN, Math.round(ed.clientWidth * 0.65)); }
    function setW(w, save) {
      w = Math.max(MIN, Math.min(maxW(), Math.round(w)));
      ed.style.setProperty('--pb-side-w', w + 'px');
      bar.setAttribute('aria-valuenow', String(w));
      if (save) { try { localStorage.setItem(KEY, String(w)); } catch (e) { /* not kept */ } }
    }
    try { var w0 = +localStorage.getItem(KEY); if (w0) ed.style.setProperty('--pb-side-w', w0 + 'px'); } catch (e) { /* ignore */ }
    bar.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return; e.preventDefault();
      var left = ed.getBoundingClientRect().left;
      document.body.classList.add('pb-resizing');
      try { bar.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      function move(ev) { setW(ev.clientX - left, false); }
      function up(ev) {
        setW(ev.clientX - left, true); document.body.classList.remove('pb-resizing');
        bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up);
      }
      bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
    });
    bar.addEventListener('dblclick', function () { setW(DEF, true); });
    bar.addEventListener('keydown', function (e) {
      var cur = $('pb-editor').querySelector('.pb-side').offsetWidth;
      if (e.key === 'ArrowLeft') { setW(cur - 20, true); e.preventDefault(); }
      if (e.key === 'ArrowRight') { setW(cur + 20, true); e.preventDefault(); }
    });
  })();

  // ----- Section strip (computers, while looking at the page) -----
  // A narrow strip down the whole left edge of the page: each section's on/off switch and name,
  // spaced evenly from top to bottom. Clicking a name opens the editor on that section.
  function rail() {
    var box = $('pb-rail');
    if (!box) { box = el('nav', 'pb-rail'); box.id = 'pb-rail'; box.setAttribute('aria-label', 'Sections'); $('pb-stage').appendChild(box); }
    box.innerHTML = '';
    if (MLC || editing || !draft || !K.wide()) { box.hidden = true; return; }
    box.hidden = false;
    box.appendChild(el('p', 'pb-rail-ribbon', 'Choose the sections that appear on your page'));
    var list = el('div', 'pb-rail-list'); box.appendChild(list);
    draft.design.sections.forEach(function (s) {
      if (K.COMPUTER_ONLY[s.type] && !K.wide()) return;
      var def = K.SECTIONS[s.type], label = s.title || def.name;
      var row = el('div', 'pb-rail-row' + (s.on ? '' : ' is-off'));
      var sw = el('input'); sw.type = 'checkbox'; sw.checked = !!s.on; sw.className = 'pb-switch pb-rail-switch';
      sw.setAttribute('aria-label', 'Show ' + label);
      sw.addEventListener('change', function () { s.on = sw.checked; changed(s.id); });
      var name = el('button', 'pb-rail-name', label); name.type = 'button'; name.title = label + ': click to edit';
      name.addEventListener('click', function () { expanded = s.id; setEditing(true); showTab('sections'); push({ scrollTo: s.id, now: true }); });
      row.append(sw, name);
      list.appendChild(row);
    });
    // "Add a section…" menu at the bottom, the same as in the Sections tab. Picking one adds it
    // to the page and opens it in the editor.
    var add = el('div', 'pb-rail-addwrap');
    add.appendChild(sectionPicker(function (id) { expanded = id; setEditing(true); showTab('sections'); push({ scrollTo: id, now: true }); }));
    box.appendChild(add);
  }

  // "Use this example" on the page: fill an empty section with its starting content.
  function useSample(id) {
    var s = draft.design.sections.filter(function (x) { return x.id === id; })[0]; if (!s || s.type === 'reviews') return;
    var trade = draft.page_type === 'pro' && K.tradeOf ? K.tradeOf(draft.design, draftSite()) : null;
    var ex = K.starter(s.type, draftSite(), draft.page_type, trade && trade.id);
    Object.keys(ex).forEach(function (k) { if (k !== 'type' && k !== 'id') s[k] = ex[k]; });
    changed(id); if (editing) showTab('sections');
  }

  // ----- Sections tab -----
  function paneSections(pane) {
    pane.appendChild(head(MLC ? 'What neighbors see' : 'Sections', MLC ? 'Click a name to edit it. Drag to reorder. Switch off to hide.' : 'Turn sections on or off, move them up or down, click one to edit it, and click it again to close it.'));
    var ul = el('ul', 'pb-secs');
    var secs = draft.design.sections;
    ul.appendChild(headerRow());
    if (MLC) { tidyList(pane, ul); return; }
    secs.forEach(function (s, i) {
      var def = K.SECTIONS[s.type];
      if (K.COMPUTER_ONLY[s.type] && !K.wide()) return;   // calendars: computers only
      var li = el('li', 'pb-sec' + (s.on ? '' : ' is-off') + (expanded === s.id ? ' is-open' : ''));
      var row = el('div', 'pb-sec-row');
      var toggle = el('input'); toggle.type = 'checkbox'; toggle.checked = !!s.on; toggle.className = 'pb-switch';
      toggle.setAttribute('aria-label', 'Show ' + (s.title || def.name));
      toggle.addEventListener('change', function () { s.on = toggle.checked; li.classList.toggle('is-off', !s.on); changed(s.id); });
      var name = el('button', 'pb-sec-name'); name.type = 'button';
      name.append(el('span', 'pb-sec-ico', def.icon), el('span', 'pb-sec-title', s.title || def.name), el('span', 'pb-sec-kind', def.name));
      name.setAttribute('aria-expanded', String(expanded === s.id));
      name.addEventListener('click', function () { expanded = expanded === s.id ? null : s.id; showTab('sections'); if (expanded) push({ scrollTo: s.id, now: true }); });
      var up = el('button', 'pb-icon', '↑'); up.type = 'button'; up.disabled = i === 0; up.setAttribute('aria-label', 'Move up');
      var down = el('button', 'pb-icon', '↓'); down.type = 'button'; down.disabled = i === secs.length - 1; down.setAttribute('aria-label', 'Move down');
      up.addEventListener('click', function () { secs.splice(i - 1, 0, secs.splice(i, 1)[0]); changed(s.id); showTab('sections'); });
      down.addEventListener('click', function () { secs.splice(i + 1, 0, secs.splice(i, 1)[0]); changed(s.id); showTab('sections'); });
      var grip = el('span', 'pb-grip', '⠿'); grip.title = 'Drag to move'; grip.setAttribute('aria-hidden', 'true');
      grip.addEventListener('pointerdown', function (e) { startListDrag(e, li, i); });
      row.append(grip, toggle, name, up, down);
      li.appendChild(row);
      if (expanded === s.id) li.appendChild(sectionEditor(s, i));
      ul.appendChild(li);
    });
    pane.appendChild(ul);

    // Add a section
    var add = el('div', 'pb-add');
    var sel = sectionPicker(function (id) { expanded = id; showTab('sections'); });
    add.appendChild(sel);
    pane.appendChild(add);
  }
  // Dec 30, mylocalcircle.us: what neighbors see, in page order, and under it what is switched off. Photos and videos are one row, as on the page.
  var NAMES = { weather: 'Weather', booking: 'Public calendar', contact: 'Messages' };
  function tidyList(pane, ul) {
    var secs = draft.design.sections, media = secs.filter(function (s) { return s.type === 'media'; })[0], pics = secs.filter(function (s) { return s.type === 'gallery'; })[0], both = media && pics;
    var L = secs.filter(function (s) { return !(K.COMPUTER_ONLY[s.type] && !K.wide()) && !(both && s === media); }), on = function (s) { return both && s === pics ? pics.on || media.on : s.on; };
    var shown = L.filter(on), hidden = L.filter(function (s) { return !on(s); });
    function row(s, at) {
      var ed = both && s === pics ? media : s, open1 = expanded === s.id || expanded === ed.id, nm = both && s === pics ? 'Photos & videos' : NAMES[s.type] || s.title || K.SECTIONS[s.type].name;
      var li = el('li', 'pb-sec' + (on(s) ? '' : ' is-off') + (open1 ? ' is-open' : '')), r = el('div', 'pb-sec-row'), sw = el('input'); li.dataset.id = s.id;
      sw.type = 'checkbox'; sw.checked = !!on(s); sw.className = 'pb-switch'; sw.setAttribute('aria-label', 'Show ' + nm);
      sw.addEventListener('change', function () { s.on = sw.checked; if (ed !== s) ed.on = sw.checked; changed(ed.id); showTab('sections'); });
      var name = el('button', 'pb-sec-name'); name.type = 'button'; name.appendChild(el('span', 'pb-sec-title', nm)); name.setAttribute('aria-expanded', String(open1));
      name.addEventListener('click', function () { expanded = open1 ? null : ed.id; showTab('sections'); if (expanded) push({ scrollTo: ed.id, now: true }); });
      if (at != null) {
        var grip = el('span', 'pb-grip', '⠿'); grip.title = 'Drag to move'; grip.setAttribute('aria-hidden', 'true'); grip.addEventListener('pointerdown', function (e) { startListDrag(e, li, s.id); }); r.appendChild(grip);
      }
      r.append(sw, name);
      if (at != null) [['↑', 'Move up', shown[at - 1], false], ['↓', 'Move down', shown[at + 1], true]].forEach(function (m) { var b = el('button', 'pb-icon', m[0]); b.type = 'button'; b.disabled = !m[2]; b.setAttribute('aria-label', m[1]); b.addEventListener('click', function () { moveSection(s.id, m[2].id, m[3]); }); r.appendChild(b); });
      li.appendChild(r); if (open1) li.appendChild(sectionEditor(ed, secs.indexOf(ed)));
      return li;
    }
    shown.forEach(function (s, i) { ul.appendChild(row(s, i)); }); pane.appendChild(ul);
    if (hidden.length) { pane.appendChild(el('h4', 'pb-offh', 'Switched off')); var u2 = el('ul', 'pb-secs pb-secs-off'); hidden.forEach(function (s) { u2.appendChild(row(s)); }); pane.appendChild(u2); }
    var add = el('div', 'pb-add'); add.appendChild(sectionPicker(function (id) { expanded = id; showTab('sections'); })); pane.appendChild(add);
  }
  // The "Add a section…" menu (Sections tab and the column beside the page). Picking one adds it.
  function sectionPicker(after) {
    // A button that looks like a menu. Its list opens above it when there isn't room below,
    // so every choice can be picked even at the bottom of the screen.
    var secs = draft.design.sections, kinds = [];
    Object.keys(K.SECTIONS).forEach(function (k) {
      var def = K.SECTIONS[k];
      if (def.only && def.only !== draft.page_type) return;
      if (K.COMPUTER_ONLY[k] && !K.wide()) return;
      if (MLC && (k === 'mycal' || k === 'happenings' || k === 'panels' || k === 'booking')) return;   // these are looked after in the member home
      if (k === 'media') return;                       // every page already has Videos & pictures
      if ((!def.many || k === 'text') && secs.some(function (s) { return s.type === k; })) return;   // text block: once
      kinds.push(k);
    });
    var wrap = el('div', 'pb-pick');
    var btn = el('button', 'pb-input pb-pick-btn', 'Add a section…'); btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    wrap.appendChild(btn);
    var menu = null, openedAt = 0;
    function scrolled() { if (Date.now() - openedAt > 300) closeMenu(); }
    function closeMenu() {
      if (!menu) return; menu.remove(); menu = null; btn.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', keys, true);
      window.removeEventListener('resize', closeMenu); $('pb-pane').removeEventListener('scroll', scrolled);
    }
    function outside(e) { if (menu && !menu.contains(e.target) && e.target !== btn) closeMenu(); }
    function keys(e) {
      if (!menu) return;
      var items = [].slice.call(menu.querySelectorAll('button')), at = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); btn.focus(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); (items[at + 1] || items[0]).focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); (items[at - 1] || items[items.length - 1]).focus(); }
      else if (e.key === 'Tab') closeMenu();
    }
    function pick(k) {
      closeMenu();
      var id = k, n = 2; while (secs.some(function (s) { return s.id === id; })) id = k + '-' + n++;
      var trade = draft.page_type === 'pro' && K.tradeOf ? K.tradeOf(draft.design, draftSite()) : null;
      var s = Object.assign(K.starter(k, draftSite(), draft.page_type, trade && trade.id), { id: id, type: k, on: true, title: K.SECTIONS[k].name });
      if (k === 'booking') { s.title = 'Book a time'; s.intro = 'Pick a day and time that works for you.'; s.slot = '30'; s.rows = K.DAYS.map(function (d, i) { return { day: d, hours: i < 5 ? '9 am – 5 pm' : '' }; }); }
      if (k === 'reviews') s.items = [];
      secs.push(s); changed(id); after(id);
    }
    btn.addEventListener('click', function () {
      if (menu) { closeMenu(); return; }
      menu = el('div', 'pb-pick-menu'); menu.setAttribute('role', 'listbox'); menu.setAttribute('aria-label', 'Add a section');
      if (!kinds.length) menu.appendChild(el('p', 'pb-pick-none', 'Every section is already on your page.'));
      kinds.forEach(function (k) {
        var def = K.SECTIONS[k], o = el('button', 'pb-pick-opt'); o.type = 'button'; o.setAttribute('role', 'option');
        o.append(el('span', 'pb-pick-ico', def.icon), el('span', null, def.name));
        o.addEventListener('click', function () { pick(k); });
        menu.appendChild(o);
      });
      $('pb').appendChild(menu);
      var r = btn.getBoundingClientRect(), vh = window.innerHeight, gap = 6;
      var below = vh - r.bottom - gap - 8, above = r.top - gap - 8;
      var up = below < Math.min(menu.scrollHeight, 320) && above > below;
      var room = Math.max(140, up ? above : below);
      menu.style.left = r.left + 'px'; menu.style.width = Math.max(r.width, 220) + 'px';
      menu.style.maxHeight = Math.min(room, 420) + 'px';
      if (up) menu.style.bottom = (vh - r.top + gap) + 'px'; else menu.style.top = (r.bottom + gap) + 'px';
      btn.setAttribute('aria-expanded', 'true');
      document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', keys, true);
      window.addEventListener('resize', closeMenu); $('pb-pane').addEventListener('scroll', scrolled); openedAt = Date.now();
      var first = menu.querySelector('button'); if (first) first.focus({ preventScroll: true });
    });
    return wrap;
  }

  // Header (name on the page, phone and, for agents, brokerage and license), first in the Sections list.
  function headerRow() {
    var li = el('li', 'pb-sec pb-sec-header' + (expanded === '__header' ? ' is-open' : ''));
    var row = el('div', 'pb-sec-row');
    var name = el('button', 'pb-sec-name'); name.type = 'button';
    name.append(el('span', 'pb-sec-ico', '🪪'), el('span', 'pb-sec-title', MLC ? 'Name and phone' : 'Header'), el('span', 'pb-sec-kind', 'Name on your page, phone' + (draft.page_type === 'agent' ? ', brokerage' : '')));
    name.setAttribute('aria-expanded', String(expanded === '__header'));
    name.addEventListener('click', function () { expanded = expanded === '__header' ? null : '__header'; showTab('sections'); });
    row.appendChild(name); li.appendChild(row);
    if (expanded === '__header') { var ed = el('div', 'pb-sec-edit'); detailFields(ed); li.appendChild(ed); }
    return li;
  }

  // Drag a section by its ⠿ handle to a new place in the list.
  function startListDrag(e, li, from) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    var byId = typeof from === 'string', ul = li.parentNode, items = [].slice.call(ul.children), to = byId ? items.indexOf(li) : from;
    var mark = el('div', 'pb-drop-mark'); ul.appendChild(mark);
    li.classList.add('is-dragging');
    try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    function place(y) {
      to = items.length;
      for (var k = 0; k < items.length; k++) { var r = items[k].getBoundingClientRect(); if (y < r.top + r.height / 2) { to = k; break; } }
      var ref = items[to] || null, top = ref ? ref.offsetTop - 4 : (items[items.length - 1].offsetTop + items[items.length - 1].offsetHeight + 2);
      mark.style.top = top + 'px';
      // Scroll the list while dragging near its edges.
      var pane = $('pb-pane'), pr = pane.getBoundingClientRect();
      if (y < pr.top + 40) pane.scrollTop -= 12; else if (y > pr.bottom - 40) pane.scrollTop += 12;
    }
    function move(ev) { place(ev.clientY); }
    function up() {
      e.target.removeEventListener('pointermove', move); e.target.removeEventListener('pointerup', up); e.target.removeEventListener('pointercancel', up);
      mark.remove(); li.classList.remove('is-dragging');
      if (byId) {   // the row it was dropped above, or the last one
        var rows = items.filter(function (x) { return x.dataset.id; }), t = items[to]; if (t === li || (t && items[to - 1] === li)) return;
        if (t && t.dataset.id) moveSection(from, t.dataset.id, false); else if (t) moveSection(from, rows[0].dataset.id, false); else if (rows[rows.length - 1] !== li) moveSection(from, rows[rows.length - 1].dataset.id, true);
        return;
      }
      var dest = to > from ? to - 1 : to;
      if (dest === from) return;
      var secs = draft.design.sections, moved = secs.splice(from, 1)[0];
      secs.splice(dest, 0, moved);
      changed(moved.id); showTab('sections');
    }
    e.target.addEventListener('pointermove', move); e.target.addEventListener('pointerup', up); e.target.addEventListener('pointercancel', up);
    place(e.clientY);
  }
  // Move a section next to another one (from dragging on the page itself).
  function moveSection(id, targetId, after, col) {
    var secs = draft.design.sections;
    var from = secs.findIndex(function (x) { return x.id === id; });
    if (from < 0 || id === targetId) return;
    var moved = secs.splice(from, 1)[0];
    if (col === 'side' || col === 'main') moved.col = col;
    var t = secs.findIndex(function (x) { return x.id === targetId; });
    secs.splice(t < 0 ? secs.length : t + (after ? 1 : 0), 0, moved);
    changed(moved.id);
    if (editing) showTab('sections');
  }
  // ---------- Profile picture: upload, pick from my photos, or an avatar (no editing needed; saved right away) ----------
  function picHint(t, kind) { var h = document.getElementById('pic-hint'); if (h) { h.textContent = t || ''; h.className = 'pic-hint' + (kind ? ' ' + kind : ''); } hint(t, kind); }
  function picDone(t) { picHint(t, 'ok'); push({ now: true }); var d = document.getElementById('pic-dialog'); if (d && d.open) setTimeout(function () { d.close(); }, 500); }
  function pictureFromDevice(file) {
    if (isNew) return picHint('Publish your page first, then add a picture.', 'bad');
    if (!window.RVPhotos) return;
    picHint('Adding your picture…');
    window.RVPhotos.headshot(file).then(function (path) { site.headshot = path; site.avatar = null; picDone('Picture added.'); },
      function (err) { picHint(errText(err, 'Couldn’t add that picture.'), 'bad'); });
  }
  function openPicture() {
    var d = document.getElementById('pic-dialog');
    if (!d) {
      d = el('dialog', 'pic-dialog'); d.id = 'pic-dialog'; d.setAttribute('aria-labelledby', 'pic-title');
      d.innerHTML = '<div class="pic-head"><h2 id="pic-title">Your picture</h2><button type="button" class="pic-x" aria-label="Close">×</button></div>' +
        '<div class="pic-body">' +
          '<label class="pic-drop"><input type="file" accept="image/*"><span class="pic-drop-ico" aria-hidden="true">📷</span><b>Drag a photo here</b><span>or click to upload from this device</span></label>' +
          '<h3>Pick from my photos</h3><div class="pic-grid pic-photos"></div>' +
          '<h3>Or choose an avatar</h3><div class="pic-grid pic-avatars"></div>' +
          '<p class="pic-hint" id="pic-hint" aria-live="polite"></p>' +
        '</div>';
      document.body.appendChild(d);
      d.querySelector('.pic-x').addEventListener('click', function () { d.close(); });
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
      var drop = d.querySelector('.pic-drop'), input = drop.querySelector('input');
      input.addEventListener('change', function () { var f = input.files && input.files[0]; input.value = ''; if (f) pictureFromDevice(f); });
      ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); e.stopPropagation(); drop.classList.add('is-over'); }); });
      drop.addEventListener('dragleave', function () { drop.classList.remove('is-over'); });
      drop.addEventListener('drop', function (e) { e.preventDefault(); e.stopPropagation(); drop.classList.remove('is-over'); var f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) pictureFromDevice(f); });
    }
    // Avatars: hobbies first (theirs first), then initials.
    var av = d.querySelector('.pic-avatars'); av.innerHTML = '';
    var mine = (state.profile && state.profile.hobbies) || [];
    var keys = Object.keys(K.AVATARS).sort(function (a, b) { return (mine.indexOf(b) >= 0) - (mine.indexOf(a) >= 0); });
    keys.concat(['initials']).forEach(function (k) {
      var val = k === 'initials' ? 'initials' : 'hobby:' + k;
      var b = el('button', 'pic-av' + ((site.avatar || '') === val && !site.headshot ? ' is-on' : '')); b.type = 'button';
      b.title = k === 'initials' ? 'Your initials' : k;
      b.appendChild(K.avatarEl(Object.assign({}, site, { avatar: val })));
      b.addEventListener('click', function () {
        if (isNew) { site.avatar = val; site.headshot = null; draft.avatarPick = val; return picDone('Avatar picked. It’s saved when you publish your page.'); }
        picHint('Saving…');
        window.RVPhotos.useAvatar(val).then(function () { site.avatar = val; site.headshot = null; picDone('Avatar saved.'); }, function (err) { picHint(errText(err, 'Couldn’t save.'), 'bad'); });
      });
      av.appendChild(b);
    });
    // My photos
    var ph = d.querySelector('.pic-photos'); ph.innerHTML = '<p class="pic-empty">Loading your photos…</p>';
    (isNew || !window.RVPhotos ? Promise.resolve([]) : window.RVPhotos.list()).then(function (list) {
      ph.innerHTML = '';
      if (!list.length) { ph.appendChild(el('p', 'pic-empty', isNew ? 'Publish your page to add photos.' : 'No photos yet. Drag some onto your page or use the upload box above.')); return; }
      list.forEach(function (p) {
        var b = el('button', 'pic-ph' + (site.headshot === p.path ? ' is-on' : '')); b.type = 'button';
        var im = el('img'); im.src = p.url; im.alt = ''; im.loading = 'lazy'; b.appendChild(im);
        b.addEventListener('click', function () {
          picHint('Saving…');
          window.RVPhotos.useAsHeadshot(p.path).then(function () { site.headshot = p.path; site.avatar = null; picDone('Picture saved.'); }, function (err) { picHint(errText(err, 'Couldn’t save.'), 'bad'); });
        });
        ph.appendChild(b);
      });
    });
    picHint('');
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }

  function stepSection(id, dir) {
    var secs = draft.design.sections, i = secs.findIndex(function (x) { return x.id === id; });
    if (i < 0) return;
    if (dir === 'side' || dir === 'main') {
      secs[i].col = dir; changed(id); push({ scrollTo: id, now: true });
      if (editing) showTab('sections');
      return;
    }
    var to = dir === 'top' ? 0 : dir === 'bottom' ? secs.length - 1 : dir === 'up' ? Math.max(0, i - 1) : Math.min(secs.length - 1, i + 1);
    if (to === i) return;
    secs.splice(to, 0, secs.splice(i, 1)[0]);
    changed(id); push({ scrollTo: id, now: true });
    if (editing) showTab('sections');
  }
  // Photos from this device (drop on the page, or the buttons in Photos and Details).
  function addPhotosFromDevice(files) {
    files = [].slice.call(files || []).filter(function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name); });
    if (!files.length) return hint('Those aren’t photos. Use JPG, PNG or HEIC pictures.', 'bad');
    if (isNew) return hint('Publish your page first, then add photos.', 'bad');
    if (!window.RVPhotos) return hint('Couldn’t add photos right now. Try again.', 'bad');
    hint('Adding ' + files.length + (files.length === 1 ? ' photo…' : ' photos…'));
    window.RVPhotos.add(files).then(function (msg) {
      hint(msg || 'Photos added.', /not added|limit|Couldn|isn’t/.test(msg || '') ? 'bad' : 'ok');
      var g = draft.design.sections.filter(function (x) { return x.type === 'gallery'; })[0];
      if (g && !g.on) { g.on = true; changed(g.id); }
      push({ reloadPhotos: true, now: true });
    });
  }
  function deviceButton(label, multiple, onFiles) {
    var wrap = el('label', 'pb-device-btn');
    var input = el('input'); input.type = 'file'; input.accept = 'image/*'; input.multiple = !!multiple;
    input.addEventListener('change', function () { var f = [].slice.call(input.files || []); input.value = ''; if (f.length) onFiles(f); });
    wrap.append(el('span', null, label), input);
    return wrap;
  }
  // Dropping photos anywhere in My Page adds them to the gallery.
  (function () {
    var pb = $('pb');
    pb.addEventListener('dragover', function (e) { if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) { e.preventDefault(); pb.classList.add('pb-dropping'); } });
    pb.addEventListener('dragleave', function (e) { if (e.target === pb || !pb.contains(e.relatedTarget)) pb.classList.remove('pb-dropping'); });
    pb.addEventListener('drop', function (e) {
      pb.classList.remove('pb-dropping');
      var files = e.dataTransfer && e.dataTransfer.files;
      if (!files || !files.length || e.target.closest('input[type=file]')) return;
      e.preventDefault(); addPhotosFromDevice(files);
    });
  })();

  function sectionEditor(s, idx) {
    var def = K.SECTIONS[s.type];
    var box = el('div', 'pb-sec-edit');
    var trade = draft.page_type === 'pro' ? K.tradeOf(draft.design, draftSite()) : null;
    if (def.note) box.appendChild(el('p', 'pb-help', def.note));
    if (trade && trade.hints && trade.hints.hasOwnProperty(s.id)) box.appendChild(el('p', 'pb-help', trade.hints[s.id]));
    if (s.type === 'gallery') {
      box.appendChild(deviceButton('📷 Add photos from this device', true, addPhotosFromDevice));
      box.appendChild(el('p', 'pb-help', 'Or drag photos from your computer onto your page.'));
    }
    def.fields.forEach(function (f) {
      var key = f[0], kind = f[1], label = f[2];
      if (kind === 'topic') {
        var sel = document.createElement('select');
        Object.keys(K.TOPICS).forEach(function (k) { var o = document.createElement('option'); o.value = k; o.textContent = K.TOPICS[k]; sel.appendChild(o); });
        var lk = K.LOOKS[draft.design.trade] || K.LOOKS[draft.page_type] || {};
        sel.value = s.topic || lk.topic || 'community';
        sel.addEventListener('change', function () { s.topic = sel.value; changed(s.id); });
        box.appendChild(field(label, sel));
        return;
      }
      if (kind === 'text' || kind === 'long') {
        var dflt = s[key] != null ? s[key] : (s.type === 'about' && key === 'text' ? site.about : s.type === 'area' && key === 'text' ? draft.service_area : '');
        box.appendChild(field(label, textInput(dflt, function (v) {
          s[key] = v;
          if (key === 'title') { var t = box.parentNode && box.parentNode.querySelector('.pb-sec-title'); if (t) t.textContent = v || def.name; }
          changed(s.id);
        }, { long: kind === 'long', max: kind === 'long' ? 3000 : 140, rows: kind === 'long' ? 6 : undefined })));
      } else if (kind === 'list') {
        box.appendChild(listEditor(s, key, label, f[3]));
        if (s.type === 'services' && trade) box.appendChild(suggestions(s, trade));
      } else if (kind === 'hours') {
        box.appendChild(hoursEditor(s));
      } else if (kind === 'towns') {
        box.appendChild(townsEditor(s, label));
      } else if (kind === 'media') {
        box.appendChild(mediaEditor(s));
      }
    });
    {
      var del = el('button', 'pb-link pb-danger', 'Remove this section'); del.type = 'button';
      del.addEventListener('click', function () {
        if (!window.confirm('Remove “' + (s.title || def.name) + '”? You can add it back later (its text will be gone).')) return;
        draft.design.sections.splice(idx, 1); expanded = null; changed(); showTab('sections');
      });
      box.appendChild(del);
    }
    return box;
  }
  // Where I work: towns within 20 miles of the page's ZIP (widen to 50 in 10-mile steps), ticked into the list.
  function townsEditor(s, label) {
    var wrap = el('div', 'pb-towns');
    wrap.appendChild(el('span', 'pb-label', label));
    var zip = site.zip || (state.profile && state.profile.zip) || '';
    var row = el('div', 'pb-towns-row');
    var sel = el('select', 'pb-input pb-towns-mi');
    [20, 30, 40, 50].forEach(function (m) { sel.appendChild(new Option('Within ' + m + ' miles', String(m))); });
    sel.value = String(s.miles || 20);
    var all = el('button', 'pb-link', 'Tick all'), none = el('button', 'pb-link', 'Clear'); all.type = none.type = 'button';
    row.append(sel, all, none);
    wrap.appendChild(row);
    var dd = el('details', 'pb-towns-dd'), sum = el('summary', null, 'Choose towns'), box = el('div', 'pb-towns-list');
    dd.append(sum, box); wrap.appendChild(dd);
    function chosen() { return String(s.text != null ? s.text : (draft.service_area || '')).split(/[,;\n]/).map(function (x) { return x.trim(); }).filter(Boolean); }
    function save(list) { s.text = list.join(', '); sum.textContent = list.length ? list.length + ' town' + (list.length === 1 ? '' : 's') + ': ' + list.slice(0, 4).join(', ') + (list.length > 4 ? '…' : '') : 'Choose towns'; changed(s.id); }
    function load() {
      box.innerHTML = '';
      if (!zip) { box.appendChild(el('p', 'pb-help', 'Add your ZIP code on localconnect.site to list nearby towns.')); return; }
      box.appendChild(el('p', 'pb-help', 'Loading towns…'));
      db.rpc('towns_within', { p_zip: zip, p_miles: Number(sel.value) }).then(function (r) {
        box.innerHTML = '';
        var have = chosen(), key = function (x) { return x.toLowerCase(); }, haveKeys = have.map(key);
        var towns = (r.data || []).map(function (t) { return { name: t.city, miles: t.miles }; });
        // Towns already listed that aren't in range stay (ticked) at the top.
        have.forEach(function (h) { if (!towns.some(function (t) { return key(t.name) === key(h); })) towns.unshift({ name: h, miles: null }); });
        if (!towns.length) { box.appendChild(el('p', 'pb-help', 'No towns found near ' + zip + '.')); return; }
        towns.forEach(function (t) {
          var l = el('label', 'pb-town'), cb = document.createElement('input'); cb.type = 'checkbox'; cb.value = t.name;
          cb.checked = haveKeys.indexOf(key(t.name)) >= 0;
          cb.addEventListener('change', function () { save([].slice.call(box.querySelectorAll('input:checked')).map(function (x) { return x.value; })); });
          l.append(cb, el('span', null, t.name));
          if (t.miles != null) l.appendChild(el('small', null, t.miles + ' mi'));
          box.appendChild(l);
        });
      });
    }
    sel.addEventListener('change', function () { s.miles = Number(sel.value); load(); dd.open = true; });
    all.addEventListener('click', function () { [].slice.call(box.querySelectorAll('input')).forEach(function (x) { x.checked = true; }); save([].slice.call(box.querySelectorAll('input')).map(function (x) { return x.value; })); dd.open = true; });
    none.addEventListener('click', function () { [].slice.call(box.querySelectorAll('input')).forEach(function (x) { x.checked = false; }); save([]); });
    var c0 = chosen(); sum.textContent = c0.length ? c0.length + ' town' + (c0.length === 1 ? '' : 's') + ': ' + c0.slice(0, 4).join(', ') + (c0.length > 4 ? '…' : '') : 'Choose towns';
    load();
    return wrap;
  }

  // Videos & pictures: files go to the member's folder; the section keeps the list.
  var VIDEO_MAX = 50 * 1024 * 1024;
  function shrinkPic(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        URL.revokeObjectURL(u);
        var k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        c.toBlob(function (b) { b ? res(b) : rej(new Error('Couldn’t prepare ' + file.name)); }, 'image/jpeg', 0.84);
      };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('Couldn’t open ' + file.name)); };
      im.src = u;
    });
  }
  function addMedia(sectionId, files) {
    var s = draft.design.sections.filter(function (x) { return x.id === sectionId; })[0];
    if (!s) return;
    if (isNew) { hint('Publish your page first, then add videos and pictures.', 'bad'); return; }
    s.items = s.items || [];
    var list = [].slice.call(files || []);
    var rid = function () { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); };
    hint('Uploading ' + list.length + ' file' + (list.length === 1 ? '' : 's') + '…');
    var errs = [];
    Promise.all(list.map(function (f) {
      var isVid = /^video\//.test(f.type) || /\.(mp4|mov|webm|m4v)$/i.test(f.name);
      var isPic = /^image\//.test(f.type);
      if (!isVid && !isPic) { errs.push(f.name + ' isn’t a video or picture'); return null; }
      if (isVid && f.size > VIDEO_MAX) { errs.push(f.name + ' is over 50 MB'); return null; }
      var ext = isVid ? (/webm/.test(f.type) ? 'webm' : /quicktime|\.mov$/i.test(f.type + f.name) ? 'mov' : 'mp4') : 'jpg';
      var type = isVid ? (f.type || 'video/mp4') : 'image/jpeg';
      var path = state.user.id + '/media-' + rid() + '.' + ext;
      return (isVid ? Promise.resolve(f) : shrinkPic(f)).then(function (blob) {
        return db.storage.from('member-photos').upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false });
      }).then(function (r) {
        if (r.error) throw r.error;
        return { path: path, kind: isVid ? 'video' : 'image' };
      }).catch(function (e) { errs.push(f.name + ': ' + (e && e.message || 'upload failed')); return null; });
    })).then(function (got) {
      got = got.filter(Boolean);
      if (got.length) {
        s.items = s.items.concat(got); s.on = true;
        // Saved at once (like photos), so nothing is lost if the editor is closed.
        db.from('member_sites').select('design').eq('slug', site.slug).maybeSingle().then(function (r) {
          var d = r.data && r.data.design && Array.isArray(r.data.design.sections) ? r.data.design : null;
          if (!d) return;
          var t = d.sections.filter(function (x) { return x.id === sectionId; })[0];
          if (!t) { t = JSON.parse(JSON.stringify(s)); t.items = []; d.sections.push(t); }
          t.items = (t.items || []).concat(got); t.on = true;
          return db.from('member_sites').update({ design: d }).eq('slug', site.slug);
        });
        changed(s.id);
      }
      hint(errs.length ? (got.length ? 'Added ' + got.length + '. ' : '') + errs.join('; ') + '.' : 'Added ' + got.length + ' to ' + (s.title || 'Videos & pictures') + '.', errs.length ? 'bad' : 'ok');
    });
  }
  // Captions and removal from the page itself: the draft changes and the saved page is updated at once.
  function saveMediaNow(sectionId, fn) {
    if (isNew) return Promise.resolve();
    return db.from('member_sites').select('design').eq('slug', site.slug).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      var d = r.data && r.data.design && Array.isArray(r.data.design.sections) ? r.data.design : null;
      var t = d && d.sections.filter(function (x) { return x.id === sectionId; })[0];
      if (!t) return;
      t.items = fn(t.items || []);
      return db.from('member_sites').update({ design: d }).eq('slug', site.slug).then(function (u) { if (u.error) throw u.error; });
    });
  }
  function frameSay(msg) { var f = $('pb-frame'); if (f && f.contentWindow) f.contentWindow.postMessage(msg, location.origin); }
  function mediaCaption(sectionId, path, caption) {
    var s = draft.design.sections.filter(function (x) { return x.id === sectionId; })[0];
    var item = s && (s.items || []).filter(function (m) { return m.path === path; })[0];
    if (!item) return;
    if (caption) item.caption = caption; else delete item.caption;
    saveMediaNow(sectionId, function (items) {
      items.forEach(function (m) { if (m.path === path) { if (caption) m.caption = caption; else delete m.caption; } });
      return items;
    }).then(function () { frameSay({ type: 'pb-media-saved', path: path, ok: true }); },
      function () { frameSay({ type: 'pb-media-saved', path: path, ok: false }); });
  }
  function mediaRemove(sectionId, path) {
    var s = draft.design.sections.filter(function (x) { return x.id === sectionId; })[0];
    if (!s || !(s.items || []).some(function (m) { return m.path === path; })) return;
    s.items = s.items.filter(function (m) { return m.path !== path; });
    push({ now: true });
    saveMediaNow(sectionId, function (items) { return items.filter(function (m) { return m.path !== path; }); })
      .then(function () {
        db.storage.from('member-photos').remove([path]).then(function () {}, function () {});
        hint('Removed from your page.', 'ok');
      }, function () { hint('Couldn’t remove that. Try again.', 'bad'); });
  }
  function mediaEditor(s) {
    var wrap = el('div', 'pb-media-ed');
    var inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = 'video/*,image/*'; inp.hidden = true;
    inp.addEventListener('change', function () { var f = inp.files; addMedia(s.id, f); inp.value = ''; });
    var b = el('button', 'pb-btn2', '🎬 Add videos & pictures from this device'); b.type = 'button';
    b.addEventListener('click', function () { inp.click(); });
    wrap.append(inp, b);
    var ul = el('ul', 'pb-media-list');
    (s.items || []).forEach(function (m, i) {
      var li = el('li'), lab = el('span', null, (m.kind === 'video' ? '🎬 Video ' : '🖼️ Picture ') + (i + 1) + (m.caption ? ': ' + m.caption : ''));
      var x = el('button', 'pb-link pb-danger', 'Remove'); x.type = 'button';
      x.addEventListener('click', function () {
        s.items.splice(i, 1); db.storage.from('member-photos').remove([m.path]).then(function () {}, function () {});
        changed(s.id); showTab('sections');
      });
      li.append(lab, x); ul.appendChild(li);
    });
    wrap.appendChild(ul);
    return wrap;
  }
  function listEditor(s, key, label, sub) {
    s[key] = s[key] || [];
    var wrap = el('div', 'pb-list');
    wrap.appendChild(el('span', 'pb-label', label));
    function draw() {
      [].slice.call(wrap.querySelectorAll('.pb-item, .pb-additem')).forEach(function (n) { n.remove(); });
      s[key].forEach(function (item, i) {
        var card = el('div', 'pb-item');
        sub.forEach(function (sf) {
          var long = sf[0] === 'detail' || sf[0] === 'quote' || sf[0] === 'a';
          card.appendChild(field(sf[1], textInput(item[sf[0]], function (v) { item[sf[0]] = v; changed(s.id); },
            { long: long, rows: 2, max: long ? 600 : 120, type: sf[0] === 'url' ? 'url' : 'text', placeholder: sf[0] === 'url' ? 'https://' : '' })));
        });
        var tools = el('div', 'pb-itemtools');
        var up = el('button', 'pb-icon', '↑'); up.type = 'button'; up.disabled = i === 0; up.setAttribute('aria-label', 'Move up');
        var rm = el('button', 'pb-link pb-danger', 'Remove'); rm.type = 'button';
        up.addEventListener('click', function () { s[key].splice(i - 1, 0, s[key].splice(i, 1)[0]); changed(s.id); draw(); });
        rm.addEventListener('click', function () { s[key].splice(i, 1); changed(s.id); draw(); });
        tools.append(up, rm); card.appendChild(tools);
        wrap.appendChild(card);
      });
      if (s[key].length < 30) {
        var add = el('button', 'pb-btn2 pb-additem', '+ Add ' + label.toLowerCase().replace(/s$/, '')); add.type = 'button';
        add.addEventListener('click', function () { var o = {}; sub.forEach(function (sf) { o[sf[0]] = ''; }); s[key].push(o); changed(s.id); draw(); });
        wrap.appendChild(add);
      }
    }
    draw();
    return wrap;
  }
  // One-tap services for the page's trade. Nothing is added until the member taps it.
  function suggestions(s, trade) {
    var have = (s.items || []).map(function (x) { return String(x && x.name || '').trim().toLowerCase(); });
    var left = trade.suggest.filter(function (n) { return have.indexOf(n.toLowerCase()) < 0; });
    var w = el('div', 'pb-suggest');
    w.appendChild(el('span', 'pb-label', 'Common ' + trade.name.toLowerCase() + ' services'));
    w.appendChild(el('span', 'pb-help', left.length ? 'Tap the ones you offer to add them. You can edit or remove them after.' : 'You’ve added all of these.'));
    var chips = el('div', 'pb-chips');
    left.forEach(function (n) {
      var b = el('button', 'pb-chip', '+ ' + n); b.type = 'button';
      b.setAttribute('aria-label', 'Add ' + n);
      b.addEventListener('click', function () {
        if ((s.items || []).length >= 30) return;
        s.items = s.items || []; s.items.push({ name: n, detail: '', price: '' });
        var y = $('pb-pane').scrollTop;
        changed(s.id); showTab('sections'); $('pb-pane').scrollTop = y;
      });
      chips.appendChild(b);
    });
    if (left.length) w.appendChild(chips);
    return w;
  }
  function hoursEditor(s) {
    s.rows = s.rows && s.rows.length ? s.rows : K.DAYS.map(function (d) { return { day: d, hours: '' }; });
    var w = el('div', 'pb-hours');
    w.appendChild(el('span', 'pb-label', 'Hours (leave empty for Closed)'));
    s.rows.forEach(function (r) {
      var row = el('label', 'pb-hourrow');
      row.append(el('span', null, r.day), textInput(r.hours, function (v) { r.hours = v; changed(s.id); }, { max: 40, placeholder: 'e.g. 9 am – 5 pm' }));
      w.appendChild(row);
    });
    var copy = el('button', 'pb-link', 'Copy Monday to Tuesday–Friday'); copy.type = 'button';
    copy.addEventListener('click', function () {
      for (var i = 1; i < 5 && i < s.rows.length; i++) s.rows[i].hours = s.rows[0].hours;
      changed(s.id); showTab('sections');
    });
    w.appendChild(copy);
    return w;
  }

  // ----- Style tab -----
  function paneStyle(pane) {
    var d = draft.design;
    pane.appendChild(head('Colors'));
    var sw = el('div', 'pb-swatches');
    K.PALETTES.forEach(function (p) {
      var b = el('button', 'pb-swatch' + (d.palette === p.id ? ' is-on' : '')); b.type = 'button'; b.title = p.name;
      b.setAttribute('aria-pressed', String(d.palette === p.id)); b.setAttribute('aria-label', p.name + ' colors');
      b.style.setProperty('--a', p.top); b.style.setProperty('--b', p.accent); b.style.setProperty('--c', p.bg);
      b.appendChild(el('span', 'pb-swatch-name', p.name));
      b.addEventListener('click', function () { d.palette = p.id; d.accent = ''; changed(); showTab('style'); });
      sw.appendChild(b);
    });
    pane.appendChild(sw);
    var acc = el('div', 'pb-accent');
    var pick = el('input'); pick.type = 'color';
    var pal = K.PALETTES.filter(function (p) { return p.id === d.palette; })[0];
    pick.value = /^#[0-9a-f]{6}$/i.test(d.accent) ? d.accent : pal.accent;
    pick.addEventListener('input', function () { d.accent = pick.value; changed(); });
    var reset = el('button', 'pb-link', 'Use the palette’s color'); reset.type = 'button';
    reset.addEventListener('click', function () { d.accent = ''; changed(); showTab('style'); });
    acc.append(field('Button and accent color', pick), reset);
    pane.appendChild(acc);

    pane.appendChild(head('Font'));
    var fonts = el('div', 'pb-fonts');
    K.FONTS.forEach(function (f) {
      var b = el('button', 'pb-font' + (d.font === f.id ? ' is-on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', String(d.font === f.id));
      var sample = el('span', 'pb-font-aa', 'Aa'); sample.style.fontFamily = f.head;
      b.append(sample, el('span', null, f.name));
      b.addEventListener('click', function () { d.font = f.id; changed(); showTab('style'); });
      fonts.appendChild(b);
    });
    pane.appendChild(fonts);

    pane.appendChild(head('Header'));
    var lay = el('div', 'pb-layouts');
    K.LAYOUTS.forEach(function (l) {
      var b = el('button', 'pb-layout pb-layout-' + l.id + (d.hero.layout === l.id ? ' is-on' : '')); b.type = 'button';
      b.setAttribute('aria-pressed', String(d.hero.layout === l.id));
      b.append(el('span', 'pb-layout-pic'), el('span', null, l.name));
      b.addEventListener('click', function () { d.hero.layout = l.id; changed(); showTab('style'); });
      lay.appendChild(b);
    });
    pane.appendChild(lay);
    pane.appendChild(field('Tagline under your name', textInput(d.hero.tagline, function (v) { d.hero.tagline = v; changed(); }, { max: 160 })));
    if (d.hero.layout === 'cover') {
      var covers = el('div', 'pb-covers');
      covers.appendChild(el('span', 'pb-label', 'Cover photo'));
      if (!photos.length) covers.appendChild(el('p', 'pb-help', MLC ? 'Add photos with the Photos button, then pick one here.' : 'Add photos with “Photos & messages”, then pick one here.'));
      var grid = el('div', 'pb-cover-grid');
      [{ path: '' }].concat(photos).forEach(function (p) {
        var b = el('button', 'pb-cover' + ((d.hero.cover || '') === p.path ? ' is-on' : '')); b.type = 'button';
        if (p.path) { var img = el('img'); img.src = db.storage.from('member-photos').getPublicUrl(p.path).data.publicUrl; img.alt = 'Photo'; b.appendChild(img); }
        else b.textContent = 'No photo';
        b.addEventListener('click', function () { d.hero.cover = p.path; changed(); showTab('style'); });
        grid.appendChild(b);
      });
      covers.appendChild(grid);
      pane.appendChild(covers);
    }
  }

  // ----- Details tab -----
  function detailFields(pane) {
    pane.appendChild(field('Name on your page', textInput(draft.title, function (v) { draft.title = v; changed(); }, { max: 60 })));
    pane.appendChild(field('Phone (optional)', textInput(draft.phone, function (v) { draft.phone = v; changed(); }, { type: 'tel', max: 30, placeholder: '(510) 555-0123' }),
      'Adds a Call button to your header.'));
    if (draft.page_type === 'agent') {
      pane.appendChild(field('Brokerage', textInput(draft.brokerage, function (v) { draft.brokerage = v; changed(); }, { max: 80 })));
      pane.appendChild(field('License number', textInput(draft.license_no, function (v) { draft.license_no = v; changed(); }, { max: 30, placeholder: 'DRE #01234567' }),
        'Shown under your name, as real estate advertising rules require.'));
      pane.appendChild(field('ZIP codes for your market snapshot (up to 3)', textInput(draft.market_zips.replace(/,/g, ', '), function (v) {
        draft.market_zips = v.split(/[\s,]+/).filter(function (z) { return /^\d{5}$/.test(z); }).slice(0, 3).join(','); changed('market');
      }, { max: 30, placeholder: '94538, 94536' })));
    }
  }

  // ---------- Photos (for the cover picker and the preview) ----------
  function loadPhotos() {
    return db.from('site_photos').select('path, caption').eq('site_slug', site.slug).order('sort').order('created_at')
      .then(function (r) { photos = r.data || []; if (tab === 'style') showTab('style'); });
  }
  $('pb-photos').addEventListener('click', function () {
    announce();
    var b = $('open-studio'); if (b) b.click();
  });
  // When the photos window closes, show new photos in the preview.
  var studio = $('studio');
  if (studio) studio.addEventListener('close', function () {
    if (!open || !site) return;
    db.from('member_sites').select('headshot').eq('slug', site.slug).maybeSingle().then(function (r) {
      if (r.data) site.headshot = r.data.headshot;
      loadPhotos().then(function () { push({ reloadPhotos: true }); });
    });
  });

  // ---------- Device toggle ----------
  [].forEach.call(document.querySelectorAll('.pb-device'), function (b) {
    b.addEventListener('click', function () {
      [].forEach.call(document.querySelectorAll('.pb-device'), function (x) { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      $('pb-stage').classList.toggle('is-phone', b.dataset.device === 'phone');
    });
  });

  // ---------- Publish ----------
  $('pb-save').addEventListener('click', function () {
    if (!draft.title.trim()) { leaveAfter = false; setEditing(true); showTab('details'); return hint('Add the name to show on your page.', 'bad'); }
    if (isNew) return publishNew(this);
    if (draft.page_type === 'agent' && (!draft.brokerage.trim() || !draft.license_no.trim())) {
      showTab('details'); return hint('Agent pages need your brokerage and license number.', 'bad');
    }
    draft.design.sections.forEach(function (s) { if (s.private && s.text) delete s.private; });
    var about = draft.design.sections.filter(function (s) { return s.type === 'about'; })[0];
    var area = draft.design.sections.filter(function (s) { return s.type === 'area'; })[0];
    var change = {
      title: draft.title.trim(), phone: publicPhone(), page_type: draft.page_type, design: draft.design,
      brokerage: draft.brokerage.trim() || null, license_no: draft.license_no.trim() || null,
      market_zips: draft.market_zips || null,
      about: about && about.text != null ? about.text.slice(0, 1000) : site.about,
      service_area: area && area.text != null ? area.text.slice(0, 120) : (draft.service_area || null)
    };
    var btn = this; btn.disabled = true; hint('Publishing…');
    db.from('member_sites').update(change).eq('slug', site.slug).select(FIELDS).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      site = r.data || Object.assign(site, change);
      keepPrivatePhone();
      markDirty(false);
      announce();
      hint('Published. Your page at ' + site.slug + '.' + BASE + ' is up to date.', 'ok');
      if (leaveAfter) { leaveAfter = false; close(); }
    }).catch(function (err) {
      btn.disabled = false; leaveAfter = false;
      hint(errText(err, 'Couldn’t publish. Try again.'), 'bad');
    });
  });
  function publishNew(btn) {
    var slug = cleanSlug($('pb-newslug').value);
    if (slugProblem(slug) || !newSlugOk) { leaveAfter = false; $('pb-newslug').focus(); return hint('Pick an address for your page that’s available.', 'bad'); }
    var about = draft.design.sections.filter(function (s) { return s.type === 'about'; })[0];
    btn.disabled = true; hint('Publishing…');
    db.from('member_sites').insert({ site: BASE === 'mylocalcircle.us' ? 'mlc' : 'lc', slug: slug, title: draft.title.trim(), about: about && about.text ? about.text.slice(0, 1000) : '',
      page_type: draft.page_type, design: draft.design, phone: publicPhone(), avatar: draft.avatarPick || null,
      brokerage: draft.brokerage.trim() || null, license_no: draft.license_no.trim() || null, market_zips: draft.market_zips || null })
      .then(function (r) {
        if (r.error) throw r.error;
        var keepDesign = draft.design;
        return load().then(function () { if (site && !isNew) { draft.design = keepDesign; } });
      }).then(function () {
        isNew = false; markDirty(false); announce(); showEditor();
        hint('Your page is live at ' + site.slug + '.' + BASE + '. Share it with neighbors!', 'ok');
        if (leaveAfter) { leaveAfter = false; close(); }
      }).catch(function (err) {
        btn.disabled = false; leaveAfter = false;
        hint(errText(err, 'Couldn’t publish your page. Try again.'), 'bad');
      });
  }
  $('pb-discard').addEventListener('click', function () {
    if (!window.confirm('Throw away your unpublished changes?')) return;
    load().then(function () { showEditor(); push({ now: true }); hint('Changes discarded.'); });
  });
})();
