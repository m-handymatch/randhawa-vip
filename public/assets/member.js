// A member's page: <slug>.localconnect.site, drawn by PageKit from the member's chosen template,
// sections, colors and fonts. ?u=<slug> works too (previews). With ?edit=1 inside the "My page"
// editor on localconnect.site, the page redraws live from the editor's unsaved changes.
(function () {
  var db = window.supabase.createClient('https://pipzvzxcfvsxyiwmqpyv.supabase.co', 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN', /(^|\.)mylocalcircle\.us$/.test(location.hostname) ? { auth: { storageKey: 'mlc-auth' } } : undefined);   // Dec 28: same sign-in as the rest of mylocalcircle.us
  var K = window.PageKit, el = K.el, BASE = K.BASE;
  var TIDY = BASE === 'mylocalcircle.us';   // plainer editing tools on residents' pages
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var EDIT = params.get('edit') === '1' && window.parent !== window;
  var PH = EDIT;   // show placeholders for empty sections (editing), not when the owner is just viewing their page

  var host = location.hostname.toLowerCase();
  var m = host.match(/^([a-z0-9-]+)\.(?:my)?local(?:connect\.site|circle\.us)$/);
  var slug = (m && m[1] !== 'www') ? m[1] : (params.get('u') || '').toLowerCase();

  function photoUrl(path) { return db.storage.from('member-photos').getPublicUrl(path).data.publicUrl; }
  function getJSON(u) { return fetch(u, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function getData(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }

  function missing() {
    $('pg-root').hidden = true;
    $('mp-missing').hidden = false;
    // mylocalcircle.us: offer the name only if it's free (names are shared with localconnect.site)
    if (BASE === 'mylocalcircle.us' && /^[a-z0-9-]{3,30}$/.test(slug)) {
      var box = $('mp-missing'), ps = box.querySelectorAll('p');
      if (ps[1]) { var a0 = ps[1].querySelector('a'); if (a0) { a0.href = 'https://mylocalcircle.us/mypage?join=1'; a0.textContent = 'Join My Local Circle'; } }
      db.rpc('slug_status', { p: slug }).then(function (r) {
        if (r && r.data && r.data !== 'ok' && ps[0]) {
          ps[0].textContent = 'This address isn’t available on My Local Circle. Join free and pick another name for your own page.';
        } else if (ps[0]) ps[0].textContent = 'Want ' + slug + '.mylocalcircle.us? Join My Local Circle free and make it yours.';
      });
    }
    document.title = 'Not found · ' + BASE;
  }

  var site = null, design = null, photos = [], sold = null;
  // Caches (declared up here: in the editor preview the code below the EDIT branch never runs).
  var townData = {}, zipPlaces = {}, townPic = {};
  var bookSel = { day: null, time: null }, calMonth = null, calDay = null, calView = 'month';   // calendars (Dec 7)
  var STATE_NAMES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware',
    DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas',
    KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi',
    MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York',
    NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
    SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
  function draw() {
    if (!site) return;
    K.render($('pg-root'), site, design, {
      photoUrl: photoUrl, photos: photos, onPhoto: openShot, preview: PH, owner: EDIT,
      onSample: EDIT ? function (id) { window.parent.postMessage({ type: 'pb-sample', id: id }, location.origin); } : null,
      onLead: EDIT ? function (f) { hintOn(f, 'This is a preview: messages are sent from your published page.', false); } : sendLead,
      extra: { market: drawMarketSection, sold: drawSold, weather: placed(drawWeather), town: placed(drawTown), happenings: placed(drawHappenings), articles: drawArticles, booking: drawBooking, panels: drawPanels, mycal: drawMyCal }
    });
    var trade = K.tradeOf(design, site);
    document.title = site.title + (site.page_type === 'agent' && site.brokerage ? ' · ' + site.brokerage : '') + (trade ? ' · ' + trade.label : '') + ' · ' + BASE;
    if (!EDIT) resumeChat();
    if (!tradePics()) townPhoto();
    collage();
    areaMap(); spotMap();
    wireTaps();
    shareButton();
    alignSoon();
    if (!EDIT) ownerBar();
    alertBoxes();
    if (location.hash === '#book' && !draw.booked) { draw.booked = 1; [300, 1500, 3500].forEach(function (t) { setTimeout(function () { var b = document.getElementById('book'); if (b && !(scrollY > 40 && t > 3000 && Math.abs(b.getBoundingClientRect().top) > innerHeight)) b.scrollIntoView({ block: 'start' }); }, t); }); }
    if (EDIT) { editPencils(); bioEditor(); mediaSpots(); mediaCaptions(); custSpot(); activityPanel(); }
  }

  // Weather, town and markets sections can show another ZIP code than the member's own.
  function placed(fn) {
    return function (w, st, sec) {
      var z = sec && /^\d{5}$/.test(String(sec.zip || '').trim()) ? String(sec.zip).trim() : null;
      if (!z || z === st.zip) return fn(w, st);
      if (!zipPlaces[z]) zipPlaces[z] = db.from('zip_zcta').select('city, state').eq('zip', z).maybeSingle().then(function (r) { return r.data; }, function () { return null; });
      zipPlaces[z].then(function (p) {
        fn(w, p ? Object.assign({}, st, { zip: z, city: String(p.city).toLowerCase().replace(/\b([a-z])/g, function (m) { return m.toUpperCase(); }), state: p.state }) : st);
      });
    };
  }
  // In My Page: a pencil on each section opens that section in the editor.
  // In My Page: the picture spot takes a click (choose a picture) or a dropped photo, no editing needed.
  function picSpot() {
    var spot = document.querySelector('.pg-hero .pg-headshot');
    if (!spot || spot.dataset.ready) return;
    spot.dataset.ready = '1';
    var wrap = el('div', 'pg-pic-wrap');
    spot.parentNode.insertBefore(wrap, spot); wrap.appendChild(spot);
    var btn = el('button', 'pg-pic-btn', (TIDY ? '' : '📷 ') + (site.headshot ? 'Change picture' : 'Add picture')); btn.type = 'button';
    btn.addEventListener('click', function () { window.parent.postMessage({ type: 'pb-pic' }, location.origin); });
    spot.style.cursor = 'pointer';
    spot.addEventListener('click', function () { window.parent.postMessage({ type: 'pb-pic' }, location.origin); });
    wrap.appendChild(btn);
    ['dragenter', 'dragover'].forEach(function (t) { wrap.addEventListener(t, function (e) { e.preventDefault(); e.stopPropagation(); wrap.classList.add('is-over'); document.body.classList.remove('pg-file-over'); }); });
    wrap.addEventListener('dragleave', function (e) { if (!wrap.contains(e.relatedTarget)) wrap.classList.remove('is-over'); });
    wrap.addEventListener('drop', function (e) {
      e.preventDefault(); e.stopPropagation(); wrap.classList.remove('is-over'); document.body.classList.remove('pg-file-over');
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) window.parent.postMessage({ type: 'pb-pic-file', file: f }, location.origin);
    });
  }
  function editPencils() {
    picSpot();
    [].forEach.call(document.querySelectorAll('[data-sec]'), function (sec) {
      if (sec.querySelector(':scope > .pg-edit-sec')) return;
      var tools = el('div', 'pg-edit-tools');
      var mv = el('button', 'pg-move-sec', TIDY ? 'Move' : '⠿ Drag'); mv.type = 'button'; mv.title = 'Drag to move this section';
      mv.addEventListener('pointerdown', function (e) { dragSection(e, sec); });
      mv.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); moveMenu(mv, sec); } });
      var b = el('button', 'pg-edit-sec', TIDY ? 'Edit' : '✏️ Edit'); b.type = 'button';
      b.addEventListener('click', function (e) { e.preventDefault(); window.parent.postMessage({ type: 'pb-edit', id: sec.dataset.sec }, location.origin); });
      tools.append(mv, b);
      sec.appendChild(tools);
    });
  }
  // Drag a section by its handle and drop it above or below another one.
  function dragSection(e, sec) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    var handle = e.currentTarget, others = [].slice.call(document.querySelectorAll('[data-sec]')).filter(function (x) { return x !== sec; });
    var ghost = el('div', 'pg-drag-ghost', (sec.querySelector('.pg-h2') || {}).textContent || 'Section');
    var line = el('div', 'pg-drop-line');
    document.body.append(ghost, line);
    sec.classList.add('pg-dragging');
    var target = null, after = false, x0 = e.clientX, y0 = e.clientY, moved = false;
    ghost.hidden = true; line.hidden = true;
    try { handle.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    function at(x, y) {
      ghost.style.left = (x + 12) + 'px'; ghost.style.top = (y + 12) + 'px';
      var best = null, dist = Infinity;
      others.forEach(function (o) {
        var r = o.getBoundingClientRect();
        if (x < r.left - 40 || x > r.right + 40) return;
        var cy = Math.max(r.top, Math.min(y, r.bottom)), d = Math.abs(cy - y);
        if (d < dist) { dist = d; best = o; }
      });
      target = best;
      if (!best) { line.hidden = true; return; }
      var r = best.getBoundingClientRect(); after = y > r.top + r.height / 2;
      line.hidden = false;
      line.style.left = (r.left + window.scrollX) + 'px'; line.style.width = r.width + 'px';
      line.style.top = ((after ? r.bottom + 8 : r.top - 10) + window.scrollY) + 'px';
      if (y < 60) window.scrollBy(0, -14); else if (y > window.innerHeight - 60) window.scrollBy(0, 14);
    }
    function move(ev) {
      if (!moved && Math.abs(ev.clientX - x0) + Math.abs(ev.clientY - y0) < 6) return;
      moved = true; ghost.hidden = false;
      at(ev.clientX, ev.clientY);
    }
    function up(ev) {
      handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up);
      ghost.remove(); line.remove(); sec.classList.remove('pg-dragging');
      if (!moved) { if (ev.type === 'pointerup') moveMenu(handle, sec); return; }
      if (target) window.parent.postMessage({ type: 'pb-move', id: sec.dataset.sec, target: target.dataset.sec, after: after, col: target.closest('.pg-col-side') ? 'side' : 'main' }, location.origin);
    }
    handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', up);
  }
  // A plain click on ⠿ Drag: a small menu to move the section without dragging.
  function moveMenu(handle, sec) {
    var old = document.querySelector('.pg-move-menu'); if (old) { old.remove(); if (old.dataset.for === sec.dataset.sec) return; }
    var m = el('div', 'pg-move-menu'); m.dataset.for = sec.dataset.sec; m.setAttribute('role', 'menu');
    var inSide = !!sec.closest('.pg-col-side');
    [['top', '⤒ Move to top'], ['up', '↑ Move up'], ['down', '↓ Move down'], ['bottom', '⤓ Move to bottom'],
     inSide ? ['main', '⇤ Move to the left column'] : ['side', '⇥ Move to the right column']].forEach(function (o) {
      var b = el('button', null, o[1]); b.type = 'button'; b.setAttribute('role', 'menuitem');
      b.addEventListener('click', function () { m.remove(); window.parent.postMessage({ type: 'pb-step', id: sec.dataset.sec, dir: o[0] }, location.origin); });
      m.appendChild(b);
    });
    m.appendChild(el('p', null, 'Tip: you can also hold ⠿ Drag and move the section.'));
    handle.parentNode.appendChild(m);
    var first = m.querySelector('button'); if (first) first.focus();
    setTimeout(function () {
      document.addEventListener('pointerdown', function off(ev) { if (!m.contains(ev.target)) { m.remove(); document.removeEventListener('pointerdown', off); } });
    }, 0);
  }
  // My Page only: "Email your customers" takes the Articles spot (the public page keeps the articles).
  var custCard = null;
  function custSpot() {
    if (!window.LCCustomers) return;
    var arts = document.querySelector('.pg-col-main .pg-sec-articles');
    // Personal (about-me) pages don't get the customers card (Dec 7).
    if ((site.page_type || (site.is_agent ? 'agent' : 'personal')) === 'personal' && K.wide()) {
      if (custCard && custCard.parentNode) custCard.parentNode.removeChild(custCard);
      if (arts) arts.style.display = '';
      return;
    }
    var main = document.querySelector('.pg-col-main');
    if (!main) return;
    if (!custCard) {
      custCard = el('section', 'pg-sec pg-cust-card');
      var inner = el('div'); custCard.appendChild(inner);
      db.auth.getSession().then(function (s) {
        var u = s.data.session && s.data.session.user;
        if (!u) { inner.appendChild(el('p', 'pg-placeholder', 'Sign in to email your customers.')); return; }
        LCCustomers.render(inner, { db: db, uid: u.id, site: site });
      });
    }
    if (arts) { arts.style.display = 'none'; arts.parentNode.insertBefore(custCard, arts); }
    else main.appendChild(custCard);
  }
  // In My Page: the "Show public" switch next to the Call button.
  if (EDIT) document.addEventListener('change', function (e) {
    if (!e.target.classList || !e.target.classList.contains('pg-phone-pub-cb')) return;
    window.parent.postMessage({ type: 'pb-phone', show: e.target.checked }, location.origin);
  });
  // In My Page: an "Add videos & pictures" button in each Videos & pictures section (files go to the editor to upload).
  function mediaSpots() {
    (design && design.sections || []).forEach(function (s) {
      if (s.type !== 'media') return;
      var sec = document.querySelector('[data-sec="' + s.id + '"]');
      if (!sec || sec.querySelector('.pg-media-add')) return;
      var inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = 'video/*,image/*'; inp.hidden = true;
      var b = el('button', 'pg-media-add', '🎬 Add videos & pictures'); b.type = 'button';
      b.addEventListener('click', function () { inp.click(); });
      inp.addEventListener('change', function () {
        var files = [].slice.call(inp.files || []); inp.value = '';
        if (files.length) { b.textContent = 'Uploading…'; sec.classList.add('pg-uploading'); window.parent.postMessage({ type: 'pb-media-files', id: s.id, files: files }, location.origin); }
      });
      sec.append(inp, b);
      if (window.matchMedia('(min-width: 641px)').matches) blankSlots(sec, function () { inp.click(); });
    });
  }
  // Computers, My page only: empty dashed squares after your photos and videos, filling out the rows.
  // Click any of them to add more. (Neighbors never see them.)
  function blankSlots(sec, onAdd) {
    var grid = sec.querySelector('.pg-combo-grid') || sec.querySelector('.pg-media') || sec.querySelector('.pg-photos');
    if (!grid) {
      [].slice.call(sec.querySelectorAll('.pg-placeholder')).forEach(function (p) { p.remove(); });
      grid = el('div', 'pg-slots-grid'); sec.insertBefore(grid, sec.querySelector('.pg-media-add'));
    }
    var items = grid.querySelectorAll('.pg-photo, .pg-media-item').length;
    var cols = Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length);
    var total = TIDY ? items + 1 : Math.ceil((items + 1) / cols) * cols;   // just fill out the last row (at least one + square)
    for (var i = items; i < total; i++) {
      var slot = el(grid.tagName === 'UL' ? 'li' : 'div', 'pg-slot');
      var btn = el('button', 'pg-slot-btn'); btn.type = 'button';
      btn.setAttribute('aria-label', 'Add photos or videos');
      btn.appendChild(el('span', 'pg-slot-plus', '+'));
      if (i === items) btn.appendChild(el('span', 'pg-slot-txt', 'Add photos & videos'));
      btn.addEventListener('click', onAdd);
      slot.appendChild(btn); grid.appendChild(slot);
    }
  }
  // In My Page: under each video or picture, a caption box (saved as you type) and Remove.
  var capTimers = {}, capDrafts = {};
  function mediaCaptions() {
    [].slice.call(document.querySelectorAll('.pg-sec-media .pg-media-item')).forEach(function (li) {
      if (li.querySelector('.pg-media-ed')) return;
      var sec = li.closest('[data-sec]'), id = sec && sec.dataset.sec, path = li.dataset.path;
      if (!id || !path) return;
      var shown = li.querySelector('.pg-media-cap'), saved = shown ? shown.textContent : '';
      if (shown) shown.remove();
      var ed = el('div', 'pg-media-ed');
      var inp = document.createElement('input');
      inp.type = 'text'; inp.className = 'pg-media-cap-in'; inp.maxLength = 120; inp.dataset.novoice = '1';
      inp.placeholder = 'Add a short caption…'; inp.setAttribute('aria-label', 'Caption');
      inp.value = capDrafts[path] != null ? capDrafts[path] : saved;
      var row = el('div', 'pg-media-ed-row');
      var st = el('span', 'pg-media-st'); st.setAttribute('aria-live', 'polite');
      var rm = el('button', 'pg-media-rm', '× Remove'); rm.type = 'button'; rm.title = 'Remove from your page';
      function send() {
        clearTimeout(capTimers[path]); capTimers[path] = null;
        st.textContent = 'Saving…';
        window.parent.postMessage({ type: 'pb-media-caption', id: id, path: path, caption: inp.value.trim().slice(0, 120) }, location.origin);
      }
      inp.addEventListener('input', function () {
        capDrafts[path] = inp.value; st.textContent = 'Saving…'; st.classList.remove('bad');
        clearTimeout(capTimers[path]); capTimers[path] = setTimeout(send, 600);
      });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); send(); inp.blur(); } });
      inp.addEventListener('blur', function () { if (capTimers[path]) send(); });
      // Two taps to remove, so a stray tap doesn't delete a video.
      var armed = null;
      rm.addEventListener('click', function () {
        if (!armed) {
          rm.textContent = 'Tap again to remove'; rm.classList.add('is-armed');
          armed = setTimeout(function () { armed = null; rm.textContent = '× Remove'; rm.classList.remove('is-armed'); }, 3000);
          return;
        }
        clearTimeout(armed); rm.disabled = true; rm.textContent = 'Removing…';
        window.parent.postMessage({ type: 'pb-media-remove', id: id, path: path }, location.origin);
      });
      row.append(st, rm); ed.append(inp, row); li.appendChild(ed);
    });
  }
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'pb-media-saved') return;
    if (e.data.ok) delete capDrafts[e.data.path];
    var li = [].slice.call(document.querySelectorAll('.pg-media-item')).filter(function (x) { return x.dataset.path === e.data.path; })[0];
    var st = li && li.querySelector('.pg-media-st');
    if (!st) return;
    st.textContent = e.data.ok ? 'Saved' : 'Save failed'; st.classList.toggle('bad', !e.data.ok);
    if (e.data.ok) setTimeout(function () { if (st.textContent === 'Saved') st.textContent = ''; }, 1800);
  });
  // In My Page, the About me text is edited right on the page (type or 🎤 speak).
  // Saving updates the public page and the Short bio in My details.
  var bioDraft = null, bioMsg = null;
  function bioEditor() {
    var sec = document.querySelector('[data-sec="about"]');
    if (!sec || sec.querySelector('.pg-bio-ed')) return;
    [].slice.call(sec.querySelectorAll('p:not(.pg-private-note), .pg-placeholder')).forEach(function (p) { if (!p.closest('.pg-edit-sec')) p.remove(); });
    var note = sec.querySelector('.pg-private-note'); if (note) note.remove();
    sec.classList.remove('pg-private');
    var saved = (design && design.sections || []).filter(function (s) { return s.type === 'about'; })[0];
    var current = saved && saved.text != null && saved.text !== '' ? saved.text : (site.about || '');
    var box = el('div', 'pg-bio-ed');
    box.appendChild(el('p', 'pg-bio-warn', TIDY ? 'Neighbors see this on your page.' : '⚠️ What you write here shows on your public page for neighbors, and in My details.'));
    var ta = document.createElement('textarea');
    ta.maxLength = 280; ta.rows = 4; ta.placeholder = 'A few words about you. Type, or tap Speak and talk.';
    ta.value = bioDraft != null ? bioDraft : current;
    ta.addEventListener('input', function () { bioDraft = ta.value; btn.disabled = ta.value.trim() === current.trim(); });
    var row = el('div', 'pg-bio-row'); row.id = 'pg-bio-row';
    ta.dataset.voiceSlot = 'pg-bio-row';
    var btn = el('button', 'pg-bio-save', 'Save'); btn.type = 'button'; btn.disabled = ta.value.trim() === current.trim();
    var msg = el('span', 'pg-bio-msg', bioMsg || '');
    btn.addEventListener('click', function () {
      btn.disabled = true; msg.textContent = 'Saving…';
      window.parent.postMessage({ type: 'pb-bio', text: ta.value.trim() }, location.origin);
    });
    row.appendChild(btn); row.appendChild(msg);
    box.appendChild(ta); box.appendChild(row);
    sec.appendChild(box);
  }
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'pb-bio-done') return;
    bioMsg = e.data.ok ? 'Saved. Your public page and My details are updated.' : 'Couldn’t save. Try again.';
    if (e.data.ok) bioDraft = null;
    var m = document.querySelector('.pg-bio-msg'); if (m) m.textContent = bioMsg;
    var b = document.querySelector('.pg-bio-save'); if (b && !e.data.ok) b.disabled = false;
    setTimeout(function () { bioMsg = null; }, 4000);
  });
  // In My Page, photos dragged from the computer onto the page go to the page's gallery.
  if (EDIT) {
    document.addEventListener('dragover', function (e) {
      if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], 'Files') >= 0) { e.preventDefault(); document.body.classList.add('pg-file-over'); }
    });
    document.addEventListener('dragleave', function (e) { if (!e.relatedTarget) document.body.classList.remove('pg-file-over'); });
    document.addEventListener('drop', function (e) {
      document.body.classList.remove('pg-file-over');
      var files = e.dataTransfer && e.dataTransfer.files;
      if (!files || !files.length) return;
      e.preventDefault();
      window.parent.postMessage({ type: 'pb-files', files: [].slice.call(files) }, location.origin);
    });
  }

  // The page's owner (signed in on localconnect.site in this browser) gets a bar across the top:
  // Public View (this page) · Edit Page · Activity & Leads, plus Share.
  function ownerBar() {
    if (window.top !== window) return;   // the small preview in the member area shows what neighbors see
    var m = document.cookie.match(/(?:^|;\s*)lc_page=([a-z0-9-]+)/);
    if (!m || m[1] !== slug || document.querySelector('.owner-bar')) return;
    var bar = el('header', 'owner-bar'); bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Page owner controls');
    var inner = el('div', 'owner-bar__inner');
    var status = el('div', 'owner-bar__status');
    status.appendChild(el('span', 'owner-dot'));
    status.appendChild(el('span', null, 'Your page'));
    inner.appendChild(status);
    var tabs = el('nav', 'owner-tabs'); tabs.setAttribute('aria-label', 'Your page');
    (BASE === 'mylocalcircle.us' ? [['Member Home', 'Home', 'home']] : []).concat([['Public View', 'View', null], ['Edit Page', 'Edit', 'edit'], ['Activity & Leads', 'Leads', 'leads']]).forEach(function (t) {
      var a = el('a', 'owner-tab' + (t[2] ? '' : ' is-active'));
      a.appendChild(el('span', 'owner-tab__long', t[0])); a.appendChild(el('span', 'owner-tab__short', t[1]));
      t = [t[0], t[2]];
      if (t[1] === 'home') a.href = 'https://' + BASE + '/mypage';   // the private member area: messages, friends, Politics, Games and the rest
      else if (t[1]) a.href = 'https://' + BASE + (BASE === 'mylocalcircle.us' ? '/mypage' : '/') + '?mypage=' + t[1];
      else { a.href = '#'; a.setAttribute('aria-current', 'page'); a.addEventListener('click', function (e) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }); }
      tabs.appendChild(a);
    });
    inner.appendChild(tabs);
    var sh = el('button', 'owner-share', 'Share'); sh.type = 'button';
    sh.addEventListener('click', function () { if (window.LCShare) LCShare.open(shareData(true), sh); });
    inner.appendChild(sh);
    bar.appendChild(inner);
    document.body.insertBefore(bar, document.body.firstChild);
    document.body.classList.add('has-owner-bar');
  }

  // Behind the name: a photo of the member's town (Wikipedia), unless they picked their own cover photo.
  // Header backdrop for trade and business templates: a strip of pictures of the trade (free Wikipedia pictures).
  var PIC_SETS = {
    gardener: ['Gardening', 'Flower garden', 'Hedge', 'Lawn'],
    plumber: ['Plumbing', 'Plumber', 'Water heating', 'Pipe (fluid conveyance)'],
    electrician: ['Electrician', 'Electrical wiring', 'Light fixture', 'AC power plugs and sockets'],
    house_cleaning: ['Cleaning', 'Housekeeping', 'Vacuum cleaner', 'Window cleaner'],
    handyman: ['Handyman', 'Carpentry', 'Hand tool', 'Drywall'],
    car_repair: ['Auto mechanic', 'Automobile repair shop', 'Tire', 'Car'],
    garage_shutter_repair: ['Garage door', 'Garage door opener', 'Roller shutter', 'Garage (residential)'],
    pro: ['Handyman', 'Carpentry', 'Hand tool', 'Plumbing'],
    agent: ['House', 'Single-family detached home', 'Real estate agent', 'Townhouse'],
    business: ['Coffeehouse', 'Bakery', 'Retail', 'Shopping']
  };
  var picCache = {};
  // Page background: a bright collage of pictures that suit the template (free Wikipedia pictures).
  var COLLAGE = {
    gardener: ['Vegetable farming', 'Rose', 'Tulip', 'Raised-bed gardening', 'Garden', 'Compost', 'Lavandula', 'Sunflower'],
    plumber: ['Toilet', 'Sink', 'Shower', 'Bathtub', 'Water tap', 'Pipe wrench', 'Kitchen', 'Water heating'],
    electrician: ['Light-emitting diode', 'Electric light', 'Chandelier', 'Ceiling fan', 'Solar panel', 'Charging station', 'Smoke detector', 'Multimeter'],
    house_cleaning: ['Mop', 'Broom', 'Laundry', 'Kitchen', 'Living room', 'Bedroom', 'Dishwashing', 'Bathroom'],
    handyman: ['Hammer', 'Screwdriver', 'Paint', 'Ladder', 'Toolbox', 'Tile', 'Shelf (storage)', 'Carpentry'],
    pro: ['Hammer', 'Screwdriver', 'Paint', 'Ladder', 'Toolbox', 'Tile', 'Kitchen', 'Carpentry'],
    car_repair: ['Engine', 'Brake', 'Wrench', 'Car wash', 'Headlamp', 'Motor oil', 'Spark plug', 'Pickup truck'],
    garage_shutter_repair: ['Garage door', 'Garage door opener', 'Roller shutter', 'Remote control', 'Driveway', 'Door', 'Garage (residential)', 'Window shutter'],
    agent: ['House', 'Porch', 'Front yard', 'Kitchen', 'Living room', 'Swimming pool', 'Cottage', 'Single-family detached home'],
    business: ['Coffeehouse', 'Bakery', 'Bread', 'Florist', 'Bookstore', 'Pastry', 'Market (place)', 'Café'],
    personal: ['Park', 'Community gardening', 'Farmers\' market', 'Playground', 'Picnic', 'Public library', 'Street festival', 'Neighbourhood']
  };
  var collageCache = {};
  // Share: a button beside Call / Request a quote, for visitors and owners alike.
  function shareData(mine) {
    var trade = K.tradeOf ? K.tradeOf(design, site) : null;
    var who = site.title + (trade ? ' · ' + trade.label : '');
    return { title: who, heading: mine ? 'Share my page' : 'Share this page',
      text: mine ? 'Here’s my page on LocalConnect:' : 'Check out ' + who + (site.city ? ' in ' + site.city : '') + ' on LocalConnect:',
      url: 'https://' + site.slug + '.' + BASE + '/' };
  }
  function shareButton() {
    var cta = document.querySelector('.pg-hero .pg-cta');
    if (!cta) {
      // Pages with no Call or quote button still get a Share button under the name.
      var txt = document.querySelector('.pg-hero .pg-title'); txt = txt && txt.parentNode;
      if (!txt) return;
      cta = el('div', 'pg-cta'); txt.appendChild(cta);
    }
    if (cta.querySelector('.pg-share')) return;
    var b = el('button', 'pg-btn pg-btn-ghost pg-share', '📤 Share'); b.type = 'button';
    b.addEventListener('click', function () { if (window.LCShare) LCShare.open(shareData(EDIT), b); });
    var wxp = cta.querySelector('.pg-hero-wx'); if (wxp) cta.insertBefore(b, wxp); else cta.appendChild(b);
  }
  // Taps neighbors make on the page (Call, Request a quote, chat, articles, videos, map), for the owner's activity panel.
  var tapsWired = false;
  function wireTaps() {
    if (tapsWired || EDIT) return; tapsWired = true;
    function send(kind) { if (site && site.slug) db.rpc('page_event', { p_slug: site.slug, p_kind: kind }).then(function () {}, function () {}); }
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a, button');
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (/^tel:/.test(href)) send('call');
      else if (a.closest('.pg-cta') && /quote|contact/i.test(a.textContent + href)) send('quote');
      else if (a.classList.contains('lc-chat-fab')) send('chat');
      else if (a.closest('.pg-articles')) send('article');
    }, true);
    document.addEventListener('play', function (e) { if (e.target.closest && e.target.closest('.pg-media')) send('video'); }, true);
    document.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('.pg-area-map')) send('map'); }, true);
  }
  // My Page only: what happened on the page, worded for the template (quotes for a plumber, buyers for an agent…).
  var statsDays = 7, statsCache = {};
  function activityPanel() {
    var root = document.getElementById('pg-root');
    if (!root || root.querySelector('.pg-stats')) return;
    var type = site.page_type || (site.is_agent ? 'agent' : 'personal');
    var trade = K.tradeOf ? K.tradeOf(design, site) : null;
    var box = el('section', 'pg-stats');
    var head = el('div', 'pg-stats-head');
    var h2 = el('h2', 'pg-h2 pg-stats-title');
    h2.innerHTML = '<svg class="pg-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/></svg>';
    h2.appendChild(document.createTextNode(' ' + (trade ? trade.name + ' page activity' : type === 'agent' ? 'Real estate page activity' : type === 'business' ? 'Business page activity' : type === 'pro' ? 'Home services page activity' : 'Your page activity')));
    head.appendChild(h2);
    var pick = el('div', 'pg-stats-days');
    [7, 30, 90].forEach(function (n) {
      var b = el('button', 'pg-stats-day' + (n === statsDays ? ' is-on' : ''), n + ' days'); b.type = 'button';
      b.addEventListener('click', function () { statsDays = n; box.remove(); activityPanel(); });
      pick.appendChild(b);
    });
    head.appendChild(pick);
    box.appendChild(head);
    box.appendChild(el('p', 'pg-stats-note', 'Only you see this. Your own visits don’t count.'));
    var grid = el('div', 'pg-stats-grid'); box.appendChild(grid);
    var bottomStrip = root.querySelector('.pg-bottom');
    if (bottomStrip) bottomStrip.appendChild(box);   // computers: next to Book a time, below the colored line
    else { var foot = root.querySelector('.pg-foot'); root.insertBefore(box, foot || null); }
    var go = statsCache[statsDays] || (statsCache[statsDays] = db.rpc('my_trade_stats', { p_days: statsDays }).then(function (r) { return r.data; }, function () { return null; }));
    go.then(function (d) {
      if (!d) { grid.appendChild(el('p', 'pg-placeholder', 'Publish your page to see its activity here.')); return; }
      var t = d.taps || {}, pro = type === 'pro', agent = type === 'agent', biz = type === 'business';
      var tiles = [
        [d.views, 'Page visits', d.views_before == null ? '' : d.views > d.views_before ? { up: '▲ ' + (d.views - d.views_before) + ' more than the ' + statsDays + ' days before' } : d.views === d.views_before ? 'No change' : 'vs. ' + d.views_before + ' before'],
        [d.visitors, 'Different visitors', ''],
        [d.forms, pro ? 'Quote requests' : agent ? 'Buyer & seller messages' : biz ? 'Orders & questions' : 'Messages', 'from your form'],
        [d.chats, 'Chats started', d.unread ? d.unread + ' unread' : 'all read'],
        [t.call || 0, 'Call taps', site.phone ? '' : 'phone hidden'],
        pro ? [t.quote || 0, 'Request-a-quote taps', ''] : [d.replies || 0, 'Replies you sent', ''],
        [t.article || 0, 'Article clicks', ''],
        [(t.video || 0) + (t.map || 0), 'Video plays & map views', '']
      ];
      tiles.forEach(function (x) {
        var c = el('div', 'pg-stat');
        c.appendChild(el('b', null, Number(x[0] || 0).toLocaleString('en-US')));
        c.appendChild(el('span', null, x[1]));
        if (x[2] && x[2].up) c.appendChild(el('small', 'pg-stat-up', x[2].up));
        else if (x[2]) c.appendChild(el('small', null, x[2]));
        grid.appendChild(c);
      });
      var days = d.by_day || [];
      if (days.length > 1) {
        var max = Math.max.apply(null, days.map(function (x) { return x.n; }).concat([1]));
        var bars = el('div', 'pg-stats-bars'); bars.setAttribute('aria-label', 'Visits by day');
        days.forEach(function (x) { var b = el('i'); b.style.height = Math.max(3, Math.round(x.n / max * 100)) + '%'; b.title = x.d + ': ' + x.n + ' visit' + (x.n === 1 ? '' : 's'); bars.appendChild(b); });
        box.appendChild(el('h3', 'pg-stats-h', 'Visits by day'));
        box.appendChild(bars);
      }
      var src = (d.sources || []).slice(0, 4), pl = (d.places || []).slice(0, 4);
      if (src.length || pl.length) {
        var two = el('div', 'pg-stats-two');
        [[src, 'Where visitors came from', 'src'], [pl, 'Where visitors are', 'place']].forEach(function (g) {
          if (!g[0].length) return;
          var c = el('div'); c.appendChild(el('h3', 'pg-stats-h', g[1]));
          var ul = el('ul', 'pg-stats-list'); g[0].forEach(function (x) { var li = el('li'); li.append(el('span', null, x[g[2]]), el('b', null, String(x.n))); ul.appendChild(li); });
          c.appendChild(ul); two.appendChild(c);
        });
        box.appendChild(two);
      }
    });
  }
  // Where I work: a round map with the home town and the towns listed (OpenStreetMap, via Leaflet).
  var leafletLoad = null, pointsCache = {};
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    return leafletLoad || (leafletLoad = new Promise(function (res, rej) {
      var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(css);
      var js = document.createElement('script'); js.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      js.onload = function () { res(window.L); }; js.onerror = rej; document.head.appendChild(js);
    }));
  }
  function areaMap() {
    var sec = (design && design.sections || []).filter(function (s) { return s.type === 'area' && s.on !== false; })[0];
    var box = sec && document.querySelector('[data-sec="' + sec.id + '"]');
    var zip = site.zip;
    if (!box || !zip || box.querySelector('.pg-area-map')) return;
    var names = String(sec.text || site.service_area || '').split(/[,;\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
    var holder = el('div', 'pg-area-map'); holder.setAttribute('role', 'img'); holder.setAttribute('aria-label', 'Map of ' + (names.join(', ') || site.city));
    var chips = box.querySelector('.pg-chips'); box.insertBefore(holder, chips || null);
    var k = zip + '|' + names.join('|').toLowerCase();
    var pts = pointsCache[k] || (pointsCache[k] = db.rpc('town_points', { p_zip: zip, p_names: names }).then(function (r) { return r.data || []; }, function () { return []; }));
    Promise.all([pts, loadLeaflet()]).then(function (res) {
      var list = res[0], L = res[1];
      if (!list.length || !holder.isConnected) { holder.remove(); return; }
      var map = L.map(holder, { zoomControl: false, attributionControl: true, scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 15, attribution: '© OpenStreetMap' }).addTo(map);
      var accent = getComputedStyle(document.getElementById('pg-root')).getPropertyValue('--pg-accent').trim() || '#2F8F4E';
      var bounds = [];
      list.forEach(function (p) {
        var m = L.circleMarker([p.lat, p.lon], { radius: p.home ? 9 : 7, color: '#fff', weight: 2, fillColor: p.home ? '#E11D48' : accent, fillOpacity: 1 }).addTo(map);
        m.bindTooltip((p.home ? '🏠 ' : '') + p.city, { permanent: true, direction: 'top', offset: [0, -8], className: 'pg-map-label' });
        bounds.push([p.lat, p.lon]);
      });
      if (bounds.length === 1) map.setView(bounds[0], 11); else map.fitBounds(bounds, { padding: [34, 34] });
    }).catch(function () { holder.remove(); });
  }
  // Dec 31: a general point the member picked: a shaded circle and a dot, never an address (the saved point is rounded to about half a mile)
  function spotMap() {
    [].forEach.call(document.querySelectorAll('#pg-root .pg-spot[data-lat]'), function (h) {
      if (h.dataset.on) return; h.dataset.on = 1; var lat = +h.dataset.lat, lon = +h.dataset.lon, mi = +h.dataset.mi || 1;
      loadLeaflet().then(function (L) {
        if (!h.isConnected) return; var map = L.map(h, { zoomControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false }), ac = getComputedStyle(document.getElementById('pg-root')).getPropertyValue('--pg-accent').trim() || '#2257C4';
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 15, attribution: '© OpenStreetMap' }).addTo(map);
        var c = L.circle([lat, lon], { radius: mi * 1609, color: ac, weight: 2, fillColor: ac, fillOpacity: .18 }); map.setView([lat, lon], 12); c.addTo(map); map.fitBounds(c.getBounds(), { padding: [16, 16], maxZoom: 14 });
        L.circleMarker([lat, lon], { radius: 9, color: '#fff', weight: 3, fillColor: '#E11D48', fillOpacity: 1 }).addTo(map);
      }).catch(function () { h.remove(); });
    });
  }
  function collage() {
    var root = document.getElementById('pg-root');
    var type = site.page_type || (site.is_agent ? 'agent' : 'personal');
    var key = (design && design.trade && COLLAGE[design.trade]) ? design.trade : type;
    var titles = COLLAGE[key];
    if (!root || !titles) return;
    var bd = document.getElementById('pg-collage');
    if (bd && bd.dataset.key === key) { root.classList.add('has-collage'); return; }
    var go = collageCache[key] || (collageCache[key] = getData('https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=pageimages&piprop=thumbnail&pithumbsize=640&redirects=1&titles=' + encodeURIComponent(titles.join('|')))
      .then(function (d) {
        var pages = d && d.query && d.query.pages ? Object.keys(d.query.pages).map(function (k) { return d.query.pages[k]; }) : [];
        return pages.map(function (p) { return p.thumbnail && p.thumbnail.source; }).filter(function (u) { return u && !/\.svg/i.test(u); });
      }));
    go.then(function (srcs) {
      if (!srcs || srcs.length < 3) return;
      var old = document.getElementById('pg-collage'); if (old) old.remove();
      var c = el('div', 'pg-collage'); c.id = 'pg-collage'; c.dataset.key = key; c.setAttribute('aria-hidden', 'true');
      // Repeat the pictures to fill a 4 x 3 wall; every other tile is turned slightly, like photos pinned to a board.
      for (var i = 0; i < 12; i++) {
        var t = el('div', 'pg-collage-tile'); t.style.backgroundImage = 'url("' + srcs[(i * 5) % srcs.length].replace(/"/g, '%22') + '")';
        t.style.transform = 'rotate(' + ([-3, 2, -1.5, 3, -2.5, 1.5][i % 6]) + 'deg)';
        c.appendChild(t);
      }
      document.body.insertBefore(c, document.body.firstChild);
      document.getElementById('pg-root').classList.add('has-collage');
    });
  }
  function tradePics() {
    var hero = document.querySelector('.pg-hero');
    var type = site.page_type || (site.is_agent ? 'agent' : 'personal');
    var key = (design && design.trade && PIC_SETS[design.trade]) ? design.trade : type;
    var titles = PIC_SETS[key];
    if (!hero || !titles || hero.classList.contains('has-cover')) return false;
    var go = picCache[key] || (picCache[key] = getData('https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=pageimages&piprop=thumbnail&pithumbsize=900&redirects=1&titles=' + encodeURIComponent(titles.join('|')))
      .then(function (d) {
        var pages = d && d.query && d.query.pages ? Object.keys(d.query.pages).map(function (k) { return d.query.pages[k]; }) : [];
        var byTitle = {}; pages.forEach(function (p) { if (p.thumbnail) byTitle[p.title] = p.thumbnail.source; });
        var redirects = (d && d.query && d.query.redirects) || [];
        return titles.map(function (t) { var r = redirects.filter(function (x) { return x.from === t; })[0]; return byTitle[r ? r.to : t]; }).filter(Boolean);
      }));
    go.then(function (srcs) {
      var h = document.querySelector('.pg-hero');
      if (!h || !srcs || !srcs.length) { townPhoto(); return; }
      var strip = h.querySelector('.pg-hero-pics');
      if (!strip) {
        strip = el('div', 'pg-hero-pics'); strip.setAttribute('aria-hidden', 'true');
        srcs.slice(0, 4).forEach(function (src) { var d = el('div'); d.style.backgroundImage = 'url("' + src.replace(/"/g, '%22') + '")'; strip.appendChild(d); });
        h.insertBefore(strip, h.firstChild);
      }
      h.classList.add('has-town', 'has-pics');
      if (!h.querySelector('.pg-photo-credit')) {
        var c = el('a', 'pg-photo-credit', 'Photos: Wikipedia'); c.href = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(titles[0].replace(/ /g, '_')); c.target = '_blank'; c.rel = 'noopener';
        h.appendChild(c);
      }
    });
    return true;
  }
  function townPhoto() {
    var hero = document.querySelector('.pg-hero');
    if (!hero || hero.classList.contains('has-cover') || !site.city || !STATE_NAMES[site.state]) return;
    var title = String(site.city).replace(/\b([a-z])/g, function (m) { return m.toUpperCase(); }) + ', ' + STATE_NAMES[site.state];
    var go = townPic[title] ? Promise.resolve(townPic[title]) : getData('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')))
      .then(function (d) { townPic[title] = d && (d.originalimage || d.thumbnail) ? { src: (d.thumbnail && d.thumbnail.source || '').replace(/\/\d+px-/, d.originalimage && d.originalimage.width > 1920 ? '/1920px-' : d.originalimage && d.originalimage.width > 1280 ? '/1280px-' : '$&') || d.originalimage.source, orig: d.originalimage && d.originalimage.source, page: d.content_urls && d.content_urls.desktop && d.content_urls.desktop.page } : null; return townPic[title]; });
    go.then(function (pic) {
      var h = document.querySelector('.pg-hero');
      if (!pic || !h || h.classList.contains('has-cover')) return;
      var im = new Image();
      im.onload = function () {
        h.classList.add('has-town');
        h.style.backgroundImage = 'linear-gradient(180deg, rgba(10,20,40,.35), rgba(10,20,40,.78)), url("' + pic.src.replace(/"/g, '%22') + '")';
        if (!h.querySelector('.pg-photo-credit')) {
          var c = el('a', 'pg-photo-credit', 'Photo: ' + site.city + ', Wikipedia'); c.href = pic.page || 'https://en.wikipedia.org/'; c.target = '_blank'; c.rel = 'noopener';
          h.appendChild(c);
        }
      };
      im.onerror = function () { if (pic.orig && pic.src !== pic.orig) { pic.src = pic.orig; im.src = pic.orig; } };
      im.src = pic.src;
    });
  }

  // On wide screens the right-hand column (weather, contact…) starts at the top, level with the picture,
  // mirroring the name block on the left.
  function alignSide() {
    // The right-hand column starts level with the name (Mike Smith), not above it.
    var side = document.querySelector('.pg-col-side'), hin = document.querySelector('.pg-hero .pg-title') || document.querySelector('.pg-hero-in');
    if (!side) return;
    side.style.marginTop = '';
    if (!hin || window.innerWidth <= 900) return;
    if (document.querySelector('.pg-personal')) return;   // personal pages: the header runs full width; the column starts level with About me
    var lift = side.getBoundingClientRect().top - hin.getBoundingClientRect().top - 6;
    if (lift > 0) side.style.marginTop = (-lift) + 'px';
  }
  var alignTimer = null;
  function alignSoon() { clearTimeout(alignTimer); alignTimer = setTimeout(alignSide, 60); }
  window.addEventListener('resize', alignSoon);
  window.addEventListener('load', alignSoon);
  // Re-check whenever the page is drawn again or the header changes size (photo, fonts loading).
  if (window.ResizeObserver) new ResizeObserver(alignSoon).observe(document.body);
  if (window.MutationObserver) new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) if (list[i].target === document.body || (list[i].target.id || '').indexOf('pg') === 0 || list[i].addedNodes.length) { alignSoon(); return; }
  }).observe(document.body, { childList: true, subtree: true });

  // Photo viewer: wired before the editor-preview branch below, which stops early.
  function wireLightbox() {
    $('lb-prev').addEventListener('click', function () { openShot(shotAt - 1, shots); });
    $('lb-next').addEventListener('click', function () { openShot(shotAt + 1, shots); });
    $('lb-close').addEventListener('click', function () { $('lightbox').close(); });
    $('lightbox').addEventListener('click', function (e) { if (e.target === $('lightbox')) $('lightbox').close(); });
    $('lightbox').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') openShot(shotAt - 1, shots);
      if (e.key === 'ArrowRight') openShot(shotAt + 1, shots);
    });
  }
  wireLightbox();

  if (EDIT) {
    // Draft from the editor (same site only).
    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'pb-draft') return;
      var first = !site;
      site = e.data.site; design = e.data.design; PH = !e.data.view;
      if (first || e.data.reloadPhotos) loadPhotos().then(draw); else draw();
      if (e.data.scrollTo) {
        var t = document.querySelector('[data-sec="' + e.data.scrollTo + '"]');
        if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    window.parent.postMessage({ type: 'pb-ready' }, location.origin);
    return;
  }

  if (!/^[a-z0-9-]{3,30}$/.test(slug)) { missing(); return; }
  db.from('member_sites').select('slug, title, about, city, state, zip, created_at, theme, is_agent, page_type, design, brokerage, license_no, phone, service_area, headshot, market_zips, public_profile, avatar')
    .eq('slug', slug).maybeSingle().then(function (r) {
      site = r.data;
      if (!site) { missing(); return; }
      design = site.design;
      return loadPhotos().then(draw);
    }).catch(missing);

  function loadPhotos() {
    if (!site) return Promise.resolve();
    return db.from('site_photos').select('path, caption').eq('site_slug', site.slug).order('sort').order('created_at')
      .then(function (r) { photos = r.data || []; });
  }

  // ---------- Photo viewer ----------
  // Shows either the Photos gallery or the pictures in a "Videos & pictures" section, with captions.
  var shotAt = 0, shots = [];
  function openShot(i, list) {
    if (list) shots = list;
    else shots = photos.map(function (p) { return { src: photoUrl(p.path), caption: p.caption || '' }; });
    if (!shots.length) return;
    shotAt = (i + shots.length) % shots.length;
    var s = shots[shotAt];
    $('lightbox-img').src = s.src;
    $('lightbox-img').alt = s.caption || 'Photo ' + (shotAt + 1);
    var cap = $('lightbox-caption');
    if (cap) { cap.textContent = s.caption || ''; cap.hidden = !s.caption; }
    $('lb-prev').hidden = $('lb-next').hidden = shots.length < 2;
    var d = $('lightbox'); if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
  }
  // Pictures in "Videos & pictures" open in the viewer too (videos keep their own player).
  document.addEventListener('click', function (e) {
    var img = e.target.closest && e.target.closest('.pg-media img');
    if (!img) return;
    var all = [].slice.call(img.closest('.pg-media').querySelectorAll('img'));
    openShot(all.indexOf(img), all.map(function (x) { return { src: x.currentSrc || x.src, caption: x.alt || '' }; }));
  });
  // (The photo viewer's buttons are wired up near the top, so they also work inside My Page.)

  // ---------- Contact form ----------
  function hintOn(f, text, bad) { var h = f.querySelector('.pg-hint'); h.textContent = text; h.className = 'pg-hint' + (bad ? ' bad' : ' ok'); }

  // ---------- Chat window in the corner: talk with the page owner ----------
  // A round button at the bottom right opens a small chat. The first message starts the conversation;
  // the owner answers from Messages and replies appear here within seconds. The conversation key stays in
  // this browser (and in the link we email, if the visitor leaves an email), so it picks up where it left off.
  var CHAT_KEY = 'lc-chat:' + slug, chat = null, chatTimer = null, chatSeen = -1, owner = '', w = null;
  function saveChat(c) { try { if (c) localStorage.setItem(CHAT_KEY, JSON.stringify(c)); else localStorage.removeItem(CHAT_KEY); } catch (e) { /* storage off */ } }
  function savedChat() {
    var c = null, fromLink = false;
    if (params.get('chat') && params.get('t')) {
      c = { chat: params.get('chat'), token: params.get('t') }; saveChat(c); fromLink = true;
      try { history.replaceState(null, '', location.pathname); } catch (e) { /* ignore */ }
    } else { try { c = JSON.parse(localStorage.getItem(CHAT_KEY) || 'null'); } catch (e) { c = null; } }
    if (!(c && /^[0-9a-f-]{36}$/.test(c.chat) && /^[0-9a-f]{32,}$/.test(c.token))) return null;
    c.fromLink = fromLink; return c;
  }
  function first() { return site.title.split(/\s+/)[0]; }
  function chatWidget() {
    if (w) return w;
    w = el('div', 'lc-chat');
    w.innerHTML =
      '<button type="button" class="lc-chat-fab" aria-expanded="false" aria-controls="lc-chat-panel"><span class="lc-chat-ico" aria-hidden="true">💬</span><span class="lc-chat-lbl"></span><span class="lc-chat-dot" hidden></span></button>' +
      '<section class="lc-chat-panel" id="lc-chat-panel" hidden aria-label="Chat">' +
        '<header class="lc-chat-top"><span class="lc-chat-av" aria-hidden="true"></span><span class="lc-chat-who"><b></b><small>Replies show up right here</small></span>' +
        '<button type="button" class="lc-chat-x" aria-label="Close chat">×</button></header>' +
        '<form class="lc-chat-start" novalidate>' +
          '<p class="lc-chat-hi"></p>' +
          '<label>Your name<input name="name" maxlength="80" autocomplete="name"></label>' +
          '<label>Email <span>(optional, to get replies if you leave)</span><input name="email" type="email" maxlength="120" autocomplete="email"></label>' +
          '<label>Message<textarea name="message" rows="3" maxlength="2000"></textarea></label>' +
          '<div class="hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>' +
          '<button class="lc-chat-go" type="submit">Start chat</button><p class="lc-chat-note" aria-live="polite"></p>' +
        '</form>' +
        '<div class="lc-chat-thread" hidden><ol class="lc-chat-log" aria-live="polite"></ol>' +
          '<form class="lc-chat-send" novalidate><label class="sr-only" for="lc-chat-text">Your message</label>' +
          '<textarea id="lc-chat-text" name="body" rows="1" maxlength="2000" placeholder="Type a message…"></textarea>' +
          '<button type="submit" aria-label="Send">➤</button></form>' +
          '<p class="lc-chat-foot"><span class="lc-chat-note" aria-live="polite"></span><button type="button" class="lc-chat-new">New chat</button></p></div>' +
      '</section>';
    document.body.appendChild(w);
    // Use the page's own colors and font (they're set on the page wrapper, not the body).
    var pgEl = document.querySelector('.pg');
    if (pgEl) { var cs = getComputedStyle(pgEl); ['--pg-accent', '--pg-body'].forEach(function (v) { var x = cs.getPropertyValue(v); if (x) w.style.setProperty(v, x.trim()); }); }
    owner = site.title;
    w.querySelector('.lc-chat-lbl').textContent = BASE === 'mylocalcircle.us' ? 'Messages' : (site.page_type || (site.is_agent ? 'agent' : 'personal')) === 'personal' && K.wide() ? 'Message ' + first() : 'Chat with ' + first();
    w.querySelector('.lc-chat-who b').textContent = owner;
    var av = w.querySelector('.lc-chat-av');
    if (site.headshot) { var im = el('img'); im.alt = ''; im.src = photoUrl(site.headshot); av.appendChild(im); } else av.textContent = owner.charAt(0);
    w.querySelector('.lc-chat-hi').textContent = 'Hi! Send ' + first() + ' a message and keep chatting right here.';
    // Personal pages: a chat for neighbors, with quick topics that start the message (Dec 7).
    if ((site.page_type || (site.is_agent ? 'agent' : 'personal')) === 'personal' && K.wide()) {
      w.classList.add('lc-chat-personal');
      var town = site.city ? String(site.city).toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }) : '';
      w.querySelector('.lc-chat-who small').textContent = town ? 'Neighbor in ' + town + (site.state ? ', ' + site.state : '') : 'Your neighbor';
      w.querySelector('.lc-chat-hi').textContent = 'Say hi to ' + first() + ', ask for a local tip or suggest meeting up. Pick a topic or write your own.';
      var where = town || 'town';
      var topics = [
        ['👋 Say hi', 'Hi ' + first() + '! I found your page and wanted to say hello. '],
        ['📍 Local tip', 'Hi ' + first() + '! Do you have a favorite spot in ' + where + ' you\'d recommend? '],
        ['☕ Meet up', 'Hi ' + first() + '! Would you like to grab a coffee or meet at a local event sometime? '],
        ['🤝 A hand', 'Hi ' + first() + '! I could use a hand with something. '],
      ];
      var chips = el('div', 'lc-chat-topics'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Quick topics');
      topics.forEach(function (t) {
        var c = el('button', 'lc-chat-topic', t[0]); c.type = 'button';
        c.addEventListener('click', function () {
          var ta = w.querySelector('.lc-chat-start textarea');
          [].forEach.call(chips.children, function (x) { x.classList.toggle('is-on', x === c); });
          ta.value = t[1]; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
        });
        chips.appendChild(c);
      });
      var hi = w.querySelector('.lc-chat-hi'); hi.parentNode.insertBefore(chips, hi.nextSibling);
      w.querySelector('.lc-chat-start textarea').placeholder = 'Write a short note…';
      w.querySelector('.lc-chat-start input[name=name]').placeholder = 'First name is fine';
      w.querySelector('.lc-chat-go').textContent = 'Send to ' + first();
      var eh = w.querySelector('.lc-chat-start label span'); if (eh) eh.textContent = '(optional, so ' + first() + ' can reply)';
    }
    w.querySelector('.lc-chat-fab').addEventListener('click', function () { setOpen(w.querySelector('.lc-chat-panel').hidden); });
    w.querySelector('.lc-chat-x').addEventListener('click', function () { setOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !w.querySelector('.lc-chat-panel').hidden) setOpen(false); });
    w.querySelector('.lc-chat-new').addEventListener('click', function () {
      saveChat(null); chat = null; chatSeen = -1; showStart();
    });
    var st = w.querySelector('.lc-chat-start');
    st.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = st.name.value.trim(), email = st.email.value.trim(), msg = st.message.value.trim(), note = st.querySelector('.lc-chat-note');
      if (!name) { st.name.focus(); note.textContent = 'Add your name.'; return; }
      if (!msg) { st.message.focus(); note.textContent = 'Add a message.'; return; }
      var btn = st.querySelector('.lc-chat-go'); btn.disabled = true; note.textContent = '';
      db.rpc('chat_start', { p_slug: slug, p_name: name, p_email: email, p_phone: '', p_message: msg, p_trap: st.website.value })
        .then(function (r) {
          var d = r.error ? null : r.data, code = d ? d.status : 'error';
          if (code === 'ok' && d.chat) { st.reset(); startThread({ chat: d.chat, token: d.token }, email); return; }
          note.textContent = { bad_email: 'Check your email address.', busy: 'Lots of messages right now. Try again in a little while.', too_long: 'Your message is too long.', missing: 'Add your name and a message.' }[code] || 'Couldn’t send. Try again.';
        }).finally(function () { btn.disabled = false; });
    });
    var sf = w.querySelector('.lc-chat-send');
    sf.body.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sf.requestSubmit ? sf.requestSubmit() : sf.dispatchEvent(new Event('submit')); } });
    sf.body.addEventListener('input', function () { sf.body.style.height = 'auto'; sf.body.style.height = Math.min(sf.body.scrollHeight, 120) + 'px'; });
    sf.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = sf.body.value.trim(); if (!text || !chat) return;
      var btn = sf.querySelector('button'); btn.disabled = true;
      db.rpc('chat_send', { p_chat: chat.chat, p_token: chat.token, p_body: text }).then(function (r) {
        var code = r.error ? 'error' : r.data;
        if (code === 'ok') { sf.body.value = ''; sf.body.style.height = ''; pollChat(); return; }
        threadNote(code === 'busy' ? 'Lots of messages. Try again in a little while.' : code === 'too_long' ? 'That message is too long.' : 'Couldn’t send. Try again.');
      }).finally(function () { btn.disabled = false; sf.body.focus(); });
    });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && chat) pollChat(); });
    return w;
  }
  function isOpen() { return w && !w.querySelector('.lc-chat-panel').hidden; }
  function setOpen(on) {
    var p = w.querySelector('.lc-chat-panel'), fab = w.querySelector('.lc-chat-fab');
    p.hidden = !on; fab.setAttribute('aria-expanded', String(on)); w.classList.toggle('is-open', on);
    if (on) {
      w.querySelector('.lc-chat-dot').hidden = true;
      if (chat) { pollChat(); setTimeout(function () { w.querySelector('.lc-chat-send textarea').focus(); }, 50); }
      else setTimeout(function () { w.querySelector('.lc-chat-start [name=name]').focus(); }, 50);
    }
    restartTimer();
  }
  function showStart() {
    w.querySelector('.lc-chat-start').hidden = false; w.querySelector('.lc-chat-thread').hidden = true; restartTimer();
  }
  function threadNote(t) { w.querySelector('.lc-chat-thread .lc-chat-note').textContent = t || ''; }
  function startThread(c, email) {
    chat = c; chatSeen = -1;
    if (email !== undefined) saveChat(c);
    w.querySelector('.lc-chat-start').hidden = true; w.querySelector('.lc-chat-thread').hidden = false;
    threadNote(email === undefined ? '' : email ? 'We’ll also email you when ' + first() + ' replies.' : 'Keep this page open to see ' + first() + '’s reply.');
    pollChat(); restartTimer();
  }
  // Every 4 seconds while the chat is open; every 30 seconds in the background (for the unread dot).
  function restartTimer() {
    if (chatTimer) clearInterval(chatTimer); chatTimer = null;
    if (!chat) return;
    chatTimer = setInterval(function () { if (!document.hidden) pollChat(); }, isOpen() ? 4000 : 30000);
  }
  function pollChat() {
    if (!chat || !w) return;
    db.rpc('chat_thread', { p_chat: chat.chat, p_token: chat.token }).then(function (r) {
      var d = r.data;
      if (!d || d.status !== 'ok') {
        if (d && d.status === 'not_found') { saveChat(null); chat = null; showStart(); }
        return;
      }
      var msgs = d.messages || [];
      if (msgs.length === chatSeen) return;
      var newFromOwner = chatSeen >= 0 && msgs.slice(chatSeen).some(function (m) { return m.who === 'owner'; });
      chatSeen = msgs.length;
      if (newFromOwner && !isOpen()) w.querySelector('.lc-chat-dot').hidden = false;
      var log = w.querySelector('.lc-chat-log'); log.innerHTML = '';
      msgs.forEach(function (m) {
        var li = el('li', 'lc-msg ' + (m.who === 'owner' ? 'from-owner' : 'from-me'));
        li.appendChild(el('span', 'lc-msg-body', m.body));
        li.appendChild(el('span', 'lc-msg-at', new Date(m.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })));
        log.appendChild(li);
      });
      if (!msgs.some(function (m) { return m.who === 'owner'; })) log.appendChild(el('li', 'lc-msg-wait', first() + ' hasn’t replied yet. Replies appear here.'));
      log.scrollTop = log.scrollHeight;
    });
  }
  function resumeChat() {
    var hasContact = (design && design.sections ? design.sections : []).some(function (x) { return x.type === 'contact' && x.on !== false; }) || !!document.getElementById('contact');
    if (!hasContact) return;
    chatWidget();
    var c = savedChat();
    if (c) { startThread(c); if (c.fromLink) setOpen(true); }
    // "Send a message" buttons on the page open the chat instead of scrolling to the form.
    [].forEach.call(document.querySelectorAll('a[href="#contact"]'), function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); setOpen(true); });
    });
  }
  function sendLead(f, s) {
    var first = s.title.split(/\s+/)[0];
    var name = f.name.value.trim(), email = f.email.value.trim(), phone = f.phone.value.trim(), msg = f.message.value.trim();
    if (!name) { f.name.focus(); return hintOn(f, 'Add your name.', true); }
    if (!email && !phone) { f.email.focus(); return hintOn(f, 'Add an email or phone so ' + first + ' can reply.', true); }
    if (!msg) { f.message.focus(); return hintOn(f, 'Add a message.', true); }
    var btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    db.rpc('chat_start', { p_slug: s.slug, p_name: name, p_email: email, p_phone: phone, p_message: msg, p_trap: f.website.value })
      .then(function (r) {
        var d = r.error ? null : r.data, st = d ? d.status : 'error';
        if (st === 'ok' && d.chat) { f.reset(); hintOn(f, 'Sent. Your chat with ' + first + ' is open in the corner.'); chatWidget(); startThread({ chat: d.chat, token: d.token }, email); setOpen(true); return; }
        if (st === 'ok') { f.reset(); hintOn(f, 'Sent. ' + first + ' will get back to you.'); return; }
        hintOn(f, { bad_email: 'Check your email address.', missing_contact: 'Add an email or phone.', busy: 'Lots of messages right now. Try again in a little while.',
          too_long: 'Your message is too long.', missing: 'Add your name and a message.' }[st] || 'Couldn’t send. Try again.', true);
      }).finally(function () { btn.disabled = false; });
  }

  // ---------- Calendars (Dec 7) ----------
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function hm(min) { var h = Math.floor(min / 60), m = min % 60, ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return h + (m ? ':' + String(m).padStart(2, '0') : '') + ' ' + ap; }
  // "9 am – 5 pm", "9:30am-6pm", "8 - 4" → [start, end] in minutes after midnight, or null (closed / empty).
  function parseHours(str) {
    var t = String(str || ''), re = /(\d{1,2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?/gi, m, out = [];
    if (/closed/i.test(t)) return null;
    while ((m = re.exec(t)) && out.length < 2) out.push({ h: +m[1], m: +(m[2] || 0), ap: m[3] ? m[3].charAt(0).toLowerCase() : '' });
    if (out.length < 2) return null;
    function mins(x, other) {
      var h = x.h % 12;
      var ap = x.ap || other.ap || '';
      if (!x.ap && other.ap && x === out[0] && other.ap === 'p' && x.h > other.h) ap = 'a';
      if (!ap) ap = x.h >= 7 && x.h <= 11 ? 'a' : 'p';
      return (ap === 'p' ? h + 12 : h) * 60 + x.m;
    }
    var a = mins(out[0], out[1]), b = mins(out[1], out[0]);
    return b > a ? [a, b] : null;
  }

  // Book a time: the public calendar. Visitors pick an open day and time; the request arrives as a chat.
  // Dec 31: the member's public events come first, then the times a neighbor can ask for.
  function drawBooking(w, st, sec) {
    var evs = el('div', 'pg-bk-evs'); evs.hidden = true; w.appendChild(evs);
    var got = db.rpc('member_public_calendar', { p_slug: st.slug || slug }).then(function (r) {
      var L = (r && r.data) || [], t = ymd(new Date()); L = L.filter(function (x) { return x.day >= t; }); if (!L.length) return 0;
      var from = function (x) { var m = /^(\d{1,2}):(\d\d)/.exec(x.at_time || ''); return m ? +m[1] * 60 + +m[2] : null; }, more = null;
      evs.appendChild(el('p', 'pg-bk-h', 'Coming up'));
      L.forEach(function (x, i) {
        var p = x.day.split('-'), d = new Date(+p[0], p[1] - 1, +p[2]), a = from(x), b = el('div', 'pg-bk-ev'), box = el('div', 'pg-bk-evt'); b.hidden = i > 4;
        var dt = el('div', 'pg-bk-evd'); dt.append(el('span', '', d.toLocaleDateString('en-US', { month: 'short' })), el('b', '', String(d.getDate())));
        box.append(el('b', '', x.title), el('span', '', d.toLocaleDateString('en-US', { weekday: 'long' }) + (a == null ? (x.at_time ? ' · ' + x.at_time : ' · all day') : ' · ' + hm(a) + ' – ' + hm((a + (x.mins || 60)) % 1440)) + (x.place ? ' · ' + x.place : '')));
        if (x.note) box.append(el('span', 'nt', x.note));
        if (/^https?:\/\//i.test(x.link || '')) { var k = el('a', '', 'Open link'); k.href = x.link; k.target = '_blank'; k.rel = 'noopener noreferrer nofollow'; box.append(k); }
        b.append(dt, box); evs.appendChild(b);
      });
      if (L.length > 5) { more = el('button', 'pg-bk-more', 'Show all ' + L.length); more.type = 'button'; more.addEventListener('click', function () { [].forEach.call(evs.children, function (c) { c.hidden = false; }); more.remove(); }); evs.appendChild(more); }
      evs.hidden = false; return L.length;
    }, function () { return 0; });
    var slot = Math.min(240, Math.max(15, parseInt(sec.slot, 10) || 30));
    var rows = sec.rows || [];
    var hoursFor = function (d) { var name = K.DAYS[(d.getDay() + 6) % 7]; var r = rows.filter(function (x) { return x.day === name; })[0]; return r ? parseHours(r.hours) : null; };
    var now = new Date(), days = [];
    for (var i = 0; i < 14; i++) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), h = hoursFor(d), times = [];
      if (h) for (var t = h[0]; t + slot <= h[1]; t += slot) {
        if (i === 0 && t < now.getHours() * 60 + now.getMinutes() + 60) continue;
        times.push(t);
      }
      days.push({ d: d, key: ymd(d), times: times });
    }
    if (!days.some(function (x) { return x.times.length; })) {
      if (PH || EDIT) w.appendChild(el('p', 'pg-placeholder', 'Set the days and hours you take bookings in the editor.')); else { w.hidden = true; got.then(function (n) { if (!n) return w.remove(); var h = w.querySelector('.pg-h2'); if (h) h.textContent = 'Calendar'; w.hidden = false; }); }
      return;
    }
    if (sec.intro) w.appendChild(el('p', 'pg-note', sec.intro));
    got.then(function (n) { if (!n || !strip.parentNode) return; var h = w.querySelector('.pg-h2'); if (h && h.firstChild && h.firstChild.nodeType === 3 && /^book a time$/i.test(h.firstChild.data.trim())) h.firstChild.data = 'Calendar '; strip.before(el('p', 'pg-bk-h', 'Ask for a time')); });
    var strip = el('div', 'pg-bk-days'); strip.setAttribute('role', 'listbox'); strip.setAttribute('aria-label', 'Pick a day');
    var timesBox = el('div', 'pg-bk-times'), form = el('form', 'pg-form pg-bk-form'); form.noValidate = true; form.hidden = true;
    var first = (st.title || '').split(/\s+/)[0];
    form.innerHTML =
      '<p class="pg-wide pg-bk-pick"></p>' +
      '<label>Your name<input name="name" maxlength="80" required autocomplete="name"></label>' +
      '<label>Email<input name="email" type="email" maxlength="120" autocomplete="email"></label>' +
      '<label>Phone (optional)<input name="phone" type="tel" maxlength="30" autocomplete="tel"></label>' +
      '<label class="pg-wide">Note (optional)<textarea name="note" maxlength="600" rows="2" data-novoice></textarea></label>' +
      '<input type="hidden" name="message">' +
      '<div class="hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<div class="pg-wide pg-form-row"><button class="pg-btn" type="submit">Request this time</button><span class="pg-hint" aria-live="polite"></span></div>';
    if (!days.some(function (x) { return x.key === bookSel.day && x.times.length; })) bookSel = { day: (days.filter(function (x) { return x.times.length; })[0]).key, time: null };
    function pickLabel() {
      var day = days.filter(function (x) { return x.key === bookSel.day; })[0];
      return day.d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) + ' at ' + hm(bookSel.time) + ' (' + slot + ' min)';
    }
    function drawTimes() {
      timesBox.innerHTML = '';
      var day = days.filter(function (x) { return x.key === bookSel.day; })[0];
      timesBox.appendChild(el('p', 'pg-bk-h', day.d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })));
      var g = el('div', 'pg-bk-grid');
      day.times.forEach(function (t) {
        var b = el('button', 'pg-bk-time' + (bookSel.time === t ? ' is-on' : ''), hm(t)); b.type = 'button';
        b.addEventListener('click', function () { bookSel.time = t; drawTimes(); form.hidden = false; form.querySelector('.pg-bk-pick').textContent = '📅 ' + pickLabel(); if (!form.name.value) form.name.focus(); });
        g.appendChild(b);
      });
      timesBox.appendChild(g);
    }
    days.forEach(function (x) {
      var b = el('button', 'pg-bk-day' + (x.key === bookSel.day ? ' is-on' : '')); b.type = 'button';
      b.setAttribute('role', 'option'); b.setAttribute('aria-selected', String(x.key === bookSel.day));
      b.append(el('span', 'pg-bk-wd', x.d.toLocaleDateString('en-US', { weekday: 'short' })), el('span', 'pg-bk-dn', String(x.d.getDate())), el('span', 'pg-bk-mo', x.d.toLocaleDateString('en-US', { month: 'short' })));
      if (!x.times.length) { b.disabled = true; b.title = 'Not available'; }
      b.addEventListener('click', function () {
        bookSel = { day: x.key, time: null }; form.hidden = true;
        [].forEach.call(strip.children, function (c) { var on = c === b; c.classList.toggle('is-on', on); c.setAttribute('aria-selected', String(on)); });
        drawTimes();
      });
      strip.appendChild(b);
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (EDIT) return hintOn(form, 'This is a preview: requests are sent from your published page.', false);
      if (bookSel.time == null) return hintOn(form, 'Pick a time first.', true);
      var note = form.note.value.trim();
      form.message.value = '📅 Booking request: ' + pickLabel() + (note ? '\n' + note : '');
      sendLead(form, st);
    });
    w.append(strip, timesBox, form);
    if (bookSel.time != null) { form.hidden = false; form.querySelector('.pg-bk-pick').textContent = '📅 ' + pickLabel(); }
    drawTimes();
    w.appendChild(el('p', 'pg-muted pg-bk-foot', 'Times are ' + first + '’s local time. ' + first + ' will confirm by chat or email.'));
  }

  // My calendar: the owner's private dates (table member_calendar; only its owner can read it). My Page only.
  function drawMyCal(w) {
    if (!EDIT) { w.remove(); return; }
    var today = new Date();
    if (!calMonth) calMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    if (!calDay) calDay = ymd(today);
    var box = el('div', 'pg-cal'); w.appendChild(box);
    db.auth.getSession().then(function (r) {
      var u = r.data.session && r.data.session.user;
      if (!u) { box.appendChild(el('p', 'pg-placeholder', 'Sign in to use your calendar.')); return; }
      paint();
    });
    function paint() {
      var y = calMonth.getFullYear(), mo = calMonth.getMonth();
      var start = new Date(y, mo, 1), end = new Date(y, mo + 1, 0);
      db.from('member_calendar').select('id, day, at_time, title, note').gte('day', ymd(start)).lte('day', ymd(end)).order('day').order('at_time', { nullsFirst: true })
        .then(function (res) {
          if (res.error) { box.innerHTML = ''; box.appendChild(el('p', 'pg-placeholder', 'Couldn’t load your calendar. Try again in a minute.')); return; }
          var rows = res.data || [], by = {};
          rows.forEach(function (x) { (by[x.day] = by[x.day] || []).push(x); });
          box.innerHTML = '';
          if (calView === 'day') { dayView(by[calDay] || []); return; }
          var head = el('div', 'pg-cal-head');
          var prev = el('button', 'pg-cal-nav', '‹'); prev.type = 'button'; prev.setAttribute('aria-label', 'Previous month');
          var next = el('button', 'pg-cal-nav', '›'); next.type = 'button'; next.setAttribute('aria-label', 'Next month');
          var ttl = el('h3', 'pg-cal-title', start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }));
          var tb = el('button', 'pg-cal-today', 'Today'); tb.type = 'button';
          prev.addEventListener('click', function () { calMonth = new Date(y, mo - 1, 1); paint(); });
          next.addEventListener('click', function () { calMonth = new Date(y, mo + 1, 1); paint(); });
          tb.addEventListener('click', function () { calMonth = new Date(today.getFullYear(), today.getMonth(), 1); calDay = ymd(today); paint(); });
          head.append(prev, ttl, next, tb);
          var grid = el('div', 'pg-cal-grid');
          ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach(function (n) { grid.appendChild(el('span', 'pg-cal-wd', n)); });
          for (var k = 0; k < (start.getDay() + 6) % 7; k++) grid.appendChild(el('span', 'pg-cal-pad'));
          for (var dn = 1; dn <= end.getDate(); dn++) (function (dn) {
            var key = ymd(new Date(y, mo, dn)), list = by[key] || [];
            var c = el('button', 'pg-cal-day' + (key === ymd(today) ? ' is-today' : '') + (key === calDay ? ' is-on' : '') + (list.length ? ' has-ev' : ''));
            c.type = 'button'; c.appendChild(el('span', 'pg-cal-n', String(dn)));
            if (list.length) { c.appendChild(el('span', 'pg-cal-dot', list.length > 1 ? String(list.length) : '')); c.title = list.map(function (x) { return (x.at_time ? x.at_time + ' ' : '') + x.title; }).join('\n'); }
            c.addEventListener('click', function () { calDay = key; calView = 'day'; paint(); });
            grid.appendChild(c);
          })(dn);
          box.append(head, grid);
          // The chosen day: its dates and a quick form to add one.
          var day = el('div', 'pg-cal-dayview');
          var dd = new Date(calDay + 'T12:00:00');
          day.appendChild(el('h4', 'pg-cal-dh', dd.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })));
          var mine = (calDay.slice(0, 7) === ymd(start).slice(0, 7)) ? (by[calDay] || []) : null;
          var ul = el('ul', 'pg-cal-list');
          (mine || []).forEach(function (x) {
            var li = el('li');
            var txt = el('span', 'pg-cal-ev');
            if (x.at_time) txt.appendChild(el('b', 'pg-cal-at', x.at_time));
            txt.appendChild(el('span', null, x.title));
            if (x.note) txt.appendChild(el('small', null, x.note));
            var del = el('button', 'pg-cal-del', '×'); del.type = 'button'; del.setAttribute('aria-label', 'Delete ' + x.title);
            del.addEventListener('click', function () { db.from('member_calendar').delete().eq('id', x.id).then(paint); });
            li.append(txt, del); ul.appendChild(li);
          });
          if (mine && !mine.length) ul.appendChild(el('li', 'pg-cal-none', 'Nothing on this day yet.'));
          day.appendChild(ul);
          var f = el('form', 'pg-cal-add'); f.noValidate = true;
          f.innerHTML = '<input name="at" maxlength="20" placeholder="10 am" aria-label="Time" data-novoice>' +
            '<input name="title" maxlength="120" placeholder="What’s happening?" aria-label="What" required data-novoice>' +
            '<input name="note" maxlength="500" placeholder="Note (optional)" aria-label="Note" data-novoice>' +
            '<button class="pg-btn" type="submit">Add</button>';
          f.addEventListener('submit', function (e) {
            e.preventDefault();
            var title = f.title.value.trim(); if (!title) { f.title.focus(); return; }
            var btn = f.querySelector('button'); btn.disabled = true;
            db.from('member_calendar').insert({ day: calDay, at_time: f.at.value.trim() || null, title: title, note: f.note.value.trim() || null })
              .then(function (r2) { btn.disabled = false; if (r2.error) { btn.textContent = 'Try again'; return; } paint(); });
          });
          day.appendChild(f);
          box.appendChild(day);
        });
    }
    // A clicked day: hour-by-hour time slots. Click an empty hour to add something at that time;
    // click an entry to change or delete it.
    function hourOf(t) {
      var mm = String(t || '').trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?/);
      if (!mm) return null;
      var h = +mm[1], ap = mm[3];
      if (ap) { if (ap[0] === 'p' && h < 12) h += 12; if (ap[0] === 'a' && h === 12) h = 0; }
      return h >= 0 && h < 24 ? h : null;
    }
    function label(h) { return (h % 12 || 12) + ' ' + (h < 12 ? 'am' : 'pm'); }
    function dayView(list) {
      var dd = new Date(calDay + 'T12:00:00');
      var head = el('div', 'pg-cal-head');
      var back = el('button', 'pg-cal-today pg-cal-back', '‹ Month'); back.type = 'button';
      back.addEventListener('click', function () { calView = 'month'; paint(); });
      var prev = el('button', 'pg-cal-nav', '‹'); prev.type = 'button'; prev.setAttribute('aria-label', 'Previous day');
      var next = el('button', 'pg-cal-nav', '›'); next.type = 'button'; next.setAttribute('aria-label', 'Next day');
      function go(n) { var x = new Date(calDay + 'T12:00:00'); x.setDate(x.getDate() + n); calDay = ymd(x); calMonth = new Date(x.getFullYear(), x.getMonth(), 1); paint(); }
      prev.addEventListener('click', function () { go(-1); }); next.addEventListener('click', function () { go(1); });
      var ttl = el('h3', 'pg-cal-title pg-cal-title-btn', dd.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }));
      ttl.title = 'Close this day'; ttl.setAttribute('role', 'button'); ttl.tabIndex = 0;
      function closeDay() { calView = 'month'; paint(); }
      ttl.addEventListener('click', closeDay);
      ttl.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); closeDay(); } });
      var shut = el('button', 'pg-cal-nav pg-cal-close', '×'); shut.type = 'button'; shut.setAttribute('aria-label', 'Close this day'); shut.title = 'Close';
      shut.addEventListener('click', closeDay);
      box.addEventListener('keydown', function (e) { if (e.key === 'Escape' && calView === 'day' && !box.querySelector('.pg-slot-form')) closeDay(); });
      head.append(back, prev, ttl, next, shut);
      box.appendChild(head);
      var byH = {}, other = [];
      list.forEach(function (x) { var h = hourOf(x.at_time); if (h == null) other.push(x); else (byH[h] = byH[h] || []).push(x); });
      var wrap = el('div', 'pg-slots');
      if (other.length) {
        var o = el('div', 'pg-slotrow pg-slot-any'); o.appendChild(el('span', 'pg-slot-h', 'Any time'));
        var oc = el('div', 'pg-slot-body'); other.forEach(function (x) { oc.appendChild(entry(x)); }); o.appendChild(oc); wrap.appendChild(o);
      }
      var first = null;
      for (var h = 6; h <= 22; h++) (function (h) {
        var row = el('div', 'pg-slotrow'); row.appendChild(el('span', 'pg-slot-h', label(h)));
        var body = el('div', 'pg-slot-body');
        (byH[h] || []).forEach(function (x) { body.appendChild(entry(x)); });
        var add = el('button', 'pg-slot-add', (byH[h] || []).length ? '+' : '+ Add'); add.type = 'button';
        add.setAttribute('aria-label', 'Add something at ' + label(h));
        add.addEventListener('click', function () { editor(body, { at_time: label(h) }, add); });
        body.appendChild(add);
        row.appendChild(body); wrap.appendChild(row);
        if (byH[h] && first == null) first = row;
        if (h === 8 && first == null) first = row;
      })(h);
      box.appendChild(wrap);
      setTimeout(function () { var r = byH && Object.keys(byH).length ? wrap.querySelector('.pg-cal-entry') : null; var t = r ? r.closest('.pg-slotrow') : first; if (t) wrap.scrollTop = t.offsetTop - wrap.offsetTop - 4; }, 0);
    }
    function entry(x) {
      var b = el('button', 'pg-cal-entry'); b.type = 'button';
      if (x.at_time) b.appendChild(el('b', null, x.at_time));
      b.appendChild(el('span', null, x.title));
      if (x.note) b.appendChild(el('small', null, x.note));
      b.addEventListener('click', function () { editor(b.parentNode, x, b); });
      return b;
    }
    function editor(host, x, replace) {
      var old = box.querySelector('.pg-slot-form'); if (old) old.remove();
      var f = el('form', 'pg-slot-form'); f.noValidate = true;
      f.innerHTML = '<input name="title" maxlength="120" placeholder="What’s happening?" aria-label="What" data-novoice>' +
        '<div class="pg-slot-form-row"><input name="at" maxlength="20" placeholder="Time" aria-label="Time" data-novoice>' +
        '<input name="note" maxlength="500" placeholder="Note (optional)" aria-label="Note" data-novoice></div>' +
        '<div class="pg-slot-form-row"><button class="pg-btn" type="submit">' + (x.id ? 'Save' : 'Add') + '</button>' +
        (x.id ? '<button type="button" class="pg-slot-delete">Delete</button>' : '') + '<button type="button" class="pg-slot-cancel">Cancel</button></div>';
      f.title.value = x.title || ''; f.at.value = x.at_time || ''; f.note.value = x.note || '';
      if (replace && x.id) replace.hidden = true;
      host.insertBefore(f, replace && !x.id ? replace : (replace ? replace.nextSibling : null));
      f.title.focus();
      f.querySelector('.pg-slot-cancel').addEventListener('click', function () { f.remove(); if (replace) replace.hidden = false; });
      var del = f.querySelector('.pg-slot-delete');
      if (del) del.addEventListener('click', function () { del.disabled = true; db.from('member_calendar').delete().eq('id', x.id).then(paint); });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var title = f.title.value.trim(); if (!title) { f.title.focus(); return; }
        var row = { at_time: f.at.value.trim() || null, title: title, note: f.note.value.trim() || null };
        var btn = f.querySelector('button[type=submit]'); btn.disabled = true;
        var q = x.id ? db.from('member_calendar').update(row).eq('id', x.id) : db.from('member_calendar').insert(Object.assign({ day: calDay }, row));
        q.then(function (r2) { btn.disabled = false; if (r2.error) { btn.textContent = 'Try again'; return; } paint(); });
      });
    }
  }

  // ---------- Homes sold (agents) ----------
  function drawSold(w, s) {
    var go = sold ? Promise.resolve(sold) : db.from('agent_sales').select('address, city, sold_on, price, beds, baths, note, photo').eq('site_slug', s.slug)
      .order('sold_on', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(100)
      .then(function (r) { sold = r.data || []; return sold; });
    go.then(function (rows) {
      if (!rows.length) { if (!PH && !EDIT) w.remove(); else w.appendChild(el('p', 'pg-placeholder', 'Homes you add with “Photos & messages” show here.')); return; }
      w.querySelector('h2') && w.querySelector('h2').appendChild(el('span', 'pg-count', rows.length + (rows.length === 1 ? ' home' : ' homes')));
      var ul = el('ul', 'pg-homes');
      rows.forEach(function (h) {
        var li = el('li', 'pg-home');
        var pic = el('div', 'pg-home-pic');
        if (h.photo) { var img = el('img'); img.src = photoUrl(h.photo); img.alt = h.address; img.loading = 'lazy'; pic.appendChild(img); }
        else pic.classList.add('no-pic');
        pic.appendChild(el('span', 'pg-sold-tag', 'Sold'));
        var body = el('div', 'pg-home-body');
        body.appendChild(el('h3', null, h.address));
        var bits = []; if (h.city) bits.push(h.city);
        var bb = []; if (h.beds != null) bb.push(+h.beds + ' bd'); if (h.baths != null) bb.push(+h.baths + ' ba');
        if (bb.length) bits.push(bb.join(' / '));
        if (bits.length) body.appendChild(el('p', 'pg-muted', bits.join(' · ')));
        if (h.price) body.appendChild(el('p', 'pg-price', '$' + Number(h.price).toLocaleString('en-US')));
        if (h.sold_on) body.appendChild(el('p', 'pg-muted', 'Sold ' + new Date(h.sold_on + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })));
        if (h.note) body.appendChild(el('p', null, h.note));
        li.append(pic, body); ul.appendChild(li);
      });
      w.appendChild(ul);
    });
  }

  // ---------- Weather (personal pages) ----------
  // ---------- Markets, events & sales: four buttons, each opens a list ----------
  function getTown(s) {
    var k = s.city + '|' + s.state;
    if (!townData[k]) townData[k] = db.rpc('town_page', { p_city: s.city, p_state: s.state }).then(function (r) { return r.data || {}; }, function () { return {}; });
    return townData[k];
  }
  function milesBetween(aLat, aLon, bLat, bLon) {
    var R = 3958.8, t = Math.PI / 180, dLat = (bLat - aLat) * t, dLon = (bLon - aLon) * t;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(aLat * t) * Math.cos(bLat * t) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function nearbyMarkets(s) {
    if (!s.zip) return Promise.resolve([]);
    return db.from('zip_zcta').select('zcta').eq('zip', s.zip).maybeSingle().then(function (r) {
      return r.data ? db.from('zcta_centroids').select('lat, lon').eq('zcta', r.data.zcta).maybeSingle() : null;
    }).then(function (r) {
      if (!r || !r.data) return [];
      var lat = Number(r.data.lat), lon = Number(r.data.lon), keys = {};
      [-0.15, 0.15].forEach(function (dy) { [-0.2, 0.2].forEach(function (dx) { keys[Math.floor(lat + dy) + '_' + Math.floor(lon + dx)] = 1; }); });
      return Promise.all(Object.keys(keys).map(function (k) {
        return fetch('/data/farmers-markets/' + k + '.json').then(function (x) { return x.ok ? x.json() : { markets: [] }; }).then(function (j) { return j.markets || []; }, function () { return []; });
      })).then(function (tiles) {
        var seen = {}, out = [];
        [].concat.apply([], tiles).forEach(function (m) {
          if (seen[m.id]) return; seen[m.id] = 1;
          var d = milesBetween(lat, lon, m.lat, m.lon);
          if (d <= 10) out.push(Object.assign({ miles: d }, m));
        });
        return out.sort(function (a, b) { return a.miles - b.miles; });
      });
    }, function () { return []; });
  }
  function popup(title, cls, items, empty, foot) {
    var d = document.getElementById('pg-pop');
    if (!d) {
      d = el('dialog', 'pg-pop'); d.id = 'pg-pop';
      d.innerHTML = '<div class="pg-pop-head"><h2></h2><button type="button" class="pg-pop-x" aria-label="Close">×</button></div><div class="pg-pop-body"></div>';
      document.body.appendChild(d);
      d.querySelector('.pg-pop-x').addEventListener('click', function () { d.close(); });
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    }
    d.className = 'pg-pop ' + cls;
    var pgEl = document.querySelector('.pg'); if (pgEl) d.style.setProperty('--pg-body', getComputedStyle(pgEl).getPropertyValue('--pg-body'));
    d.querySelector('h2').textContent = title;
    var body = d.querySelector('.pg-pop-body'); body.innerHTML = '';
    if (!items.length) body.appendChild(el('p', 'pg-pop-empty', empty));
    else { var ul = el('ul', 'pg-pop-list'); items.forEach(function (li) { ul.appendChild(li); }); body.appendChild(ul); }
    if (foot) body.appendChild(foot);
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  function item(title, sub, href) {
    var li = el('li'), t = href ? el('a', null, title) : el('b', null, title);
    if (href) { t.href = href; t.target = '_blank'; t.rel = 'noopener nofollow'; }
    li.append(t); if (sub) li.appendChild(el('small', null, sub));
    return li;
  }
  function fmtDay(d) { var t = Date.parse(d && d.length === 10 ? d + 'T12:00:00' : d); return isNaN(t) ? '' : new Date(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
  // Dec 30: panels from the town page that the member chose to share (member home: Public view). Each opens as its own page, with a link back here.
  var PANELS = { politics: ['🏛️', 'Politics', 'Bills in Congress and the state'], laws: ['⚖️', 'New laws', 'New state and federal laws'], homes: ['🏡', 'Open houses', 'Homes for sale nearby'], cook: ['🍳', 'Cooking', 'Videos and recipes'], health: ['❤️', 'Health', 'Fitness and wellness news'], games: ['🎮', 'Games', 'Sudoku, chess, cards and more'] };
  // Dec 30: Local, County, State and USA & world alerts at the top of every page on mylocalcircle.us, unless the member hides them (design.alerts = false)
  var alertHost = null;
  // as wide as the page's cards, whatever layout the member picked
  function alertFit() { var h = document.querySelector('#pg-root .pg-hero'); if (!h || !alertHost) return; var H = h.getBoundingClientRect(), L = Array.prototype.map.call(document.querySelectorAll('#pg-root .pg-sec'), function (e) { return e.getBoundingClientRect(); }).filter(function (r) { return r.width > 40; }); if (!L.length) return; var l = Math.min.apply(null, L.map(function (r) { return r.left; })), r2 = Math.max.apply(null, L.map(function (r) { return r.right; })); alertHost.style.padding = '14px ' + Math.max(12, H.right - r2) + 'px 10px ' + Math.max(12, l - H.left) + 'px'; }
  function alertBoxes() {
    var hero = document.querySelector('#pg-root .pg-hero'), on = BASE === 'mylocalcircle.us' && !PH && design && design.alerts !== false && /^\d{5}$/.test(site.zip || '');
    if (!on || !hero) { if (alertHost) alertHost.remove(); return; }
    if (alertHost) { hero.appendChild(alertHost); new ResizeObserver(alertFit).observe(hero); return; }          // the page is drawn more than once: keep the same boxes
    alertHost = el('div', 'mlc-alerthost'); hero.appendChild(alertHost); new ResizeObserver(alertFit).observe(hero); window.__mlcZip = site.zip;
    var c = el('link'); c.rel = 'stylesheet'; c.href = '/assets/mlc/alerts.css?v=20261230a'; c.onload = c.onerror = function () { var j = el('script'); j.src = '/assets/mlc/alertbar.js?v=20261230p1'; document.head.appendChild(j); }; document.head.appendChild(c);
  }
  function drawPanels(w, s, sec) {
    var L = (Array.isArray(sec.show) ? sec.show : []).filter(function (k) { return PANELS[k]; });
    if (!L.length || !/^\d{5}$/.test(s.zip || '')) { if (PH || EDIT) w.appendChild(el('p', 'pg-placeholder', 'Pick what to share from your member home.')); else w.remove(); return; }
    var g = el('div', 'pg-views'); w.appendChild(g);
    L.forEach(function (k) {
      var p = PANELS[k], b = K.viewCard(k, p[1], p[2], p[0]); g.appendChild(b);   // Dec 31: big cards with a picture of the page that opens behind them
      b.href = 'https://mylocalcircle.us/' + s.zip + '?embed=1&only=' + k + '&from=' + s.slug; if (EDIT) b.target = '_blank';
    });
  }
  function drawHappenings(w, s) {
    if (!s.city || !s.state) { if (!PH && !EDIT) w.remove(); else w.appendChild(el('p', 'pg-placeholder', 'Add your ZIP code on localconnect.site to show markets, events and sales here.')); return; }
    var townUrl = BASE === 'mylocalcircle.us' && /^\d{5}$/.test(s.zip || '') ? 'https://mylocalcircle.us/' + s.zip : 'https://' + BASE + '/town/' + String(s.city).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + String(s.state).toLowerCase();
    var grid = el('div', 'pg-hap'); w.appendChild(grid);
    var defs = [
      { key: 'mk', ico: '🥕', name: 'Farmers markets' },
      { key: 'ev', ico: '🎉', name: 'Local events' },
      { key: 'gs', ico: '🏷️', name: 'Garage sales' },
      { key: 'es', ico: '🛋️', name: 'Estate sales' }
    ];
    var btns = {};
    defs.forEach(function (x) {
      var b = el('button', 'pg-hap-btn pg-hap-' + x.key); b.type = 'button';
      b.innerHTML = '<span class="pg-hap-ico" aria-hidden="true"></span><span class="pg-hap-txt"><b></b><small>Loading…</small></span>';
      b.querySelector('.pg-hap-ico').textContent = x.ico; b.querySelector('b').textContent = x.name;
      grid.appendChild(b); btns[x.key] = b;
    });
    Promise.all([getTown(s), nearbyMarkets(s)]).then(function (res) {
      var d = res[0] || {}, markets = res[1] || [];
      var events = (d.events || []).filter(function (e) { return e.title; });
      var sales = d.sales || [], garage = sales.filter(function (x) { return x.kind !== 'estate'; }), estate = sales.filter(function (x) { return x.kind === 'estate'; });
      function label(b, n, word) { b.querySelector('small').textContent = 'Click to view' + (n ? ' · ' + n + ' ' + word : ''); }
      label(btns.mk, markets.length, 'nearby'); label(btns.ev, events.length, 'upcoming'); label(btns.gs, garage.length, 'this week'); label(btns.es, estate.length, 'this week');
      var join = function (t) { var p = el('p', 'pg-pop-foot'); var a = el('a', null, t); a.href = 'https://' + BASE + '/?join=1'; p.appendChild(a); return p; };
      btns.mk.addEventListener('click', function () {
        popup('🥕 Farmers markets near ' + s.city, 'pg-hap-mk', markets.slice(0, 30).map(function (m) {
          return item(m.name, [m.addr, m.miles.toFixed(1) + ' mi', m.ebt ? 'Takes SNAP/EBT' : ''].filter(Boolean).join(' · '), 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(m.name + ' ' + (m.addr || '')));
        }), 'No farmers markets listed within 10 miles.', (function () { var p = el('p', 'pg-pop-foot', 'From the USDA National Farmers Market Directory.'); return p; })());
      });
      btns.ev.addEventListener('click', function () {
        popup('🎉 Local events in ' + s.city, 'pg-hap-ev', events.slice(0, 20).map(function (e) {
          return item(e.title, [e.when || fmtDay(e.start), e.venue].filter(Boolean).join(' · '), /^https?:\/\//.test(e.link || '') ? e.link : null);
        }), 'No upcoming events listed for ' + s.city + ' yet.', (function () { var p = el('p', 'pg-pop-foot'); var a = el('a', null, 'More about ' + s.city + ' →'); a.href = townUrl; a.target = '_blank'; p.appendChild(a); return p; })());
      });
      function salesPop(list, ttl, cls) {
        popup(ttl, cls, list.map(function (x) {
          return item(x.title, [x.starts_on === x.ends_on ? fmtDay(x.starts_on) : fmtDay(x.starts_on) + ' – ' + fmtDay(x.ends_on), 'posted by a neighbor'].join(' · '), null);
        }), 'No sales posted near ' + s.city + ' this week.', join('Join free to see addresses and post your own sale →'));
      }
      btns.gs.addEventListener('click', function () { salesPop(garage, '🏷️ Garage sales near ' + s.city, 'pg-hap-gs'); });
      btns.es.addEventListener('click', function () { salesPop(estate, '🛋️ Estate sales near ' + s.city, 'pg-hap-es'); });
    });
  }

  // Articles: recent pieces on the section's topic (gardening for a gardener, plumbing for a plumber…).
  var articleCache; // set on first use (this part of the file isn't reached in My Page before drawing)
  // stories that suit a neighbor's page: closest first, no crime, crashes, party politics or team schedules, no newsroom more than twice
  var NOT_NEIGHBORLY = /\b(die[sd]?|dead|deadly|death|fatal\w*|kill\w*|murder\w*|homicide|shoot\w*|shot|gun\w*|stab\w*|arrest\w*|charged|suspect\w*|robber\w*|burglar\w*|break-?in|stolen|theft|thie(f|ves)|crash\w*|attack\w*|assault\w*|rape\w*|abuse\w*|overdose\w*|custody|chase|police|sheriff\w*|deput(y|ies)|crimes?|criminal|prison|jail|sentenced|convicted|guilty|lawsuit|sue[sd]?|burns? down|strike on|war|protest\w*|trump|biden|congress|senate|gop|republicans?|democrats?|election|schedule|recap|roster|vs\.?|nfl|nba|mlb|nhl|quarterback|touchdown|tickets?|luxury|layoffs?|missing|victims?|injur\w*)\b/i;
  function neighborly(L, city) {
    var rank = { city: 0, county: 1, near: 2, state: 3 }, by = {}, own = city ? new RegExp('\\b' + city.replace(/[^A-Za-z .'-]/g, '') + '\\b', 'i') : null;
    return L.filter(function (a) { return a && a.title && !NOT_NEIGHBORLY.test(a.title); }).map(function (a, i) { return { a: a, r: (own && own.test(a.title) ? -1 : rank[a.scope] == null ? 3 : rank[a.scope]) * 100 + i }; })
      .sort(function (x, y) { return x.r - y.r; }).map(function (x) { return x.a; }).filter(function (a) { by[a.source] = (by[a.source] || 0) + 1; return by[a.source] <= 2; })
      .map(function (a) { return { title: a.title, link: a.link, source: a.source + (a.area && a.area !== 'Nearby' ? ' · ' + a.area : ''), published: a.published }; });
  }
  function drawArticles(w, s, sec) {
    articleCache = articleCache || {};
    var looks = K.LOOKS || {}, trade = design && design.trade, type = s.page_type || (s.is_agent ? 'agent' : 'personal');
    var topic = sec.topic || (looks[trade] || looks[type] || looks.personal || {}).topic || 'community';
    var line = el('p', 'pg-wx', 'Loading articles…'); w.appendChild(line);
    // Dec 30, mylocalcircle.us: "Community & neighbors" means stories from the newsrooms around the member's own ZIP
    var near = BASE === 'mylocalcircle.us' && topic === 'community' && /^\d{5}$/.test(s.zip || '');
    if (near) topic = 'near:' + s.zip;
    var p = articleCache[topic] || near && (articleCache[topic] = fetch('https://pipzvzxcfvsxyiwmqpyv.supabase.co/functions/v1/town-news?zip=' + s.zip).then(function (r) { return r.ok ? r.json() : {}; }).then(function (x) { return { stories: neighborly(x.articles || [], x.location && x.location.city) }; }).catch(function () { return { stories: [] }; })) || (articleCache[topic] = fetch('/api/top-stories?edition=topic:' + encodeURIComponent(topic))
      .then(function (r) { return r.ok ? r.json() : { stories: [] }; }).catch(function () { return { stories: [] }; }));
    p.then(function (d) {
      line.remove();
      var list = (d.stories || []).filter(function (a) { return a.title && /^https:\/\//.test(a.link || ''); }).slice(0, near ? 4 : 3);
      if (!list.length) { if (!PH && !EDIT) w.remove(); else w.appendChild(el('p', 'pg-placeholder', 'No articles right now. Check back soon.')); return; }
      var ul = el('ul', 'pg-articles');
      list.forEach(function (a) {
        var li = el('li'), t = el('a', null, a.title);
        t.href = a.link; t.target = '_blank'; t.rel = 'noopener nofollow';
        li.append(t, el('small', null, [a.source, a.published ? fmtDay(a.published) : ''].filter(Boolean).join(' · ')));
        ul.appendChild(li);
      });
      w.appendChild(ul);
    });
  }
  // Around my town: a few local headlines and upcoming events (public town data), with a link to the town page.
  function drawTown(w, s) {
    if (!s.city || !s.state) { if (!PH && !EDIT) w.remove(); else w.appendChild(el('p', 'pg-placeholder', 'Add your ZIP code on localconnect.site to show your town here.')); return; }
    var townUrl = BASE === 'mylocalcircle.us' && /^\d{5}$/.test(s.zip || '') ? 'https://mylocalcircle.us/' + s.zip : 'https://' + BASE + '/town/' + String(s.city).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + String(s.state).toLowerCase();
    var line = el('p', 'pg-wx', 'Loading what’s happening…'); w.appendChild(line);
    getTown(s).then(function (d) {
      line.remove();
      var news = (d && d.news || []).filter(function (a) { return a.title && /^https?:\/\//.test(a.link || ''); }).slice(0, 4);
      var events = (d && d.events || []).filter(function (e) { return e.title; }).slice(0, 3);
      if (!news.length && !events.length) { if (!PH && !EDIT) w.remove(); else w.appendChild(el('p', 'pg-placeholder', 'Nothing posted for ' + s.city + ' yet.')); return; }
      if (events.length) {
        w.appendChild(el('h3', 'pg-town-h', 'Coming up'));
        var ul = el('ul', 'pg-town-list');
        events.forEach(function (e) {
          var li = el('li'), a = e.link && /^https?:\/\//.test(e.link) ? el('a', null, e.title) : el('span', null, e.title);
          if (a.tagName === 'A') { a.href = e.link; a.target = '_blank'; a.rel = 'noopener nofollow'; }
          li.append(a, el('small', null, [e.when || e.start, e.venue].filter(Boolean).join(' · ')));
          ul.appendChild(li);
        });
        w.appendChild(ul);
      }
      if (news.length) {
        w.appendChild(el('h3', 'pg-town-h', 'In the news'));
        var nl = el('ul', 'pg-town-list');
        news.forEach(function (a) {
          var li = el('li'), l = el('a', null, a.title); l.href = a.link; l.target = '_blank'; l.rel = 'noopener nofollow';
          li.append(l, el('small', null, a.source || '')); nl.appendChild(li);
        });
        w.appendChild(nl);
      }
      var more = el('a', 'pg-btn pg-btn-ghost', 'More about ' + s.city + ' →'); more.href = townUrl; more.target = '_blank'; more.rel = 'noopener';
      w.appendChild(more);
    }, function () { line.textContent = 'Couldn’t load town news right now.'; });
  }
  function drawWeather(w, s) {
    if (!s.zip) { if (!PH && !EDIT) w.remove(); else w.appendChild(el('p', 'pg-placeholder', 'Nothing to show here yet.')); return; }
    var line = el('p', 'pg-wx', 'Checking the forecast…'); w.appendChild(line);
    db.from('zip_zcta').select('zcta').eq('zip', s.zip).maybeSingle().then(function (r) {
      if (!r.data) return null;
      return db.from('zcta_centroids').select('lat, lon').eq('zcta', r.data.zcta).maybeSingle();
    }).then(function (r) {
      if (!r || !r.data) return null;
      return getJSON('https://api.weather.gov/points/' + Number(r.data.lat).toFixed(4) + ',' + Number(r.data.lon).toFixed(4));
    }).then(function (p) { return p ? getJSON(p.properties.forecast) : null; }).then(function (f) {
      var ps = f && f.properties && f.properties.periods;
      if (!ps || !ps.length) { if (!PH && !EDIT) w.remove(); else line.textContent = 'Forecast unavailable right now.'; return; }
      var sky = ps[0].shortForecast || '', ico = /thunder/i.test(sky) ? '⛈️' : /snow|flurr/i.test(sky) ? '🌨️' : /rain|shower|drizzle/i.test(sky) ? '🌧️'
        : /fog|haze|smoke/i.test(sky) ? '🌫️' : /partly|mostly sunny|mostly clear/i.test(sky) ? '⛅' : /cloud|overcast/i.test(sky) ? '☁️' : ps[0].isDaytime === false ? '🌙' : '☀️';
      line.remove();
      var box = el('div', 'pg-wx2');
      box.append(el('span', 'pg-wx-ico', ico), el('span', 'pg-wx-temp', ps[0].temperature + '°'));
      var info = el('div', 'pg-wx-info'); info.append(el('b', null, sky), el('span', null, ps[1] ? ps[1].name + ' ' + ps[1].temperature + '°' : ''));
      box.appendChild(info); w.appendChild(box);
      if (!w.classList.contains('pg-hero-wx')) w.appendChild(el('p', 'pg-muted', 'National Weather Service'));
    }).catch(function () { if (!PH && !EDIT) w.remove(); else line.textContent = 'Forecast unavailable right now.'; });
  }

  // ---------- Market snapshot (agents; Zillow Research, refreshed monthly into /data/market/) ----------
  function bigMoney(v) { return v >= 1e6 ? '$' + (v / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M' : '$' + Math.round(v / 1e3) + 'K'; }
  function monthName(ym, short) { return ym ? new Date(ym + '-15T12:00:00').toLocaleDateString('en-US', { month: short ? 'short' : 'long', year: 'numeric' }) : ''; }
  function addMonths(ym, n) { var d = new Date(ym + '-15T12:00:00'); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 7); }

  function drawMarketSection(w, s) {
    var zips = (s.market_zips || s.zip || '').split(',').map(function (z) { return z.trim(); }).filter(function (z) { return /^\d{5}$/.test(z); }).slice(0, 3);
    if (!zips.length) { if (!PH && !EDIT) w.remove(); else w.appendChild(el('p', 'pg-placeholder', 'Add ZIP codes in Details to show a market snapshot.')); return; }
    db.from('zip_zcta').select('zip, city, state').in('zip', zips).then(function (r) {
      var where = {}; (r.data || []).forEach(function (x) { where[x.zip] = x; });
      var prefixes = zips.map(function (z) { return z.slice(0, 3); }).filter(function (p, i, a) { return a.indexOf(p) === i; });
      var states = zips.map(function (z) { return where[z] && where[z].state; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
      return Promise.all([
        Promise.all(prefixes.map(function (p) { return getData('/data/market/' + p + '.json'); })),
        Promise.all(states.map(function (st) { return getData('/data/home-values/' + st + '.json'); }))
      ]).then(function (res) {
        var market = {}, metros = {}, month = null, hv = {}, hvMonth = null;
        res[0].forEach(function (f) { if (!f) return; month = f.month; Object.assign(market, f.zips || {}); Object.assign(metros, f.metros || {}); });
        res[1].forEach(function (f) { if (!f) return; hvMonth = f.month; Object.assign(hv, f.zips || {}); });
        var items = zips.map(function (z) {
          var mk = market[z], wh = where[z] || {};
          if (mk && mk.v && mk.v.length) {
            var v = mk.v, last = v[v.length - 1], yr = v.length > 12 ? v[v.length - 13] : null;
            return { zip: z, city: wh.city, value: last * 1000, chg: yr ? (last / yr - 1) * 100 : null, series: v, month: month,
              rent: mk.rent, metro: mk.metro && metros[mk.metro] ? { name: mk.metro, d: metros[mk.metro] } : null };
          }
          if (hv[z]) return { zip: z, city: wh.city, value: hv[z][0], chg: hv[z][1], month: hvMonth };
          return null;
        }).filter(Boolean);
        if (!items.length) { if (!PH && !EDIT) w.remove(); else w.appendChild(el('p', 'pg-placeholder', 'Nothing to show here yet.')); return; }
        var tabs = el('div', 'mk-tabs'), body = el('div', 'mk-body'), credit = el('p', 'mk-credit');
        tabs.setAttribute('role', 'tablist');
        function show(i) {
          [].forEach.call(tabs.children, function (b, k) { b.classList.toggle('is-on', k === i); b.setAttribute('aria-selected', String(k === i)); });
          body.innerHTML = ''; body.appendChild(marketCard(s, items[i]));
          var it = items[i];
          credit.textContent = 'Typical home value: Zillow Home Value Index' + (it.rent ? '; rent: Zillow Observed Rent Index' : '') +
            (it.metro ? '; market speed and heat: Zillow Research' : '') + ' (' + monthName(it.month) + '). Figures for the whole ZIP code or metro area, not a value for any one home.';
        }
        if (items.length > 1) items.forEach(function (it, i) {
          var b = el('button', 'mk-tab', (it.city ? it.city + ' ' : '') + it.zip); b.type = 'button'; b.setAttribute('role', 'tab');
          b.addEventListener('click', function () { show(i); });
          tabs.appendChild(b);
        });
        w.append(tabs, body, credit);
        show(0);
      });
    }).catch(function () {});
  }

  function sparkline(series, month) {
    var W = 560, H = 120, P = 6, min = Math.min.apply(null, series), max = Math.max.apply(null, series);
    if (max === min) { max += 1; min -= 1; }
    var pts = series.map(function (v, i) { return [P + i * (W - 2 * P) / (series.length - 1), P + (1 - (v - min) / (max - min)) * (H - 2 * P)]; });
    var line = pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    var area = 'M' + pts[0][0] + ',' + H + ' L' + line.replace(/ /g, ' L') + ' L' + pts[pts.length - 1][0] + ',' + H + ' Z';
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'mk-spark'); svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('role', 'img');
    var first = series[0] * 1000, last = series[series.length - 1] * 1000;
    svg.setAttribute('aria-label', 'Typical home value from ' + bigMoney(first) + ' in ' + monthName(addMonths(month, -(series.length - 1))) + ' to ' + bigMoney(last) + ' in ' + monthName(month));
    var a = document.createElementNS(ns, 'path'); a.setAttribute('d', area); a.setAttribute('class', 'mk-area');
    var l = document.createElementNS(ns, 'polyline'); l.setAttribute('points', line); l.setAttribute('class', 'mk-line');
    var dot = document.createElementNS(ns, 'circle'); var e = pts[pts.length - 1];
    dot.setAttribute('cx', e[0]); dot.setAttribute('cy', e[1]); dot.setAttribute('r', 5); dot.setAttribute('class', 'mk-dot');
    svg.append(a, l, dot);
    var wrap = el('div', 'mk-chart'), axis = el('div', 'mk-axis');
    axis.append(el('span', null, monthName(addMonths(month, -(series.length - 1)), true) + ' · ' + bigMoney(first)),
                el('span', null, monthName(month, true) + ' · ' + bigMoney(last)));
    wrap.append(svg, axis);
    return wrap;
  }
  function change(pct, what) {
    if (pct == null || isNaN(pct)) return null;
    var sp = el('span', 'mk-chg ' + (pct >= 0 ? 'up' : 'down'), (pct >= 0 ? '▲ ' : '▼ ') + Math.abs(pct).toFixed(1) + '%');
    sp.title = what || 'Change over the last 12 months';
    return sp;
  }
  function fact(text, note) { var li = el('li'); li.append(el('span', null, text), el('span', 'mk-note', note)); return li; }
  function marketCard(s, it) {
    var bx = el('div', 'mk-card'), head = el('div', 'mk-head'), main = el('div', 'mk-main');
    main.appendChild(el('span', 'mk-label', 'Typical home value' + (it.city ? ' in ' + it.city + ' ' + it.zip : ' in ' + it.zip)));
    var val = el('div', 'mk-value', bigMoney(it.value));
    var c = change(it.chg); if (c) { val.appendChild(c); val.appendChild(el('span', 'mk-sub', 'past year')); }
    main.appendChild(val); head.appendChild(main);
    if (it.rent) {
      var rent = el('div', 'mk-side');
      rent.appendChild(el('span', 'mk-label', 'Typical rent'));
      var rv = el('div', 'mk-value small', '$' + it.rent[0].toLocaleString('en-US') + '/mo');
      var rc = change(it.rent[1]); if (rc) rv.appendChild(rc);
      rent.appendChild(rv); head.appendChild(rent);
    }
    bx.appendChild(head);
    if (it.series && it.series.length > 2) bx.appendChild(sparkline(it.series, it.month));
    if (it.metro) {
      var d = it.metro.d, facts = el('ul', 'mk-facts'), areaName = it.metro.name.split(/[-,]/)[0] + ' area';
      if (d.dtp && d.dtp[0] != null) facts.appendChild(fact('Homes went under contract in about ' + d.dtp[0] + ' days' + (d.dtp[1] != null ? ' (' + d.dtp[1] + ' a year ago)' : ''), areaName + ', average'));
      if (d.inv && d.inv[0] != null) {
        var ip = d.inv[1] ? (d.inv[0] / d.inv[1] - 1) * 100 : null;
        facts.appendChild(fact(d.inv[0].toLocaleString('en-US') + ' homes for sale' + (ip != null ? ' (' + (ip >= 0 ? 'up ' : 'down ') + Math.abs(ip).toFixed(0) + '% from a year ago)' : ''), areaName));
      }
      if (d.heat != null) {
        var lean = d.heat >= 55 ? 'favors sellers' : d.heat <= 45 ? 'favors buyers' : 'is fairly balanced';
        facts.appendChild(fact('Market heat ' + d.heat + ': the market ' + lean, areaName + '; 50 is balanced, higher favors sellers'));
      }
      if (facts.children.length) bx.appendChild(facts);
    }
    var first = s.title.split(/\s+/)[0];
    var ask = el('a', 'pg-btn mk-ask', 'What’s my home worth? Ask ' + first);
    ask.href = '#contact';
    ask.addEventListener('click', function () {
      var f = document.querySelector('#contact form'); if (!f) return;
      if (!f.message.value.trim()) f.message.value = 'Hi ' + first + ', I’d like to know what my home might sell for. My address is: ';
      setTimeout(function () { f.name.focus(); }, 300);
    });
    bx.appendChild(ask);
    return bx;
  }
})();
