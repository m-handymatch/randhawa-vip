/* mylocalcircle.us: the member area (Dec 30): home, my page, messages, friends, photos, calendar, links, account */
(function () {
  'use strict';
  var db = window.supabase.createClient('https://pipzvzxcfvsxyiwmqpyv.supabase.co', 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN', { auth: { storageKey: 'mlc-auth', persistSession: true, autoRefreshToken: true } });
  var $ = function (id) { return document.getElementById(id); };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function initial(t) { return esc((String(t || '?').trim()[0] || '?').toUpperCase()); }
  function when(ts) { var d = new Date(ts), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  var me = null, friends = [], current = null, sub = null;

  function ic(n) { return '<svg aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  function toast(t) { var x = $('toast'); x.textContent = t; x.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { x.hidden = true; }, 3200); }
  function pic(path) { return db.storage.from('member-photos').getPublicUrl(path).data.publicUrl; }
  var prof = {}, site = null, biz = '', member = false, tab = '';
  function zipNow() { return (site && site.zip) || prof.zip || ''; }
  function firstName() { return prof.first_name || (site && site.title ? String(site.title).split(' ')[0] : '') || (me.email || '').split('@')[0]; }

  // someone who came to join or sign in from a button on the main page goes on to what they wanted (within the hour)
  function later() { var n = null; try { n = JSON.parse(localStorage.getItem('mlc-next') || 'null'); localStorage.removeItem('mlc-next'); } catch (e) { /* storage off */ } return n && T[n.to] && Date.now() - n.at < 36e5 ? '#' + n.to : '#home'; }

  // ---------- who is signed in ----------
  db.auth.getSession().then(function (r) {
    var s = r.data.session; if (!s) { location.replace('/mypage?signin=1&again=1'); return; }
    me = s.user;
    return Promise.all([
      db.from('profiles').select('first_name, last_name, display_name, zip').eq('id', me.id).maybeSingle(),
      db.from('member_sites').select('slug, title, about, city, state, zip, headshot, avatar, is_hidden, site, design, created_at, updated_at').eq('user_id', me.id),
      db.rpc('mlc_is_member', { u: me.id })
    ]).then(function (x) {
      prof = x[0].data || {}; var L = x[1].data || []; site = L.filter(function (q) { return q.site === 'mlc'; })[0] || null; var b = L.filter(function (q) { return q.site === 'lc'; })[0]; biz = b ? b.slug : ''; member = !!x[2].data;
      // names this member's page, so the page itself can offer them "Edit my page" (editing still needs the sign-in here)
      document.cookie = 'lc_page=' + (site ? site.slug : '') + (/(^|\.)mylocalcircle\.us$/.test(location.hostname) ? '; domain=.mylocalcircle.us' : '') + '; path=/; secure; samesite=lax; max-age=' + (site ? 31536000 : 0);
      shell(); document.body.classList.remove('loading'); go((location.hash || later()).slice(1)); if (member) start(); town();
    });
  }).catch(function () { document.body.classList.remove('loading'); $('home').innerHTML = '<div class="card need"><h2>This didn’t load</h2><p>Please check your connection and try again.</p><button type="button" class="btn" onclick="location.reload()">Try again</button></div>'; });
  db.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT' && !document.querySelector('#acc-delf:not([hidden])')) location.replace('/mypage?signin=1'); });

  function face() { return site && site.headshot ? '<img alt="" src="' + esc(pic(site.headshot)) + '">' : initial(firstName()); }
  function addr() { return site ? site.slug + '.mylocalcircle.us' : ''; }
  function shell() {
    feedMenu();
    $('me-av').innerHTML = face(); $('me-name').textContent = [prof.first_name, prof.last_name].filter(Boolean).join(' ') || (site && site.title) || 'Your account'; $('me-mail').textContent = me.email || '';
    $('top-edit').querySelector('span').textContent = site ? 'Edit my page' : 'Make my page';
    $('top-view').hidden = !site; if (site) $('top-view').href = 'https://' + addr() + '/';
  }

  // ---------- moving between screens ----------
  var T = { home: ['Home', ''], page: ['My page', 'Your public page and your private page, as they are now'], chat: ['Messages', 'Private chats with friends, and notes sent from your page'], friends: ['Friends', 'People in your circle'], media: ['Photos & videos', 'Your private album'], cal: ['Private calendar', 'Only you can see this'], book: ['Public calendar', 'Neighbors see these events on your page, and can ask for a time'], links: ['Saved links', 'Only you can see these'], costs: ['Costs & Expenses', 'Your running cost by day, week, month and year'], eats: ['My Favorite Places', 'Your own ranking of where to eat and drink'], outing: ['Plan an Outing', 'Golf, dinner, a movie or a hike: pick places and times, invite people, and vote'], play: ['Play with Friends', 'Chess, cards and puzzle races. Invite friends or anyone with a link'], security: ['Security', 'How to stay safe, what we do, and why you have a public and a private page'], place: ['Select general area', 'A general point on a map for your page, never your exact address'], account: ['Account', 'Your details and sign-in'] };
  // Dec 30: the town page's panels, one at a time. All but Your money and Dream builder can be shared on the member's public page (hidden until they share it).
  var FEEDS = [['politics', 'politics', 'Politics', 'Bills in Congress and your state'], ['laws', 'laws', 'New laws', 'New state and federal laws'], ['money', 'money', 'Your money', 'Markets, rates and currencies'], ['homes', 'sale', 'Open houses', 'Homes for sale near you'],
    ['cook', 'cook', 'Cooking', 'Cooking videos and recipes'], ['health', 'health', 'Health', 'Exercises, fitness and wellness news'], ['games', 'games', 'Games', 'Sudoku, chess, cards and more'], ['dream', 'dream', 'Dream builder & address check', 'Find areas that fit your budget, or check any address']];
  var feedZip = '';
  FEEDS.forEach(function (f) { T[f[0]] = [f[2], f[3]]; });
  T.schools = ['Schools & essentials', 'School districts, schools, groceries, food, libraries and medical care for any ZIP code or address'];
  T.alerts = ['Alerts', 'Weather, fire, earthquake and safety alerts for your town, county, state and the USA'];
  var SHARE = [['alerts', 'bell', 'Alerts', ''], ['book', 'cal', 'Public calendar', 'Your public events, and times neighbors can ask for'], ['place', 'town', 'Select general area', '']].concat(FEEDS.filter(function (f) { return f[0] !== 'money' && f[0] !== 'dream'; })), BUSY = {};
  FEEDS.push(['schools', 'town', 'Schools & essentials', '']);   // opened from the Homes panel; not one of the panels to share
  function secs() { var d = site && site.design; return d && Array.isArray(d.sections) ? d.sections : []; }
  function secOf(t) { return secs().filter(function (x) { return x && x.type === t; })[0]; }
  function shared(k) { if (k === 'alerts') return !!site && !(site.design && site.design.alerts === false); if (k === 'book') { var b = secOf('booking'); return !!(b && b.on); } if (k === 'place') { var lo = secOf('location'); return !!(lo && lo.on && (lo.address || lo.spot)); } var p = secOf('panels'); return !!(p && p.on && Array.isArray(p.show) && p.show.indexOf(k) >= 0); }
  function pill(k, name, eye) { var on = shared(k); return '<button type="button" class="sh' + (on ? ' on' : '') + '" data-share="' + k + '" aria-pressed="' + on + '"' + (BUSY[k] ? ' disabled' : '') + ' aria-label="' + esc(name) + ': ' + (on ? 'shared on your public page. Hide it' : 'hidden from your public page. Share it') + '" title="' + (on ? 'On your public page. Click to hide' : 'Not on your public page. Click to share') + '">' + (eye ? ic(on ? 'eye' : 'eyeoff') : on ? 'Shared' : 'Hidden') + '</button>'; }
  function feedMenu() {
    $('feeds').innerHTML = SHARE.filter(function (f) { return f[0] !== 'place'; }).map(function (f) { return '<div class="mi"><button type="button" data-tab="' + f[0] + '"' + (tab === f[0] ? ' aria-current="page"' : '') + '>' + ic(f[1]) + '<span>' + f[2] + '</span></button>' + pill(f[0], f[2], true) + '</div>'; }).join('');
    var h = $('h-share'); if (h) h.innerHTML = '<div class="cardhead"><h2><span class="ci c-share">' + ic('eye') + '</span>Choose what neighbors see</h2><p class="note">Click to share or hide it on your page</p></div><ul>' + SHARE.map(function (f) { return '<li>' + ic(f[1]) + '<a href="#' + f[0] + '">' + f[2] + '</a>' + pill(f[0], f[2]) + '</li>'; }).join('') + '</ul>';
  }
  function kit() { return window.PageKit ? Promise.resolve(window.PageKit) : new Promise(function (ok, bad) { var c = document.createElement('script'); c.src = '/assets/pagekit.js?v=20261231c'; c.onload = function () { ok(window.PageKit); }; c.onerror = bad; document.head.appendChild(c); }); }
  // share or hide one thing: always works on the page as saved right now, so nothing edited elsewhere is lost
  function share(k) {
    if (!site) { toast('Make your page first, then you can share this on it.'); return; } if (BUSY[k]) return; if (k === 'place' && !shared(k)) { var l0 = secOf('location'); if (!(l0 && (l0.address || l0.spot))) { go('place'); toast('Tap the map to choose your area first.'); return; } } var on = !shared(k), nm = SHARE.filter(function (f) { return f[0] === k; })[0][2]; BUSY[k] = 1; feedMenu();
    share.q = (share.q || Promise.resolve()).then(function () { return Promise.all([kit(), db.from('member_sites').select('design, page_type, is_agent, title, about, city, state, zip').eq('slug', site.slug).maybeSingle()]); }).then(function (r) {
      if (r[1].error || !r[1].data) throw 0; var d = r[0].normalize(r[1].data.design, r[1].data), L = d.sections, at = function (t) { for (var i = 0; i < L.length; i++) if (L[i].type === t) return i; return -1; };
      if (k === 'alerts') d.alerts = on;
      else if (k === 'book') { if (at('booking') < 0) throw 0; L[at('booking')].on = on; }
      else if (k === 'place') { if (at('location') < 0) throw 0; L[at('location')].on = on; }
      else {
        var p = L[at('panels')]; if (!p) { p = { id: 'panels', type: 'panels', on: true, title: 'From my town', show: [] }; var i = at('happenings') >= 0 ? at('happenings') + 1 : at('contact'); L.splice(i < 0 ? L.length : i, 0, p); }
        var S = (p.on && Array.isArray(p.show) ? p.show : []).filter(function (x) { return x !== k; }); if (on) S.push(k);
        p.show = SHARE.map(function (f) { return f[0]; }).filter(function (x) { return S.indexOf(x) >= 0; }); p.on = p.show.length > 0;
      }
      return db.from('member_sites').update({ design: d }).eq('slug', site.slug).select('design').maybeSingle().then(function (u) { if (u.error || !u.data) throw 0; site.design = u.data.design; toast((k === 'place' ? 'Your location' : nm) + (/^(alerts|laws|homes|games)$/.test(k) ? ' are ' : ' is ') + (on ? 'now on your public page' : 'hidden from your public page')); var f = document.querySelector('#home .view iframe'); if (f) f.src = f.src; });
    }).catch(function () { toast('That didn’t save. Please try again.'); }).then(function () { delete BUSY[k]; feedMenu(); if (tab === 'book') book(); if (k === 'book' && tab === 'home') homeCal(); });
  }
  // the same alert boxes as the town page, for the member's ZIP; the local list opens by itself
  function alertPane() {
    var b = $('alerts'), z = zipNow(), openIt = function (n) { var x = document.querySelector('#mlc-alertbar [data-p="local"]'); if (x) { if (tab === 'alerts' && x.getAttribute('aria-expanded') !== 'true') x.click(); } else if (n < 40) setTimeout(function () { openIt(n + 1); }, 150); };
    if (!/^\d{5}$/.test(z)) { b.innerHTML = '<div class="card need">' + ic('town') + '<h2>Add your ZIP code</h2><p>We use it to show alerts near you.</p><button type="button" class="btn" data-tab="account">Go to Account</button></div>'; return; }
    window.__mlcZip = z; if (b.querySelector('.mlc-alerthost')) document.dispatchEvent(new CustomEvent('mlc-zip-change', { detail: z }));
    else {
      b.innerHTML = '<div class="mlc-alerthost"></div>'; var c = document.createElement('link'); c.rel = 'stylesheet'; c.href = '/assets/mlc/alerts.css?v=20261230a'; document.head.appendChild(c);
      var j = document.createElement('script'); j.src = '/assets/mlc/alertbar.js?v=20261230p1'; document.head.appendChild(j);
    }
    setTimeout(function () { openIt(0); }, 60);
  }
  // the public calendar: the same calendar as the private one, holding the events neighbors see, with the booking hours beside it
  function book() {
    if (!site) { $('book').innerHTML = '<div class="card need">' + ic('cal') + '<h2>Make your page first</h2><p>Your public calendar sits on your page, so neighbors can see your events and ask for a time.</p><a class="btn" href="/mypage?edit=1">Make my page</a></div>'; return; }
    var on = shared('book'), b = $('book').querySelector('.pubbar') || $('book').insertBefore(document.createElement('p'), $('book').firstChild); b.className = 'pubbar' + (on ? ' on' : '');
    b.innerHTML = ic(on ? 'eye' : 'eyeoff') + '<span>' + (on ? (site.is_hidden ? '<b>Shared, but your whole page is hidden.</b> Neighbors can’t see it yet.' : '<b>On your page.</b> Neighbors see the events you add here.') : '<b>Not on your page yet.</b> Share it when you’re ready for neighbors to see it.') + '</span>' + pill('book', 'Public calendar');
    showCal(true);
  }
  // the general area: saved in the page's Location section, on a fresh copy of the page so nothing edited elsewhere is lost
  function placePane() {
    if (!site) { $('place').innerHTML = '<div class="card need">' + ic('town') + '<h2>Make your page first</h2><p>Your general area shows on your page.</p><a class="btn" href="/mypage?edit=1">Make my page</a></div>'; return; }
    window.MLCPlace.show($('place'), {
      toast: toast, spot: function () { var l = secOf('location'), p = l && l.spot; return p && isFinite(p.lat) && isFinite(p.lon) ? { lat: +p.lat, lon: +p.lon, mi: +p.mi || 1 } : null; },
      near: function () { var z = zipNow(); return /^\d{5}$/.test(z) ? db.rpc('town_points', { p_zip: z, p_names: [] }).then(function (r) { var h = (r.data || []).filter(function (x) { return x.home; })[0] || (r.data || [])[0]; return h ? [h.lat, h.lon] : null; }, function () { return null; }) : Promise.resolve(null); },
      save: function (p) {
        var w = (share.q || Promise.resolve()).then(function () { return Promise.all([kit(), db.from('member_sites').select('design, page_type, is_agent, title, about, city, state, zip').eq('slug', site.slug).maybeSingle()]); }).then(function (r) {
          if (r[1].error || !r[1].data) throw 0; var d = r[0].normalize(r[1].data.design, r[1].data), L = d.sections, l = L.filter(function (x) { return x.type === 'location'; })[0];
          if (!l) { if (!p) return; l = { id: 'location', type: 'location', on: true, title: 'Location', address: '', note: '' }; var c = L.map(function (x) { return x.type; }).indexOf('contact'); L.splice(c < 0 ? L.length : c, 0, l); }
          if (p) { l.spot = p; l.on = true; } else { delete l.spot; if (!l.address) l.on = false; }
          return db.from('member_sites').update({ design: d }).eq('slug', site.slug).select('design').maybeSingle().then(function (u) { if (u.error || !u.data) throw 0; site.design = u.data.design; feedMenu(); var f = document.querySelector('#home .view iframe'); if (f) f.src = f.src; });
        });
        share.q = w.catch(function () { /* told by the screen itself */ }); return w;
      }
    });
  }
  function hours() {
    var b = secOf('booking'), R = b && b.rows || [];
    return '<div class="card cl-bk0"><h3>Times neighbors can ask for</h3><dl class="hrs">' + R.map(function (x) { return '<dt>' + esc(String(x.day).slice(0, 3)) + '</dt><dd>' + esc(x.hours || 'Closed') + '</dd>'; }).join('') + '</dl>' + (b && b.slot ? '<p class="note">' + esc(b.slot) + ' minutes each. Requests show at the top.</p>' : '') + '<a class="btn ghost sm" href="/mypage?edit=1">' + ic('edit') + 'Change hours</a>' + (CAL.bookable() ? '<button type="button" class="btn ghost sm" data-copybook>' + ic('copy') + 'Copy link</button>' : '') + '</div>';
  }
  function isFeed(t) { return FEEDS.some(function (f) { return f[0] === t; }); }
  function feedQuiet() { var f = $('feed').querySelector('iframe'); if (f && f.contentWindow) f.contentWindow.postMessage({ type: 'mlc-only', what: '' }, location.origin); }   // stop any video when leaving
  // The town page's files keep one address between releases, so a browser can hold an old copy. Once per release, fetch them again first.
  var REL = '20261231e';
  function fresh(u) { return fresh.p = fresh.p || fresh1(u); }
  function fresh1(u) {
    try { if (localStorage.getItem('mlc-rel') === REL) return Promise.resolve(); } catch (e) { return Promise.resolve(); }
    var work = fetch(u).then(function (r) { return r.text(); }).then(function (h) {
      var L = (h.match(/\/assets\/mlc\/[\w.-]+\.(?:js|css)\?v=[\w-]+/g) || []).filter(function (x, i, a) { return a.indexOf(x) === i; }); if (!L.length) return;
      return Promise.all(L.map(function (x) { return fetch(x, { cache: 'reload' }).then(function (r) { if (!r.ok) throw 0; return r.text(); }); })).then(function () { localStorage.setItem('mlc-rel', REL); });
    }).catch(function () { /* the saved copy still works */ });
    return Promise.race([work, new Promise(function (ok) { setTimeout(ok, 6000); })]);
  }
  function feed(t) {
    var z = zipNow(), box = $('feed'), f = box.querySelector('iframe');
    if (!/^\d{5}$/.test(z)) { box.innerHTML = '<div class="card need">' + ic('town') + '<h2>Add your ZIP code</h2><p>We use it to show what’s near you.</p><button type="button" class="btn" data-tab="account">Go to Account</button></div>'; return; }
    if (f && feedZip === z) { f.title = T[t][0]; if (f.dataset.on) toFeed(f, t); f.dataset.what = t; return; }
    feedZip = z; box.innerHTML = '<iframe class="feed" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>'; f = box.firstChild; f.title = T[t][0]; f.dataset.what = t;
    f.addEventListener('load', function () { f.dataset.on = 1; toFeed(f, f.dataset.what); }); fresh('/' + z + '?embed=1').then(function () { f.src = '/' + z + '?embed=1&only=' + t; });
  }
  function go(t) {
    if (t === 'more') { document.body.classList.toggle('menu'); return; } document.body.classList.remove('menu');
    if (!T[t]) t = 'home'; if (isFeed(tab) && !isFeed(t)) feedQuiet(); if (tab === 'home' && t !== 'home') { var mf = document.querySelector('#h-money iframe[data-on]'); if (mf) mf.contentWindow.postMessage({ type: 'mlc-only', what: '' }, location.origin); } if (tab === 'alerts' && t !== tab) { var ax = document.querySelector('#mlc-alertpanel:not([hidden]) .ab-x'); if (ax) ax.click(); } if (tab === 'page' && t !== 'page') $('page').innerHTML = ''; tab = t; var need = !member && /^(chat|friends|media)$/.test(t);
    document.querySelectorAll('[data-tab]').forEach(function (b) { if (b.dataset.tab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    document.querySelectorAll('[data-pane]').forEach(function (p) { p.hidden = p.dataset.pane !== (need ? 'need' : isFeed(t) ? 'feed' : t); });
    var h = new Date().getHours(); $('title').textContent = t === 'home' ? (h < 5 ? 'Hello' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening') + ', ' + firstName() : T[t][0];
    $('subtitle').textContent = t === 'home' ? new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + (site && site.city ? ' · ' + site.city + (site.state ? ', ' + site.state : '') : '') : T[t][1];
    document.title = T[t][0] + ' · My Local Circle'; if (location.hash.slice(1) !== t) history.replaceState(null, '', '#' + t); scrollTo(0, 0);
    if (need) return;
    if (t === 'home') home(); if (t === 'page') pageView(); if (t === 'media') loadMine(); if (t === 'links') loadLinks(); if (t === 'friends') loadFriends(); if (t === 'chat') { loadNotes(); drawChatSide(); } if (t === 'cal') cal(); if (t === 'account') account(); if (t === 'book') book(); if (t === 'place') placePane(); if (t === 'security') window.MLCSecurity.show($('security'), INBOX); if (t === 'outing') window.MLCOuting.show($('outing'), INBOX); else window.MLCOuting.stop(); if (t === 'play') window.MLCPlay.show($('play'), INBOX); else window.MLCPlay.stop(); if (t === 'eats') window.MLCEats.show($('eats'), INBOX); if (t === 'costs') window.MLCCosts.show($('costs'), INBOX); if (t === 'alerts') alertPane(); if (isFeed(t)) feed(t);
  }
  document.addEventListener('click', function (e) {
    var w = e.target.closest('[data-share]'); if (w) { share(w.dataset.share); return; }
    var b = e.target.closest('[data-tab]'); if (b) { e.preventDefault(); go(b.dataset.tab); return; }
    if (document.body.classList.contains('menu') && !e.target.closest('#nav')) document.body.classList.remove('menu');
    var c = e.target.closest('[data-copy]'); if (c) navigator.clipboard.writeText('https://' + addr() + '/').then(function () { toast('Address copied'); }, function () { toast(addr()); });
    if (e.target.closest("[data-out]")) db.auth.signOut({ scope: "local" }).catch(function () {}).then(function () { try { localStorage.removeItem("mlc-auth"); } catch (x) { /* off */ } location.replace("/"); });
  });
  // keep an open tab on the newest version: look when the tab comes back into view and every 5 minutes; reload unless something is being written
  (function () {
    var me = (document.querySelector('script[src*="/circle.js"]') || {}).src || '', at = 0, due = false; me = (me.match(/v=([\w-]+)/) || [])[1]; if (!me || window.top !== window) return;
    var busy = function () { return !!document.querySelector('dialog[open]') || Array.prototype.some.call(document.querySelectorAll('textarea'), function (t) { return t.value.trim() && t.offsetParent; }) || /^(INPUT|TEXTAREA|SELECT|IFRAME)$/.test((document.activeElement || {}).tagName || '') || tab === 'place'; };
    var look = function () {
      if (document.hidden) return; if (due) { if (!busy()) location.reload(); return; } if (Date.now() - at < 60000) return; at = Date.now();
      fetch('/assets/mlc/circle', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (h) { var v = (h.match(/\/circle\.js\?v=([\w-]+)/) || [])[1]; if (v && v !== me) { due = true; look(); } }).catch(function () { /* offline */ });
    };
    document.addEventListener('visibilitychange', look); addEventListener('focus', look); setInterval(look, 3e5);
  })();
  // a screen's name in the address is also an element here, so the browser would jump to it and hide the greeting: start at the top until the member scrolls
  (function () { var own = false, f = function () { if (own) return; if (scrollY) scrollTo(0, 0); }; ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (k) { addEventListener(k, function () { own = true; }, { once: true, passive: true }); }); addEventListener('scroll', f); addEventListener('load', f); setTimeout(function () { own = true; removeEventListener('scroll', f); }, 5000); })();
  addEventListener('hashchange', function () { var t = location.hash.slice(1); if (T[t] && t !== tab) go(t); });

  // ---------- home ----------
  function preview() { return '<div class="shot"><div class="chrome"><i></i><i></i><i></i><span>' + ic('lock') + esc(addr()) + '</span></div><div class="view"><iframe title="Preview of your page" src="https://' + esc(addr()) + '/" tabindex="-1" loading="lazy" scrolling="no"></iframe><a href="https://' + esc(addr()) + '/" target="_blank" rel="noopener" aria-label="Open your page"></a></div></div>'; }
  var homeAddr = null;   // an address typed on the home page, handed to the Address check once
  function toFeed(f, t) { var m = { type: 'mlc-only', what: t }; if (t === 'dream' && homeAddr !== null) m.addr = homeAddr; homeAddr = null; f.contentWindow.postMessage(m, location.origin); }
  function home() {
    var h = $('home'); if (!h.firstChild) {
      h.innerHTML = '<p class="zone pub">' + ic('globe') + '<b>Public view</b><span>' + (site ? (site.is_hidden ? 'Hidden right now, so neighbors can’t see it' : 'What neighbors see') : 'You don’t have a page yet') + '</span></p><div class="hero card">' + (site ? preview() + '<div class="about"><span class="tag ' + (site.is_hidden ? 'off' : 'on') + '">' + (site.is_hidden ? 'Hidden' : 'Live') + '</span><h2>' + esc(site.title || 'Your page') + '</h2><button type="button" class="addr" data-copy title="Copy the address">' + esc(addr()) + ic('copy') + '</button><p>' + esc(site.about ? String(site.about).slice(0, 170) + (site.about.length > 170 ? '…' : '') : 'Add a few words about yourself so neighbors know who you are.') + '</p><div class="row"><a class="btn" href="/mypage?edit=1">' + ic('edit') + 'Edit page</a><a class="btn ghost" href="https://' + esc(addr()) + '/" target="_blank" rel="noopener">' + ic('open') + 'View</a></div></div>'
          : '<div class="about wide"><span class="tag">Free</span><h2>Make your own page</h2><p>Pick a name and get your own web address, yourname.mylocalcircle.us, with photos, a few words about you and a way for neighbors to say hello. It also opens up messages, friends and photo sharing.</p><div class="row"><a class="btn" href="/mypage?edit=1">Make my page</a></div></div>') + '</div>' +
        (site ? '<div class="card" id="h-share"></div><div class="trio"><div class="card" id="h-pub"></div><div class="card" id="h-sum"></div><div class="card" id="h-note"></div></div>' : '') +
        // Dec 30: a clear line, then the member's own things. Nothing below it is ever part of the public page.
        '<div class="line" role="separator" aria-label="Private from here"><span>' + ic('lock') + '<b>Only you can see this</b><i>Never shown on your public page</i></span></div>' +
        '<div class="mine"><div class="card" id="h-homes"><div class="cardhead"><h2><span class="ci c-homes">' + ic('home') + '</span>Homes</h2><span class="hact"><a class="hdream" href="#dream">' + ic('dream') + 'Dream builder</a><a href="#dream" data-homemap>Open map</a></span></div>' +
          '<form data-haddr><label class="sr" for="h-addr">Check an address</label><div><input id="h-addr" autocomplete="off" placeholder="Check any address: street, city, state" required minlength="5"><button class="btn">Check</button></div></form>' +
          '<div class="hsz" id="h-sz" role="group" aria-label="Schools and essentials near you" hidden><div class="hszb"></div><button type="button" class="hex" id="h-ex" hidden></button><a class="hsza" href="#schools">See all</a></div></div>' +
          '<div class="card tools" id="h-blank"></div><div class="trio low"><div class="card" id="h-msgs"></div><div class="card" id="h-snote"></div><div class="card" id="h-cal"></div></div><div class="card" id="h-links"></div><div class="card" id="h-money"></div></div>';
      feedMenu(); homeMsgs(); homeSchools();
      // the other panels are at least as tall as Recent messages, and grow with what is in them
      var ms = $('h-msgs'), fit = function () { ['h-homes', 'h-blank', 'h-links', 'h-money'].forEach(function (id) { $(id).style.minHeight = ms.offsetHeight + 'px'; }); }; fit(); if (window.ResizeObserver) new ResizeObserver(fit).observe(ms);
      h.querySelector('[data-homemap]').addEventListener('click', function (e) { e.preventDefault(); homeAddr = ''; go('dream'); });
      h.querySelector('[data-haddr]').addEventListener('submit', function (e) { e.preventDefault(); homeAddr = $('h-addr').value.trim(); if (homeAddr) go('dream'); });
    }
    homeCal(); homeLinks(); homeMoney(); homeDesk(); homeShared(); homeTools();
  }
  // the small version of Schools & essentials by ZIP: same map, pins and buttons (schools.js), for the member's ZIP
  function homeSchools() {
    var w = $('h-sz'), z = zipNow(); if (!w || !/^\d{5}$/.test(z)) return; w.hidden = false;
    var K = 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN', js = function (u) { return new Promise(function (ok, bad) { var c = document.createElement('script'); c.src = u; c.onload = ok; c.onerror = bad; document.head.appendChild(c); }); }, gl = null;
    // an example address in this ZIP, pinned on the map, with a line of its data; a click opens its full report
    var hx = null, hm = null, pinIt = function () { if (!hx || !hm || !window.maplibregl) return; var e = document.createElement('div'); e.className = 'hpin'; e.textContent = '🏠'; new maplibregl.Marker({ element: e }).setLngLat([hx.lon, hx.lat]).addTo(hm); };
    fetch('/__fn/sample-home?zip=' + z).then(function (r) { return r.json(); }).then(function (r) {
      hx = r && r.home; var b = $('h-ex'); if (!hx || !b) return; var nm = hx.address.split(',')[0].toLowerCase().replace(/\b[a-z]/g, function (m) { return m.toUpperCase(); }), v = hx.value;
      b.innerHTML = '<b>🏠 Example: ' + esc(nm) + '</b><small>' + esc([hx.facts && hx.facts.flood, v ? 'typical home here ' + (v >= 1e6 ? '$' + (v / 1e6).toFixed(2) + 'M' : '$' + Math.round(v / 1000) + 'K') : ''].filter(Boolean).join(' · ')) + '</small>'; b.title = 'See the full report'; b.hidden = false;
      b.onclick = function () { homeAddr = ''; go('dream'); }; pinIt();
    }).catch(function () { /* the map is fine without it */ });
    var X = { mini: true, grow: function () { go('schools'); }, onMap: function (m) { hm = m; pinIt(); }, esc: esc, num: function (n) { return Number(n).toLocaleString('en-US'); }, SB: 'https://pipzvzxcfvsxyiwmqpyv.supabase.co', SBH: { apikey: K, Authorization: 'Bearer ' + K },
      miles: function (a, b, c, d) { var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 7917.6 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); },
      getJSON: function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); },
      openDlg: function (i, t, s, h) { var b = w.querySelector('.hszb'); b.innerHTML = h; return b; },
      loadMapLibre: function () { if (window.maplibregl) return Promise.resolve(); if (!gl) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css'; document.head.appendChild(l); gl = js('https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js'); } return gl; } };
    (window.MLCSchools ? Promise.resolve() : js('/assets/mlc/schools.js?v=20270102a')).then(function () { window.MLCSchools.open(X, z); }).catch(function () { w.hidden = true; });
  }
  function empty(i, t, a) { return '<div class="none">' + ic(i) + '<p>' + t + '</p>' + (a || '') + '</div>'; }
  // the Messages panel itself is inbox.js: friend chats and page notes in one list, answered in place
  function homeMsgs() {
    var b = $('h-msgs'); if (!b) return;
    if (!member && $('h-snote')) $('h-snote').innerHTML = '<div class="cardhead"><h2>Shared notes</h2></div>' + empty('people', 'Notes you share with friends open up once you have a page.');
    if (!member) { b.innerHTML = '<div class="cardhead"><h2>Messages</h2></div>' + empty('chat', 'Messages open up once you have a page.'); return; }
    window.MLCInbox.show(b, INBOX); homeDesk(); homeShared();
  }
  // Tools: buttons for the member's private tools (Costs first)
  function homeTools() {
    var b = $('h-blank'); if (!b) return; if (!b.firstChild) b.innerHTML = '<div class="cardhead"><h2><span class="ci c-tools">' + ic('tool') + '</span>Tools</h2><span class="dk-lock">' + ic('lock') + 'Only you</span></div><div class="tl"><button type="button" class="tp" data-tab="costs"><span class="ci c-cost">' + ic('money') + '</span><b>Costs &amp; Expenses</b><small id="tl-m"></small>' + ic('right') + '</button><button type="button" class="tp" data-tab="eats"><span class="ci c-eat">' + ic('cook') + '</span><b>My Favorite Places</b><small id="tl-e"></small>' + ic('right') + '</button><button type="button" class="tp" data-tab="outing"><span class="ci c-out">' + ic('pin') + '</span><b>Plan an Outing</b><small id="tl-o"></small>' + ic('right') + '</button><button type="button" class="tp" data-tab="play"><span class="ci c-play">' + ic('games') + '</span><b>Play with Friends</b><small id="tl-p"></small>' + ic('right') + '</button><button type="button" class="tp" data-tab="security"><span class="ci c-sec">' + ic('lock') + '</span><b>Security</b><small>Tips, and what we do</small>' + ic('right') + '</button></div><p class="note">More tools will go here.</p>';
    window.MLCCosts.totals(INBOX).then(function (T) { $('tl-m').textContent = T[2][1] + ' this month'; }); window.MLCEats.count(INBOX).then(function (t) { $('tl-e').textContent = t; }); window.MLCOuting.count(INBOX).then(function (t) { $('tl-o').textContent = t; }); window.MLCPlay.count(INBOX).then(function (t) { $('tl-p').textContent = t; });
  }
  // notes shared between friends (share.js)
  function homeShared() { if ($('h-snote') && member) window.MLCShare.show($('h-snote'), INBOX); }
  // the Summary box and Notes beside the public calendar (desk.js); private, though they sit in the upper half
  function homeDesk() { if ($('h-sum')) window.MLCDesk.show($('h-sum'), $('h-note'), INBOX); }
  var INBOX = {
    SB: 'https://pipzvzxcfvsxyiwmqpyv.supabase.co', zip: function () { return String(zipNow() || ''); },
    point: function (z) { return Promise.all([db.rpc('town_points', { p_zip: z, p_names: [] }), db.from('zip_zcta').select('city, state').eq('zip', z).maybeSingle()]).then(function (r) { var A = r[0].data || [], h = A.filter(function (x) { return x.home; })[0] || A[0], t = r[1].data || {}; return h && isFinite(h.lat) ? { lat: h.lat, lon: h.lon, city: t.city || h.city || h.name || '', state: t.state || h.state || '' } : null; }, function () { return null; }); },
    db: db, esc: esc, ic: ic, toast: toast, me: function () { return me; }, notes: function () { return notes; }, friends: function () { return friends; }, openSrc: function (q) { openSrc(q); },
    seen: function (x) { if (x.t === 'chat') db.rpc('mlc_mark_read', { p_other: x.id }).then(function () { loadFriends(true); }); else db.from('agent_leads').update({ is_read: true }).eq('id', x.id).then(function (r) { if (!r.error) loadNotes().then(homeMsgs); }); },
    calBtn: function (q) { return calBtn(q.k, q, q.line); }, toCal: function (k) { toCal(k); },
    changed: function () { window.MLCDesk.notes(); }, shareNote: function (n) { window.MLCShare.open(n); },
    toCalNow: function (q) { go('cal'); var x = window.MLCCal.make(q); if (q.own) { x.title = String(q.text).replace(/^[-*•\s]+/, '').slice(0, 80); x.note = ''; x.kind = 'me'; x.src = null; } if (q.link) { x.title = String(q.text).slice(0, 80); x.note = q.plan.slice(0, 500); x.place = q.place; x.link = q.link; } window.MLCCal.draft(x); }
  };
  $('home').addEventListener('click', function (e) {
    var g = function (k) { var x = e.target.closest('[data-' + k + ']'); return x && x.dataset[k]; }, v;
    if ((v = g('hchat'))) { go('chat'); box('friends'); openChat(v); } if ((v = g('hnote'))) { go('chat'); box('notes'); openNote(v); }
    if ((v = g('hday'))) { calDay = v; go(e.target.closest('#h-pub') ? 'book' : 'cal'); }
    if ((v = g('hacc'))) db.rpc('mlc_friend_respond', { p_other: v, p_accept: true }).then(function () { toast('You’re now friends'); loadFriends(); });
    if ((v = g('hdec'))) db.rpc('mlc_friend_respond', { p_other: v, p_accept: false }).then(loadFriends);
  });
  // the two calendars, same card: public above the line, private below it
  function homeCal() {
    if (!$('h-cal')) return; var now = new Date(), t = ymd(now), a = new Date(now.getFullYear(), now.getMonth(), 1), n = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    db.from('member_calendar').select('id, day, at_time, title, pub').gte('day', ymd(a)).order('day').order('at_time', { nullsFirst: true }).limit(400).then(function (r) { [['h-pub', true], ['h-cal', false]].forEach(function (c) {
      var b = $(c[0]), P = c[1], to = P ? '#book' : '#cal'; if (!b) return;
      var all = (r.data || []).filter(function (x) { return !!x.pub === P; }), L = all.filter(function (x) { return x.day >= t; }).slice(0, 3), has = {}, g = ''; all.forEach(function (x) { has[x.day] = 1; });
      'SMTWTFS'.split('').forEach(function (d) { g += '<i aria-hidden="true">' + d + '</i>'; }); for (var k = 0; k < a.getDay(); k++) g += '<span></span>';
      for (k = 1; k <= n; k++) { var d = ymd(new Date(now.getFullYear(), now.getMonth(), k)); g += '<button type="button" data-hday="' + d + '" class="' + (d === t ? 'now ' : '') + (has[d] ? 'has' : '') + '" aria-label="' + esc(pd(d).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) + (has[d] ? ', has plans' : '')) + '">' + k + '</button>'; }
      b.innerHTML = '<div class="cardhead"><h2><span class="ci ' + (P ? 'c-pub' : 'c-cal') + '">' + ic('cal') + '</span>' + (P ? 'Public calendar' : 'Private calendar') + '</h2><span class="hact">' + (P ? pill('book', 'Public calendar') : '<span class="dk-lock">' + ic('lock') + 'Only you</span>') + '</span></div><div class="calrow"><div class="mini"><b>' + now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) + '<a href="' + to + '">Open calendar</a>' + '</b><div>' + g + '</div></div><div class="next">' + (L.length ? '<ul class="dates">' + L.map(function (x) { var d = pd(x.day); return '<li><span class="d"><small>' + d.toLocaleDateString('en-US', { month: 'short' }) + '</small><b>' + d.getDate() + '</b></span><span><b>' + esc(x.title) + '</b><small>' + esc(dayWord(x.day) + (x.at_time ? ' · ' + tm(x.at_time) : '')) + '</small></span></li>'; }).join('') + '</ul>' : empty('cal', P ? 'No public events yet.' : 'Nothing planned yet.', '<a class="btn ghost sm" href="' + to + '">Add ' + (P ? 'an event' : 'a date') + '</a>')) + '</div></div>';
    }); });
  }
  function homeLinks() {
    var b = $('h-links'); if (!b) return;
    db.from('mlc_links').select('id, url, title, note').order('created_at', { ascending: false }).limit(60).then(function (r) {
      var L = (r.data || []).filter(function (l) { return /^https?:\/\//i.test(l.url); }), site1 = function (u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
      b.innerHTML = '<div class="cardhead"><h2><span class="ci c-links">' + ic('link') + '</span>Saved links</h2><a href="#links">' + (L.length ? 'See all' : 'Add a link') + '</a></div>' + (L.length ? '<ul class="hlinks">' + L.map(function (l) { var h = site1(l.url); return '<li><a href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer"><span class="av">' + initial(h) + '</span><span class="nm"><b>' + esc(l.title || h) + '</b><small>' + esc(l.note || h) + '</small></span>' + ic('open') + '</a></li>'; }).join('') + '</ul>' : empty('link', 'Drag a link here to keep it.', '<a class="btn ghost sm" href="#links">Save a link</a>'));
    });
  }
  var MK = null;
  // the main page's own Your money panel. When something in it opens bigger, the frame takes the whole window until that closes.
  function moneyFrame(b, z) {
    var f = b.querySelector('iframe'); if (f && f.dataset.zip === z) { if (f.dataset.on) f.contentWindow.postMessage({ type: 'mlc-only', what: 'money' }, location.origin); return; }
    b.className = 'card moneybox'; b.innerHTML = '<iframe title="Your money" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>'; f = b.firstChild; f.dataset.zip = z;
    f.addEventListener('load', function () {
      var d; try { d = f.contentDocument; } catch (e) { return; } if (!d || !d.querySelector('#pt-grid')) return; f.dataset.on = 1;
      var st = d.createElement('style'); st.textContent = 'html.pt-only #pt-grid > .pt-on { height: calc(100vh - 2px) !important; } html.lift #pt-grid { visibility: hidden; } html, body { background: transparent !important; }'; d.head.appendChild(st);
      new MutationObserver(function () { var on = !!d.querySelector('dialog[open]'); if (on === f.classList.contains('lift')) return; f.classList.toggle('lift', on); d.documentElement.classList.toggle('lift', on); document.documentElement.style.overflow = on ? 'hidden' : ''; }).observe(d.documentElement, { attributes: true, subtree: true, childList: true, attributeFilter: ['open'] });
    });
    fresh('/' + z + '?embed=1').then(function () { f.src = '/' + z + '?embed=1&only=money'; });
  }
  function homeMoney() {
    var b = $('h-money'); if (!b) return; if (/^\d{5}$/.test(zipNow())) return moneyFrame(b, zipNow());
    var head = '<div class="cardhead"><h2>Your money</h2><a href="#money">See more</a></div>', draw = function (x) {
      var F = {}, T = (x.treasury && x.treasury.list || []).filter(function (y) { return y.name === '10-year'; })[0], C = (x.crypto && x.crypto.list || []).filter(function (c) { return c.sym === 'BTC'; })[0]; (x.funds || []).forEach(function (f) { F[f.sym] = f; });
      var usd = function (v) { return '$' + Number(v).toLocaleString('en-US', v >= 1000 ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }, mv = function (p) { return { c: p > 0 ? 'up' : p < 0 ? 'dn' : '', t: (p > 0 ? '▲ ' : p < 0 ? '▼ ' : '') + Math.abs(p).toFixed(2) + '%' }; };
      var R = [['SPY', 'S&P 500'], ['QQQ', 'Nasdaq 100'], ['DIA', 'Dow Jones'], ['GLD', 'Gold']].filter(function (k) { return F[k[0]] && F[k[0]].price; }).map(function (k) { var f = F[k[0]]; return [k[1], usd(f.price) + ' · ' + k[0] + ' fund', mv(f.pct)]; });
      if (T) R.push(['10-year Treasury', 'Yield' + (T.bps != null ? ' · ' + (T.bps > 0 ? '+' : '') + T.bps + ' bps' : ''), { c: '', t: T.yield.toFixed(2) + '%' }]); if (C) R.push(['Bitcoin', usd(C.price) + ' · 24 hours', mv(C.pct)]);
      b.innerHTML = head + (R.length ? '<ul class="money">' + R.map(function (q) { return '<li><span><b>' + esc(q[0]) + '</b><small>' + esc(q[1]) + '</small></span><em class="' + q[2].c + '">' + q[2].t + '</em></li>'; }).join('') + '</ul><p class="note">Latest prices and change on the day. Finnhub, U.S. Treasury, CoinGecko.</p>' : '<p class="note">Prices aren’t available right now.</p>');
    };
    if (MK && Date.now() - MK.at < 3e5) return draw(MK.x); if (!b.firstChild) b.innerHTML = head + '<p class="note">Loading…</p>';
    fetch('https://pipzvzxcfvsxyiwmqpyv.supabase.co/functions/v1/markets').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (x) { MK = { at: Date.now(), x: x }; draw(x); }).catch(function () { if (!MK) b.innerHTML = head + '<p class="note">Prices aren’t available right now.</p>'; });
  }
  function town() {   // today's weather, at the top right
    var z = zipNow(); if (!/^\d{5}$/.test(z)) return;
    fetch('/api/mlc-wx?zip=' + z).then(function (r) { return r.json(); }).then(function (w) { var n = w.hourly && w.hourly[0]; if (n) { $('wx').hidden = false; $('wx').textContent = n.temp + '° ' + n.short; } }).catch(function () { /* no weather */ });
  }

  // ---------- my page ----------
  // My page (Dec 31): the public page and the private page side by side, loaded again each time so both are current
  function pageView() {
    var b = $('page');
    if (!site) { b.innerHTML = '<div class="card need">' + ic('page') + '<h2>You don’t have a page yet</h2><p>Pick a name and get your own address, yourname.mylocalcircle.us.</p><a class="btn" href="/mypage?edit=1">Make my page</a></div>'; return; }
    var shot = function (t, u, name, link) { return '<div class="shot"><div class="chrome"><i></i><i></i><i></i><span>' + ic(t === 'pub' ? 'globe' : 'lock') + esc(name) + '</span></div><div class="view"><iframe title="' + (t === 'pub' ? 'Your public page' : 'Your private page') + '" src="' + esc(u) + '" tabindex="-1" scrolling="no"></iframe>' + link + '</div></div>'; }, pu = 'https://' + addr() + '/', now = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    b.innerHTML = '<div class="pgs"><div class="card big"><div class="cardhead"><h2><span class="ci c-pub">' + ic('globe') + '</span>Public page</h2><span class="tag ' + (site.is_hidden ? 'off' : 'on') + '">' + (site.is_hidden ? 'Hidden' : 'Live') + '</span></div><p class="note">What neighbors see right now</p>' + shot('pub', pu, addr(), '<a href="' + esc(pu) + '" target="_blank" rel="noopener" aria-label="Open your public page"></a>') +
      '<div class="row"><a class="btn" href="/mypage?edit=1">' + ic('edit') + 'Edit</a><a class="btn ghost" href="' + esc(pu) + '" target="_blank" rel="noopener">' + ic('open') + 'Open</a><button type="button" class="btn ghost" data-copy>' + ic('copy') + 'Copy address</button></div></div>' +
      '<div class="card big"><div class="cardhead"><h2><span class="ci c-cal">' + ic('lock') + '</span>Private page</h2><span class="tag">Only you</span></div><p class="note">What you see when you’re signed in</p>' + shot('me', '/assets/mlc/circle?peek=1#home', 'Member area', '<a href="#home" aria-label="Open your private page"></a>') +
      '<div class="row"><a class="btn" href="#home">' + ic('home') + 'Open</a><button type="button" class="btn ghost" data-tab="book">' + ic('cal') + 'Public calendar</button><button type="button" class="btn ghost" data-tab="cal">' + ic('lock') + 'Private calendar</button></div></div></div>' +
      '<div class="card glance"><dl><div><dt>Name on the page</dt><dd>' + esc(site.title || '–') + '</dd></div><div><dt>Town</dt><dd>' + esc([site.city, site.state].filter(Boolean).join(', ') || '–') + '</dd></div><div><dt>Page last changed</dt><dd id="pg-ch">–</dd></div><div><dt>Shown here as of</dt><dd>' + esc(now) + '</dd></div></dl><button type="button" class="btn ghost sm" id="pg-re">Refresh both</button></div>';
    $('pg-re').onclick = pageView;
    var put = function (r) { var x = r && r.data || site, e = $('pg-ch'); if (e) e.textContent = new Date(x.updated_at || x.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
    db.from('member_sites').select('updated_at, created_at').eq('slug', site.slug).maybeSingle().then(put, function () { put(); });
  }

  // ---------- notes neighbors send from the page ----------
  var notes = [], note = null, boxNow = 'friends';
  function loadNotes() {
    if (!site) return Promise.resolve();
    return db.from('agent_leads').select('id, name, email, phone, message, is_read, created_at, last_at').eq('site_slug', site.slug).order('last_at', { ascending: false, nullsFirst: false }).limit(100).then(function (r) {
      notes = r.data || []; var n = notes.filter(function (x) { return !x.is_read; }).length; $('b-notes').hidden = !n; $('b-notes').textContent = n; tally(); if (tab === 'chat' && boxNow === 'notes') drawChatSide(); if (tab === 'book' && site) window.MLCCal.redraw();
    });
  }
  function tally() { var n = friends.reduce(function (t, f) { return t + (f.status === 'accepted' ? +f.unread || 0 : 0); }, 0) + notes.filter(function (x) { return !x.is_read; }).length; $('b-chat').hidden = !n; $('b-chat').textContent = n; }
  function box(k) { if (k !== boxNow) closeChat(); boxNow = k; document.querySelectorAll('[data-box]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.box === k)); }); drawChatSide(); }
  document.querySelector('.chat .seg').addEventListener('click', function (e) { var b = e.target.closest('[data-box]'); if (b) box(b.dataset.box); });
  function openNote(id) {
    note = notes.filter(function (n) { return String(n.id) === String(id); })[0]; if (!note) return; current = null; drawChatSide(); document.querySelector('.chat').classList.add('open'); var N = note;
    $('chat-head').innerHTML = '<button type="button" class="back" aria-label="Back">' + ic('left') + '</button><span><b>' + esc(N.name) + '</b><small>' + [N.email ? '<a href="mailto:' + esc(N.email) + '">' + esc(N.email) + '</a>' : '', N.phone ? '<a href="tel:' + esc(N.phone.replace(/[^0-9+]/g, '')) + '">' + esc(N.phone) + '</a>' : ''].filter(Boolean).join(' · ') + '</small></span>'; $('compose').hidden = false; $('msg').placeholder = 'Reply to ' + N.name.split(/\s+/)[0] + '…';
    db.from('lead_replies').select('id, sender, body, created_at').eq('lead_id', N.id).order('id').then(function (r) {
      if (note !== N) return; $('thread').innerHTML = [{ sender: 'visitor', body: N.message, created_at: N.created_at }].concat(r.data || []).map(function (m) { var rq = /^\u{1F4C5} Booking request: /u.test(m.body), body = m.body.replace(/^\u{1F4C5} Booking request: /u, ''), B = m.sender === 'owner' ? '' : calBtn('n' + N.id + '-' + (m.id || 0), { req: rq, who: N.name, text: rq ? body.split('\n').slice(1).join(' ') : body, at: m.created_at, kind: rq ? 'appt' : 'msg', src: { t: 'note', id: String(N.id), who: N.name, email: N.email || '', phone: N.phone || '' } }, body); return '<div class="bubble' + (m.sender === 'owner' ? ' me' : '') + '">' + esc(m.body) + B + '<time>' + esc(when(m.created_at)) + '</time></div>'; }).join(''); $('thread').scrollTop = 1e6;
    });
    if (!N.is_read) db.from('agent_leads').update({ is_read: true }).eq('id', N.id).then(function (r) { if (!r.error) { N.is_read = true; loadNotes(); } });
  }

  // ---------- calendar ----------
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function pd(s) { var p = String(s).split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function tm(t) { var m = /^(\d{1,2}):(\d\d)/.exec(String(t)); if (!m || /[ap]m/i.test(t)) return String(t); var h = +m[1]; return (h % 12 || 12) + ':' + m[2] + (h < 12 ? ' AM' : ' PM'); }
  function dayWord(s) { var n = Math.round((pd(s) - pd(ymd(new Date()))) / 864e5); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : pd(s).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }); }
  // the calendar itself is calendar.js; this hands it the member's messages and the ways back to them
  var calDay = '', CAL = {
    db: db, esc: esc, ic: ic, toast: toast, me: function () { return me; }, notes: function () { return notes; }, friends: function () { return friends; }, loadNotes: loadNotes, openSrc: openSrc,
    bookable: function () { return !!site && !site.is_hidden && shared('book'); }, hours: hours, bookLink: function () { return 'https://' + addr() + '/#book'; }
  };
  function cal() { return showCal(false); }
  // one calendar on screen at a time: it moves to the screen that is open and shows that calendar's events
  function showCal(pub) { var d = calDay, el = $('cal-app'), to = pub ? $('book') : document.querySelector('[data-pane="cal"]'); calDay = ''; if (el.parentNode !== to) to.appendChild(el); return window.MLCCal.show(el, CAL, d, pub); }
  function openSrc(q, text) { go('chat'); if (q.t === 'chat') { box('friends'); openChat(q.other); if (text) { $('msg').value = text; $('msg').focus(); } } else { box('notes'); openNote(q.id); } }
  // a message that names a day gets an "Add to calendar" button
  var calMsgs = {};
  function calBtn(key, q, line) {
    var w = window.MLCCal && window.MLCCal.when(line || q.text, q.at); if (!w || w.day < ymd(new Date())) return ''; q.w = w; calMsgs[key] = q;
    return '<button type="button" class="tocal" data-tocal="' + esc(key) + '">' + ic('cal') + esc((dayWord(w.day)) + (w.at != null ? ', ' + tm(('0' + Math.floor(w.at / 60)).slice(-2) + ':' + ('0' + w.at % 60).slice(-2)) : '')) + ' · Add to calendar</button>';
  }
  function toCal(k) { var q = calMsgs[k]; if (!q) return; go('cal'); window.MLCCal.draft(window.MLCCal.make(q)); }
  $('thread').addEventListener('click', function (e) { var b = e.target.closest('[data-tocal]'); if (b) toCal(b.dataset.tocal); });

  // ---------- account ----------
  function removeMe(f) {
    var m = $('acc-dmsg'); if (f.w.value.trim() !== 'DELETE') { m.className = 'msg bad'; m.textContent = 'Type DELETE in capital letters to confirm.'; return; }
    f.querySelectorAll('button').forEach(function (b) { b.disabled = true; }); m.className = 'msg'; m.textContent = 'Deleting…';
    var files = function () { return db.from('mlc_media').select('path').eq('owner', me.id).limit(1000).then(function (r) { var P = (r.data || []).map(function (x) { return x.path; }); return P.length ? db.storage.from('mlc-media').remove(P) : null; }); };
    files().catch(function () { /* the account still goes */ }).then(function () { return db.rpc('delete_my_account', { p_confirm: 'DELETE' }); }).then(function (r) {
      if (r.error || r.data !== 'ok') throw 0; return db.auth.signOut().catch(function () {}).then(function () { try { localStorage.removeItem('mlc-auth'); } catch (e) { /* off */ } location.replace('/'); });
    }).catch(function () { f.querySelectorAll('button').forEach(function (b) { b.disabled = false; }); m.className = 'msg bad'; m.textContent = 'Your account couldn’t be deleted. Please try again.'; });
  }
  function account() {
    $('account').innerHTML = '<div class="acc"><div class="card"><h2>Your details</h2><p class="note">Your ZIP code sets which town you see here.</p><form class="form" id="acc-form"><div class="cols"><label>First name<input name="first" maxlength="60" required value="' + esc(prof.first_name || '') + '"></label><label>Last name<input name="last" maxlength="60" value="' + esc(prof.last_name || '') + '"></label></div><label class="short">ZIP code<input name="zip" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" value="' + esc(prof.zip || '') + '"></label><button class="btn" type="submit">Save changes</button></form></div>' +
      '<div class="card"><h2>Sign-in</h2><dl><dt>Email</dt><dd>' + esc(me.email || '') + '</dd><dt>Password</dt><dd><button type="button" class="linkish" id="acc-pw">Email me a link to change it</button></dd></dl><p class="msg" id="acc-msg"></p></div>' +
      '<div class="card"><h2>Business page</h2>' + (biz ? '<p class="note">Your business page uses the same email and password.</p><a class="btn ghost" href="https://' + esc(biz) + '.localconnect.site/" target="_blank" rel="noopener">' + ic('open') + esc(biz) + '.localconnect.site</a>' : '<p class="note">Real estate agent, home services or a local business? Add a business page on localconnect.site with this same email and password. Your personal page, friends and photos stay here.</p><a class="btn ghost" href="https://localconnect.site/mypage" target="_blank" rel="noopener">Add a business page</a>') + '</div>' +
      '<div class="card"><h2>Leaving?</h2><p class="note">Signing out keeps everything you’ve saved. <a href="/privacy">How we handle your data</a></p><button type="button" class="btn ghost" data-out>' + ic('out') + 'Sign out</button></div>' +
      '<div class="card danger"><h2>Delete my account</h2><p class="note">Removes your profile, your page' + (biz ? ', <b>your business page on localconnect.site</b>' : '') + ', your messages and your photos for good. This can’t be undone.</p><button type="button" class="btn red" id="acc-del">Delete my account…</button><form id="acc-delf" class="inline" hidden><input type="text" name="w" autocomplete="off" placeholder="Type DELETE" aria-label="Type DELETE to confirm"><button class="btn red" type="submit">Delete for good</button><button type="button" class="btn ghost" id="acc-keep">Keep my account</button></form><p class="msg" id="acc-dmsg"></p></div></div>';
  }
  $('account').addEventListener('submit', function (e) {
    e.preventDefault(); if (e.target.id === 'acc-delf') return removeMe(e.target); var f = e.target, z = f.zip.value.trim(), c = { first_name: f.first.value.trim(), last_name: f.last.value.trim() || null, display_name: f.first.value.trim() }; if (!c.first_name) return; if (z && !/^\d{5}$/.test(z)) { toast('Enter a 5-digit ZIP code'); return; } if (z) c.zip = z;
    var b = f.querySelector('button'); b.disabled = true; db.from('profiles').update(c).eq('id', me.id).then(function (r) { b.disabled = false; if (r.error) { toast('That didn’t save. Please try again.'); return; } Object.assign(prof, c); shell(); town(); toast('Saved'); });
  });
  $('account').addEventListener('click', function (e) {
    if (e.target.closest('#acc-del') || e.target.closest('#acc-keep')) { var o = !!e.target.closest('#acc-del'); $('acc-delf').hidden = !o; $('acc-del').hidden = o; $('acc-dmsg').textContent = ''; if (o) $('acc-delf').w.focus(); return; }
    if (!e.target.closest('#acc-pw')) return; var m = $('acc-msg'), b = $('acc-pw'); b.disabled = true;
    db.auth.resetPasswordForEmail(me.email, { redirectTo: location.origin + '/mypage' }).then(function (r) { b.disabled = false; m.className = 'msg ' + (r.error ? 'bad' : 'ok'); m.textContent = r.error ? 'The email couldn’t be sent right now. Please try again in a few minutes.' : 'Check your email for a link. Open it on this device.'; });
  });

  function start() {
    loadFriends(); loadNotes().then(homeMsgs);
    // new messages arrive live (the database only sends each person their own messages)
    sub = db.channel('mlc-chat-' + me.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mlc_messages', filter: 'recipient=eq.' + me.id }, function (p) {
      var m = p.new;
      if (current && m.sender === current.other) { addBubble(m); db.rpc('mlc_mark_read', { p_other: current.other }); }
      else loadFriends();
    }).subscribe();
    setInterval(function () { if (!document.hidden) { loadNotes().then(function () { loadFriends(true); }); } }, 60000);
  }

  // ---------- friends ----------
  function loadFriends(quiet) {
    return db.rpc('mlc_friends_list').then(function (r) {
      friends = r.data || [];
      var incoming = friends.filter(function (f) { return f.incoming; }).length;
      $('b-friends').hidden = !incoming; $('b-friends').textContent = incoming; tally(); homeMsgs();
      drawFriends(); drawChatSide();
    });
  }
  function drawFriends() {
    var L = $('friend-list');
    if (!friends.length) { L.innerHTML = '<li class="empty">No friends yet. Send your first request above.</li>'; return; }
    var order = function (f) { return f.incoming ? 0 : f.status === 'accepted' ? 1 : 2; };
    L.innerHTML = friends.slice().sort(function (a, b) { return order(a) - order(b); }).map(function (f) {
      var nm = esc(f.title || f.slug || 'Member'), addr = f.slug ? esc(f.slug) + '.mylocalcircle.us' : '';
      var acts = f.incoming ? '<button class="btn" data-acc="' + f.other + '">Accept</button><button class="btn ghost" data-dec="' + f.other + '">Decline</button>' :
        f.status === 'accepted' ? '<button class="btn ghost" data-chat="' + f.other + '">Message</button><button class="btn red" data-rem="' + f.other + '" data-nm="' + nm + '">Remove</button>' :
        '<span class="note" style="margin:0">Request sent</span><button class="btn ghost" data-rem="' + f.other + '" data-nm="' + nm + '">Cancel</button>';
      return '<li class="person"><span class="av">' + initial(f.title || f.slug) + '</span><span class="nm"><b>' + nm + '</b><small>' + (f.incoming ? 'Wants to be friends · ' : '') + addr + '</small></span><span class="row">' + acts + '</span></li>';
    }).join('');
  }
  $('add-friend').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('friend-slug').value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\.mylocalcircle\.us.*$/, '').replace(/\/.*$/, '');
    var out = $('friend-msg'); if (!v) return;
    db.rpc('mlc_friend_request', { p_slug: v }).then(function (r) {
      var t = { sent: ['ok', 'Request sent to ' + v + '.'], accepted: ['ok', 'You’re now friends with ' + v + '!'], already: ['ok', 'You’re already friends.'], pending: ['ok', 'Your request is still waiting for them.'],
        'not-found': ['bad', 'No My Local Circle page called “' + v + '”. Check the name.'], self: ['bad', 'That’s your own page.'], 'slow-down': ['bad', 'You’ve sent a lot of requests today. Try again tomorrow.'], 'not-member': ['bad', 'Make your page first.'] }[r.data] || ['bad', 'Something went wrong. Try again.'];
      out.className = 'msg ' + t[0]; out.textContent = t[1]; if (t[0] === 'ok') $('friend-slug').value = ''; loadFriends();
    });
  });
  $('friend-list').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.acc) db.rpc('mlc_friend_respond', { p_other: b.dataset.acc, p_accept: true }).then(loadFriends);
    if (b.dataset.dec) db.rpc('mlc_friend_respond', { p_other: b.dataset.dec, p_accept: false }).then(loadFriends);
    if (b.dataset.rem && confirmRemove(b)) db.rpc('mlc_friend_remove', { p_other: b.dataset.rem }).then(function () { if (current && current.other === b.dataset.rem) closeChat(); loadFriends(); });
    if (b.dataset.chat) { go('chat'); box('friends'); openChat(b.dataset.chat); }
  });
  function confirmRemove(b) {
    if (b.dataset.armed) return true;
    b.dataset.armed = '1'; var t = b.textContent; b.textContent = 'Tap again to confirm';
    setTimeout(function () { if (b.isConnected) { delete b.dataset.armed; b.textContent = t; } }, 4000);
    return false;
  }

  // ---------- chat ----------
  function drawChatSide() {
    var F = friends.filter(function (f) { return f.status === 'accepted'; }), s = $('chat-side');
    if (boxNow === 'notes') {
      s.innerHTML = notes.length ? notes.map(function (n) { return '<button type="button" data-note="' + esc(n.id) + '"' + (note === n || (note && note.id === n.id) ? ' aria-current="true"' : '') + '><span class="av">' + initial(n.name) + '</span><span class="nm"><b>' + esc(n.name) + '</b><small>' + esc(String(n.message).slice(0, 60)) + '</small></span>' + (n.is_read ? '' : '<em class="badge">New</em>') + '</button>'; }).join('') : '<p class="empty">When a neighbor writes to you from your page, it shows here.</p>'; return;
    }
    if (!F.length) { s.innerHTML = '<p class="empty" style="padding:14px">Add a friend in <b>Friends</b> to start chatting.</p>'; return; }
    s.innerHTML = F.map(function (f) {
      return '<button type="button" data-open="' + f.other + '"' + (current && current.other === f.other ? ' aria-current="true"' : '') + '><span class="av">' + initial(f.title || f.slug) + '</span><span class="nm" style="flex:1;min-width:0"><b>' + esc(f.title || f.slug) + '</b></span>' +
        (f.unread ? '<span class="badge">' + f.unread + '</span>' : '') + '</button>';
    }).join('');
  }
  $('chat-side').addEventListener('click', function (e) { var b = e.target.closest('[data-open]'), n = e.target.closest('[data-note]'); if (b) openChat(b.dataset.open); if (n) openNote(n.dataset.note); });
  function openChat(other) {
    var f = friends.filter(function (x) { return x.other === other && x.status === 'accepted'; })[0]; if (!f) return;
    current = f; note = null; document.querySelector('.chat').classList.add('open'); $('msg').placeholder = 'Write a message…';
    $('chat-head').innerHTML = '<button type="button" class="back" aria-label="Back">' + ic('left') + '</button><span><b>' + esc(f.title || f.slug) + '</b>' + (f.slug ? '<small><a href="https://' + esc(f.slug) + '.mylocalcircle.us/" target="_blank" rel="noopener">' + esc(f.slug) + '.mylocalcircle.us</a></small>' : '') + '</span>'; $('compose').hidden = false; drawChatSide();
    var t = $('thread'); t.innerHTML = '<p class="empty">Loading…</p>';
    db.from('mlc_messages').select('id, sender, recipient, body, created_at')
      .or('and(sender.eq.' + me.id + ',recipient.eq.' + other + '),and(sender.eq.' + other + ',recipient.eq.' + me.id + ')')
      .order('created_at', { ascending: false }).limit(200).then(function (r) {
        if (current !== f) return;
        var rows = (r.data || []).reverse(); t.innerHTML = rows.length ? '' : '<p class="empty">Say hello! Only you and ' + esc(f.title || f.slug) + ' can read this chat.</p>';
        rows.forEach(addBubble); db.rpc('mlc_mark_read', { p_other: other }).then(function () { loadFriends(true); });
        $('msg').focus();
      });
  }
  function closeChat() { current = null; note = null; document.querySelector('.chat').classList.remove('open'); $('chat-head').textContent = 'Messages'; $('compose').hidden = true; $('thread').innerHTML = '<p class="empty">Pick a conversation.</p>'; }
  $('chat-head').addEventListener('click', function (e) { if (e.target.closest('.back')) { closeChat(); drawChatSide(); } });
  // an outing invite in a chat is a link; nothing else is
  function outLink(h) { return h.replace(/https:\/\/mylocalcircle\.us\/p\/[A-Za-z0-9_-]{16,40}/g, function (u) { return '<a href="' + u + '" target="_blank" rel="noopener">' + (/\/p\/g-/.test(u) ? 'Open the game' : 'Open the outing') + '</a>'; }); }
  function addBubble(m) {
    var t = $('thread'), e0 = t.querySelector('.empty'); if (e0) e0.remove();
    if (t.querySelector('[data-id="' + m.id + '"]')) return;
    var mine = m.sender === me.id, d = document.createElement('div');
    d.className = 'bubble' + (mine ? ' me' : ''); d.dataset.id = m.id;
    d.innerHTML = (mine ? '<button class="del" type="button" aria-label="Delete this message" title="Delete">✕</button>' : '') + outLink(esc(m.body)) + calBtn('c' + m.id, { who: current ? current.title || current.slug : '', text: m.body, at: m.created_at, kind: 'msg', src: { t: 'chat', id: String(m.id), other: mine ? m.recipient : m.sender, who: current ? current.title || current.slug : '' } }) + '<time>' + esc(when(m.created_at)) + '</time>';
    t.appendChild(d); t.scrollTop = t.scrollHeight;
  }
  $('thread').addEventListener('click', function (e) {
    var b = e.target.closest('.del'); if (!b) return; var bub = b.parentNode;
    db.from('mlc_messages').delete().eq('id', bub.dataset.id).then(function (r) { if (!r.error) bub.remove(); });
  });
  $('compose').addEventListener('submit', function (e) {
    e.preventDefault(); var v = $('msg').value.trim(); if (!v || (!current && !note)) return;
    if (note) { var N = note, nb = $('compose').querySelector('button'); nb.disabled = true; db.rpc('chat_reply', { p_chat: N.id, p_body: v.slice(0, 2000) }).then(function (r) { nb.disabled = false; if (r.error || r.data !== 'ok') { alertBox('Couldn’t send. Please try again.'); return; } $('msg').value = ''; if (note === N) openNote(N.id); }); return; }
    var btn = $('compose').querySelector('button'); btn.disabled = true;
    db.from('mlc_messages').insert({ recipient: current.other, body: v.slice(0, 2000) }).select('id, sender, recipient, body, created_at').single().then(function (r) {
      btn.disabled = false;
      if (r.error) { alertBox(/Too many/.test(r.error.message) ? 'Too many messages. Wait a minute.' : 'Couldn’t send. Are you still friends?'); return; }
      $('msg').value = ''; addBubble(r.data);
    });
  });
  $('msg').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('compose').requestSubmit(); } });
  function alertBox(t) { var p = document.createElement('p'); p.className = 'msg bad'; p.style.padding = '0 14px'; p.textContent = t; $('thread').appendChild(p); setTimeout(function () { p.remove(); }, 5000); }

  // ---------- photos & videos ----------
  function signed(paths) {
    if (!paths.length) return Promise.resolve({});
    return db.storage.from('mlc-media').createSignedUrls(paths, 3600).then(function (r) { var o = {}; (r.data || []).forEach(function (x) { if (x.signedUrl) o[x.path] = x.signedUrl; }); return o; });
  }
  function tileMedia(m, url) {
    if (!url) return '<span style="color:#fff">…</span>';
    return m.kind === 'video' ? '<video src="' + esc(url) + '#t=0.1" preload="metadata" muted playsinline></video>' : '<img loading="lazy" alt="' + esc(m.caption || '') + '" src="' + esc(url) + '">';
  }
  function loadMine() {
    db.from('mlc_media').select('id, path, kind, caption, shared, created_at').eq('owner', me.id).order('created_at', { ascending: false }).limit(300).then(function (r) {
      var rows = r.data || [], g = $('mine');
      if (!rows.length) { g.innerHTML = '<p class="empty" style="grid-column:1/-1">Nothing yet. Add your first photo or video above.</p>'; return; }
      signed(rows.map(function (x) { return x.path; })).then(function (U) {
        g.innerHTML = rows.map(function (m) {
          return '<div class="tile" data-id="' + m.id + '" data-path="' + esc(m.path) + '"><div class="pic" data-view="' + esc(U[m.path] || '') + '" data-kind="' + m.kind + '">' + tileMedia(m, U[m.path]) + '</div><div class="meta">' +
            '<input type="text" maxlength="300" placeholder="Add a caption" value="' + esc(m.caption || '') + '" data-cap aria-label="Caption">' +
            '<div class="row"><button type="button" class="pill ' + (m.shared ? 'shared' : 'priv') + '" data-share="' + (m.shared ? 1 : 0) + '">' + (m.shared ? 'Shared' : 'Private') + '</button>' +
            '<button type="button" class="pill priv" data-del title="Delete" aria-label="Delete">' + ic('trash') + '</button></div></div></div>';
        }).join('');
      });
    });
  }
  function loadTheirs() {
    db.from('mlc_media').select('id, owner, path, kind, caption, created_at').neq('owner', me.id).order('created_at', { ascending: false }).limit(300).then(function (r) {
      var rows = r.data || [], g = $('theirs'), by = {};
      friends.forEach(function (f) { by[f.other] = f.title || f.slug; });
      if (!rows.length) { g.innerHTML = '<p class="empty" style="grid-column:1/-1">When friends share photos or videos with you, they show here.</p>'; return; }
      signed(rows.map(function (x) { return x.path; })).then(function (U) {
        g.innerHTML = rows.map(function (m) {
          return '<div class="tile"><div class="pic" data-view="' + esc(U[m.path] || '') + '" data-kind="' + m.kind + '">' + tileMedia(m, U[m.path]) + '</div><div class="meta"><b>' + esc(by[m.owner] || 'A friend') + '</b>' + (m.caption ? '<span>' + esc(m.caption) + '</span>' : '') + '<small style="color:#5B6B82">' + esc(when(m.created_at)) + '</small></div></div>';
        }).join('');
      });
    });
  }
  document.querySelector('[data-pane="media"] .seg').addEventListener('click', function (e) {
    var b = e.target.closest('[data-msub]'); if (!b) return;
    document.querySelectorAll('[data-msub]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    $('m-mine').hidden = b.dataset.msub !== 'mine'; $('m-friends').hidden = b.dataset.msub !== 'friends';
    if (b.dataset.msub === 'friends') loadTheirs(); else loadMine();
  });
  $('files').addEventListener('change', function () { upload([].slice.call(this.files)); this.value = ''; });
  var drop = $('drop');
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { upload([].slice.call(e.dataTransfer.files || [])); });
  var OK = /^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|quicktime))$/;
  function upload(files) {
    var out = $('up-msg'), list = files.filter(function (f) { return OK.test(f.type) && f.size <= 52428800; }), skipped = files.length - list.length, done = 0;
    if (!list.length) { out.className = 'msg bad'; out.textContent = files.length ? 'Those files can’t be added (photos or MP4/WebM/MOV videos, up to 50 MB each).' : ''; return; }
    out.className = 'msg'; out.textContent = 'Uploading ' + list.length + '…';
    var next = function () {
      var f = list.shift();
      if (!f) { out.className = 'msg ok'; out.textContent = done + ' added' + (skipped ? ' · ' + skipped + ' skipped (wrong type or over 50 MB)' : '') + '. They’re private until you share them.'; loadMine(); return; }
      var ext = (f.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
      var path = me.id + '/' + (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)) + '.' + ext;
      db.storage.from('mlc-media').upload(path, f, { contentType: f.type, upsert: false }).then(function (r) {
        if (r.error) { skipped++; next(); return; }
        db.from('mlc_media').insert({ path: path, kind: /^video/.test(f.type) ? 'video' : 'photo' }).then(function (r2) {
          if (r2.error) { db.storage.from('mlc-media').remove([path]); skipped++; } else done++;
          out.textContent = 'Uploading… ' + done + ' done'; next();
        });
      });
    };
    next();
  }
  $('mine').addEventListener('click', function (e) {
    var t = e.target.closest('.tile'); if (!t) return;
    var sh = e.target.closest('[data-share]');
    if (sh) {
      var on = sh.dataset.share !== '1';
      db.from('mlc_media').update({ shared: on }).eq('id', t.dataset.id).then(function (r) {
        if (r.error) return; sh.dataset.share = on ? 1 : 0; sh.className = 'pill ' + (on ? 'shared' : 'priv'); sh.textContent = on ? 'Shared' : 'Private';
      });
    }
    var del = e.target.closest('[data-del]');
    if (del) {
      if (!del.dataset.armed) { del.dataset.armed = 1; del.textContent = 'Delete?'; setTimeout(function () { if (del.isConnected) { delete del.dataset.armed; del.innerHTML = ic('trash'); } }, 4000); return; }
      db.storage.from('mlc-media').remove([t.dataset.path]).then(function () { return db.from('mlc_media').delete().eq('id', t.dataset.id); }).then(function () { t.remove(); });
    }
  });
  $('mine').addEventListener('change', function (e) {
    var c = e.target.closest('[data-cap]'); if (!c) return; var t = c.closest('.tile');
    db.from('mlc_media').update({ caption: c.value.trim().slice(0, 300) || null }).eq('id', t.dataset.id);
  });
  document.addEventListener('click', function (e) {
    var p = e.target.closest('.pic[data-view]'); if (!p || !p.dataset.view) return;
    $('viewer-in').innerHTML = p.dataset.kind === 'video' ? '<video src="' + esc(p.dataset.view) + '" controls autoplay playsinline></video>' : '<img alt="" src="' + esc(p.dataset.view) + '">';
    $('viewer').hidden = false;
  });
  $('viewer').addEventListener('click', function (e) { if (e.target === this || e.target.closest('button')) { this.hidden = true; $('viewer-in').innerHTML = ''; } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('viewer').hidden) { $('viewer').hidden = true; $('viewer-in').innerHTML = ''; } });

  // ---------- links ----------
  function loadLinks() {
    db.from('mlc_links').select('id, url, title, note, created_at').order('created_at', { ascending: false }).limit(500).then(function (r) {
      var rows = r.data || [], L = $('links');
      L.innerHTML = rows.length ? rows.map(function (l) {
        var safe = /^https?:\/\//i.test(l.url) ? l.url : '#';
        return '<li data-id="' + l.id + '"><span class="nm"><a href="' + esc(safe) + '" target="_blank" rel="noopener noreferrer">' + esc(l.title || l.url) + '</a>' + (l.title ? '<small>' + esc(l.url) + '</small>' : '') + (l.note ? '<small style="word-break:normal">' + esc(l.note) + '</small>' : '') + '</span>' +
          '<button type="button" class="btn red" data-ldel>Delete</button></li>';
      }).join('') : '<li class="empty">No saved links yet.</li>';
    });
  }
  // Dec 30: drag a link, a bookmark, or the icon beside the web address onto Saved links (or its card on the home screen) to keep it
  var LD = { own: false, n: 0 };
  function dropSpot() { return tab === 'links' ? $('link-drop') : tab === 'home' ? $('h-links') : null; }
  function linkDrag(e) { return !LD.own && e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], 'text/uri-list') >= 0 && [].indexOf.call(e.dataTransfer.types, 'Files') < 0 && dropSpot(); }
  function dragMark(on) { document.querySelectorAll('.linkover').forEach(function (x) { x.classList.remove('linkover'); }); var s = on && dropSpot(); if (s) s.classList.add('linkover'); }
  function dropped(d) {   // the addresses that were dropped, each with a name when the browser gives one
    var get = function (t) { try { return d.getData(t) || ''; } catch (e) { return ''; } }, N = {}, moz = get('text/x-moz-url').split('\n'), i, seen = {};
    for (i = 0; i + 1 < moz.length; i += 2) N[moz[i].trim()] = moz[i + 1].trim();
    new DOMParser().parseFromString(get('text/html'), 'text/html').querySelectorAll('a[href]').forEach(function (a) { var t = a.textContent.replace(/\s+/g, ' ').trim(); if (t && !N[a.getAttribute('href')]) N[a.getAttribute('href')] = t; });
    return (get('text/uri-list') || get('text/plain')).split(/\r?\n/).map(function (u) { return u.trim(); }).filter(function (u) { return /^https?:\/\/[^\s]+$/i.test(u) && u.length <= 2000 && !seen[u] && (seen[u] = 1); }).slice(0, 25)
      .map(function (u) { var t = N[u] || ''; return { url: u, title: t && t !== u && !/^https?:\/\//i.test(t) ? t.slice(0, 200) : null }; });
  }
  function keepLinks(L) {
    if (!L.length) { toast('That isn’t a web link. Links start with https://'); return; }
    db.from('mlc_links').select('url').in('url', L.map(function (l) { return l.url; })).then(function (r) {
      var have = {}; (r.data || []).forEach(function (x) { have[x.url] = 1; }); var add = L.filter(function (l) { return !have[l.url]; }); if (!add.length) { toast(L.length === 1 ? 'You already saved that link' : 'You already saved those links'); return; }
      return db.from('mlc_links').insert(add).then(function (q) { if (q.error) throw q.error; toast(add.length === 1 ? 'Saved ' + (add[0].title || add[0].url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]) : add.length + ' links saved'); if (tab === 'links') loadLinks(); else homeLinks(); });
    }).catch(function () { toast('That didn’t save. Please try again.'); });
  }
  document.addEventListener('dragstart', function () { LD.own = true; }); document.addEventListener('dragend', function () { LD.own = false; });   // moving something within this page isn't saving it
  document.addEventListener('dragover', function (e) { if (!linkDrag(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = /copy/i.test(e.dataTransfer.effectAllowed) || e.dataTransfer.effectAllowed === 'all' ? 'copy' : 'link'; dragMark(true); clearTimeout(LD.t); LD.t = setTimeout(dragMark, 400); });
  document.addEventListener('drop', function (e) { if (!linkDrag(e)) return; e.preventDefault(); clearTimeout(LD.t); dragMark(false); keepLinks(dropped(e.dataTransfer)); });
  $('add-link').addEventListener('submit', function (e) {
    e.preventDefault(); var u = $('l-url').value.trim(), out = $('link-msg');
    if (!/^https?:\/\//i.test(u)) { out.className = 'msg bad'; out.textContent = 'Links must start with http:// or https://'; return; }
    db.from('mlc_links').insert({ url: u, title: $('l-title').value.trim() || null, note: $('l-note').value.trim() || null }).then(function (r) {
      if (r.error) { out.className = 'msg bad'; out.textContent = 'Couldn’t save that link.'; return; }
      out.className = 'msg ok'; out.textContent = 'Saved.'; $('add-link').reset(); loadLinks();
    });
  });
  $('links').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ldel]'); if (!b) return; var li = b.closest('li');
    if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Delete?'; setTimeout(function () { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Delete'; } }, 4000); return; }
    db.from('mlc_links').delete().eq('id', li.dataset.id).then(function () { li.remove(); });
  });
})();
