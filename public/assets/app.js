// localconnect.site front end
(function () {
  var SUPABASE_URL = 'https://pipzvzxcfvsxyiwmqpyv.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN'; // public, read-only key
  // mylocalcircle.us: signing in only happens at /mypage, under its own storage key (the home page never sees it).
  var db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, window.MLC_MEMBER ? { auth: { storageKey: 'mlc-auth' } } : undefined);

  var $ = function (id) { return document.getElementById(id); };
  var state = { user: null, profile: null, places: [] };

  // A refresh opens the page the way it looks right after signing in: at the top.
  // Plain section links (#forum, #doctors) are dropped; shared sale links (#sale-…)
  // and sign-in links (#access_token=…) are kept for the code that reads them.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (/^#[A-Za-z][\w-]*$/.test(location.hash) && !/^#sale-/i.test(location.hash)) {
    history.replaceState(null, '', location.pathname + location.search);
  }

  // Report sign-in events to the access log (the Worker adds IP address and location).
  function track(event, fields, token) {
    try {
      fetch('/api/access', {
        method: 'POST', keepalive: true,
        headers: Object.assign({ 'content-type': 'application/json' }, token ? { authorization: 'Bearer ' + token } : {}),
        body: JSON.stringify(Object.assign({ event: event }, fields || {}))
      }).catch(function () {});
    } catch (e) { /* logging never blocks the page */ }
  }
  function withToken(fn) {
    db.auth.getSession().then(function (r) { fn(r.data && r.data.session ? r.data.session.access_token : null); },
      function () { fn(null); });
  }

  // Shared with forum.js (the forum and personal pages).
  window.RV = { db: db, state: state };

  // ---------- The street ----------
  var HOUSES = [
    { w: 120, h: 96,  body: '#FF7A9A', roof: '#1D2B4F' },
    { w: 104, h: 130, body: '#FFC233', roof: '#23A866' },
    { w: 132, h: 104, body: '#7CC6FF', roof: '#FF7A9A' },
    { w: 150, h: 128, body: '#FFFFFF', roof: '#FFC233', home: true },
    { w: 112, h: 112, body: '#23A866', roof: '#1D2B4F' },
    { w: 128, h: 92,  body: '#FFB3C4', roof: '#7CC6FF' },
    { w: 104, h: 124, body: '#FFE08A', roof: '#FF7A9A' }
  ];
  var INK = '#1D2B4F';

  function house(x, base, hs) {
    var top = base - hs.h, roofH = Math.round(hs.w * 0.42);
    var midX = x + hs.w / 2;
    var winW = 22, winH = 24, winY = top + 18;
    var parts = [];
    parts.push('<g' + (hs.home ? ' class="my-house"' : '') + '>');
    parts.push('<path d="M' + (x - 8) + ' ' + top + ' L' + midX + ' ' + (top - roofH) + ' L' + (x + hs.w + 8) + ' ' + top + ' Z" fill="' + hs.roof + '" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>');
    parts.push('<rect x="' + x + '" y="' + top + '" width="' + hs.w + '" height="' + hs.h + '" fill="' + hs.body + '" stroke="' + INK + '" stroke-width="4"/>');
    parts.push('<rect class="win" x="' + (x + 16) + '" y="' + winY + '" width="' + winW + '" height="' + winH + '" rx="4" fill="#CFE7FF" stroke="' + INK + '" stroke-width="3"/>');
    parts.push('<rect class="win" x="' + (x + hs.w - 16 - winW) + '" y="' + winY + '" width="' + winW + '" height="' + winH + '" rx="4" fill="#CFE7FF" stroke="' + INK + '" stroke-width="3"/>');
    parts.push('<rect x="' + (midX - 14) + '" y="' + (base - 46) + '" width="28" height="46" rx="5" fill="' + (hs.home ? '#FF7A9A' : INK) + '" stroke="' + INK + '" stroke-width="3"/>');
    if (hs.home) {
      // mailbox with the ZIP
      var mx = x + hs.w + 22;
      parts.push('<line x1="' + (mx + 22) + '" y1="' + (base - 34) + '" x2="' + (mx + 22) + '" y2="' + base + '" stroke="' + INK + '" stroke-width="4"/>');
      parts.push('<rect x="' + mx + '" y="' + (base - 60) + '" width="64" height="28" rx="10" fill="#2D6CDF" stroke="' + INK + '" stroke-width="3"/>');
      parts.push('<text class="mailbox-zip" x="' + (mx + 32) + '" y="' + (base - 40) + '" text-anchor="middle" font-size="15" fill="#FFFFFF"></text>');
    }
    parts.push('</g>');
    return parts.join('');
  }

  function streetSvg() {
    var gap = 34, x = 24, base = 210, out = [];
    // a few clouds and a sun, quiet
    out.push('<circle cx="1040" cy="52" r="26" fill="#FFC233" stroke="' + INK + '" stroke-width="3"/>');
    out.push('<path d="M120 60a18 18 0 0 1 34-6 14 14 0 0 1 22 12H112a10 10 0 0 1 8-6z" fill="#FFFFFF" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>');
    out.push('<path d="M620 44a18 18 0 0 1 34-6 14 14 0 0 1 22 12H612a10 10 0 0 1 8-6z" fill="#FFFFFF" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>');
    HOUSES.forEach(function (hs) {
      out.push(house(x, base, hs));
      x += hs.w + gap + (hs.home ? 92 : 0);
    });
    var width = x - gap + 24;
    out[0] = out[0].replace('cx="1040" cy="52"', 'cx="' + Math.round(width * 0.45) + '" cy="40"');
    return '<svg class="street" viewBox="0 0 ' + width + ' 212" role="img" aria-label="A row of colorful houses on a sunny street" preserveAspectRatio="xMidYMax meet">' + out.join('') + '</svg>';
  }

  document.querySelectorAll('[data-street]').forEach(function (el) { el.innerHTML = streetSvg(); });

  function setStreetZip(zip) {
    document.querySelectorAll('.street').forEach(function (svg) {
      var t = svg.querySelector('.mailbox-zip');
      if (t) t.textContent = zip || '';
      svg.classList.toggle('lit', !!zip);
    });
  }

  // ---------- Helpers ----------
  function show(el, on) { el.hidden = !on; }
  function message(el, text, kind) {
    el.textContent = text; el.className = 'message ' + (kind || 'ok'); el.hidden = !text;
  }
  function validZip(z) { return /^[0-9]{5}$/.test(z); }

  var zipCache = {};
  function lookupZip(zip) {
    if (zipCache[zip]) return Promise.resolve(zipCache[zip]);
    return db.from('zip_zcta').select('zip, city, state, zcta').eq('zip', zip).maybeSingle()
      .then(function (r) { if (r.data) zipCache[zip] = r.data; return r.data; });
  }

  function titleCase(s) { return (s || '').toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }); }

  function timeAgo(iso) {
    if (!iso) return '';
    var t = Date.parse(iso.replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? '' : 'Z'));
    if (isNaN(t)) return '';
    var mins = Math.round((Date.now() - t) / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return mins + (mins === 1 ? ' minute ago' : ' minutes ago');
    var hrs = Math.round(mins / 60);
    if (hrs < 24) return hrs + (hrs === 1 ? ' hour ago' : ' hours ago');
    var days = Math.round(hrs / 24);
    return days + (days === 1 ? ' day ago' : ' days ago');
  }

  function wireZipHint(input, hint) {
    input.addEventListener('input', function () {
      input.value = input.value.replace(/\D/g, '').slice(0, 5);
      hint.className = 'hint';
      if (input.value.length < 5) { hint.textContent = ''; return; }
      hint.textContent = 'Looking that up…';
      var asked = input.value;
      lookupZip(asked).then(function (p) {
        if (input.value !== asked) return;
        if (p) { hint.textContent = titleCase(p.city) + ', ' + p.state; hint.className = 'hint ok'; }
        else { hint.textContent = 'We don’t recognize that ZIP code.'; hint.className = 'hint bad'; }
      }).catch(function () { hint.textContent = ''; });
    });
  }

  // ---------- Visitors: a live preview of the main page, the landing page, or the sign-in screen ----------
  // Visitors see the real main page for their town (guessed from their connection, with Change ZIP):
  // news, events, sales, homes, weather and the guides. Meetups and My Page stay members-only.
  // A bar pinned at the bottom offers Join free / Sign in; "What is LocalConnect?" opens the landing page.
  // First-time visitors start on the highlights slide deck; after that, straight to their town.
  var tourSeen = false;
  try { tourSeen = localStorage.getItem('lc-tour-seen') === '1'; } catch (e) { tourSeen = false; }
  // Visitors (and anyone who just signed out) always land on their town; the tour opens from its tile.
  // On a computer, signed-out visitors start on the tour every time the page loads ("See my town" isn't
  // remembered, so reloading or signing out brings the tour back). Phones go straight to their town.
  // Search engines visit as a phone, from wherever their data center is. Sending them on to that town's page made Google take a ZIP page in
  // Oregon for the home page, so they stay here and read the same page every computer visitor gets (Jan 1).
  var CRAWLER = /googlebot|google-inspectiontool|storebot-google|googleother|bingbot|duckduckbot|applebot|yandexbot|slurp/i.test(navigator.userAgent);
  function isPhone() { return !CRAWLER && window.matchMedia('(max-width: 640px)').matches; }
  var viewMode = isPhone() ? 'preview' : 'landing';   // 'preview' | 'landing' | 'auth'
  // Where the visitor is (US only), asked once.
  var whereP = null;
  function whereAmI() {
    if (!whereP) whereP = fetch('/api/whereami').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
    return whereP;
  }
  function signedOutView() {
    if (state.user) return;
    var guest = viewMode === 'preview';
    state.guest = guest;
    // Computers get the landing page; phones get the tour slides.
    var onPhone = isPhone();
    show($('landing'), viewMode === 'landing' && onPhone);
    show($('home-lp'), viewMode === 'landing' && !onPhone);
    show($('welcome'), viewMode === 'auth');
    show($('dashboard'), guest);
    show($('top-greeting'), guest);
    show($('top-settings'), guest);
    document.body.classList.toggle('on-landing', viewMode === 'landing');
    document.body.classList.toggle('signed-in', guest);
    document.body.classList.toggle('guest', true);
    if ($('guest-bar')) $('guest-bar').hidden = viewMode === 'auth';
    if (guest) startGuest();
    if (viewMode === 'landing' && onPhone) deckStart(); else deckStop();
  }
  function setView(mode) {
    if (mode === 'preview') { try { localStorage.setItem('lc-tour-seen', '1'); } catch (e) { /* storage off */ } }
    viewMode = mode; signedOutView(); window.scrollTo(0, 0);
  }

  // ---------- Highlights slide deck (the landing page) ----------
  var deck = { i: 0, timer: null, ready: false, paused: false };
  // Computers show the .deck-web slides, phones the .deck-phone ones (CSS hides the other set).
  var deckPhone = window.matchMedia('(max-width: 640px)');
  function deckSlides() { return $('deck-track') ? $('deck-track').querySelectorAll(deckPhone.matches ? '.slide.deck-phone' : '.slide.deck-web') : []; }
  function deckDots() {
    var box = $('deck-dots'); box.innerHTML = '';
    Array.prototype.forEach.call(deckSlides(), function (sl, k) {
      var d = document.createElement('button');
      d.type = 'button'; d.setAttribute('role', 'tab'); d.setAttribute('aria-label', 'Slide ' + (k + 1));
      d.addEventListener('click', function () { deckPause(); deckGo(k); });
      box.appendChild(d);
    });
  }
  function deckGo(i, smooth) {
    var track = $('deck-track'), slides = deckSlides();
    if (!track || !slides.length) return;
    i = Math.max(0, Math.min(slides.length - 1, i));
    deck.i = i;
    track.scrollTo({ left: i * track.clientWidth, behavior: smooth === false ? 'auto' : 'smooth' });
    deckMark();
  }
  function deckMark() {
    var slides = deckSlides(), n = slides.length;
    $('deck-n').textContent = deck.i + 1; $('deck-total').textContent = n;
    $('deck-bar').style.width = ((deck.i + 1) / n * 100) + '%';
    $('deck-prev').disabled = deck.i === 0; $('deck-next').disabled = deck.i === n - 1;
    $('deck-dots').querySelectorAll('button').forEach(function (d, k) {
      d.classList.toggle('on', k === deck.i); d.setAttribute('aria-selected', k === deck.i ? 'true' : 'false');
    });
    slides.forEach(function (sl, k) { sl.classList.toggle('is-on', k === deck.i); sl.setAttribute('aria-hidden', k === deck.i ? 'false' : 'true'); });
  }
  function deckSetup() {
    if (deck.ready || !$('deck-track')) return;
    deck.ready = true;
    var track = $('deck-track'), slides = deckSlides();
    deckDots();
    var swap = function () { deck.i = 0; deckDots(); if (viewMode === 'landing') deckGo(0, false); };
    if (deckPhone.addEventListener) deckPhone.addEventListener('change', swap); else deckPhone.addListener(swap);
    $('deck-prev').addEventListener('click', function () { deckPause(); deckGo(deck.i - 1); });
    $('deck-next').addEventListener('click', function () { deckPause(); deckGo(deck.i + 1); });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); deckPause(); deckGo(deck.i + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); deckPause(); deckGo(deck.i - 1); }
    });
    // Swiping moves the track natively; follow it to update the counter and dots.
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting || en.intersectionRatio < 0.6) return;
          var k = Array.prototype.indexOf.call(deckSlides(), en.target);
          if (k >= 0 && k !== deck.i) { deck.i = k; deckMark(); }
        });
      }, { root: track, threshold: [0.6] });
      slides.forEach(function (sl) { io.observe(sl); });
    }
    ['pointerdown', 'touchstart', 'wheel'].forEach(function (ev) { track.addEventListener(ev, deckPause, { passive: true }); });
    $('landing').addEventListener('click', function () { if (!deckPhone.matches) deckPause(); });
    window.addEventListener('resize', function () { if (viewMode === 'landing') deckGo(deck.i, false); });
    // Personalize with the visitor's town when we can tell it.
    whereAmI().then(function (g) {
      var town = g && g.city ? titleCase(String(g.city)) : '';
      if (!town) return;
      document.querySelectorAll('[data-deck-kicker]').forEach(function (k) { k.textContent = 'Free for neighbors in ' + town + (g.region ? ', ' + g.region : ''); });
      document.querySelectorAll('[data-deck-town]').forEach(function (t) { t.textContent = town + ' at a glance'; });

    });
  }
  // Touching the slides pauses the auto scroll; it picks up again after 12 seconds without a touch.
  // Computers: any click on the tour stops the auto scroll for good; after that only the arrows move it.
  // Phones: a touch pauses it, and it picks up again after 12 seconds.
  function deckPause() {
    deck.paused = true; clearInterval(deck.timer); deck.timer = null;
    clearTimeout(deck.resume);
    if (!deckPhone.matches) return;
    deck.resume = setTimeout(function () { deck.paused = false; if (viewMode === 'landing') deckStart(); }, 12000);
  }
  function deckStart() {
    deckSetup();
    deckGo(deck.i, false);
    clearInterval(deck.timer); deck.timer = null;
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (deck.paused || still) return;
    deck.timer = setInterval(function () {
      if (document.hidden) return;
      deckGo(deck.i >= deckSlides().length - 1 ? 0 : deck.i + 1);   // after the last slide, start over
    }, 6500);
  }
  function deckStop() { clearInterval(deck.timer); deck.timer = null; clearTimeout(deck.resume); }

  // Phones: Change ZIP and the nearby-towns picker fold away behind one button in the header.
  if ($('area-toggle')) $('area-toggle').addEventListener('click', function () {
    var open = !$('top-settings').classList.contains('area-open');
    $('top-settings').classList.toggle('area-open', open);
    $('area-toggle').setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open && $('zip-change')) $('zip-change').focus();
  });
  if ($('lp-back')) $('lp-back').addEventListener('click', function () { setView('preview'); });
  document.querySelectorAll('[data-view]').forEach(function (b) {
    b.addEventListener('click', function (e) { e.preventDefault(); setView(b.getAttribute('data-view')); });
  });
  // Opens the Join form (used by members-only buttons when a visitor taps them).
  function openJoin() {
    var b = document.querySelector('.auth-tab[data-show="signup"]');
    if (b) b.click();
  }
  window.LCJoin = openJoin;

  // The visitor's town: the ZIP they chose before, or the one their connection is in.
  var guestStarted = false;
  function startGuest() {
    if (guestStarted) return;
    guestStarted = true;
    var saved = null;
    try { saved = localStorage.getItem('lc-guest-zip'); } catch (e) { saved = null; }
    var pick = saved && /^\d{5}$/.test(saved) ? Promise.resolve(saved)
      : whereAmI().then(function (g) { return g && /^\d{5}$/.test(g.postal || '') ? g.postal : ''; });
    pick.then(function (zip) { if (!state.user) setGuestZip(zip); });
  }
  // Up to 3 nearby towns (closest first), like a member's nearby cities.
  function setGuestZip(zip) {
    state.profile = { display_name: null, zip: zip || null, nearby_places: [] };
    if (!zip && $('top-settings')) { $('top-settings').classList.add('area-open'); $('area-toggle').setAttribute('aria-expanded', 'true'); }
    if ($('area-toggle-text')) $('area-toggle-text').textContent = 'Change ZIP';
    var near = !zip ? Promise.resolve([]) : lookupZip(zip).then(function (home) {
      return db.rpc('towns_within', { p_zip: zip, p_miles: 15 }).then(function (r) {
        var seen = {};
        return (r.data || []).slice().sort(function (a, b) { return a.miles - b.miles; })
          .map(function (t) { return { name: titleCase(t.city), st: t.state }; })
          .filter(function (t) {
            var k = t.name.toLowerCase() + '|' + t.st;
            if (seen[k] || (home && t.name.toLowerCase() === String(home.city).toLowerCase() && t.st === home.state)) return false;
            seen[k] = 1; return t.name.length <= 40;
          })
          .slice(0, 3).map(function (t) { return t.name + ', ' + t.st; });
      });
    }).catch(function () { return []; });
    return near.then(function (list) {
      if (state.user) return;
      state.profile.nearby_places = list;
      return renderPlace().then(function () { if (!state.user) { loadNews(); loadEvents(); } });
    });
  }
  // Visitors pass their ZIP and nearby towns to the edge functions (members' come from their profile).
  function guestQuery() {
    if (state.user || !state.profile || !state.profile.zip) return '';
    var q = '?zip=' + encodeURIComponent(state.profile.zip);
    if ((state.profile.nearby_places || []).length) q += '&near=' + encodeURIComponent(state.profile.nearby_places.join('|'));
    return q;
  }

  // ---------- Sign up / sign in ----------
  document.querySelectorAll('[data-show]').forEach(function (b) {
    b.addEventListener('click', function () {
      var which = b.getAttribute('data-show');
      if (viewMode !== 'auth' && !state.user) { viewMode = 'auth'; signedOutView(); window.scrollTo(0, 0); }
      show($('signup-panel'), which === 'signup');
      show($('signin-panel'), which === 'signin');
      show($('forgot-panel'), which === 'forgot');
      document.querySelectorAll('.auth-tab').forEach(function (t) {
        var on = t.getAttribute('data-show') === which;
        t.classList.toggle('is-on', on); t.setAttribute('aria-selected', String(on));
      });
      var first = $(which + '-panel').querySelector('input');
      if (first) first.focus();
    });
  });

  // Links from town pages and promos (?join=1) open the Join form; ?signin=1 opens Sign in.
  (function () {
    var qs = new URLSearchParams(location.search);
    var which = qs.get('join') === '1' ? 'signup' : qs.get('signin') === '1' ? 'signin' : '';
    if (!which) return;
    qs.delete('join'); qs.delete('signin');
    history.replaceState(null, '', location.pathname + (qs.toString() ? '?' + qs : '') + location.hash);
    setTimeout(function () {
      if (state.user) return;
      var b = document.querySelector('.auth-tab[data-show="' + which + '"]') || document.querySelector('[data-show="' + which + '"]');
      if (b) { b.click(); var p = $(which + '-panel'); if (p && p.scrollIntoView) p.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    }, 600);
  })();

  wireZipHint($('signup-form').zip, $('signup-zip-hint'));

  $('signup-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, msg = $('signup-message'), btn = f.querySelector('[type=submit]');
    var first = f.first_name.value.trim(), last = f.last_name.value.trim(), zip = f.zip.value.trim(), email = f.email.value.trim(), pw = f.password.value;
    var name = first;
    var hobbies = [].slice.call(f.querySelectorAll('input[name=hobbies]:checked')).map(function (x) { return x.value; });
    if (!first) { if (window.tfGoTo) window.tfGoTo(1); return; }
    if (!validZip(zip)) { if (window.tfGoTo) window.tfGoTo(3); return; }
    if (!/^\S+@\S+\.\S+$/.test(email)) { if (window.tfGoTo) window.tfGoTo(7); return; }
    if (pw.length < 8) { if (window.tfGoTo) window.tfGoTo(8); return; }
    if (f.rules && !f.rules.checked) return message(msg, 'Please agree to the house rules to join.', 'bad');
    btn.disabled = true; message(msg, '');
    lookupZip(zip).then(function (p) {
      if (!p) throw new Error('We don’t recognize ZIP code ' + zip + '. Check it and try again.');
      var data = { zip: zip, display_name: first, first_name: first, last_name: last, hobbies: hobbies,
        age_group: f.age_group.value || null, site: 'mlc' };
      return db.auth.signUp({
        email: email, password: pw,
        options: { data: data, emailRedirectTo: location.href.split('#')[0] }
      });
    }).then(function (r) {
      if (r.error) throw r.error;
      // An email that already has an account: Supabase sends nothing and returns a user with no identities.
      if (r.data && r.data.user && Array.isArray(r.data.user.identities) && r.data.user.identities.length === 0) {
        message(msg, 'This email already has an account (on My Local Circle or localconnect.site). Sign in with that password, or use “Forgot your password?” to set a new one.', 'bad');
        var si = document.querySelector('.auth-tab[data-show="signin"]'); if (si) setTimeout(function () { si.click(); var e2 = $('signin-form') && $('signin-form').email; if (e2) e2.value = email; }, 2200);
        return;
      }
      track('sign_up', { email: email, detail: name + ' · ZIP ' + zip }, r.data.session && r.data.session.access_token);
      try { localStorage.setItem('lc-invite-prompt', '1'); } catch (e) { /* private mode */ }
      if (!r.data.session) {
        message(msg, 'Almost there. We sent a link to ' + email + '. Open it to confirm your email, then sign in.', 'ok');
        $('signup-zip-hint').textContent = '';
      }
    }).catch(function (err) {
      track('sign_up_failed', { email: email, detail: (err && err.message) || 'unknown error' });
      message(msg, (err && err.message) || 'Something went wrong. Try again.', 'bad');
    }).finally(function () { btn.disabled = false; });
  });

  // ---------- Join form, one question at a time ----------
  (function () {
    var f = $('signup-form'); if (!f || !f.classList.contains('tf')) return;
    var steps = [].slice.call(f.querySelectorAll('.tf-step')), at = 0;
    var panel = $('signup-panel');
    function valid(i) {
      var st = steps[i], n = +st.dataset.step, h;
      function bad(t, input) { h = st.querySelector('.tf-err') || st.appendChild(Object.assign(document.createElement('p'), { className: 'tf-err' })); h.textContent = t; if (input) input.focus(); return false; }
      var old = st.querySelector('.tf-err'); if (old) old.remove();
      if (n === 1 && !f.first_name.value.trim()) return bad('Please add your first name.', f.first_name);
      if ((n === 1 || n === 3) && !validZip(f.zip.value.trim())) return bad('Enter your 5-digit ZIP code.', f.zip);
      if (n === 7 && !/^\S+@\S+\.\S+$/.test(f.email.value.trim())) return bad('Hmm… that email doesn’t look right.', f.email);
      if ((n === 7 || n === 8) && f.password.value.length < 8) return bad('Use at least 8 characters for your password.', f.password);
      return true;
    }
    function go(i, dir) {
      if (i < 0 || i >= steps.length) return;
      if (dir > 0 && !valid(at)) return;
      steps.forEach(function (st, k) {
        st.classList.toggle('is-on', k === i);
        st.classList.toggle('is-before', k < i);
        st.hidden = k !== i;
      });
      at = i;
      panel.classList.toggle('tf-started', i > 0);
      $('tf-bar').style.width = Math.round(i / (steps.length - 1) * 100) + '%';
      f.querySelector('.tf-up').disabled = i === 0;
      f.querySelector('.tf-down').disabled = i === steps.length - 1;
      var first = f.first_name.value.trim();
      [].forEach.call(f.querySelectorAll('.tf-first'), function (x) { x.textContent = first || 'neighbor'; });
      var focusEl = steps[i].querySelector('.tf-input, .tf-choice input');
      if (focusEl && window.matchMedia('(pointer: fine)').matches) setTimeout(function () { focusEl.focus({ preventScroll: true }); }, 60);
    }
    function next() { go(at + 1, 1); }
    f.addEventListener('click', function (e) {
      if (e.target.closest('.tf-ok')) { e.preventDefault(); next(); }
      if (e.target.closest('.tf-up')) go(at - 1, -1);
      if (e.target.closest('.tf-down')) next();
    });
    // Single choices move on by themselves, like Typeform.
    f.addEventListener('change', function (e) {
      var c = e.target.closest('.tf-choice'); if (!c) return;
      [].forEach.call(c.parentNode.querySelectorAll('.tf-choice'), function (x) { x.classList.toggle('is-picked', x.querySelector('input').checked); });
      if (e.target.type === 'radio') setTimeout(next, 350);
    });
    f.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A') {
        e.preventDefault();
        var boxes = [].slice.call(steps[at].querySelectorAll('.tf-input')), bi = boxes.indexOf(e.target);
        if (bi >= 0 && bi < boxes.length - 1) { boxes[bi + 1].focus(); return; }
        if (at === steps.length - 1) { if (f.requestSubmit) f.requestSubmit(); else f.querySelector('[type=submit]').click(); }
        else next();
        return;
      }
      // Letter keys pick choices (A, B, C…) when not typing in a box.
      if (/^[a-i]$/i.test(e.key) && !/INPUT|TEXTAREA/.test(e.target.tagName) || (/^[a-i]$/i.test(e.key) && e.target.type && /checkbox|radio/.test(e.target.type))) {
        var box = steps[at].querySelectorAll('.tf-choices .tf-choice');
        var k = e.key.toUpperCase().charCodeAt(0) - 65;
        if (box[k]) { e.preventDefault(); box[k].querySelector('input').click(); }
      }
    });
    // After a failed join, go back to the question that needs fixing.
    window.tfGoTo = function (n) { n = n === 3 ? 1 : n === 8 ? 7 : n; var i = steps.findIndex(function (st) { return +st.dataset.step === n; }); if (i >= 0) go(i, -1); };
    window.tfReset = function () { [].forEach.call(f.querySelectorAll('.tf-choice'), function (x) { x.classList.remove('is-picked'); }); go(0, -1); };
    go(0, -1);
  })();

  $('signin-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, msg = $('signin-message'), btn = f.querySelector('button');
    btn.disabled = true; message(msg, '');
    var tried = f.email.value.trim();
    db.auth.signInWithPassword({ email: tried, password: f.password.value })
      .then(function (r) {
        if (r.error) track('sign_in_failed', { email: tried, detail: r.error.message });
        else track('sign_in', { email: tried }, r.data.session && r.data.session.access_token);
        if (r.error) {
          var text = /confirm/i.test(r.error.message) ? 'Confirm your email first: open the link we sent you.' : 'That email and password don’t match. Try again.';
          message(msg, text, 'bad');
        }
      })
      .finally(function () { btn.disabled = false; });
  });

  // After signing out, start over on a freshly loaded page: drop the saved sign-in and every
  // cached town, news, events and guest-ZIP entry, then reload, so nothing from the old
  // session (or an earlier town) is left on screen. The signed-out page shows the member's own ZIP.
  function freshAfterSignOut(zip) {
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (/^sb-/.test(k) || /^rv-/.test(k) || k === 'lc-guest-zip' || k === 'lc-plan-guest' || k.indexOf('lc-chat:') === 0) localStorage.removeItem(k);
      });
      if (zip && /^\d{5}$/.test(zip)) localStorage.setItem('lc-guest-zip', zip);
    } catch (e) { /* storage off */ }
    try { sessionStorage.clear(); } catch (e) { /* storage off */ }
    location.replace('/');
  }
  $('signout').addEventListener('click', function () {
    var btn = this; btn.disabled = true;
    var zip = state.profile && state.profile.zip;
    // Sign out everywhere if the server answers; if it doesn't (network, expired
    // session, a slow lock), still sign out on this device so the button always works.
    function local() {
      return db.auth.signOut({ scope: 'local' }).catch(function () {});
    }
    var done = false;
    function finish() { if (done) return; done = true; clearTimeout(timer); freshAfterSignOut(zip); }
    var timer = setTimeout(function () { local().finally(finish); }, 4000);
    withToken(function (token) {
      track('sign_out', {}, token);
      db.auth.signOut().then(function (r) { return r && r.error ? local() : null; }, local).finally(finish);
    });
  });
  // Phones (Safari especially) can show a page from memory when you go Back; always reload it instead.
  window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });

  // ---------- Forgot / change password ----------
  $('forgot-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, msg = $('forgot-message'), btn = f.querySelector('button'), email = f.email.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return message(msg, 'Enter the email you joined with.', 'bad');
    btn.disabled = true;
    db.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/mypage' }).then(function (r) {
      track('password_reset_requested', { email: email, detail: r.error ? r.error.message : null });
      if (r.error) return message(msg, r.error.message, 'bad');
      message(msg, 'If ' + email + ' has an account, a reset link is on its way. Open it on this device.', 'ok');
    }).finally(function () { btn.disabled = false; });
  });

  function openPw(title) {
    $('pw-title').textContent = title;
    $('pw-form').reset(); message($('pw-message'), '');
    var d = $('pw-dialog');
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    d.querySelector('input').focus();
  }
  $('change-pw').addEventListener('click', function () { openPw('Change your password'); });

  // ---------- My details: about me, interests, what shows on my page, account ----------
  function mdTab(name) {
    [].forEach.call(document.querySelectorAll('.md-tab'), function (t) { var on = t.dataset.md === name; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', String(on)); });
    [].forEach.call(document.querySelectorAll('.md-pane'), function (p) { p.hidden = p.dataset.md !== name; });
    $('md-actions').hidden = name === 'account';
  }
  [].forEach.call(document.querySelectorAll('.md-tab'), function (t) { t.addEventListener('click', function () { mdTab(t.dataset.md); }); });
  function checkAll(f, name, list) { [].forEach.call(f.querySelectorAll('input[name=' + name + ']'), function (c) { c.checked = (list || []).indexOf(c.value) >= 0; }); }
  function checked(f, name) { return [].slice.call(f.querySelectorAll('input[name=' + name + ']:checked')).map(function (c) { return c.value; }); }
  $('my-details').addEventListener('click', function () {
    var p = state.profile || {}, f = $('md-form');
    f.first_name.value = p.first_name || p.display_name || '';
    f.last_name.value = p.last_name || '';
    f.bio.value = p.bio || ''; f.phone.value = p.phone || '';
    f.years_here.value = p.years_here || ''; f.pets.value = p.pets || '';
    checkAll(f, 'languages', p.languages); checkAll(f, 'hobbies', p.hobbies); checkAll(f, 'show', p.show_on_page);
    f.hobbies_other.value = p.hobbies_other || '';
    f.age_group.value = p.age_group || ''; f.job_field.value = p.job_field || '';
    f.new_email.value = ''; f.new_zip.value = '';
    $('md-email').textContent = (state.user && state.user.email) || '';
    $('md-zip').textContent = p.zip || '';
    $('md-hint').textContent = ''; $('md-hint').className = 'hint'; $('md-acc-hint').textContent = '';
    $('md-digest').disabled = true;
    db.rpc('my_digest').then(function (r) { $('md-digest').checked = !!r.data; $('md-digest').disabled = false; $('md-digest-lbl').textContent = r.data ? 'On' : 'Off'; });
    mdTab('about');
    var d = $('md-dialog'); if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    setTimeout(function () { f.first_name.focus(); }, 30);
  });
  $('md-close').addEventListener('click', function () { $('md-dialog').close(); });
  $('md-dialog').addEventListener('click', function (e) { if (e.target === $('md-dialog')) $('md-dialog').close(); });
  $('md-form').addEventListener('submit', function (e) { e.preventDefault(); saveDetails(); });
  function bioHint(t, kind) { var h = $('md-hint'); h.textContent = t; h.className = 'hint' + (kind ? ' ' + kind : ''); }
  // The bio is written on My Page; this button takes you there.
  $('md-bio-edit').addEventListener('click', function () {
    $('md-dialog').close();
    document.dispatchEvent(new CustomEvent('pb:open'));
  });
  function saveDetails(okText) {
    var f = $('md-form'), h = $('md-hint'), first = f.first_name.value.trim();
    if (!first) { mdTab('about'); f.first_name.focus(); h.textContent = 'Add your first name.'; h.className = 'hint bad'; return Promise.resolve(false); }
    var change = { first_name: first, last_name: f.last_name.value.trim() || null, display_name: first,
      phone: f.phone.value.trim() || null, years_here: f.years_here.value || null, pets: f.pets.value || null,
      languages: checked(f, 'languages'), hobbies: checked(f, 'hobbies'), hobbies_other: f.hobbies_other.value.trim() || null,
      age_group: f.age_group.value || null, job_field: f.job_field.value || null, show_on_page: checked(f, 'show') };
    var btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    return db.from('profiles').update(change).eq('id', state.user.id).then(function (r) {
      if (r.error) { h.textContent = 'Couldn’t save. Try again.'; h.className = 'hint bad'; return false; }
      Object.assign(state.profile, change);
      if ($('greeting')) $('greeting').textContent = 'Hi, ' + first;
      if (okText !== null) { h.textContent = okText || (change.show_on_page.length ? 'Saved. Your page shows what you turned on.' : 'Saved.'); h.className = 'hint ok'; }
      return true;
    }).finally(function () { btn.disabled = false; });
  }
  // Account
  function accHint(t, kind) { var h = $('md-acc-hint'); h.textContent = t; h.className = 'hint' + (kind ? ' ' + kind : ''); }
  $('md-email-go').addEventListener('click', function () {
    var f = $('md-form'), v = f.new_email.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(v)) return accHint('Enter the new email address.', 'bad');
    db.auth.updateUser({ email: v }).then(function (r) {
      if (r.error) return accHint(r.error.message || 'Couldn’t change your email.', 'bad');
      accHint('Check ' + v + ' (and your current inbox) for a link to confirm the change.', 'ok'); f.new_email.value = '';
    });
  });
  $('md-zip-go').addEventListener('click', function () {
    var f = $('md-form'), v = f.new_zip.value.trim();
    if (!validZip(v)) return accHint('Enter a 5-digit ZIP code.', 'bad');
    var zf = $('zip-form'); zf.zip.value = v;
    if (zf.requestSubmit) zf.requestSubmit(); else zf.dispatchEvent(new Event('submit', { cancelable: true }));
    accHint('Updating your neighborhood to ' + v + '…');
    var once = function () { document.removeEventListener('rv:area-changed', once); $('md-zip').textContent = (state.profile && state.profile.zip) || v; accHint('Your ZIP is now ' + ((state.profile && state.profile.zip) || v) + '.', 'ok'); f.new_zip.value = ''; };
    document.addEventListener('rv:area-changed', once);
  });
  $('md-digest').addEventListener('change', function (e) {
    var on = e.target.checked; e.target.disabled = true;
    db.rpc('set_digest', { p_on: on }).then(function (r) {
      if (r.error) { e.target.checked = !on; accHint('Couldn’t change the weekly email.', 'bad'); }
      $('md-digest-lbl').textContent = e.target.checked ? 'On' : 'Off';
    }).finally(function () { e.target.disabled = false; });
  });
  $('md-pw').addEventListener('click', function () { $('md-dialog').close(); openPw('Change your password'); });
  $('md-del').addEventListener('click', function () {
    var typed = window.prompt('This deletes your account, your page and your messages for good.\n\nType DELETE to confirm.');
    if (typed === null) return;
    if (typed.trim() !== 'DELETE') return accHint('Nothing was deleted. Type DELETE (in capitals) to confirm.', 'bad');
    accHint('Deleting your account…');
    db.rpc('delete_my_account', { p_confirm: 'DELETE' }).then(function (r) {
      if (r.error || r.data !== 'ok') return accHint('Couldn’t delete your account. Please try again or contact us.', 'bad');
      $('md-dialog').close();
      db.auth.signOut({ scope: 'local' }).finally(function () { location.reload(); });
    });
  });
  $('pw-cancel').addEventListener('click', function () { $('pw-dialog').close(); });
  $('pw-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, msg = $('pw-message'), btn = f.querySelector('button[type=submit]');
    if (f.password.value.length < 8) return message(msg, 'Use at least 8 characters.', 'bad');
    if (f.password.value !== f.confirm.value) return message(msg, 'The two passwords don\u2019t match.', 'bad');
    btn.disabled = true;
    db.auth.updateUser({ password: f.password.value }).then(function (r) {
      if (r.error) return message(msg, r.error.message, 'bad');
      withToken(function (token) { track('password_changed', {}, token); });
      message(msg, 'Saved. Use your new password next time you sign in.', 'ok');
      f.password.value = ''; f.confirm.value = '';
      setTimeout(function () { $('pw-dialog').close(); }, 1800);
    }).finally(function () { btn.disabled = false; });
  });

  // ---------- Signed-in home ----------
  function renderPlace() {
    var p = state.profile || {};
    $('greeting').textContent = p.display_name ? 'Hi, ' + p.display_name : 'Hi, neighbor';
    if ($('invite-btn')) $('invite-btn').hidden = !state.user;
    $('who').textContent = state.user ? state.user.email : '';
    if (!p.zip) {
      $('place').textContent = state.user ? 'Add your ZIP code to see what’s happening nearby.' : 'Enter your ZIP code to see what’s happening near you.';
      exploreButtons(null);
      setStreetZip('');
      return Promise.resolve();
    }
    setStreetZip(p.zip);
    return lookupZip(p.zip).then(function (place) {
      $('place').innerHTML = '';
      var strong = document.createElement('strong');
      strong.textContent = place ? titleCase(place.city) + ', ' + place.state : 'ZIP ' + p.zip;
      var zipSpan = document.createElement('span'); zipSpan.className = 'place-zip';
      zipSpan.textContent = place ? '(' + p.zip + ')' : '';
      $('place').append(state.user ? 'Your neighborhood: ' : 'Showing ', strong, ' ', zipSpan);
      state.townName = place ? titleCase(place.city) : '';
      exploreButtons(place);
      if (state.user) invitePrompt();
      renderAbout(place);
    });
  }

  // ---------- Invite a neighbor: header button, plus a welcome card once after joining ----------
  function inviteData() {
    var town = state.townName || '';
    return { title: 'Join me on LocalConnect', heading: 'Invite a neighbor',
      text: 'I joined LocalConnect, a free site for neighbors' + (town ? ' in ' + town : '') + ': garage sales, local events and trusted local pros. Join me:',
      url: 'https://localconnect.site/?join=1' };
  }
  $('invite-btn').addEventListener('click', function () { if (window.LCShare) LCShare.open(inviteData(), this); });
  function invitePrompt() {
    var on = false; try { on = localStorage.getItem('lc-invite-prompt') === '1'; } catch (e) { on = false; }
    if (!on || $('invite-card')) return;
    var c = document.createElement('div'); c.className = 'invite-card'; c.id = 'invite-card';
    c.innerHTML = '<p class="invite-ico" aria-hidden="true">🎉</p><div><h2></h2><p>LocalConnect gets better with every neighbor who joins. Invite a few people on your street: they get garage sales, local events and trusted pros near them.</p></div>' +
      '<div class="invite-acts"><button type="button" class="btn" id="invite-go">💌 Invite a neighbor</button><button type="button" class="btn btn-quiet" id="invite-later">Maybe later</button></div>';
    c.querySelector('h2').textContent = 'Welcome' + (state.profile && state.profile.display_name ? ', ' + state.profile.display_name : '') + '!';
    var main = document.querySelector('main') || document.body;
    main.insertBefore(c, main.firstChild);
    function done() { try { localStorage.removeItem('lc-invite-prompt'); } catch (e) { /* ignore */ } c.remove(); }
    $('invite-go').addEventListener('click', function () { if (window.LCShare) LCShare.open(inviteData(), this); done(); });
    $('invite-later').addEventListener('click', done);
  }

  // ---------- About your city (Wikipedia, Wikimedia Commons, Wikidata, OpenStreetMap) ----------
  var STATE_NAMES = {AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming',PR:'Puerto Rico',GU:'Guam',VI:'U.S. Virgin Islands',AS:'American Samoa',MP:'Northern Mariana Islands'};
  var aboutToken = 0;

  function getJSON(url) {
    return fetch(url, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function qs(params) {
    return Object.keys(params).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
  }
  function plainText(html) {
    var d = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html');
    return (d.body.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : null; }
  function link(href, text) {
    var a = document.createElement('a'); a.href = href; a.textContent = text; a.target = '_blank'; a.rel = 'noopener'; return a;
  }

  function wikiCity(city, st) {
    var stateName = STATE_NAMES[st];
    var titles = stateName ? [city + ', ' + stateName, city] : [city];
    function tryTitle(i) {
      if (i >= titles.length) return Promise.resolve(null);
      return getJSON('https://en.wikipedia.org/w/api.php?' + qs({
        action: 'query', format: 'json', formatversion: 2, origin: '*', redirects: 1, titles: titles[i],
        prop: 'extracts|pageimages|pageprops|info|images', explaintext: 1, exsectionformat: 'plain', exsentences: 14,
        piprop: 'name', pilicense: 'free', ppprop: 'wikibase_item|disambiguation', inprop: 'url', imlimit: 60
      })).then(function (r) {
        var pg = r && r.query && r.query.pages && r.query.pages[0];
        var ok = pg && !pg.missing && !(pg.pageprops && 'disambiguation' in pg.pageprops) && pg.extract
          // a bare city name must still be about a place in this state
          && (i === 0 || !stateName || pg.extract.indexOf(stateName) !== -1);
        return ok ? pg : tryTitle(i + 1);
      });
    }
    return tryTitle(0);
  }

  // Pick the nicest city photo from the article: wide views of the city itself
  // (aerial, skyline, downtown, landmarks) beat buildings, maps, seals and logos.
  var PHOTO_SKIP = /\.(svg|png|gif|tiff?)$|\b(map|maps|logo|flag|seal|icon|coat of arms|locator|location|usgs|diagram|chart|graph|signature|census|condemned|vacant|barracks|portrait|headshot)\b/i;
  var PHOTO_GOOD = /\b(skyline|aerial|from the air|overview|panorama|view|vista|downtown|main street|city hall|plaza|waterfront|harbou?r|beach|bay|hills?|sunset|blossoms?|park)\b/i;
  function photoScore(file, city, lead) {
    var name = file.replace(/^File:/, '').replace(/_/g, ' ');
    if (PHOTO_SKIP.test(name)) return -1;
    var n = name.toLowerCase(), score = 0;
    if (n.indexOf(city.toLowerCase()) !== -1) score += 2;
    if (PHOTO_GOOD.test(name)) score += 3;
    if (/street|avenue|square/i.test(name)) score += 1;
    if (lead && name === lead.replace(/_/g, ' ')) score += 1;
    return score;
  }
  function bestCityPhoto(pg, city) {
    var lead = pg.pageimage || '';
    var files = (pg.images || []).map(function (i) { return i.title; });
    if (lead && files.indexOf('File:' + lead.replace(/_/g, ' ')) === -1) files.push('File:' + lead.replace(/_/g, ' '));
    var ranked = files.map(function (f) { return { f: f, s: photoScore(f, city, lead) }; })
      .filter(function (x) { return x.s >= 0; })
      .sort(function (a, b) { return b.s - a.s; }).slice(0, 8);
    if (!ranked.length) return commonsPhoto(lead);
    return getJSON('https://commons.wikimedia.org/w/api.php?' + qs({
      action: 'query', format: 'json', formatversion: 2, origin: '*',
      titles: ranked.map(function (x) { return x.f; }).join('|'),
      prop: 'imageinfo', iiprop: 'url|extmetadata|size', iiurlwidth: 900
    })).then(function (r) {
      var pages = (r && r.query && r.query.pages) || [];
      var byTitle = {};
      pages.forEach(function (p) { byTitle[p.title] = p; });
      for (var i = 0; i < ranked.length; i++) {
        var p = byTitle[ranked[i].f.replace(/_/g, ' ')];
        var info = p && p.imageinfo && p.imageinfo[0];
        if (!info || !info.width || info.width < 800 || info.width < info.height * 1.2) continue; // wide, sharp photos only
        var photo = photoFromInfo(info);
        if (photo) return photo;
      }
      return commonsPhoto(lead);
    }).catch(function () { return commonsPhoto(lead); });
  }
  function photoFromInfo(info) {
    var m = info.extmetadata || {};
    var license = plainText(m.LicenseShortName && m.LicenseShortName.value);
    var free = /^(cc[ -]?by|cc0|public domain|pd\b|gfdl)/i.test(license) && !/\bnc\b|\bnd\b|non-?free|fair use/i.test(license);
    if (!free || !safeUrl(info.thumburl)) return null;
    return {
      src: info.thumburl, page: safeUrl(info.descriptionurl), license: license,
      licenseUrl: safeUrl(m.LicenseUrl && m.LicenseUrl.value),
      artist: plainText(m.Artist && m.Artist.value).slice(0, 80),
      alt: plainText(m.ImageDescription && m.ImageDescription.value).slice(0, 160)
    };
  }

  // Only freely licensed Commons files, with the photographer and license we must show.
  function commonsPhoto(fileName) {
    if (!fileName) return Promise.resolve(null);
    return getJSON('https://commons.wikimedia.org/w/api.php?' + qs({
      action: 'query', format: 'json', formatversion: 2, origin: '*', titles: 'File:' + fileName,
      prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: 900
    })).then(function (r) {
      var pg = r && r.query && r.query.pages && r.query.pages[0];
      var info = pg && pg.imageinfo && pg.imageinfo[0];
      if (!info) return null;
      var m = info.extmetadata || {};
      var license = plainText(m.LicenseShortName && m.LicenseShortName.value);
      var free = /^(cc[ -]?by|cc0|public domain|pd\b|gfdl)/i.test(license) && !/\bnc\b|\bnd\b|non-?free|fair use/i.test(license);
      if (!free || !safeUrl(info.thumburl)) return null;
      return {
        src: info.thumburl, page: safeUrl(info.descriptionurl), license: license,
        licenseUrl: safeUrl(m.LicenseUrl && m.LicenseUrl.value),
        artist: plainText(m.Artist && m.Artist.value).slice(0, 80),
        alt: plainText(m.ImageDescription && m.ImageDescription.value).slice(0, 160)
      };
    }).catch(function () { return null; });
  }

  function officialSite(qid) {
    if (!qid) return Promise.resolve(null);
    return getJSON('https://www.wikidata.org/w/api.php?' + qs({ action: 'wbgetclaims', format: 'json', origin: '*', entity: qid, property: 'P856' }))
      .then(function (r) {
        var c = r && r.claims && r.claims.P856 && r.claims.P856[0];
        return safeUrl(c && c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value);
      }).catch(function () { return null; });
  }

  function centroid(zcta) {
    if (!zcta) return Promise.resolve(null);
    return db.from('zcta_centroids').select('lat, lon').eq('zcta', zcta).maybeSingle()
      .then(function (r) { return r.data; }).catch(function () { return null; });
  }

  // Three buttons above the news, top stories and open houses: Top six things to do, Places to eat,
  // Quirky culture. Each opens its own guide (Google ratings through top-spots; Wikipedia for culture).
  var explorePlace = null;
  function exploreButtons(place) {
    var row = $('explore'); if (!row) return;
    explorePlace = place && window.LCGems ? place : null;
    row.hidden = !explorePlace;
    if (!explorePlace) return;
    var city = titleCase(place.city);
    row.querySelector('.explore-see .explore-sub').textContent = 'Best rated near ' + city;
    row.querySelector('.explore-eat .explore-sub').textContent = 'Top six tables near ' + city;
    row.querySelector('.explore-quirky .explore-sub').textContent = 'Hidden gems & history';
  }
  // The same guides, all in one, from a button in the About card.
  function aboutGuideButton(place, city) {
    var old = $('gems-btn'); if (old) old.remove();
    if (!window.LCGems || !place) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'gems-btn'; b.className = 'gems-btn';
    b.innerHTML = '<span class="gems-btn-ico" aria-hidden="true">✨</span><span class="gems-btn-txt"><strong></strong></span><span class="gems-btn-arrow" aria-hidden="true">→</span>';
    b.querySelector('strong').textContent = 'Top 6 & hidden gems';
    b.title = 'Things to do, places to eat and hidden gems near ' + city;
    b.addEventListener('click', function () { openGuide('all', place, b); });
    // A slim pill at the start of the links row, so the town's description keeps its room.
    var links = $('about-links');
    links.insertBefore(b, links.firstChild);
    fitExtract();
  }
  function openGuide(kind, place, b) {
    var city = titleCase(place.city);
    b.classList.add('is-busy');
    centroid(place.zcta).then(function (c) {
      b.classList.remove('is-busy');
      if (!c) return;
      var lat = +c.lat, lon = +c.lon;
      LCGems.open(kind, { city: city, state: place.state, lat: lat, lon: lon, key: place.zcta,
        top: function (k) {
          if (!state.user) return Promise.resolve({ ready: false, join: openJoin });
          return db.functions.invoke('top-spots', { body: { kind: k, city: city, state: place.state, lat: lat, lon: lon } })
            .then(function (r) { if (r.error) throw r.error; return r.data; });
        } });
    });
  }
  if ($('explore')) $('explore').addEventListener('click', function (e) {
    var b = e.target.closest('.explore-btn'); if (!b || b.dataset.view || !explorePlace) return;
    openGuide(b.dataset.kind, explorePlace, b);
  });

  // ---------- Plans & chat: the corner button (group plans with votes and chat; see plans.js) ----------
  (function () {
    var fab = $('lcp-fab'), dlg = $('lcp-dialog'), body = $('lcp-body');
    if (!fab || !dlg || !window.LCPlans) return;
    function stopView() { if (body._stop) { body._stop(); body._stop = null; } }
    function showList() {
      stopView();
      LCPlans.list(body, { db: db, onOpen: showPlan, onStart: showStart });
    }
    function showPlan(token) {
      stopView();
      LCPlans.view(body, { db: db, token: token, onBack: showList });
      body._stop = body._stop || null;
    }
    function showStart() {
      stopView();
      var place = explorePlace, city = place ? titleCase(place.city) : '';
      LCPlans.start(body, { db: db, city: city, onBack: showList, onCreated: showPlan,
        suggest: place ? function (kind) {
          return centroid(place.zcta).then(function (c) {
            if (!c) return [];
            return db.functions.invoke('top-spots', { body: { kind: /evening|dinner/.test(kind) ? 'eat' : 'see', city: city, state: place.state, lat: +c.lat, lon: +c.lon } })
              .then(function (r) { return (r.data && r.data.places) || []; });
          });
        } : null });
    }
    fab.addEventListener('click', function () {
      showList();
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    });
    $('lcp-close').addEventListener('click', function () { dlg.close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', stopView);
    document.addEventListener('rv:signed-out', function () { fab.hidden = true; if ($('top-plans')) $('top-plans').hidden = true; if (dlg.open) dlg.close(); });
    // The same panel from the header button (phones and tablets).
    if ($('plans-open')) $('plans-open').addEventListener('click', function () { fab.click(); });
  })();

  // The city text fills the card: it wraps beside and under the photo, and is
  // cut at the last whole word that fits above the links row.
  var aboutFull = '';
  function fitExtract() {
    var el = $('about-extract'), body = $('about-body');
    if (!el || !body || !aboutFull) return;
    // Fits when the text ends above the bottom of the space (the photo may be taller).
    var fits = function () { return el.getBoundingClientRect().bottom <= body.getBoundingClientRect().bottom + 1; };
    el.textContent = aboutFull;
    // The description scrolls inside its space, so the whole text stays readable.
    return;
    var words = aboutFull.split(' '), lo = 0, hi = words.length;
    while (lo < hi) {
      var mid = Math.ceil((lo + hi) / 2);
      el.textContent = words.slice(0, mid).join(' ') + '\u2026';
      if (fits()) lo = mid; else hi = mid - 1;
    }
    el.textContent = words.slice(0, lo).join(' ').replace(/[,;:]$/, '') + '\u2026';
  }
  if (window.ResizeObserver) {
    new ResizeObserver(function () { fitExtract(); }).observe(document.querySelector('.about-card'));
  }
  window.addEventListener('resize', fitExtract);

  // Panel subtitles ("From Novato, San Rafael and ...") are cut to one line;
  // hovering or focusing shows the full list in a small popup.
  function fullNote(el) {
    el.dataset.full = el.textContent;
    el.removeAttribute('title');
    el.tabIndex = 0;
    el.setAttribute('aria-label', el.textContent);
  }

  function renderAbout(place) {
    var token = ++aboutToken;
    var card = document.querySelector('.about-card');
    if (!place) { $('about').hidden = true; return; }
    var city = titleCase(place.city);
    $('about-title').textContent = 'About ' + city;
    $('about-tile-title').textContent = 'About ' + city;
    $('about-tile').dataset.city = city;
    // Town facts button: the town shown (member's ZIP, or the ZIP a visitor is previewing)
    if ($('map-btn')) {
      $('map-btn').href = '/map?zip=' + encodeURIComponent(place.zip) + '&view=map&facts=1';
      $('map-btn-h').textContent = 'Facts about ' + city;
      $('map-btn').setAttribute('aria-label', 'Facts about ' + city + ': homes, commute, risks and more');
      $('map-btn-more-h').textContent = 'Background facts for ' + city;
    }
    $('about-tile-img').hidden = true; $('about-tile').classList.remove('has-photo');

    centroid(place.zcta).then(function (c) {
      if (token !== aboutToken) return;
      $('about').hidden = false;
      if (!c) { $('alert-main').textContent = 'Unavailable'; return; }
      renderToday(Number(c.lat), Number(c.lon), token);
    });

    wikiCity(city, place.state).then(function (pg) {
      if (token !== aboutToken) return;
      if (!pg) {
        aboutFull = ''; $('about-extract').textContent = '';
        $('about-links').innerHTML = '';
        $('about-text-credit').hidden = true;
        $('about-photo').hidden = true; card.classList.add('no-photo');
        return;
      }
      $('about').hidden = false;
      // The intro plus the start of the article (history, geography...), with
      // section headings dropped, so short intros still fill the card.
      var text = pg.extract.split(/\n+/).filter(function (line) {
        line = line.trim();
        return line && /[.!?]["')\]]?$/.test(line);
      }).join(' ');
      aboutFull = text.replace(/\s*\([^()]*\)/, '').replace(/\s+/g, ' ').trim();
      fitExtract();
      var wikiUrl = safeUrl(pg.fullurl) || 'https://en.wikipedia.org/wiki/' + encodeURIComponent(pg.title.replace(/ /g, '_'));
      $('about-wiki-credit').href = wikiUrl;
      $('about-text-credit').hidden = false;
      var links = $('about-links'); links.innerHTML = '';
      aboutGuideButton(place, city);
      links.appendChild(link(wikiUrl, 'More on Wikipedia'));
      return Promise.all([bestCityPhoto(pg, city), officialSite(pg.pageprops && pg.pageprops.wikibase_item)]).then(function (res) {
        if (token !== aboutToken) return;
        var photo = res[0], site = res[1];
        if (site) {
          var cityLink = link(site, 'City website');
          cityLink.title = site.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/.*$/, '');
          links.appendChild(cityLink);
        }
        renderCounty(pg.pageprops && pg.pageprops.wikibase_item, token);
        if (!photo) { $('about-photo').hidden = true; card.classList.add('no-photo'); fitExtract(); return; }
        var img = $('about-img');
        img.src = photo.src; img.alt = photo.alt || 'Photo of ' + city;
        var timg = $('about-tile-img');
        timg.src = photo.src; timg.alt = img.alt; timg.hidden = false; $('about-tile').classList.add('has-photo');
        var cap = $('about-credit'); cap.innerHTML = '';
        cap.append('Photo: ');
        cap.appendChild(photo.page ? link(photo.page, photo.artist || 'Wikimedia Commons') : document.createTextNode(photo.artist || 'Wikimedia Commons'));
        cap.append(', ');
        cap.appendChild(photo.licenseUrl ? link(photo.licenseUrl, photo.license) : document.createTextNode(photo.license));
        $('about-photo').hidden = false; card.classList.remove('no-photo');
        img.onload = fitExtract; fitExtract();
      });
    }).catch(function () { /* the card just shows what loaded */ });
  }

  // Obituaries and death notices are left out (the server filters them too).
  var OBITUARY = /obituar|\bobits?\b|in memoriam|passed away|death notice|funeral (home|service)|celebration of life|died peacefully|\blegacy\.com\b/i;
  // Same story from different outlets ("Magnitude 3.4 quake rattles Santa Rosa" / "Earthquake shakes
  // Sonoma County"): titles are compared by their meaningful words, with common synonyms folded
  // together, and breaking-news events (an earthquake, a fire...) a day or so apart count as one.
  var STORY_STOP = ('a an and are as at be been but by for from has have in into is it its of on or that the this to was were will with after '
    + 'about amid over new news says said say report reports update updates live video photos watch here what how why who when where '
    + 'today tonight morning afternoon evening week weekend near area local county city ca california bay north south east west '
    + 'man woman people person police officials authorities more than up out off just could would may might '
    + 'girl girls boy boys basketball football soccer volleyball baseball softball hockey varsity game games match preview score scores prediction predictions highlights student athlete spotlight high school '
    + 'jan feb mar apr may jun jul aug sep sept oct nov dec january february march april june july august september october november december').split(' ');
  var STORY_SYN = { quake: 'earthquake', quakes: 'earthquake', earthquakes: 'earthquake', temblor: 'earthquake', tremor: 'earthquake', aftershock: 'earthquake',
    magnitude: 'earthquake', shakes: 'shake', shaking: 'shake', shook: 'shake', rattles: 'shake', rattled: 'shake', jolts: 'shake', jolted: 'shake', felt: 'shake',
    wildfire: 'fire', blaze: 'fire', fires: 'fire', burns: 'fire', flames: 'fire', brush: 'fire', vegetation: 'fire',
    collision: 'crash', crashes: 'crash', wreck: 'crash', crashed: 'crash', killed: 'dead', dies: 'dead', died: 'dead', death: 'dead', fatal: 'dead',
    outages: 'outage', shutoff: 'outage', shutoffs: 'outage', psps: 'outage', blackout: 'outage', evacuations: 'evacuation', evacuate: 'evacuation',
    evacuated: 'evacuation', shot: 'shooting', gunfire: 'shooting', storms: 'storm', rain: 'storm', flooding: 'flood', floods: 'flood' };
  var STORY_EVENTS = { earthquake: 24, fire: 36, shooting: 36, crash: 24, outage: 36, evacuation: 36, flood: 36, storm: 24, stabbing: 36, homicide: 48 };
  function storyWords(a) {
    var t = String(a.title || '');
    if (a.source && t.slice(-(a.source.length + 3)) === ' - ' + a.source) t = t.slice(0, -(a.source.length + 3));
    var out = {};
    t.toLowerCase().replace(/[‘’']s\b/g, '').split(/[^a-z0-9]+/).forEach(function (w) {
      if (!w || /^\d/.test(w) || w.length < 3 || STORY_STOP.indexOf(w) >= 0) return;
      w = STORY_SYN[w] || w;
      if (w.length > 4 && /[^s]s$/.test(w)) w = w.slice(0, -1);
      if (STORY_STOP.indexOf(w) < 0) out[w] = 1;
    });
    return Object.keys(out);
  }
  // Numbers and short codes in a title ("Measure AA", "Nov 19", "Game 2") tell look-alike stories apart.
  function storyKeys(a) {
    var out = {};
    (String(a.title || '').match(/\b(?:\d+(?:\.\d+)?|[A-Z]{1,2})\b/g) || []).forEach(function (k) { if (!/^(?:20\d\d|A|I|CA|US)$/.test(k)) out[k.toLowerCase()] = 1; });
    return Object.keys(out);
  }
  function sameStory(a, b) {
    var A = a._w || (a._w = storyWords(a)), B = b._w || (b._w = storyWords(b));
    if (!A.length || !B.length) return false;
    var shared = A.filter(function (w) { return B.indexOf(w) >= 0; });
    var n = shared.length, small = Math.min(A.length, B.length), union = A.length + B.length - n;
    var hours = Math.abs(Date.parse(a.published || '') - Date.parse(b.published || '')) / 3600e3;
    // Reports of the same earthquake within a day are one story whatever the magnitude reported
    if (shared.indexOf('earthquake') >= 0 && hours <= 24 && !/\b(mls|fc|soccer|playoffs?|match|dynamo)\b/i.test(a.title + ' ' + b.title)) return true;
    var KA = a._k || (a._k = storyKeys(a)), KB = b._k || (b._k = storyKeys(b));
    if (KA.length && KB.length && KA.some(function (k) { return KB.indexOf(k) < 0; }) && KB.some(function (k) { return KA.indexOf(k) < 0; })) return false;
    if (n >= 3 && n / small >= 0.7) return true;
    if (n >= 2 && n / union >= 0.6) return true;
    // Breaking news (a fire, a crash, flooding...) told with different words, a day or so apart
    for (var i = 0; i < shared.length; i++) {
      var win = STORY_EVENTS[shared[i]];
      if (win && hours <= win && n >= 3 && n / small >= 0.5) return true;
    }
    return false;
  }
  // Automatic earthquake reports (e.g. "Minor mag. 1.3 earthquake - 25 mi north of Santa Rosa") are
  // posted for every tiny tremor; keep only ones of magnitude 3 and up, which people actually feel.
  function smallQuake(a) {
    var m = /\bmag(?:nitude)?\.?\s*(\d+(?:\.\d+)?)\s*(?:earthquake|quake)/i.exec(a.title || '') || /\b(\d(?:\.\d)?)\s*(?:magnitude\s*)?(?:earthquake|quake)\b/i.exec(a.title || '');
    return !!m && parseFloat(m[1]) < 3;
  }
  // Keep the first (newest) copy of each story; the others are listed under it as "Also from".
  function dedupeStories(articles) {
    var kept = [];
    articles.forEach(function (a) {
      for (var i = 0; i < kept.length; i++) {
        if (kept[i].link === a.link || sameStory(kept[i], a)) {
          var k = kept[i]; k.also = k.also || [];
          if (a.source && a.source !== k.source && !k.also.some(function (x) { return x.source === a.source; })) k.also.push({ source: a.source, link: a.link });
          if (!k.image && a.image) k.image = a.image;
          if (!k.summary && a.summary) k.summary = a.summary;
          return;
        }
      }
      kept.push(Object.assign({}, a, { also: (a.also || []).slice() }));
    });
    kept.forEach(function (k) { delete k._w; delete k._k; });
    return kept;
  }
  function renderStories(articles) {
    var list = $('stories');
    list.innerHTML = '';
    articles = articles.filter(function (a) {
      return !OBITUARY.test([a.title, a.summary || '', a.source || '', a.link].join(' '));
    });
    articles = articles.filter(function (a) { return !smallQuake(a); });
    articles = dedupeStories(articles);
    articles.forEach(function (a) {
      var li = document.createElement('li');
      li.className = 'story' + (a.image ? '' : ' no-image');
      var text = document.createElement('div');
      var h3 = document.createElement('h3');
      var link = document.createElement('a');
      link.href = a.link; link.target = '_blank'; link.rel = 'noopener noreferrer';
      link.textContent = a.title;
      h3.appendChild(link);
      var from = document.createElement('p');
      from.className = 'from';
      var when = timeAgo(a.published);
      from.textContent = [a.source, when].filter(Boolean).join(', ');
      text.append(h3, from);
      if (a.also && a.also.length) {
        var also = document.createElement('p'); also.className = 'also';
        also.appendChild(document.createTextNode('Also from '));
        a.also.slice(0, 4).forEach(function (x, i) {
          if (i) also.appendChild(document.createTextNode(', '));
          var l = document.createElement('a'); l.href = x.link; l.target = '_blank'; l.rel = 'noopener noreferrer'; l.textContent = x.source;
          also.appendChild(l);
        });
        if (a.also.length > 4) also.appendChild(document.createTextNode(' +' + (a.also.length - 4)));
        text.appendChild(also);
      }
      if (a.summary) {
        var s = document.createElement('p'); s.className = 'summary'; s.textContent = a.summary; text.appendChild(s);
      }
      li.appendChild(text);
      if (a.image && /^https:\/\//.test(a.image)) {
        var img = document.createElement('img');
        img.src = a.image; img.alt = ''; img.loading = 'lazy';
        img.addEventListener('error', function () { img.remove(); li.classList.add('no-image'); });
        li.appendChild(img);
      }
      list.appendChild(li);
    });
  }

  function emptyState(lines) {
    var box = $('news-empty');
    box.innerHTML = '';
    lines.forEach(function (t) { var p = document.createElement('p'); p.textContent = t; box.appendChild(p); });
    box.hidden = false;
  }

  // Last headlines for this ZIP + nearby cities: shown at once, then replaced
  // with fresh ones when they arrive (browser storage can be missing: ignore errors).
  function newsCacheKey() {
    var p = state.profile || {};
    return 'rv-news:' + p.zip + '|' + (p.nearby_places || []).join(';');
  }
  function showNews(places, articles) {
    state.places = places;
    $('news-note').textContent = places.length > 1 ? 'From ' + listJoin(places) + '.' : 'Headlines from local and regional news.';
    fullNote($('news-note'));
    $('news-loading').hidden = true; $('news-empty').hidden = true;
    renderStories(articles);
  }
  var newsToken = 0;
  function loadNews() {
    var token = ++newsToken;
    $('stories').innerHTML = ''; $('news-empty').hidden = true; $('news-loading').hidden = false;
    if (!state.profile || !state.profile.zip) {
      $('news-loading').hidden = true;
      emptyState(['Add your ZIP code above and we\u2019ll show news from your neighborhood.']);
      return;
    }
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem(newsCacheKey()) || 'null'); } catch (e) { cached = null; }
    var shownCached = !!(cached && cached.articles && cached.articles.length);
    if (shownCached) showNews(cached.places || [], cached.articles);
    db.functions.invoke('local-news' + guestQuery(), { method: 'GET' }).then(function (r) {
      if (token !== newsToken) return;
      $('news-loading').hidden = true;
      if (r.error) {
        if (!shownCached) emptyState(['We couldn\u2019t load local news right now.', 'Try again in a few minutes.']);
        return;
      }
      var articles = (r.data && r.data.articles) || [];
      var places = (r.data && r.data.places) || [];
      if (!articles.length) {
        if (shownCached) return;
        showNews(places, []);
        emptyState(['No local headlines yet for your area.', 'Smaller towns get fewer stories. Check back later today.']);
        return;
      }
      showNews(places, articles);
      try {
        Object.keys(localStorage).forEach(function (k) { if (k.indexOf('rv-news:') === 0) localStorage.removeItem(k); });
        localStorage.setItem(newsCacheKey(), JSON.stringify({ at: Date.now(), places: places, articles: articles }));
      } catch (e) { /* storage full or blocked */ }
    });
  }

  // ---------- Upcoming events (left column) ----------
  var MONTH_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  function eventsEmpty(lines) {
    var box = $('events-empty'); box.innerHTML = '';
    lines.forEach(function (t) { var p = document.createElement('p'); p.textContent = t; box.appendChild(p); });
    box.hidden = false;
  }

  // Each town gets the same colour everywhere (markets, events)
  var TOWN_COLORS = ['#1F8A84', '#C2410C', '#6D28D9', '#1D4ED8', '#B45309', '#BE185D', '#15803D', '#0E7490'];
  function townTag(name, extra) {
    var key = String(name || '').split(',')[0].trim().toLowerCase(), h = 0;
    for (var i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    var t = document.createElement('span'); t.className = 'town-tag';
    t.style.setProperty('--town', TOWN_COLORS[h % TOWN_COLORS.length]);
    t.textContent = String(name || '').split(',')[0].trim() + (extra ? ' \u00b7 ' + extra : '');
    return t;
  }

  function renderEvents(events) {
    var list = $('events'); list.innerHTML = '';
    events.forEach(function (ev) {
      var li = document.createElement('li'); li.className = 'event';
      var date = document.createElement('div'); date.className = 'event-date';
      var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(ev.start || '');
      if (m) {
        var mon = document.createElement('span'); mon.className = 'mon'; mon.textContent = MONTH_ABBR[Number(m[2]) - 1];
        var day = document.createElement('span'); day.className = 'day'; day.textContent = String(Number(m[3]));
        date.append(mon, day);
      } else {
        date.classList.add('tba'); date.textContent = 'Soon';
      }
      var body = document.createElement('div');
      var h3 = document.createElement('h3');
      // The event's own page when there is one, otherwise a Google search for it (Google shows its details card).
      var href = ev.link || 'https://www.google.com/search?q=' + encodeURIComponent([ev.title, ev.venue, ev.place].filter(Boolean).join(' '));
      var a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = ev.title;
      a.className = 'event-link';
      h3.appendChild(a);
      body.appendChild(h3);
      var meta = document.createElement('p'); meta.className = 'event-meta';
      if (ev.place) meta.appendChild(townTag(ev.place));
      var bits = [ev.when, ev.venue].filter(Boolean).join(' \u00b7 ');
      if (bits) { var w = document.createElement('span'); w.className = 'event-bits'; w.textContent = bits; meta.appendChild(w); }
      if (meta.childNodes.length) body.appendChild(meta);
      if (m) li.style.setProperty('--ev', ['#1F8A84', '#C2410C', '#6D28D9', '#1D4ED8', '#B45309', '#BE185D', '#15803D'][new Date(ev.start + 'T12:00:00').getDay()]);
      li.append(date, body);
      list.appendChild(li);
    });
  }


  // ---------- County basics (Wikidata) ----------
  function wdEntities(ids, props) {
    return getJSON('https://www.wikidata.org/w/api.php?' + qs({ action: 'wbgetentities', format: 'json', origin: '*', ids: ids.join('|'), props: props, languages: 'en' }))
      .then(function (r) { return (r && r.entities) || {}; });
  }
  function claimIds(ent, prop) {
    return ((ent && ent.claims && ent.claims[prop]) || []).map(function (c) {
      return c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value && c.mainsnak.datavalue.value.id;
    }).filter(Boolean);
  }
  function claimString(ent, prop) {
    var c = ((ent && ent.claims && ent.claims[prop]) || [])[0];
    return c && c.mainsnak && c.mainsnak.datavalue ? c.mainsnak.datavalue.value : null;
  }
  function renderCounty(cityQid, token) {
    var box = $('about-county'); box.hidden = true; box.innerHTML = '';
    if (!cityQid) return;
    wdEntities([cityQid], 'claims').then(function (ents) {
      var parents = claimIds(ents[cityQid], 'P131').slice(0, 5);
      return parents.length ? wdEntities(parents, 'labels|claims') : {};
    }).then(function (ents) {
      if (token !== aboutToken) return;
      var county = Object.keys(ents).map(function (k) { return ents[k]; }).filter(function (e) {
        var l = e.labels && e.labels.en && e.labels.en.value || '';
        return /\b(County|Parish|Borough)$/.test(l);
      })[0];
      if (!county) return;
      var name = county.labels.en.value;
      var site = safeUrl(claimString(county, 'P856'));
      var seatId = claimIds(county, 'P36')[0];
      return (seatId ? wdEntities([seatId], 'labels') : Promise.resolve({})).then(function (se) {
        if (token !== aboutToken) return;
        var seat = seatId && se[seatId] && se[seatId].labels && se[seatId].labels.en ? se[seatId].labels.en.value : null;
        // Joins the links row: "Marin County (seat: San Rafael)" and its website.
        var links = $('about-links');
        var c = document.createElement('span'); c.className = 'about-county-name';
        c.textContent = name + (seat ? ' (seat: ' + seat + ')' : '');
        links.appendChild(c);
        if (site) links.appendChild(link(site, 'County website'));
      });
    }).catch(function () {});
  }

  // ---------- Today: weather + alerts (NWS) in the top bar; the open-house map button in the town card ----------
  function aqiCategory(v) {
    if (v <= 50) return ['Good', '#23A866'];
    if (v <= 100) return ['Moderate', '#E8B90C'];
    if (v <= 150) return ['Unhealthy for sensitive groups', '#F0802A'];
    if (v <= 200) return ['Unhealthy', '#D93A3A'];
    if (v <= 300) return ['Very unhealthy', '#8F3F97'];
    return ['Hazardous', '#7E0023'];
  }
  function ago(ms) {
    var h = Math.round((Date.now() - ms) / 3600e3);
    if (h < 1) return 'less than an hour ago';
    if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
    var d = Math.round(h / 24); return d + (d === 1 ? ' day ago' : ' days ago');
  }
  function untilText(iso) {
    var t = Date.parse(iso || ''); if (isNaN(t)) return '';
    return ' until ' + new Date(t).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  }
  function renderToday(lat, lon, token) {
    var pt = lat.toFixed(4) + ',' + lon.toFixed(4);
    $('today').hidden = false;
    $('wx-tile').href = 'https://forecast.weather.gov/MapClick.php?lat=' + lat.toFixed(4) + '&lon=' + lon.toFixed(4);
    ['wx-main', 'alert-main'].forEach(function (id) { $(id).textContent = '…'; });
    ['wx-sub', 'alert-sub'].forEach(function (id) { $(id).textContent = ''; });


    getJSON('https://api.weather.gov/points/' + pt).then(function (p) {
      return getJSON(p.properties.forecast);
    }).then(function (f) {
      if (token !== aboutToken) return;
      var ps = (f.properties && f.properties.periods) || [];
      if (!ps.length) throw new Error('no periods');
      $('wx-main').textContent = ps[0].temperature + '°' + (ps[0].temperatureUnit === 'C' ? 'C' : '') + ' ' + ps[0].shortForecast;
      $('wx-sub').textContent = ps[0].name + (ps[1] ? ' · ' + ps[1].name + ' ' + ps[1].temperature + '°' : '');
    }).catch(function () { if (token === aboutToken) $('wx-main').textContent = 'Forecast unavailable'; });

    var at = $('alert-tile'); at.href = $('wx-tile').href; at.className = 'cond alert-cond';
    getJSON('https://api.weather.gov/alerts/active?point=' + pt).then(function (r) {
      if (token !== aboutToken) return;
      var seen = {};
      var feats = (r.features || []).map(function (ft) { return ft.properties || {}; }).filter(function (pr) {
        var k = pr.event || ''; if (!k || seen[k]) return false; seen[k] = true; return true;
      });
      if (!feats.length) {
        at.classList.add('is-clear');
        $('alert-main').textContent = 'No active alerts';
        $('alert-sub').textContent = 'National Weather Service';
        at.title = 'Weather alerts from the National Weather Service';
        return;
      }
      // Most serious first: warnings, then watches, then advisories and statements.
      function level(ev) { return /warning/i.test(ev) ? 'warning' : /watch/i.test(ev) ? 'watch' : 'advisory'; }
      var rank = { warning: 0, watch: 1, advisory: 2 };
      feats.sort(function (x, y) { return rank[level(x.event)] - rank[level(y.event)]; });
      at.classList.add('is-' + level(feats[0].event));
      $('alert-main').textContent = feats[0].event;
      var until = untilText(feats[0].ends || feats[0].expires).replace(/^ until /, 'Until ');
      $('alert-sub').textContent = [until, feats.length > 1 ? '+' + (feats.length - 1) + ' more' : ''].filter(Boolean).join(' · ');
      at.title = feats.map(function (pr) { return pr.event + untilText(pr.ends || pr.expires); }).join('\n');
    }).catch(function () { if (token === aboutToken) $('alert-main').textContent = 'Unavailable'; });


  }

  // ---------- Home values (Zillow Research ZHVI, refreshed monthly into data/home-values/) ----------
  var hvCache = {};
  function homeValues(st) {
    if (!hvCache[st]) {
      hvCache[st] = fetch('data/home-values/' + encodeURIComponent(st) + '.json', { cache: 'no-cache' })
        .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    }
    return hvCache[st];
  }
  function money(v) {
    return v >= 1e6 ? '$' + (v / 1e6).toFixed(v >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M' : '$' + Math.round(v / 1e3) + 'K';
  }
  function hvBadge(pair) {
    var span = document.createElement('span'); span.className = 'hv';
    var val = document.createElement('span'); val.className = 'hv-val'; val.textContent = money(pair[0]);
    span.appendChild(val);
    if (typeof pair[1] === 'number') {
      var chg = document.createElement('span');
      chg.className = 'hv-chg ' + (pair[1] >= 0 ? 'up' : 'down');
      chg.textContent = (pair[1] >= 0 ? '▲' : '▼') + Math.abs(pair[1]).toFixed(1) + '%';
      chg.title = 'Change over the last 12 months';
      span.appendChild(chg);
    }
    span.title = 'Typical home value (Zillow Home Value Index)';
    return span;
  }

  // ---------- Open houses: links to each site's own open-house search ----------
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

  function zipForCity(city, st) {
    return db.from('zip_zcta').select('zip').ilike('city', city).eq('state', st).eq('zip_type', 'ZIP Code Area')
      .order('zip').limit(1).then(function (r) { return r.data && r.data[0] ? r.data[0].zip : null; })
      .catch(function () { return null; });
  }


  // City names under a box's title: each one jumps to that city's row of links in the box.
  function cityJump(note, cities, list, fallback) {
    note.innerHTML = '';
    note.removeAttribute('data-full'); note.removeAttribute('tabindex'); note.removeAttribute('aria-label');
    note.classList.toggle('city-jump', cities.length > 0);
    if (!cities.length) { note.textContent = fallback; return; }
    note.appendChild(document.createTextNode('From '));
    cities.forEach(function (c, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'city-chip'; b.textContent = c.city;
      b.setAttribute('aria-label', 'Go to ' + c.city + ' links');
      b.addEventListener('click', function () {
        var row = list.querySelectorAll('.oh-row:not(.oh-all)')[i]; if (!row) return;
        var body = list.closest('.panel-body') || list.parentNode;
        body.scrollTo({ top: row.offsetTop - list.offsetTop, behavior: 'smooth' });
        [].forEach.call(list.children, function (x) { x.classList.remove('is-flash'); });
        void row.offsetWidth; row.classList.add('is-flash');
        var first = row.querySelector('a'); if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 350);
      });
      note.appendChild(b);
    });
  }

  // ---------- Wellness ----------
  // Daily AI-written digest of the health headlines (edge function wellness-digest)
  var wellnessAsked = false;
  function loadWellness(retry) {
    if (wellnessAsked && !retry) return;
    wellnessAsked = true;
    // The digest is written from the saved health headlines, so refresh those first (not shown here).
    var headlines = retry ? Promise.resolve() : db.functions.invoke('health-news', { method: 'GET' }).catch(function () {});
    headlines.then(function () { return db.functions.invoke('wellness-digest', { method: 'GET' }); }).then(function (r) {
      var d = r.data || {};
      if (d.digest) drawWellness(d.digest, d.day);
      else if (d.writing) $('wd-wait').textContent = 'Writing today\u2019s digest\u2026';
      else $('wd-wait').textContent = 'Today\u2019s digest isn\u2019t ready yet. Check back later.';
      if (d.writing && !retry) setTimeout(function () { loadWellness(true); }, 20000);
    }).catch(function () { $('wd-wait').textContent = 'Couldn\u2019t load today\u2019s digest. Try again later.'; });
  }
  // "Find a doctor" card at the start of the wellness box. Looks like the Find a doctor panel;
  // Search opens the results on /doctors.html in a new tab.
  var findFilters = null;
  function findDoctorForm() {
    var c = document.createElement('section'); c.className = 'wd-sec wd-find wd-find-full';
    c.innerHTML =
      '<header class="wdf-head"><h2><span class="panel-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v6a4 4 0 0 0 8 0V3"/><path d="M10 13v2a5 5 0 0 0 10 0v-2"/><circle cx="20" cy="11" r="2"/></svg></span>Find a doctor</h2>' +
      '<p class="note">Doctors near you, with their medical groups, hospitals and insurance networks.</p></header>' +
      '<form class="doc-search wdf-form" role="search">' +
        '<div class="doc-qwrap"><select name="field" aria-label="Search by"><option value="any">Any</option><option value="name">Name</option><option value="specialty">Specialty</option><option value="group">Medical group</option></select>' +
        '<input type="search" name="q" placeholder="Name, specialty or group" aria-label="Search doctors" autocomplete="off"></div>' +
        '<select name="spec" aria-label="Specialty"><option value="">All specialties</option></select>' +
        '<select name="hosp" aria-label="Hospital"><option value="">Any hospital</option></select>' +
        '<select name="miles" aria-label="Distance"><option value="5">Within 5 mi</option><option value="10" selected>Within 10 mi</option><option value="25">Within 25 mi</option><option value="50">Within 50 mi</option></select>' +
        '<label class="doc-check"><input type="checkbox" name="medicare"> Takes Medicare rate</label>' +
        '<button class="btn btn-small" type="submit">Search</button>' +
      '</form>';
    var f = c.querySelector('form');
    var HINT = { any: 'Name, specialty or group', name: 'e.g. Agarwal', specialty: 'e.g. Cardiology', group: 'e.g. Sutter or Kaiser' };
    f.field.addEventListener('change', function () { f.q.placeholder = HINT[f.field.value] || HINT.any; });
    function fill(data) {
      (data.specialties || []).forEach(function (x) { f.spec.add(new Option(x.name + ' (' + x.count + ')', x.name)); });
      (data.facilities || []).forEach(function (x) { f.hosp.add(new Option(x.name + (x.city ? ' · ' + x.city : ''), x.ccn)); });
    }
    if (findFilters) fill(findFilters);
    else if (state.user) db.rpc('doctor_filters', { p_zip: (state.profile && state.profile.zip) || null, p_miles: 10 }).then(function (r) { if (r.data) { findFilters = r.data; fill(r.data); } });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var p = new URLSearchParams();
      if (f.q.value.trim()) { p.set('q', f.q.value.trim()); p.set('field', f.field.value); }
      if (f.spec.value) p.set('spec', f.spec.value);
      if (f.hosp.value) { p.set('hosp', f.hosp.value); p.set('hname', f.hosp.options[f.hosp.selectedIndex].text); }
      if (f.miles.value !== '10') p.set('miles', f.miles.value);
      if (f.medicare.checked) p.set('medicare', '1');
      var q = p.toString();
      window.open('/doctors.html' + (q ? '?' + q : ''), '_blank', 'noopener');
      closeFx();
    });
    return c;
  }
  // The wellness column shows a button; the search form opens in the big focused window.
  function findDoctorCard() {
    var b = document.createElement('button'); b.type = 'button';
    b.className = 'hs-toggle fx-toggle fx-doc wd-find-btn';
    b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-controls', 'fx-dialog');
    b.innerHTML = '<span class="hs-ico" aria-hidden="true">\uD83E\uDE7A</span><span class="hs-lines"><span class="hs-l1">Find a doctor</span><span class="hs-l2">Click to search</span></span>';
    b.addEventListener('click', function () {
      var form = findDoctorForm();
      form.querySelector('.wdf-head').remove();
      openFx({ key: 'doc', icon: '\uD83E\uDE7A', title: 'Find a doctor', sub: 'Doctors near you, with their medical groups, hospitals and insurance networks. Results open in a new tab.', before: [form] });
      setTimeout(function () { form.querySelector('input[name=q]').focus(); }, 50);
    });
    return b;
  }
  // Find a doctor plus Find a dentist / chiropractor / optometrist (Dec 7). The last three show only on
  // the signed-in computer page (CSS); each opens the top six near the member's town (top-spots).
  function findCareGroup() {
    var g = document.createElement('div'); g.className = 'wd-find-group';
    g.appendChild(findDoctorCard());
    [['dentist', '\uD83E\uDDB7', 'Find a dentist', 'fx-dent'], ['chiro', '<img src="assets/chiro.svg?v=2" alt="" class="hs-ico-img">', 'Find a chiropractor', 'fx-chiro'],
     ['eye', '\uD83D\uDC53', 'Find an optometrist', 'fx-opto']].forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button';
      b.className = 'hs-toggle fx-toggle wd-find-btn wd-find-more ' + k[3];
      b.setAttribute('aria-haspopup', 'dialog');
      b.innerHTML = '<span class="hs-ico" aria-hidden="true">' + k[1] + '</span><span class="hs-lines"><span class="hs-l1"></span><span class="hs-l2">Top rated near you</span></span>';
      b.querySelector('.hs-l1').textContent = k[2];
      if (k[0] === 'eye') b.querySelector('.hs-l2').textContent = 'Eye exams & glasses';
      b.addEventListener('click', function () { if (explorePlace) openGuide(k[0], explorePlace, b); });
      g.appendChild(b);
    });
    return g;
  }
  // The five set health topics, in order, each with trusted places to read more (government health sites).
  var WD_TOPICS = [
    { id: 'symptoms', icon: '🤒', heading: 'Symptoms & illness', about: 'Fatigue, headaches, stomach issues, flu and COVID-19.',
      more: [['Flu', 'https://medlineplus.gov/flu.html'], ['COVID-19', 'https://medlineplus.gov/covid19coronavirusdisease2019.html'], ['Headache', 'https://medlineplus.gov/headache.html']] },
    { id: 'mental', icon: '🧠', heading: 'Mental health', about: 'Anxiety, depression, ADHD, stress and sleep.',
      more: [['Mental health', 'https://medlineplus.gov/mentalhealth.html'], ['Sleep', 'https://medlineplus.gov/sleepdisorders.html'], ['988 Lifeline', 'https://988lifeline.org/']] },
    { id: 'weight', icon: '⚖️', heading: 'Weight loss & medications', about: 'Diet, exercise and GLP-1 drugs: eligibility, side effects, costs and coverage.',
      more: [['Weight control', 'https://medlineplus.gov/weightcontrol.html'], ['Exercise', 'https://medlineplus.gov/exerciseandphysicalfitness.html']] },
    { id: 'prevent', icon: '🛡️', heading: 'Prevention & wellness', about: 'Screenings, vaccines, hydration, nutrition and daily habits.',
      more: [['MyHealthfinder', 'https://odphp.health.gov/myhealthfinder'], ['Vaccines', 'https://medlineplus.gov/immunization.html'], ['Nutrition', 'https://medlineplus.gov/nutrition.html']] },
    { id: 'chronic', icon: '❤️', heading: 'Managing chronic conditions', about: 'High blood pressure, cholesterol, diabetes and A1C.',
      more: [['Blood pressure', 'https://medlineplus.gov/highbloodpressure.html'], ['Cholesterol', 'https://medlineplus.gov/cholesterol.html'], ['Diabetes', 'https://medlineplus.gov/diabetes.html']] }
  ];
  // One wellness topic in the big focused window
  function openWellnessTopic(t, i, sec, refs, day) {
    var wrap = document.createElement('div'); wrap.className = 'wd-focus wd-c' + (i % 6);
    wrap.appendChild(Object.assign(document.createElement('p'), { className: 'wd-about', textContent: t.about }));
    wrap.appendChild(Object.assign(document.createElement('p'), { className: 'wd-text' + (sec.text ? '' : ' wd-none'), textContent: sec.text || 'No news on this topic today. The links below are good places to read more.' }));
    var stories = (sec.refs || []).map(function (n) { return refs[n]; }).filter(Boolean);
    if (stories.length) {
      wrap.appendChild(Object.assign(document.createElement('h3'), { className: 'fx-h3', textContent: 'Today’s stories' }));
      var ul = document.createElement('ul'); ul.className = 'wd-stories';
      stories.forEach(function (r) {
        var li = document.createElement('li');
        var a = document.createElement('a'); a.href = r.link; a.target = '_blank'; a.rel = 'noopener';
        var txt = document.createElement('span'); txt.className = 'wd-stx';
        txt.append(Object.assign(document.createElement('span'), { className: 'wd-src', textContent: r.source }), Object.assign(document.createElement('span'), { className: 'wd-st', textContent: r.title }));
        if (r.image && /^https:\/\//.test(r.image)) {
          var im = document.createElement('img'); im.className = 'wd-sti'; im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.src = r.image;
          im.addEventListener('error', function () { im.remove(); });
          a.appendChild(im);
        }
        a.appendChild(txt);
        li.appendChild(a); ul.appendChild(li);
      });
      wrap.appendChild(ul);
    }
    wrap.appendChild(Object.assign(document.createElement('h3'), { className: 'fx-h3', textContent: 'Learn more' }));
    var more = document.createElement('ul'); more.className = 'fx-links wd-learn';
    t.more.forEach(function (m) {
      var li = document.createElement('li');
      var a = document.createElement('a'); a.href = m[1]; a.target = '_blank'; a.rel = 'noopener';
      a.append(Object.assign(document.createElement('span'), { textContent: m[0] }), Object.assign(document.createElement('span'), { className: 'fx-link-go', textContent: '→' }));
      li.appendChild(a); more.appendChild(li);
    });
    wrap.appendChild(more);
    wrap.appendChild(Object.assign(document.createElement('p'), { className: 'wd-note', textContent: 'Written by AI from today’s health headlines, so it can miss details. Not medical advice.' }));
    openFx({ key: 'wd', icon: t.icon, title: t.heading, sub: $('wd-date').textContent, before: [wrap] });
    $('fx-dialog').classList.add('wd-x' + (i % 6));
  }
  function drawWellness(dg, day) {
    var refs = {}; (dg.refs || []).forEach(function (r) { refs[r.n] = r; });
    var byTopic = {}; (dg.sections || []).forEach(function (sec) { if (sec.topic) byTopic[sec.topic] = sec; });
    if (dg.intro) $('wd-lead').textContent = dg.intro;
    $('wd-date').textContent = day ? new Date(day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) : '';
    var box = $('wd-sections'); box.innerHTML = '';
    box.appendChild(findCareGroup());
    WD_TOPICS.forEach(function (t, i) {
      var sec = byTopic[t.id] || {};
      var card = document.createElement('button'); card.type = 'button';
      card.className = 'wd-sec wd-card wd-c' + (i % 6) + ' wd-t-' + t.id;
      card.setAttribute('aria-haspopup', 'dialog');
      var h = document.createElement('h4');
      h.append(Object.assign(document.createElement('span'), { className: 'wd-ico', textContent: t.icon }), t.heading);
      h.firstChild.setAttribute('aria-hidden', 'true');
      var stories = (sec.refs || []).map(function (x) { return refs[x]; }).filter(Boolean);
      var n = stories.length;
      var pics = stories.filter(function (r) { return r.image && /^https:\/\//.test(r.image); });
      // Picture from the topic's first story (the outlet's own photo), with the topic name over it.
      var pic = document.createElement('span'); pic.className = 'wd-pic' + (pics.length ? '' : ' wd-pic-none');
      pic.setAttribute('aria-hidden', 'true');
      if (pics.length) {
        var im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.src = pics[0].image;
        im.addEventListener('error', function () { im.remove(); pic.classList.add('wd-pic-none'); });
        pic.appendChild(im);
      }
      pic.appendChild(Object.assign(document.createElement('span'), { className: 'wd-pic-emoji', textContent: t.icon }));
      var body = document.createElement('span'); body.className = 'wd-body';
      var thumbs = document.createElement('span'); thumbs.className = 'wd-thumbs'; thumbs.setAttribute('aria-hidden', 'true');
      pics.slice(1, 4).forEach(function (r) {
        var ti = document.createElement('img'); ti.alt = ''; ti.loading = 'lazy'; ti.referrerPolicy = 'no-referrer'; ti.src = r.image;
        ti.addEventListener('error', function () { ti.remove(); });
        thumbs.appendChild(ti);
      });
      var foot = document.createElement('span'); foot.className = 'wd-foot';
      foot.append(thumbs, Object.assign(document.createElement('span'), { className: 'wd-cta', textContent: (n ? n + (n === 1 ? ' story' : ' stories') + ' · ' : '') + 'Read more →' }));
      body.append(h,
        Object.assign(document.createElement('span'), { className: 'wd-snip' + (sec.text ? '' : ' wd-none'), textContent: sec.text || 'No news on this topic today.' }),
        foot);
      card.append(pic, body);
      card.addEventListener('click', function () { openWellnessTopic(t, i, sec, refs, day); });
      box.appendChild(card);
    });
    box.setAttribute('data-count', String(WD_TOPICS.length + 1));
    $('wd').hidden = false; $('wd-wait').hidden = true;
  }
  document.addEventListener('rv:area-changed', function () { findFilters = null; loadWellness(false); });

  // ---------- Close buttons at the end of each list ----------
  // Like the Garage sales results, Close puts the box back the way it first looked: scrolled to the top.
  // Lists that are redrawn (markets) get the button added back at the end each time.
  (function () {
    try { localStorage.removeItem('rv-folded'); } catch (e) { /* storage off */ }
    var targets = [
      { scroll: document.querySelector('.panel-news .panel-body'), label: 'Local news' },
      { scroll: document.querySelector('.panel-homes .panel-body'), label: 'Open houses' },
      { scroll: $('markets-list'), label: 'Farmers markets', item: true },
      { scroll: document.querySelector('.evbox-scroll'), label: 'Local events' }
    ];
    targets.forEach(function (t) {
      if (!t.scroll) return;
      var foot = document.createElement(t.item ? 'li' : 'div'); foot.className = 'fold-foot';
      var close = document.createElement('button'); close.type = 'button'; close.className = 'gr-close fold-close';
      close.textContent = 'Close'; close.setAttribute('aria-label', 'Close ' + t.label + ' and go back to the top');
      close.addEventListener('click', function () {
        if (t.scroll.closest('#fx-dialog')) { closeFx(); return; }
        t.scroll.scrollTo({ top: 0, behavior: 'smooth' });
        var panel = t.scroll.closest('.panel');
        if (panel) panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
      foot.appendChild(close);
      var place = function () { if (t.scroll.lastElementChild !== foot) t.scroll.appendChild(foot); };
      place();
      if (window.MutationObserver) new MutationObserver(place).observe(t.scroll, { childList: true });
    });
  })();

  // ---------- Garage & estate sales: links to each site's own listings ----------
  function renderSales(cities) {
    var list = $('sales-list'); list.innerHTML = '';
    var names = cities.map(function (c) { return c.city; });
    $('sales-note').textContent = names.length ? 'From ' + listJoin(names) + '.' : 'This week\u2019s sales near you.';
    fullNote($('sales-note'));
    var box = $('garage-results'); box.hidden = true; box.innerHTML = ''; garageLoaded = false;
    if (!cities.length) return;
    var home = cities[0];
    var estate = 'https://www.estatesales.net/' + home.st + '/' + encodeURIComponent(home.city.replace(/ /g, '-')) + (home.zip ? '/' + home.zip : '');
    garageGoogle = 'https://www.google.com/search?q=' + encodeURIComponent('garage sales this weekend ' +
      cities.map(function (c) { return '"' + c.city + ', ' + c.st + '"'; }).join(' OR '));

    var estateLinks = cities.map(function (c) {
      return { city: c.city, href: 'https://www.estatesales.net/' + c.st + '/' + encodeURIComponent(c.city.replace(/ /g, '-')) + (c.zip ? '/' + c.zip : '') };
    });
    estateLinks[0].href = estate;
    var gli = document.createElement('li');
    var g = fxButton('garage-toggle', '\uD83C\uDFF7\uFE0F', 'Garage sales', 'fx-gs');
    g.addEventListener('click', function () { openGarage(); });
    gli.appendChild(g);
    var eli = document.createElement('li');
    var e = fxButton('estate-toggle', '\uD83D\uDECB\uFE0F', 'Estate sales', 'fx-es');
    e.addEventListener('click', function () { openEstate(estateLinks); });
    eli.appendChild(e);
    list.className = 'sale-btns fx-sale-btns';
    list.append(gli, eli);
  }

  // Garage sales found on the web for the member's towns (edge function garage-search, saved for a few days)
  var garageLoaded = false, garageGoogle = '';
  function loadGarage() {
    var box = $('garage-results');
    box.innerHTML = '';
    if (!state.user) {
      box.appendChild(Object.assign(document.createElement('p'), { className: 'gr-status', textContent: 'Members also see garage sales found on the web this week.' }));
      var jb = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-small', textContent: 'Join free' });
      jb.addEventListener('click', openJoin); box.appendChild(jb);
      return;
    }
    garageLoaded = true;
    box.appendChild(Object.assign(document.createElement('p'), { className: 'gr-status', textContent: 'Searching for garage sales near you…' }));
    db.functions.invoke('garage-search', { method: 'GET' }).then(function (r) {
      if (r.error) throw r.error;
      drawGarage(r.data || {});
    }).catch(function () {
      garageLoaded = false;
      box.innerHTML = '';
      box.appendChild(Object.assign(document.createElement('p'), { className: 'gr-status', textContent: 'Couldn\u2019t search right now. ' }));
      box.lastChild.appendChild(garageMore('Search Google instead'));
      box.appendChild(garageFoot(false));
    });
  }
  function closeGarage() { closeFx(); }
  function garageFoot(withMore) {
    var foot = document.createElement('div'); foot.className = 'gr-foot';
    if (withMore) foot.appendChild(garageMore('More on Google'));
    var c = document.createElement('button'); c.type = 'button'; c.className = 'gr-close'; c.textContent = 'Close';
    c.addEventListener('click', closeGarage);
    foot.appendChild(c);
    return foot;
  }
  function garageMore(text) {
    var a = document.createElement('a'); a.href = garageGoogle; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text;
    return a;
  }
  function drawGarage(d) {
    var box = $('garage-results'); box.innerHTML = '';
    var seenTitles = {};
    var rows = (d.results || []).filter(function (x) {
      var k = String(x.title || '').toLowerCase();
      if (!k || seenTitles[k]) return false;
      seenTitles[k] = true; return true;
    });
    if (!rows.length) {
      var head = document.createElement('p'); head.className = 'gr-status';
      head.textContent = d.configured === false ? 'Web search isn\u2019t set up yet. ' : 'Nothing found for your towns this past week. ';
      head.appendChild(garageMore('Try Google'));
      box.appendChild(head);
      box.appendChild(garageFoot(false));
      return;
    }
    var ul = document.createElement('ul'); ul.className = 'gr-list';
    rows.forEach(function (x) {
      var site = garageSite(x.link);
      var li = document.createElement('li');
      var a = document.createElement('a'); a.className = 'gr-item gr-' + site.key; a.href = x.link; a.target = '_blank'; a.rel = 'noopener nofollow';
      var tag = document.createElement('span'); tag.className = 'gr-site'; tag.textContent = site.name;
      var t = document.createElement('span'); t.className = 'gr-title'; t.textContent = x.title.replace(/\s+[-|·]\s+(Marketplace|Facebook|craigslist|Nextdoor)$/i, '');
      a.append(tag, t); li.appendChild(a);
      ul.appendChild(li);
    });
    box.appendChild(ul);
    box.appendChild(garageFoot(true));
  }
  // Site name and colour class for a result's link
  function garageSite(link) {
    var h = ''; try { h = new URL(link).hostname.replace(/^www\./, ''); } catch (e) {}
    var known = [['craigslist.org', 'craigslist', 'Craigslist'], ['facebook.com', 'facebook', 'Facebook'], ['nextdoor.com', 'nextdoor', 'Nextdoor'],
      ['yardsalesearch.com', 'yss', 'YardSaleSearch'], ['gsalr.com', 'gsalr', 'Gsalr'], ['garagesalefinder.com', 'gsf', 'Garage Sale Finder'],
      ['estatesales.net', 'esnet', 'EstateSales.net'], ['estatesales.org', 'esorg', 'EstateSales.org'], ['patch.com', 'patch', 'Patch']];
    for (var i = 0; i < known.length; i++) if (h === known[i][0] || h.slice(-known[i][0].length - 1) === '.' + known[i][0]) return { key: known[i][1], name: known[i][2] };
    return { key: 'other', name: h || 'Web' };
  }
  function agoText(iso) {
    var h = Math.round((Date.now() - Date.parse(iso)) / 3600000);
    if (isNaN(h)) return '';
    if (h < 1) return 'just now';
    if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
    var d = Math.round(h / 24); return d + (d === 1 ? ' day ago' : ' days ago');
  }

  // ---------- Farmers markets: USDA directory, in 1-degree tiles ----------
  var MARKET_MILES = 6, MARKETS_SHOWN = 1e9, marketsToken = 0, marketTiles = {};
  function marketTile(key) {
    if (!marketTiles[key]) {
      marketTiles[key] = fetch('data/farmers-markets/' + key + '.json')
        .then(function (r) { return r.ok ? r.json() : { markets: [] }; })
        .then(function (j) { return j.markets || []; })
        .catch(function () { return []; });
    }
    return marketTiles[key];
  }
  function miles(aLat, aLon, bLat, bLon) {
    var R = 3958.8, toR = Math.PI / 180;
    var dLat = (bLat - aLat) * toR, dLon = (bLon - aLon) * toR;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(aLat * toR) * Math.cos(bLat * toR) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function renderMarkets(cities) {
    var token = ++marketsToken, box = $('markets');
    box.hidden = true; $('markets-list').innerHTML = ''; $('mk-open').hidden = true;
    Promise.all(cities.map(function (c) {
      return centroid(c.zip).then(function (p) {
        return p ? { city: c.city, lat: Number(p.lat), lon: Number(p.lon) } : null;
      });
    })).then(function (pts) {
      pts = pts.filter(Boolean);
      var keys = {};
      var pad = MARKET_MILES / 69;
      pts.forEach(function (p) {
        [-pad, pad].forEach(function (dy) {
          [-pad, pad].forEach(function (dx) {
            keys[Math.floor(p.lat + dy) + '_' + Math.floor(p.lon + dx / Math.cos(p.lat * Math.PI / 180))] = 1;
          });
        });
      });
      return Promise.all(Object.keys(keys).map(marketTile)).then(function (tiles) {
        if (token !== marketsToken) return;
        var seen = {}, found = [];
        [].concat.apply([], tiles).forEach(function (m) {
          if (seen[m.id]) return; seen[m.id] = 1;
          var best = null;
          pts.forEach(function (p, i) {
            var d = miles(p.lat, p.lon, m.lat, m.lon);
            if (d <= MARKET_MILES && (!best || d < best.d)) best = { d: d, i: i, city: p.city };
          });
          if (best) found.push({ m: m, near: best });
        });
        // Home city first, then the nearby cities in the order picked; closest first within each.
        found.sort(function (a, b) { return a.near.i - b.near.i || a.near.d - b.near.d; });
        drawMarkets(found);
      });
    });
  }
  function drawMarkets(found) {
    var box = $('markets'), list = $('markets-list'), more = $('markets-more');
    list.innerHTML = '';
    $('mk-open').hidden = !found.length;
    if (!found.length) { box.hidden = true; return; }
    $('markets-count').textContent = found.length + ' nearby';
    $('markets-count').title = 'Many markets are seasonal, so check hours before you go.';
    found.forEach(function (f, i) {
      var m = f.m;
      var li = document.createElement('li'); li.className = 'market';
      if (i >= MARKETS_SHOWN) li.hidden = true;
      var h = document.createElement('h4');
      var a = document.createElement('a');
      a.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(m.name + ', ' + m.addr);
      a.target = '_blank'; a.rel = 'noopener'; a.textContent = m.name;
      h.appendChild(a);
      a.title = m.addr.replace(/\s+,/g, ',').replace(/\s{2,}/g, ' ');
      var meta = document.createElement('p'); meta.className = 'market-meta';
      var tag = townTag(f.near.city, f.near.d < 1 ? 'in town' : f.near.d.toFixed(1) + ' mi');
      meta.appendChild(tag);
      li.style.setProperty('--town', tag.style.getPropertyValue('--town'));
      if (m.ebt) { var e = document.createElement('span'); e.className = 'market-tag ebt'; e.textContent = 'SNAP'; meta.appendChild(e); }
      if (m.organic) { var o = document.createElement('span'); o.className = 'market-tag organic'; o.textContent = 'Organic'; meta.appendChild(o); }
      li.append(h, meta);
      list.appendChild(li);
    });
    var hidden = found.length - MARKETS_SHOWN;
    more.hidden = hidden <= 0;
    more.textContent = 'Show ' + hidden + ' more';
    more.setAttribute('aria-expanded', 'false');
    box.hidden = false;
  }
  // Scrolling runs on from one box into the next: past the end of the farmers
  // markets list the wheel moves the local events list, and back up again.
  (function chainScroll() {
    var top = $('markets-list'), bottom = document.querySelector('.evbox-scroll');
    if (!top || !bottom) return;
    function px(e, el) { return e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * el.clientHeight : e.deltaY; }
    top.addEventListener('wheel', function (e) {
      var dy = px(e, top);
      if (dy > 0 && top.scrollTop + top.clientHeight >= top.scrollHeight - 1) {
        e.preventDefault(); bottom.scrollTop += dy;
      }
    }, { passive: false });
    bottom.addEventListener('wheel', function (e) {
      var dy = px(e, bottom);
      if (dy < 0 && bottom.scrollTop <= 0 && !$('markets').hidden) {
        e.preventDefault(); top.scrollTop += dy;
      }
    }, { passive: false });
  })();

  // ---------- Bookmark this page ----------
  // Browsers don't let a site bookmark itself, so this shows the steps for the
  // visitor's device (with the right keyboard shortcut) and copies the address.
  (function homePage() {
    var btn = $('hp-btn'), help = $('hp-help');
    if (!btn || !help) return;
    var ua = navigator.userAgent;
    var mine = /Android/.test(ua) ? 'android' : /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iphone' : 'computer';
    if (/Mac/.test(navigator.platform || ua) && mine === 'computer') $('hp-key').textContent = '\u2318 + D';
    function pick(name) {
      help.querySelectorAll('[data-hp]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.hp === name)); });
      help.querySelectorAll('[data-hp-steps]').forEach(function (ol) { ol.hidden = ol.dataset.hpSteps !== name; });
    }
    function setOpen(open) {
      help.hidden = !open; btn.setAttribute('aria-expanded', String(open));
      if (open) { pick(mine); $('hp-copied').textContent = ''; }
    }
    btn.addEventListener('click', function () { setOpen(help.hidden); });
    help.querySelectorAll('[data-hp]').forEach(function (b) { b.addEventListener('click', function () { pick(b.dataset.hp); }); });
    $('hp-copy').addEventListener('click', function () {
      var url = location.origin + '/';
      var done = function () { $('hp-copied').textContent = 'Copied ' + url; };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { $('hp-copied').textContent = url; });
      else $('hp-copied').textContent = url;
    });
    document.addEventListener('click', function (e) {
      if (!help.hidden && !help.contains(e.target) && !btn.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !help.hidden) { setOpen(false); btn.focus(); }
    });
  })();

  $('markets-more').addEventListener('click', function () {
    var open = this.getAttribute('aria-expanded') !== 'true';
    var rows = $('markets-list').children, n = 0;
    for (var i = MARKETS_SHOWN; i < rows.length; i++) { rows[i].hidden = !open; n++; }
    this.setAttribute('aria-expanded', String(open));
    this.textContent = open ? 'Show fewer' : 'Show ' + n + ' more';
  });

  // ---------- Homes for sale (RentCast), shown inside the Open houses box ----------
  var homesData = null, homesTown = null, homesShown = 30;
  function myTowns() {
    return Array.prototype.map.call(document.querySelectorAll('#oh-list .oh-city'), function (e) { return (e.dataset.city || e.textContent).trim(); });
  }
  function money(n) { return n == null ? '' : '$' + Math.round(n).toLocaleString('en-US'); }
  // One request per page view; the edge function serves its saved copy, so no RentCast search is used.
  var homesPromise = null;
  function fetchHomes() {
    if (!homesPromise) homesPromise = db.functions.invoke('home-listings', { body: state.user ? {} : { zip: (state.profile && state.profile.zip) || '' } }).then(function (r) {
      if (r.error) throw r.error;
      return r.data || {};
    }).catch(function (e) { homesPromise = null; throw e; });
    return homesPromise;
  }
  function loadHomes() {
    var box = $('hs-results'); box.innerHTML = '';
    box.appendChild(Object.assign(document.createElement('p'), { className: 'gr-status', textContent: 'Finding homes for sale near you…' }));
    fetchHomes().then(function (data) {
      homesData = data; homesShown = 30;
      var towns = myTowns().map(function (t) { return t.toLowerCase(); });
      var mine = (homesData.listings || []).some(function (h) { return towns.indexOf(String(h.city || '').toLowerCase()) >= 0; });
      homesTown = mine ? 'mine' : 'all';
      drawHomes();
    }).catch(function () {
      homesData = null; box.innerHTML = '';
      box.appendChild(Object.assign(document.createElement('p'), { className: 'gr-status', textContent: 'Couldn\u2019t load homes for sale right now.' }));
      box.appendChild(homesFoot());
    });
  }
  function closeHomes() {
    var d = $('hs-dialog');
    if (d.close) d.close(); else d.removeAttribute('open');
  }
  function homesFoot() {
    var foot = document.createElement('div'); foot.className = 'gr-foot';
    var c = document.createElement('button'); c.type = 'button'; c.className = 'gr-close'; c.textContent = 'Close';
    c.addEventListener('click', closeHomes); foot.appendChild(c);
    return foot;
  }
  function drawHomes() {
    var d = homesData || {}, box = $('hs-results'); box.innerHTML = '';
    var all = d.listings || [];
    if (d.configured === false || !all.length) {
      var msg = d.configured === false ? 'Homes for sale isn\u2019t switched on yet.'
        : d.error === 'budget' ? 'This month\u2019s home searches are used up. New listings will show next month.'
        : d.error === 'zip' ? 'Add your ZIP code to see homes for sale near you.'
        : 'No homes for sale found near you right now.';
      box.appendChild(Object.assign(document.createElement('p'), { className: 'gr-status', textContent: msg }));
      box.appendChild(homesFoot());
      return;
    }
    $('hs-sub').textContent = all.length + ' homes within ' + (d.miles || 10) + ' miles' + (d.fetched_at ? ' · updated ' + agoText(d.fetched_at) : '');
    var towns = myTowns(), lower = towns.map(function (t) { return t.toLowerCase(); });
    var inMine = all.filter(function (h) { return lower.indexOf(String(h.city || '').toLowerCase()) >= 0; });
    var rows = homesTown === 'all' ? all : homesTown === 'mine' ? inMine
      : all.filter(function (h) { return String(h.city || '').toLowerCase() === homesTown; });

    // Town chips
    var chips = document.createElement('div'); chips.className = 'hs-chips';
    function chip(label, val, n) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'hs-chip' + (homesTown === val ? ' is-on' : '');
      b.textContent = label + ' (' + n + ')';
      b.addEventListener('click', function () { homesTown = val; homesShown = 30; drawHomes(); $('hs-results').scrollTop = 0; });
      chips.appendChild(b);
    }
    if (inMine.length && towns.length > 1) chip('My towns', 'mine', inMine.length);
    towns.forEach(function (t) {
      var n = all.filter(function (h) { return String(h.city || '').toLowerCase() === t.toLowerCase(); }).length;
      if (n) chip(t, t.toLowerCase(), n);
    });
    chip('Within ' + (d.miles || 10) + ' mi', 'all', all.length);
    box.appendChild(chips);

    var ul = document.createElement('ul'); ul.className = 'hs-list';
    rows.slice(0, homesShown).forEach(function (h) {
      var li = document.createElement('li');
      var a = document.createElement('a'); a.className = 'hs-item'; a.target = '_blank'; a.rel = 'noopener nofollow';
      var where = [h.address, h.unit, h.city, 'CA', h.zip].filter(Boolean).join(' ');
      a.href = 'https://www.zillow.com/homes/' + encodeURIComponent(where) + '_rb/';
      a.title = 'See photos and details on Zillow';
      var top = document.createElement('span'); top.className = 'hs-top';
      top.appendChild(Object.assign(document.createElement('span'), { className: 'hs-price', textContent: money(h.price) || 'Price not listed' }));
      if (h.days != null && h.days <= 7) top.appendChild(Object.assign(document.createElement('span'), { className: 'hs-new', textContent: 'New' }));
      top.appendChild(townTag(h.city || ''));
      var facts = [h.beds != null ? h.beds + ' bd' : '', h.baths != null ? h.baths + ' ba' : '', h.sqft ? h.sqft.toLocaleString('en-US') + ' sq ft' : '', h.type || ''].filter(Boolean).join(' \u00b7 ');
      var addr = Object.assign(document.createElement('span'), { className: 'hs-addr', textContent: [h.address, h.unit].filter(Boolean).join(', ') });
      a.append(top);
      if (facts) a.appendChild(Object.assign(document.createElement('span'), { className: 'hs-facts', textContent: facts }));
      a.appendChild(addr);
      var by = [h.days != null ? (h.days === 0 ? 'Listed today' : h.days + (h.days === 1 ? ' day' : ' days') + ' on market') : '', h.office ? 'Listed by ' + h.office : ''].filter(Boolean).join(' \u00b7 ');
      if (by) a.appendChild(Object.assign(document.createElement('span'), { className: 'hs-by', textContent: by }));
      li.appendChild(a); ul.appendChild(li);
    });
    box.appendChild(ul);
    if (rows.length > homesShown) {
      var more = document.createElement('button'); more.type = 'button'; more.className = 'hs-more';
      more.textContent = 'Show more (' + (rows.length - homesShown) + ')';
      more.addEventListener('click', function () { homesShown += 30; drawHomes(); });
      box.appendChild(more);
    }
    var note = document.createElement('p'); note.className = 'hs-note';
    note.textContent = 'Listings from RentCast' + (d.fetched_at ? ', updated ' + agoText(d.fetched_at) : '') + '. Tap a home for photos on Zillow. May differ from the MLS; check with the listing agent.';
    box.appendChild(note);
    box.appendChild(homesFoot());
  }
  // ---------- Market stats for homes for sale (worked out from the saved listings, no new searches) ----------
  function median(a) {
    a = a.filter(function (x) { return x != null && !isNaN(x); }).sort(function (x, y) { return x - y; });
    if (!a.length) return null;
    var m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function shortMoney(n) {
    if (n == null) return '–';
    return n >= 1e6 ? '$' + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M' : '$' + Math.round(n / 1e3) + 'K';
  }
  var BANDS = [['Under $750K', 0, 750e3], ['$750K–$1M', 750e3, 1e6], ['$1M–$1.5M', 1e6, 1.5e6], ['$1.5M–$2M', 1.5e6, 2e6], ['Over $2M', 2e6, Infinity]];
  var BEDS = [['Studio', 0, 0], ['1 bed', 1, 1], ['2 beds', 2, 2], ['3 beds', 3, 3], ['4 beds', 4, 4], ['5+ beds', 5, 99]];
  function homeType(t) {
    t = String(t || '').toLowerCase();
    return /single/.test(t) ? 'House' : /condo|apartment/.test(t) ? 'Condo' : /town/.test(t) ? 'Townhouse' : /multi/.test(t) ? 'Multi-family' : /manufact|mobile/.test(t) ? 'Mobile home' : t ? 'Other' : 'Not listed';
  }
  var TYPES = ['House', 'Condo', 'Townhouse', 'Multi-family', 'Mobile home', 'Other'];
  function townStats(rows) {
    var prices = rows.map(function (h) { return h.price; }).filter(function (x) { return x > 0; });
    var ppsf = rows.filter(function (h) { return h.price > 0 && h.sqft > 0; }).map(function (h) { return h.price / h.sqft; });
    var days = rows.map(function (h) { return h.days; }).filter(function (x) { return x != null; });
    return {
      n: rows.length,
      med: median(prices), lo: prices.length ? Math.min.apply(null, prices) : null, hi: prices.length ? Math.max.apply(null, prices) : null,
      ppsf: median(ppsf), days: median(days),
      fresh: days.filter(function (x) { return x <= 7; }).length,
      stale: days.length ? Math.round(100 * days.filter(function (x) { return x >= 60; }).length / days.length) : null,
      bands: BANDS.map(function (b) { return rows.filter(function (h) { return h.price >= b[1] && h.price < b[2]; }).length; }),
      beds: BEDS.map(function (b) { return rows.filter(function (h) { return h.beds != null && h.beds >= b[1] && h.beds <= b[2]; }).length; }),
      types: TYPES.map(function (t) { return rows.filter(function (h) { return homeType(h.type) === t; }).length; })
    };
  }
  // 12-month home value change (Zillow) shown as a ▲/▼ chip inside the town's stats
  function addHvChange(slot) {
    if (slot.dataset.chg == null || slot.dataset.chg === '') return;
    var host = slot.querySelector('.oh-st-l1') || slot;
    if (host.querySelector('.hv-chg')) return;
    var v = Number(slot.dataset.chg);
    var chg = document.createElement('span'); chg.className = 'hv-chg oh-hv ' + (v >= 0 ? 'up' : 'down');
    chg.textContent = (v >= 0 ? '\u25B2' : '\u25BC') + Math.abs(v).toFixed(1) + '%';
    chg.title = 'Typical home value change over the last 12 months (Zillow)';
    host.appendChild(chg);
  }
  // Market stats for each town in the Open houses list (in place of the Zillow/Redfin/Realtor links)
  function fillTownStats() {
    var slots = document.querySelectorAll('#oh-list .oh-stats');
    if (!slots.length) return;
    fetchHomes().then(function (d) {
      var all = d.listings || [];
      [].forEach.call(slots, function (slot) {
        var town = slot.dataset.city, rows = all.filter(function (h) { return String(h.city || '').toLowerCase() === town.toLowerCase(); });
        slot.innerHTML = '';
        if (!rows.length) {
          slot.className = 'oh-stats is-empty';
          slot.textContent = d.configured === false || !all.length ? 'Market stats not available yet.' : 'No homes for sale within ' + (d.miles || 10) + ' mi of your ZIP.';
          addHvChange(slot);
          return;
        }
        var st = townStats(rows);
        var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'oh-stat-btn';
        btn.title = 'See the ' + st.n + ' homes for sale in ' + town;
        var l1 = document.createElement('span'); l1.className = 'oh-st-l1';
        l1.append(Object.assign(document.createElement('b'), { textContent: st.n + ' for sale' }), ' · median ', Object.assign(document.createElement('b'), { textContent: shortMoney(st.med) }));
        var l2 = Object.assign(document.createElement('span'), { className: 'oh-st-l2', textContent: [
          st.ppsf != null ? '$' + Math.round(st.ppsf).toLocaleString('en-US') + '/sq ft' : '',
          st.days != null ? Math.round(st.days) + ' days on market' : '',
          st.fresh ? st.fresh + ' new this week' : ''].filter(Boolean).join(' · ') });
        var bar = document.createElement('span'); bar.className = 'st-bar st-seq oh-st-bar';
        var desc = [];
        st.bands.forEach(function (n, i) {
          if (!n) return;
          var seg = document.createElement('span'); seg.dataset.i = i; seg.style.flexGrow = n;
          seg.title = BANDS[i][0] + ': ' + n; bar.appendChild(seg); desc.push(BANDS[i][0] + ' ' + n);
        });
        bar.setAttribute('aria-label', 'Price bands: ' + desc.join(', '));
        var range = Object.assign(document.createElement('span'), { className: 'oh-st-range',
          textContent: st.lo === st.hi ? shortMoney(st.lo) : shortMoney(st.lo) + ' – ' + shortMoney(st.hi) });
        btn.append(l1, l2, bar, range);
        btn.addEventListener('click', function () {
          homesTown = town.toLowerCase(); homesShown = 30; homesData = d;
          var dlg = $('hs-dialog'); if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
          drawHomes(); $('hs-results').scrollTop = 0;
        });
        slot.appendChild(btn);
        addHvChange(slot);
      });
    }).catch(function () {
      [].forEach.call(slots, function (slot) { slot.className = 'oh-stats is-empty'; slot.textContent = 'Market stats unavailable right now.'; });
    });
  }
  $('hs-toggle').addEventListener('click', function () {
    var d = $('hs-dialog');
    if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
    $('hs-results').scrollTop = 0;
    if (homesData) drawHomes(); else loadHomes();
  });
  $('hs-close').addEventListener('click', closeHomes);
  $('hs-dialog').addEventListener('click', function (e) { if (e.target === this) closeHomes(); });
  document.addEventListener('rv:area-changed', function () { homesData = null; homesPromise = null; if ($('hs-dialog').open) loadHomes(); });

  // ---------- Focused views: markets, events, garage and estate sales open in a big dialog ----------
  // The lists already on the page are moved into the dialog while it's open and put back when it
  // closes, so nothing is fetched again and every link and button keeps working.
  var fxMoved = [];
  function fxButton(id, ico, title, cls) {
    var b = document.createElement('button'); b.type = 'button'; b.id = id;
    b.className = 'hs-toggle fx-toggle ' + cls;
    b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-controls', 'fx-dialog');
    b.innerHTML = '<span class="hs-ico" aria-hidden="true"></span><span class="hs-lines"><span class="hs-l1"></span><span class="hs-l2">Click to view</span></span>';
    b.querySelector('.hs-ico').textContent = ico; b.querySelector('.hs-l1').textContent = title;
    return b;
  }
  function fxRestore() {
    fxMoved.forEach(function (m) {
      if (m.ph.parentNode) { m.ph.parentNode.insertBefore(m.node, m.ph); m.ph.remove(); }
      m.node.hidden = m.after();
    });
    fxMoved = [];
  }
  function closeFx() {
    var d = $('fx-dialog');
    if (d.open) { if (d.close) d.close(); else { d.removeAttribute('open'); fxRestore(); } }
  }
  function openFx(o) {
    var d = $('fx-dialog'), body = $('fx-body');
    if (d.open) closeFx();
    fxRestore();
    d.className = 'studio hs-dialog fx-dialog fx-' + o.key;
    $('fx-title').textContent = '';
    $('fx-title').append(Object.assign(document.createElement('span'), { textContent: o.icon + ' ', ariaHidden: 'true' }), o.title);
    $('fx-sub').textContent = o.sub || '';
    body.innerHTML = '';
    (o.before || []).forEach(function (n) { body.appendChild(n); });
    (o.move || []).forEach(function (m) {
      var ph = document.createComment('fx'); m.node.parentNode.insertBefore(ph, m.node);
      fxMoved.push({ node: m.node, ph: ph, after: m.after || function () { return m.node.hidden; } });
      body.appendChild(m.node); m.node.hidden = false;
    });
    (o.after || []).forEach(function (n) { body.appendChild(n); });
    var foot = document.createElement('div'); foot.className = 'gr-foot fx-foot';
    var c = document.createElement('button'); c.type = 'button'; c.className = 'gr-close'; c.textContent = 'Close';
    c.addEventListener('click', closeFx); foot.appendChild(c); body.appendChild(foot);
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    body.scrollTop = 0;
    body.querySelectorAll('.box-scroll').forEach(function (x) { x.scrollTop = 0; });
  }
  $('fx-dialog').addEventListener('close', fxRestore);
  // About the town: the picture tile opens the full text, photo and links in the big dialog.
  $('about-tile').addEventListener('click', function () {
    openFx({ key: 'about', icon: '🏞️', title: $('about-tile-title').textContent,
      move: [{ node: $('about-full'), after: function () { return true; } }] });
  });
  $('fx-close').addEventListener('click', closeFx);
  $('fx-dialog').addEventListener('click', function (e) { if (e.target === this) closeFx(); });

  // Neighbors' posted sales of one kind, as copies whose buttons open the original sale
  function neighborSales(kind) {
    var wrap = document.createElement('section'); wrap.className = 'fx-nsales';
    var head = document.createElement('div'); head.className = 'nsales-head';
    head.appendChild(Object.assign(document.createElement('h3'), { textContent: 'Posted by neighbors' }));
    var post = document.createElement('button'); post.type = 'button'; post.className = 'btn btn-small'; post.textContent = 'Post your sale';
    post.addEventListener('click', function () { closeFx(); $('sale-post-open').click(); });
    head.appendChild(post); wrap.appendChild(head);
    var ul = document.createElement('ul'); ul.className = 'nsales';
    [].forEach.call($('nsales').children, function (li) {
      var tag = li.querySelector('.sale-tag'), btn = li.querySelector('button');
      if (!tag || !tag.classList.contains(kind) || !btn) return;
      var copy = li.cloneNode(true);
      copy.querySelector('button').addEventListener('click', function () { btn.click(); });
      ul.appendChild(copy);
    });
    if (ul.children.length) wrap.appendChild(ul);
    else wrap.appendChild(Object.assign(document.createElement('p'), { className: 'nsales-empty',
      textContent: 'No ' + (kind === 'estate' ? 'estate' : 'garage') + ' sales posted nearby yet. Having one? Post it here for free.' }));
    return wrap;
  }
  function openGarage() {
    var web = document.createElement('h3'); web.className = 'fx-h3'; web.textContent = 'Found on the web this week';
    openFx({ key: 'gs', icon: '🏷️', title: 'Garage sales', sub: $('sales-note').textContent,
      before: [neighborSales('garage'), web],
      move: [{ node: $('garage-results'), after: function () { return true; } }] });
    if (!garageLoaded) loadGarage();
  }
  function openEstate(links) {
    var box = document.createElement('section'); box.className = 'fx-estate-links';
    box.appendChild(Object.assign(document.createElement('h3'), { className: 'fx-h3', textContent: 'Estate sales by town' }));
    box.appendChild(Object.assign(document.createElement('p'), { className: 'fx-note',
      textContent: 'Each link opens that town’s estate sales on EstateSales.net, with photos, dates and addresses, in a new tab.' }));
    var ul = document.createElement('ul'); ul.className = 'fx-links';
    links.forEach(function (l) {
      var li = document.createElement('li');
      var a = document.createElement('a'); a.href = l.href; a.target = '_blank'; a.rel = 'noopener';
      a.append(townTag(l.city), Object.assign(document.createElement('span'), { className: 'fx-link-go', textContent: 'See estate sales →' }));
      li.appendChild(a); ul.appendChild(li);
    });
    box.appendChild(ul);
    openFx({ key: 'es', icon: '🛋️', title: 'Estate sales', sub: $('sales-note').textContent,
      before: [neighborSales('estate'), box] });
  }
  // Show each list's count on its button ("Click to view · 11 nearby")
  [['markets-count', 'mk-open'], ['events-count', 'ev-open']].forEach(function (pair) {
    var src = $(pair[0]), l2 = $(pair[1]).querySelector('.hs-l2');
    function sync() {
      var n = src.textContent.trim();
      l2.textContent = 'Click to view' + (n && !/…/.test(n) ? ' · ' + n : '');
    }
    sync();
    if (window.MutationObserver) new MutationObserver(sync).observe(src, { childList: true, characterData: true, subtree: true });
  });
  $('mk-open').addEventListener('click', function () {
    openFx({ key: 'mk', icon: '🥕', title: 'Farmers markets', sub: $('markets-count').textContent + ' · many are seasonal, so check hours before you go',
      move: [{ node: $('markets'), after: function () { return !$('markets-list').querySelector('.market'); } }] });
  });
  $('oh-open').addEventListener('click', function () {
    var sec = document.querySelector('.panel-homes');
    openFx({ key: 'oh', icon: '🏡', title: 'Open houses', sub: $('oh-note').textContent,
      move: [{ node: sec, after: function () { return true; } }] });
  });
  // On a computer the page uses boxes; phones keep the tile layout. The boxes are moved, never copied.
  // Signed in (Dec 7): Local news over Top stories on the left, Markets, events & sales with the
  // Top six / Places to eat / Quirky culture buttons below it in the middle, Open houses on the right.
  // Signed out (Dec 4): Local news, then Top stories over Markets, events & sales, then Open houses.
  // Both have the wellness digest below the boxes.
  (function () {
    var wide = window.matchMedia('(min-width: 641px)');
    var panels = document.querySelector('.panels');
    var news = document.querySelector('.panel-news'), topStack = document.querySelector('.panel-top').parentNode;
    var events = document.querySelector('.panel-events'), fxStack = events.parentNode;
    var homes = document.querySelector('.panel-homes'), ohHome = homes.parentNode;
    var nwHome = news.parentNode, band = $('health-band');
    var homesStack = document.createElement('div'); homesStack.className = 'panel-stack panel-stack-homes';
    var midStack = document.createElement('div'); midStack.className = 'panel-stack panel-stack-mid';
    var explore = $('explore'), exploreHome = explore && explore.parentNode;
    var on = '';
    function reset() {
      fxStack.appendChild(events);
      if (explore) exploreHome.insertBefore(explore, panels);
      topStack.classList.remove('panel-stack-news');
      nwHome.appendChild(news); nwHome.appendChild(topStack);
      ohHome.appendChild(homes);
      if (midStack.parentNode) midStack.parentNode.removeChild(midStack);
      if (homesStack.parentNode) homesStack.parentNode.removeChild(homesStack);
      band.hidden = true;
    }
    function apply() {
      var want = !wide.matches ? '' : (document.body.classList.contains('guest') ? 'out' : 'in');
      if (want === on) return;
      if ($('fx-dialog').open) closeFx();
      if (on) reset();
      on = want;
      document.body.classList.toggle('guest-classic', !!on);
      if (on === 'in') {
        topStack.classList.add('panel-stack-news');
        topStack.insertBefore(news, topStack.firstChild);
        panels.insertBefore(topStack, panels.firstChild);
        midStack.appendChild(events);
        if (explore) midStack.appendChild(explore);
        panels.insertBefore(midStack, topStack.nextSibling);
        homesStack.appendChild(homes); homes.hidden = false;
        panels.insertBefore(homesStack, midStack.nextSibling);
        band.hidden = false;
      } else if (on === 'out') {
        panels.insertBefore(news, panels.firstChild);
        panels.insertBefore(topStack, news.nextSibling);
        topStack.appendChild(events);
        homesStack.appendChild(homes); homes.hidden = false;
        panels.insertBefore(homesStack, topStack.nextSibling);
        band.hidden = false;
      }
    }
    new MutationObserver(apply).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    if (wide.addEventListener) wide.addEventListener('change', apply); else wide.addListener(apply);
    apply();
  })();
  // News & wellness tiles: each box opens in the big dialog and goes back (hidden) when it closes.
  $('news-open').addEventListener('click', function () {
    openFx({ key: 'news', icon: '📰', title: 'Local news', sub: $('news-note').textContent,
      move: [{ node: document.querySelector('.panel-news'), after: function () { return false; } }] });
  });
  $('top-open').addEventListener('click', function () {
    openFx({ key: 'top', icon: '🌎', title: 'Top stories', sub: 'World and U.S. headlines',
      move: [{ node: document.querySelector('.panel-top'), after: function () { return false; } }] });
  });
  $('wd-open').addEventListener('click', function () {
    openFx({ key: 'wdt', icon: '❤️', title: 'Today’s wellness digest', sub: $('wd-date').textContent,
      move: [{ node: $('health-band'), after: function () { return true; } }] });
  });
  $('ev-open').addEventListener('click', function () {
    openFx({ key: 'ev', icon: '🎉', title: 'Local events', sub: [$('events-count').textContent, $('events-updated').textContent].filter(Boolean).join(' · '),
      move: [{ node: $('evbox'), after: function () { return false; } }] });
  });

  function renderOpenHouses() {
    var list = $('oh-list'); list.innerHTML = ''; $('hv-credit').hidden = true;
    $('markets').hidden = true; $('mk-open').hidden = true; marketsToken++;
    var p = state.profile;
    if (!p || !p.zip) return;
    lookupZip(p.zip).then(function (home) {
      if (!home) return;
      var cities = [{ city: titleCase(home.city), st: home.state, zip: p.zip }];
      (p.nearby_places || []).forEach(function (v) {
        var m = String(v).match(/^(.*\S),\s*([A-Z]{2})$/);
        cities.push({ city: m ? m[1] : v, st: m ? m[2] : home.state, zip: null });
      });
      return Promise.all(cities.map(function (c) {
        return c.zip ? c : zipForCity(c.city, c.st).then(function (z) { c.zip = z; return c; });
      }));
    }).then(function (cities) {
      if (!cities) return;
      list.innerHTML = '';
      cities.forEach(function (c) {
        var li = document.createElement('li'); li.className = 'oh-row';
        var name = document.createElement('span'); name.className = 'oh-city'; name.textContent = c.city;
        c.nameEl = name; name.dataset.city = c.city;
        var links = document.createElement('span'); links.className = 'oh-stats'; links.dataset.city = c.city;
        links.textContent = 'Loading market stats\u2026';
        li.append(name, links);
        list.appendChild(li);
      });
      $('oh-note').textContent = 'From ' + listJoin(cities.map(function (c) { return c.city; })) + '.';
      fullNote($('oh-note'));
      fillTownStats();
      renderSales(cities);
      renderMarkets(cities);
      return homeValues(cities[0].st).then(function (hv) {
        if (!hv) return;
        var any = false;
        cities.forEach(function (c, i) {
          var pair = (hv.cities && hv.cities[c.city.toLowerCase()]) || (i === 0 && hv.zips && hv.zips[c.zip]);
          if (c.st !== cities[0].st) return;
          if (pair && typeof pair[1] === 'number') {
            var slot = c.nameEl.parentNode.querySelector('.oh-stats');
            if (slot) { slot.dataset.chg = pair[1]; addHvChange(slot); any = true; }
          }
        });
        if (any && hv.month) {
          var mm = /^(\d{4})-(\d\d)$/.exec(hv.month);
          $('hv-month').textContent = mm ? MONTH_ABBR[Number(mm[2]) - 1] + ' ' + mm[1] : hv.month;
          $('hv-credit').hidden = false;
        }
      });
    });
  }

  // Last events shown for this ZIP + nearby cities, so the box fills at once
  // while fresh results load (browser storage can be missing: ignore errors).
  function eventsCacheKey() {
    var p = state.profile || {};
    return 'rv-events:' + p.zip + '|' + (p.nearby_places || []).join(';');
  }
  function readEventsCache() {
    try { return JSON.parse(localStorage.getItem(eventsCacheKey()) || 'null'); } catch (e) { return null; }
  }
  var DAY_MS = 24 * 3600e3;
  function writeEventsCache(data) {
    // Ask the server again once its saved events turn 24 hours old; if it was
    // refreshing in the background just now, check back in 10 minutes.
    var now = Date.now(), updated = Date.parse(data.updated_at || '') || now;
    var recheck = data.refreshing ? now + 10 * 60e3 : updated + DAY_MS;
    recheck = Math.min(Math.max(recheck, now + 5 * 60e3), now + DAY_MS);
    try {
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf('rv-events:') === 0) localStorage.removeItem(k); });
      localStorage.setItem(eventsCacheKey(), JSON.stringify({ at: now, updated_at: data.updated_at || null, recheck: recheck, places: data.places || [], events: data.events || [] }));
    } catch (e) { /* storage full or blocked */ }
  }
  function showEventsUpdated(iso) {
    var t = Date.parse(iso || ''), msg = 'Events refreshed once a week.';
    if (t) {
      var d = new Date(t), today = new Date();
      var when = d.toDateString() === today.toDateString() ? 'today' :
        d.toDateString() === new Date(today.getTime() - DAY_MS).toDateString() ? 'yesterday' :
        d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      msg += ' Last updated ' + when + ' at ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.';
    }
    $('events-updated').textContent = msg;
  }
  function showEventsNote(places) {
    $('events-note').textContent = places.length ? 'From ' + listJoin(places) + '.' : 'Around you and your nearby cities.';
    fullNote($('events-note'));
  }
  function showEvents(places, events) {
    var today = new Date(); var iso = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    events = events.filter(function (e) { return !e.start || e.start >= iso; });
    showEventsNote(places);
    $('events-empty').hidden = true; $('events-loading').hidden = true;
    renderEvents(events);
    $('events-count').textContent = events.length + ' upcoming';
    return events.length;
  }

  var eventsToken = 0;
  function loadEvents() {
    var token = ++eventsToken;
    renderOpenHouses();
    document.dispatchEvent(new CustomEvent('rv:area-changed'));
    $('events').innerHTML = ''; $('events-empty').hidden = true; $('events-loading').hidden = false;
    $('events-count').textContent = '';
    if (!state.profile || !state.profile.zip) {
      $('events-loading').hidden = true;
      eventsEmpty(['Add your ZIP code to see events near you.']);
      return;
    }
    var cached = readEventsCache(), shownCached = false;
    if (cached && cached.events && cached.events.length) {
      shownCached = showEvents(cached.places || [], cached.events) > 0;
      showEventsUpdated(cached.updated_at);
      // Saved less than a day ago: use it and don't ask the server again yet.
      if (shownCached && cached.recheck && Date.now() < cached.recheck) return;
      if (shownCached) $('events-count').textContent = 'Updating\u2026';
    }
    db.functions.invoke('local-events' + guestQuery(), { method: 'GET' }).then(function (r) {
      if (token !== eventsToken) return;
      $('events-loading').hidden = true;
      if (r.error) {
        if (shownCached) { $('events-count').textContent = $('events').children.length + ' upcoming'; return; }
        eventsEmpty(['We couldn\u2019t load events right now.', 'Try again in a few minutes.']); return;
      }
      var events = (r.data && r.data.events) || [];
      var evPlaces = (r.data && r.data.places) || [];
      if (r.data && r.data.configured === false) { showEventsNote(evPlaces); eventsEmpty(['Events are almost ready.', 'The events service still needs its key.']); return; }
      if (!events.length) {
        if (shownCached) { $('events-count').textContent = $('events').children.length + ' upcoming'; return; }
        showEventsNote(evPlaces);
        eventsEmpty(['No upcoming events saved for your area yet.', 'Events are looked up once a week, so check back in a few days.']); return;
      }
      showEvents(evPlaces, events);
      showEventsUpdated(r.data.updated_at);
      writeEventsCache(r.data);
    });
  }

  function loadProfile() {
    return db.from('profiles').select('display_name, first_name, last_name, hobbies, hobbies_other, age_group, job_field, bio, phone, languages, years_here, pets, show_on_page, zip, nearby_places').eq('id', state.user.id).maybeSingle()
      .then(function (r) {
        state.profile = r.data || { display_name: null, zip: null, nearby_places: [] };
        state.profile.nearby_places = state.profile.nearby_places || [];
      });
  }

  wireZipHint($('zip-form').zip, $('zip-change-hint'));

  // Landing page film: plays on its own, muted and looping; the button pauses it. Off for people who ask for less motion.
  (function () {
    var v = $('hl-video'), b = $('hl-pause');
    if (!v || !b) return;
    function mark() {
      var paused = v.paused;
      b.setAttribute('aria-pressed', paused ? 'true' : 'false');
      b.setAttribute('aria-label', paused ? 'Play the intro film' : 'Pause the intro film');
      b.classList.toggle('is-paused', paused);
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { v.removeAttribute('autoplay'); v.pause(); }
    b.addEventListener('click', function () { if (v.paused) { v.play().catch(function () {}); } else { v.pause(); } });
    v.addEventListener('play', mark); v.addEventListener('pause', mark); mark();
    // Sound: a click on the film or on "Play with sound" grows the film big over the page (like framer.com)
    // and plays it from the start with music. When it ends, or on Close, Esc or a click outside, it
    // shrinks back into place and goes on looping quietly.
    var snd = $('hl-sound'), film = v.parentNode, shade = $('hl-theater'), shut = $('hl-film-close');
    var big = false, spot = null, still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function markSound() {
      var on = !v.muted;
      snd.setAttribute('aria-pressed', on ? 'true' : 'false');
      snd.classList.toggle('is-on', on); film.classList.toggle('is-quiet', !on);
      snd.querySelector('span').textContent = on ? 'Sound off' : 'Play with sound';
    }
    function place(r) { film.style.top = r.top + 'px'; film.style.left = r.left + 'px'; film.style.width = r.width + 'px'; film.style.height = r.height + 'px'; }
    function target() {
      var w = Math.min(window.innerWidth * 0.92, (window.innerHeight * 0.86) * 16 / 9, 1400), h = w * 9 / 16;
      return { top: (window.innerHeight - h) / 2, left: (window.innerWidth - w) / 2, width: w, height: h };
    }
    var byHover = false, leaveT = null, armed = true, hoverOK = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    function playMusic() { v.muted = false; v.loop = false; v.currentTime = 0; v.play().catch(function () {}); markSound(); byHover = false; }
    function grow(sound) {
      if (big) { if (sound && v.muted) playMusic(); return; }
      big = true; byHover = !sound;
      var r = film.getBoundingClientRect();
      spot = document.createElement('div'); spot.className = 'hl-film-spot';   // keeps the film's place in the layout
      film.parentNode.insertBefore(spot, film);
      place(r); film.classList.add('is-floating'); shade.hidden = false;
      void film.offsetWidth;                     // start the move from where it sits now
      film.classList.add('is-big'); shade.classList.add('is-on'); place(target());
      shut.hidden = false; document.body.classList.add('hl-film-open');
      if (sound) { playMusic(); setTimeout(function () { shut.focus(); }, still ? 0 : 450); }
    }
    function shrink() {
      if (!big) return; big = false; byHover = false; clearTimeout(leaveT);
      v.muted = true; v.loop = true; markSound();
      film.classList.remove('is-big'); shade.classList.remove('is-on'); shut.hidden = true;
      place(spot.getBoundingClientRect());
      setTimeout(function () {
        film.classList.remove('is-floating'); film.removeAttribute('style'); film.setAttribute('style', '--d:2');
        if (spot) { spot.remove(); spot = null; } shade.hidden = true; document.body.classList.remove('hl-film-open');
        if (v.paused) v.play().catch(function () {});
        if (!film.matches(':hover')) armed = true;
      }, still ? 0 : 480);
    }
    snd.addEventListener('click', function (e) { e.stopPropagation(); if (big && !v.muted) shrink(); else grow(true); });
    v.addEventListener('click', function () { if (!big || v.muted) grow(true); });
    shut.addEventListener('click', shrink);
    shade.addEventListener('click', shrink);
    // Pointing at the film (computers) opens it big, silent; clicking then adds the music.
    // Leaving it shrinks it back, unless the music is playing.
    if (hoverOK) {
      film.addEventListener('mouseenter', function () { clearTimeout(leaveT); if (!big && !spot && armed) grow(false); });
      film.addEventListener('mouseleave', function () {
        clearTimeout(leaveT);
        if (!big && !spot) { armed = true; return; }   // pointer has left the small film: hovering may open it again
        leaveT = setTimeout(function () { if (big && byHover && !film.matches(':hover')) { armed = false; shrink(); } }, still ? 150 : 600);
      });
    }
    document.addEventListener('keydown', function (e) { if (big && e.key === 'Escape') shrink(); });
    window.addEventListener('resize', function () { if (big) place(target()); });
    markSound();
    v.addEventListener('ended', function () { shrink(); v.currentTime = 0; });
  })();

  // Landing page: parts glide in as they scroll into view (Framer-style). Everything shows at once
  // for people who ask for less motion, or in browsers without IntersectionObserver.
  (function () {
    var items = document.querySelectorAll('#home-lp [data-reveal]');
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !('IntersectionObserver' in window)) { items.forEach(function (el) { el.classList.add('is-in'); }); return; }
    document.documentElement.classList.add('hl-motion');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  })();
  // Everything local: each box opens a snapshot of that part of the page for San Francisco.
  (function () {
    var box = $('hl-snapbox'); if (!box) return;
    var img = $('hl-snap-img'), last = null;
    document.querySelectorAll('#home-lp [data-snap]').forEach(function (t) {
      t.addEventListener('click', function () {
        last = t;
        $('hl-snap-title').textContent = t.getAttribute('data-snap-title');
        img.src = 'assets/snapshots/sf-' + t.getAttribute('data-snap') + '.jpg';
        img.alt = 'Snapshot of ' + t.getAttribute('data-snap-title') + ' on LocalConnect for San Francisco';
        box.showModal();
      });
    });
    function close() { box.close(); }
    box.querySelector('.hl-snap-close').addEventListener('click', close);
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    box.addEventListener('close', function () { if (last) last.focus(); });
    $('hl-snap-go').addEventListener('click', function () { close(); var z = document.querySelector('#hl-zip input'); window.scrollTo({ top: 0, behavior: 'smooth' }); if (z) setTimeout(function () { z.focus(); }, 400); });
  })();
  // Everything local: each picture card is a short video of that part of the San Francisco page.
  // They play while on screen and pause when scrolled away; people who ask for less motion see a still picture.
  (function () {
    var vids = document.querySelectorAll('#home-lp .hl-tile-vid');
    if (!vids.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var v = en.target;
        if (en.isIntersecting) {
          if (v.preload === 'none') { v.preload = 'auto'; v.currentTime = (+v.getAttribute('data-i') || 0) * 0.9; }   // start each one a little later so they don't move in step
          v.play().catch(function () {});
        } else { v.pause(); }
      });
    }, { threshold: 0.35 });
    vids.forEach(function (v, i) { v.setAttribute('data-i', i); io.observe(v); });
  })();
  // Landing page film: keep it whole (16:9, never cropped) while its top lines up with the kicker and its
  // bottom with the buttons. The film column's width follows the height of the text beside it.
  (function () {
    var hero = document.querySelector('#home-lp .hl-hero'); if (!hero) return;
    var kick = hero.querySelector('.hl-kicker'), form = $('hl-zip');
    function fit() {
      if (window.innerWidth < 1100 || $('home-lp').hidden) { hero.style.gridTemplateColumns = ''; return; }
      // A wider film narrows the text, which makes it taller, so find the width where they meet.
      function gap(w) {
        hero.style.gridTemplateColumns = 'minmax(0, 1fr) ' + w + 'px';
        var h = form.getBoundingClientRect().bottom - kick.getBoundingClientRect().top;
        return h * 16 / 9 - w;
      }
      // Try film widths across the range and keep the one whose 16:9 height best matches the text.
      var best = 0, bestErr = Infinity, hi = Math.round(hero.clientWidth * 0.62);
      for (var w = 380; w <= hi; w += 10) { var e = Math.abs(gap(w)); if (e < bestErr) { bestErr = e; best = w; } }
      for (var w2 = best - 9; w2 <= best + 9; w2++) { var e2 = Math.abs(gap(w2)); if (e2 < bestErr) { bestErr = e2; best = w2; } }
      gap(best);
    }
    window.addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    new MutationObserver(fit).observe($('home-lp'), { attributes: true, attributeFilter: ['hidden'] });
    fit();
  })();
  // Landing page ZIP box: go to the town view and run the header's ZIP form with this ZIP.
  $('hl-zip').addEventListener('submit', function (e) {
    e.preventDefault();
    var zip = e.target.zip.value.trim();
    if (!validZip(zip)) { $('hl-zip-err').textContent = 'Enter a 5-digit ZIP code.'; $('hl-zip-err').hidden = false; return; }
    $('hl-zip-err').hidden = true;
    setView('preview');
    $('zip-change').value = zip;
    if ($('zip-form').requestSubmit) $('zip-form').requestSubmit(); else $('zip-form').dispatchEvent(new Event('submit', { cancelable: true }));
  });
  $('zip-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, zip = f.zip.value.trim(), hint = $('zip-change-hint'), btn = f.querySelector('button');
    if (!validZip(zip)) { hint.textContent = 'Enter a 5-digit ZIP code.'; hint.className = 'hint bad'; return; }
    btn.disabled = true;
    if (!state.user) {
      lookupZip(zip).then(function (p) {
        if (!p) throw new Error('We don’t recognize that ZIP code.');
        try { localStorage.setItem('lc-guest-zip', zip); } catch (e2) { /* storage off */ }
        f.reset(); hint.textContent = 'Showing ' + titleCase(p.city) + '.'; hint.className = 'hint ok';
        $('top-settings').classList.remove('area-open'); $('area-toggle').setAttribute('aria-expanded', 'false');
        return setGuestZip(zip);
      }).catch(function (err) {
        hint.textContent = (err && err.message) || 'Couldn’t change the ZIP. Try again.'; hint.className = 'hint bad';
      }).finally(function () { btn.disabled = false; });
      return;
    }
    var moved = zip !== state.profile.zip;
    lookupZip(zip).then(function (p) {
      if (!p) throw new Error('We don’t recognize that ZIP code.');
      // A new ZIP means a new set of neighbors: clear the old nearby cities.
      var changes = moved ? { zip: zip, nearby_places: [] } : { zip: zip };
      return db.from('profiles').update(changes).eq('id', state.user.id);
    }).then(function (r) {
      if (r.error) throw r.error;
      state.profile.zip = zip;
      if (moved) state.profile.nearby_places = [];
      f.reset(); hint.textContent = 'Updated.'; hint.className = 'hint ok';
      if (moved) { $('places-hint').textContent = 'Pick up to 5 cities near your new ZIP.'; $('places-hint').className = 'hint'; }
      return renderPlace().then(function () {
        loadNews(); loadEvents();
        return loadNearbyOptions().then(function () {
          if (!moved) return;
          var picker = $('places-picker');
          picker.open = true;
          picker.querySelector('summary').focus({ preventScroll: true });
          picker.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
      });
    }).catch(function (err) {
      hint.textContent = (err && err.message) || 'Couldn’t update your ZIP. Try again.'; hint.className = 'hint bad';
    }).finally(function () { btn.disabled = false; });
  });

  function listJoin(items) {
    if (items.length < 2) return items.join('');
    return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  }

  // ---------- Nearby cities picker ----------
  var MAX_PLACES = 5;
  var homeState = '';

  // Saved values are "City, ST"; older ones may be a bare name (home state).
  function placeKey(value) {
    var m = String(value).match(/^(.*\S),\s*([A-Z]{2})$/);
    return (m ? m[1] + ', ' + m[2] : value + ', ' + homeState).toLowerCase();
  }

  function updatePickerSummary() {
    var boxes = Array.prototype.slice.call(document.querySelectorAll('#places-options input'));
    var chosen = boxes.filter(function (b) { return b.checked; });
    boxes.forEach(function (b) { if (!b.checked) b.disabled = chosen.length >= MAX_PLACES; });
    var text = chosen.length
      ? chosen.map(function (b) { return b.getAttribute('data-name'); }).join(', ')
      : 'Choose up to ' + MAX_PLACES;
    $('places-summary-text').textContent = text;
    $('places-summary').title = chosen.length ? text : '';
  }

  function renderPicker(options) {
    var box = $('places-options');
    box.innerHTML = '';
    var saved = (state.profile.nearby_places || []);
    var savedKeys = saved.map(placeKey);
    var seen = {};
    // Saved places that aren't among the nearest still show (and stay ticked).
    var all = options.map(function (o) { return { value: o.city + ', ' + o.state, name: o.city, miles: o.miles }; });
    saved.forEach(function (v) {
      if (!all.some(function (o) { return placeKey(o.value) === placeKey(v); })) {
        all.unshift({ value: v, name: String(v).replace(/,\s*[A-Z]{2}$/, ''), miles: null });
      }
    });
    if (!all.length) {
      box.innerHTML = '<p class="hint">No nearby cities found for this ZIP.</p>';
      updatePickerSummary();
      return;
    }
    all.forEach(function (o) {
      var key = placeKey(o.value);
      if (seen[key]) return; seen[key] = true;
      var label = document.createElement('label');
      var input = document.createElement('input');
      input.type = 'checkbox'; input.value = o.value; input.setAttribute('data-name', o.name);
      input.checked = savedKeys.indexOf(key) !== -1;
      input.addEventListener('change', updatePickerSummary);
      var name = document.createElement('span');
      var stateSuffix = /,\s*([A-Z]{2})$/.exec(o.value);
      name.textContent = o.name + (stateSuffix && stateSuffix[1] !== homeState ? ', ' + stateSuffix[1] : '');
      label.append(input, name);
      if (o.miles != null) {
        var mi = document.createElement('span'); mi.className = 'miles'; mi.textContent = o.miles + ' mi';
        label.appendChild(mi);
      }
      box.appendChild(label);
    });
    updatePickerSummary();
  }

  function loadNearbyOptions() {
    var zip = state.profile && state.profile.zip;
    if (!zip) { $('places-options').innerHTML = '<p class="hint">Add your ZIP code first.</p>'; return Promise.resolve(); }
    return lookupZip(zip).then(function (p) {
      homeState = p ? p.state : '';
      return db.rpc('nearby_cities', { p_zip: zip, p_limit: 15 });
    }).then(function (r) {
      renderPicker((r && r.data) || []);
    }).catch(function () {
      $('places-options').innerHTML = '<p class="hint bad">Couldn\u2019t load nearby cities.</p>';
    });
  }

  $('places-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var hint = $('places-hint'), btn = e.target.querySelector('button[type=submit]');
    var places = Array.prototype.slice.call(document.querySelectorAll('#places-options input:checked'))
      .map(function (b) { return b.value; }).slice(0, MAX_PLACES);
    btn.disabled = true;
    db.from('profiles').update({ nearby_places: places }).eq('id', state.user.id).then(function (r) {
      if (r.error) throw r.error;
      state.profile.nearby_places = places;
      $('places-picker').open = false;
      hint.textContent = places.length ? 'Saved. Adding their news\u2026' : 'Saved.';
      hint.className = 'hint ok';
      loadNews(); loadEvents();
    }).catch(function () {
      hint.textContent = 'Couldn\u2019t save. Try again.'; hint.className = 'hint bad';
    }).finally(function () { btn.disabled = false; });
  });

  // Close the picker when clicking elsewhere or pressing Escape.
  document.addEventListener('click', function (e) {
    var picker = $('places-picker');
    if (picker.open && !picker.contains(e.target)) picker.open = false;
  });
  document.addEventListener('keydown', function (e) {
    var picker = $('places-picker');
    if (e.key === 'Escape' && picker.open) { picker.open = false; picker.querySelector('summary').focus(); }
  });

  // ---------- Which screen ----------
  function render(session) {
    $('booting').hidden = true;
    state.user = session ? session.user : null;
    show($('welcome'), !state.user);
    if (state.user) {
      show($('landing'), false); show($('welcome'), false); state.guest = false; viewMode = 'preview'; deckStop();
      if ($('area-toggle-text')) $('area-toggle-text').textContent = 'Change ZIP & towns';
      document.body.classList.remove('on-landing', 'guest');
      if ($('guest-bar')) $('guest-bar').hidden = true;
      if ($('invite-btn')) $('invite-btn').hidden = false;
    }
    show($('dashboard'), !!state.user);
    show($('who'), !!state.user);
    show($('signout'), !!state.user);
    show($('change-pw'), !!state.user);
    show($('my-details'), !!state.user);
    show($('top-greeting'), !!state.user);
    show($('top-settings'), !!state.user);
    document.body.classList.toggle('signed-in', !!state.user);
    if ($('lcp-fab')) $('lcp-fab').hidden = !state.user;
    if ($('top-plans')) $('top-plans').hidden = !state.user;
    show($('places-form'), !!state.user);
    if (!state.user) {
      state.profile = null; setStreetZip(''); document.dispatchEvent(new CustomEvent('rv:signed-out'));
      // Signed out: back to the live preview (unless the sign-in screen is open), loaded fresh.
      guestStarted = false;
      signedOutView();
      return;
    }
    loadProfile().then(renderPlace).then(function () { loadNews(); loadEvents(); loadNearbyOptions(); });
  }

  var lastUserId;
  db.auth.onAuthStateChange(function (_event, session) {
    // Opened from a password reset email: signed in for this step, ask for the new password.
    if (_event === 'PASSWORD_RECOVERY') setTimeout(function () { openPw('Set a new password'); }, 0);
    var id = session ? session.user.id : null;
    // Supabase can report the same session twice on load (SIGNED_IN, then
    // INITIAL_SESSION); only redraw when the signed-in person actually changes.
    if (id === lastUserId) return;
    var first = lastUserId === undefined;
    lastUserId = id;
    render(session);
    if (first && !/^#sale-/i.test(location.hash)) window.scrollTo(0, 0);
  });
})();
