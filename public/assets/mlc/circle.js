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
  var prof = {}, site = null, biz = '', member = false, tab = '', WX = null, AL = null, CNT = {};
  function zipNow() { return (site && site.zip) || prof.zip || ''; }
  function firstName() { return prof.first_name || (site && site.title ? String(site.title).split(' ')[0] : '') || (me.email || '').split('@')[0]; }

  // ---------- who is signed in ----------
  db.auth.getSession().then(function (r) {
    var s = r.data.session; if (!s) { location.replace('/mypage?signin=1&again=1'); return; }
    me = s.user;
    return Promise.all([
      db.from('profiles').select('first_name, last_name, display_name, zip').eq('id', me.id).maybeSingle(),
      db.from('member_sites').select('slug, title, about, city, state, zip, headshot, avatar, is_hidden, site, created_at, updated_at').eq('user_id', me.id),
      db.rpc('mlc_is_member', { u: me.id })
    ]).then(function (x) {
      prof = x[0].data || {}; var L = x[1].data || []; site = L.filter(function (q) { return q.site === 'mlc'; })[0] || null; var b = L.filter(function (q) { return q.site === 'lc'; })[0]; biz = b ? b.slug : ''; member = !!x[2].data;
      // names this member's page, so the page itself can offer them "Edit my page" (editing still needs the sign-in here)
      document.cookie = 'lc_page=' + (site ? site.slug : '') + (/(^|\.)mylocalcircle\.us$/.test(location.hostname) ? '; domain=.mylocalcircle.us' : '') + '; path=/; secure; samesite=lax; max-age=' + (site ? 31536000 : 0);
      shell(); document.body.classList.remove('loading'); go((location.hash || '#home').slice(1)); if (member) start(); town();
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
  var T = { home: ['Home', ''], page: ['My page', 'What neighbors see at your address'], chat: ['Messages', 'Private chats with friends, and notes sent from your page'], friends: ['Friends', 'People in your circle'], media: ['Photos & videos', 'Your private album'], cal: ['Calendar', 'Only you can see this'], links: ['Saved links', 'Only you can see these'], account: ['Account', 'Your details and sign-in'], pick: ['Choose what shows', 'Pick the extras in your menu'] };
  // Dec 30: the town page's panels, one at a time. Everyone starts with all of them; what a member switches off is kept with their account.
  var FEEDS = [['politics', 'politics', 'Politics', 'Bills in Congress and your state'], ['laws', 'laws', 'New laws', 'New state and federal laws'], ['money', 'money', 'Your money', 'Markets, rates and currencies'], ['homes', 'sale', 'Open houses', 'Homes for sale near you'],
    ['cook', 'cook', 'Cooking', 'Cooking videos and recipes'], ['health', 'health', 'Health', 'Exercises, fitness and wellness news'], ['games', 'games', 'Games', 'Sudoku, chess, cards and more'], ['dyk', 'dyk', 'Did you know?', 'Stories and facts about your area']];
  var feedZip = '';
  FEEDS.forEach(function (f) { T[f[0]] = [f[2], f[3]]; });
  function off() { var m = me && me.user_metadata && me.user_metadata.mlc_off; return Array.isArray(m) ? m : []; }
  function feedMenu() { var O = off(); $('feeds').innerHTML = FEEDS.filter(function (f) { return O.indexOf(f[0]) < 0; }).map(function (f) { return '<button type="button" data-tab="' + f[0] + '"' + (tab === f[0] ? ' aria-current="page"' : '') + '>' + ic(f[1]) + '<span>' + f[2] + '</span></button>'; }).join(''); }
  function isFeed(t) { return FEEDS.some(function (f) { return f[0] === t; }); }
  function feedQuiet() { var f = $('feed').querySelector('iframe'); if (f && f.contentWindow) f.contentWindow.postMessage({ type: 'mlc-only', what: '' }, location.origin); }   // stop any video when leaving
  function feed(t) {
    var z = zipNow(), box = $('feed'), f = box.querySelector('iframe');
    if (!/^\d{5}$/.test(z)) { box.innerHTML = '<div class="card need">' + ic('town') + '<h2>Add your ZIP code</h2><p>We use it to show what’s near you.</p><button type="button" class="btn" data-tab="account">Go to Account</button></div>'; return; }
    if (f && feedZip === z) { f.title = T[t][0]; if (f.dataset.on) f.contentWindow.postMessage({ type: 'mlc-only', what: t }, location.origin); f.dataset.what = t; return; }
    feedZip = z; box.innerHTML = '<iframe class="feed" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>'; f = box.firstChild; f.title = T[t][0]; f.dataset.what = t;
    f.addEventListener('load', function () { f.dataset.on = 1; f.contentWindow.postMessage({ type: 'mlc-only', what: f.dataset.what }, location.origin); }); f.src = '/' + z + '?embed=1&only=' + t;
  }
  function pick() {
    var O = off(); $('pick').innerHTML = '<div class="card"><h2>In your menu</h2><p class="note">Switch off anything you don’t want to see. You can bring it back any time.</p><ul class="picks">' + FEEDS.map(function (f) {
      return '<li><label>' + ic(f[1]) + '<span class="nm"><b>' + f[2] + '</b><small>' + f[3] + '</small></span><input type="checkbox" role="switch" data-feed="' + f[0] + '"' + (O.indexOf(f[0]) < 0 ? ' checked' : '') + '></label></li>'; }).join('') + '</ul></div>';
  }
  $('pick').addEventListener('change', function (e) {
    var b = e.target.closest('[data-feed]'); if (!b) return; var was = off(), O = [].filter.call($('pick').querySelectorAll('[data-feed]'), function (x) { return !x.checked; }).map(function (x) { return x.dataset.feed; });
    me.user_metadata = Object.assign({}, me.user_metadata, { mlc_off: O }); feedMenu();
    db.auth.updateUser({ data: { mlc_off: O } }).then(function (r) { if (r.error) throw r.error; }).catch(function () { me.user_metadata = Object.assign({}, me.user_metadata, { mlc_off: was }); feedMenu(); if (tab === 'pick') pick(); toast('That didn’t save. Please try again.'); });
  });
  function go(t) {
    if (t === 'more') { document.body.classList.toggle('menu'); return; } document.body.classList.remove('menu');
    if (!T[t]) t = 'home'; if (isFeed(tab) && !isFeed(t)) feedQuiet(); tab = t; var need = !member && /^(chat|friends|media)$/.test(t);
    document.querySelectorAll('[data-tab]').forEach(function (b) { if (b.dataset.tab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    document.querySelectorAll('[data-pane]').forEach(function (p) { p.hidden = p.dataset.pane !== (need ? 'need' : isFeed(t) ? 'feed' : t); });
    var h = new Date().getHours(); $('title').textContent = t === 'home' ? (h < 5 ? 'Hello' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening') + ', ' + firstName() : T[t][0];
    $('subtitle').textContent = t === 'home' ? new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + (site && site.city ? ' · ' + site.city + (site.state ? ', ' + site.state : '') : '') : T[t][1];
    document.title = T[t][0] + ' · My Local Circle'; if (location.hash.slice(1) !== t) history.replaceState(null, '', '#' + t); scrollTo(0, 0);
    if (need) return;
    if (t === 'home') home(); if (t === 'page') pageView(); if (t === 'media') loadMine(); if (t === 'links') loadLinks(); if (t === 'friends') loadFriends(); if (t === 'chat') { loadNotes(); drawChatSide(); } if (t === 'cal') cal(); if (t === 'account') account(); if (t === 'pick') pick(); if (isFeed(t)) feed(t);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab]'); if (b) { e.preventDefault(); go(b.dataset.tab); return; }
    if (document.body.classList.contains('menu') && !e.target.closest('#nav')) document.body.classList.remove('menu');
    var c = e.target.closest('[data-copy]'); if (c) navigator.clipboard.writeText('https://' + addr() + '/').then(function () { toast('Address copied'); }, function () { toast(addr()); });
    if (e.target.closest('[data-out]')) db.auth.signOut();
  });
  addEventListener('hashchange', function () { var t = location.hash.slice(1); if (T[t] && t !== tab) go(t); });

  // ---------- home ----------
  function preview() { return '<div class="shot"><div class="chrome"><i></i><i></i><i></i><span>' + ic('lock') + esc(addr()) + '</span></div><div class="view"><iframe title="Preview of your page" src="https://' + esc(addr()) + '/" tabindex="-1" loading="lazy" scrolling="no"></iframe><a href="https://' + esc(addr()) + '/" target="_blank" rel="noopener" aria-label="Open your page"></a></div></div>'; }
  function home() {
    var h = $('home'); if (!h.firstChild) {
      h.innerHTML = '<div class="hero card">' + (site ? preview() + '<div class="about"><span class="tag ' + (site.is_hidden ? 'off' : 'on') + '">' + (site.is_hidden ? 'Hidden' : 'Live') + '</span><h2>' + esc(site.title || 'Your page') + '</h2><button type="button" class="addr" data-copy title="Copy the address">' + esc(addr()) + ic('copy') + '</button><p>' + esc(site.about ? String(site.about).slice(0, 170) + (site.about.length > 170 ? '…' : '') : 'Add a few words about yourself so neighbors know who you are.') + '</p><div class="row"><a class="btn" href="/mypage?edit=1">' + ic('edit') + 'Edit page</a><a class="btn ghost" href="https://' + esc(addr()) + '/" target="_blank" rel="noopener">' + ic('open') + 'View</a></div></div>'
          : '<div class="about wide"><span class="tag">Free</span><h2>Make your own page</h2><p>Pick a name and get your own web address, yourname.mylocalcircle.us, with photos, a few words about you and a way for neighbors to say hello. It also opens up messages, friends and photo sharing.</p><div class="row"><a class="btn" href="/mypage?edit=1">Make my page</a></div></div>') + '</div>' +
        '<div class="stats" id="h-stats"></div><div class="cols2"><div><div class="card" id="h-msgs"></div><div class="card" id="h-photos"></div><div class="card" id="h-town"></div></div><div><div class="card" id="h-steps" hidden></div><div class="card" id="h-cal"></div></div></div>';
      stats(); homeMsgs(); homeTown(); homePhotos();
    }
    homeCal(); counts();
  }
  function counts() {
    if (!member) return; var q = function (t, c) { return db.from(t).select('id', { count: 'exact', head: true }).eq(c, me.id).then(function (r) { return r.count || 0; }, function () { return 0; }); };
    Promise.all([q('mlc_media', 'owner'), q('mlc_links', 'owner')]).then(function (n) { CNT.media = n[0]; CNT.links = n[1]; stats(); steps(); });
  }
  function stats() {
    var b = $('h-stats'); if (!b) return; if (!member) { b.innerHTML = ''; return; }
    var F = friends.filter(function (f) { return f.status === 'accepted'; }).length, req = friends.filter(function (f) { return f.incoming; }).length, un = friends.reduce(function (t, f) { return t + (f.status === 'accepted' ? +f.unread || 0 : 0); }, 0) + notes.filter(function (n) { return !n.is_read; }).length;
    b.innerHTML = [['chat', 'chat', un, un === 1 ? 'Unread message' : 'Unread messages'], ['friends', 'people', F, (F === 1 ? 'Friend' : 'Friends') + (req ? ' · ' + req + (req === 1 ? ' request' : ' requests') : '')], ['media', 'photo', CNT.media, 'Photos & videos'], ['links', 'link', CNT.links, 'Saved links']].map(function (x, i) { return '<button type="button" class="card stat' + ((i === 0 && un) || (i === 1 && req) ? ' hot' : '') + '" data-tab="' + x[0] + '">' + ic(x[1]) + '<b>' + (x[2] == null ? '–' : x[2]) + '</b><span>' + x[3] + '</span></button>'; }).join('');
  }
  function steps() {
    var b = $('h-steps'); if (!b || CNT.media == null) return;
    var L = [[!!(site && site.headshot), 'Add your picture', '/mypage?edit=1'], [!!(site && site.about), 'Write a few words about you', '/mypage?edit=1'], [friends.some(function (f) { return f.status === 'accepted'; }), 'Connect with a friend', '#friends'], [CNT.media > 0, 'Add your first photo', '#media'], [CNT.links > 0, 'Save a link you use often', '#links']], done = L.filter(function (x) { return x[0]; }).length;
    b.hidden = done === L.length; if (b.hidden) return;
    b.innerHTML = '<div class="cardhead"><h2>Finish setting up</h2><span class="note">' + done + ' of ' + L.length + '</span></div><div class="meter"><i style="width:' + done / L.length * 100 + '%"></i></div><ul class="todo">' + L.map(function (x) { return '<li class="' + (x[0] ? 'done' : '') + '"><i>' + (x[0] ? ic('check') : '') + '</i>' + (x[0] ? '<span>' + x[1] + '</span>' : '<a href="' + x[2] + '">' + x[1] + ic('right') + '</a>') + '</li>'; }).join('') + '</ul>';
  }
  function empty(i, t, a) { return '<div class="none">' + ic(i) + '<p>' + t + '</p>' + (a || '') + '</div>'; }
  function homeMsgs() {
    var b = $('h-msgs'); if (!b) return; var head = '<div class="cardhead"><h2>Recent messages</h2>' + (member ? '<a href="#chat">See all</a>' : '') + '</div>';
    if (!member) { b.innerHTML = head + empty('chat', 'Messages open up once you have a page.'); return; }
    var req = friends.filter(function (f) { return f.incoming; }), nm = {}; friends.forEach(function (f) { nm[f.other] = f; });
    db.from('mlc_messages').select('id, sender, recipient, body, created_at, read_at').order('created_at', { ascending: false }).limit(60).then(function (r) {
      var seen = {}, L = []; (r.data || []).forEach(function (m) { var o = m.sender === me.id ? m.recipient : m.sender; if (!seen[o] && nm[o]) { seen[o] = 1; L.push({ at: m.created_at, who: nm[o].title || nm[o].slug, t: (m.sender === me.id ? 'You: ' : '') + m.body, nw: m.recipient === me.id && !m.read_at, a: 'data-hchat="' + esc(o) + '"' }); } });
      notes.forEach(function (n) { L.push({ at: n.last_at || n.created_at, who: n.name, t: n.message, nw: !n.is_read, tag: 'From your page', a: 'data-hnote="' + esc(n.id) + '"' }); });
      L.sort(function (p, q) { return new Date(q.at) - new Date(p.at); });
      b.innerHTML = head + req.map(function (f) { return '<div class="req"><span class="av">' + initial(f.title || f.slug) + '</span><span class="nm"><b>' + esc(f.title || f.slug) + '</b><small>wants to be friends</small></span><button type="button" class="btn sm" data-hacc="' + esc(f.other) + '">Accept</button><button type="button" class="btn ghost sm" data-hdec="' + esc(f.other) + '">Decline</button></div>'; }).join('') +
        (L.length ? '<ul class="feed">' + L.slice(0, 5).map(function (m) { return '<li><button type="button" ' + m.a + '><span class="av">' + initial(m.who) + '</span><span class="nm"><b>' + esc(m.who) + (m.tag ? ' <i>' + m.tag + '</i>' : '') + '</b><small>' + esc(String(m.t).slice(0, 110)) + '</small></span><time>' + esc(when(m.at)) + '</time>' + (m.nw ? '<u aria-label="Unread"></u>' : '') + '</button></li>'; }).join('') + '</ul>' : req.length ? '' : empty('chat', 'No messages yet. Add a friend to start a private chat.', '<a class="btn ghost sm" href="#friends">Add a friend</a>'));
    });
  }
  $('home').addEventListener('click', function (e) {
    var g = function (k) { var x = e.target.closest('[data-' + k + ']'); return x && x.dataset[k]; }, v;
    if ((v = g('hchat'))) { go('chat'); box('friends'); openChat(v); } if ((v = g('hnote'))) { go('chat'); box('notes'); openNote(v); }
    if ((v = g('hacc'))) db.rpc('mlc_friend_respond', { p_other: v, p_accept: true }).then(function () { toast('You’re now friends'); loadFriends(); });
    if ((v = g('hdec'))) db.rpc('mlc_friend_respond', { p_other: v, p_accept: false }).then(loadFriends);
  });
  function homePhotos() {
    var b = $('h-photos'); if (!b) return; var head = '<div class="cardhead"><h2>Latest photos</h2>' + (member ? '<a href="#media">See all</a>' : '') + '</div>';
    if (!member) { b.hidden = true; return; }
    db.from('mlc_media').select('id, path, kind, caption, shared').eq('owner', me.id).order('created_at', { ascending: false }).limit(5).then(function (r) {
      var L = r.data || []; if (!L.length) { b.innerHTML = head + empty('photo', 'Your album is empty. Photos stay private until you share them.', '<a class="btn ghost sm" href="#media">Add photos</a>'); return; }
      signed(L.map(function (x) { return x.path; })).then(function (U) { b.innerHTML = head + '<div class="strip">' + L.map(function (m) { return '<a href="#media">' + tileMedia(m, U[m.path]) + (m.shared ? '<i>Shared</i>' : '') + '</a>'; }).join('') + '</div>'; });
    });
  }
  function homeCal() {
    var b = $('h-cal'); if (!b) return;
    db.from('member_calendar').select('id, day, at_time, title').gte('day', ymd(new Date())).order('day').order('at_time', { nullsFirst: true }).limit(4).then(function (r) {
      var L = r.data || []; b.innerHTML = '<div class="cardhead"><h2>Coming up</h2><a href="#cal">Calendar</a></div>' + (L.length ? '<ul class="dates">' + L.map(function (x) { var d = pd(x.day); return '<li><span class="d"><small>' + d.toLocaleDateString('en-US', { month: 'short' }) + '</small><b>' + d.getDate() + '</b></span><span><b>' + esc(x.title) + '</b><small>' + esc(dayWord(x.day) + (x.at_time ? ' · ' + tm(x.at_time) : '')) + '</small></span></li>'; }).join('') + '</ul>' : empty('cal', 'Nothing planned yet.', '<a class="btn ghost sm" href="#cal">Add a date</a>'));
    });
  }
  function town() {
    var z = zipNow(); if (!/^\d{5}$/.test(z)) return homeTown();
    fetch('/api/mlc-wx?zip=' + z).then(function (r) { return r.json(); }).then(function (w) { WX = w; var n = w.hourly && w.hourly[0]; if (n) { $('wx').hidden = false; $('wx').textContent = n.temp + '° ' + n.short; } homeTown(); }).catch(function () { /* no weather */ });
    fetch('/api/mlc-alerts?zip=' + z + '&f=2').then(function (r) { return r.json(); }).then(function (a) { var x = a.alerts || {}; AL = [].concat.apply([], Object.keys(x).map(function (k) { return Array.isArray(x[k]) ? x[k] : []; })).filter(function (q) { return q && q.title && !(q.expires && Date.parse(q.expires) < Date.now()); }); homeTown(); }).catch(function () { /* no alerts */ });
  }
  function homeTown() {
    var b = $('h-town'); if (!b) return; var z = zipNow(), w = WX, D = w && w.days || [], n = w && w.hourly && w.hourly[0];
    b.innerHTML = '<div class="cardhead"><h2>' + esc(w && w.place ? 'Around ' + w.place : 'Around you') + '</h2>' + (z ? '<a href="/">Open your town</a>' : '') + '</div>' + (!z ? empty('town', 'Add your ZIP code to see your town here.', '<a class="btn ghost sm" href="#account">Add my ZIP</a>') :
      (AL && AL.length ? '<div class="alert">' + ic('bell') + '<span><b>' + esc(AL[0].title) + '</b><small>' + (AL.length > 1 ? 'and ' + (AL.length - 1) + ' more in effect near you' : 'in effect near you') + '</small></span></div>' : '') +
      (n ? '<div class="now"><b>' + esc(n.temp) + '°</b><span>' + esc(n.short) + (n.wind ? '<small>Wind ' + esc(n.wind) + '</small>' : '') + '</span></div><ul class="days">' + D.slice(0, 4).map(function (d) { return '<li><span>' + esc(d.name) + '</span><small>' + esc(d.short) + '</small><b>' + esc(d.temp) + '°</b></li>'; }).join('') + '</ul>' : '<p class="note">Loading…</p>'));
  }

  // ---------- my page ----------
  function pageView() {
    var b = $('page'); if (b.firstChild) return;
    b.innerHTML = !site ? '<div class="card need">' + ic('page') + '<h2>You don’t have a page yet</h2><p>Pick a name and get your own address, yourname.mylocalcircle.us.</p><a class="btn" href="/mypage?edit=1">Make my page</a></div>' :
      '<div class="pagewrap"><div class="card big">' + preview() + '</div><div><div class="card"><h2>Your address</h2><button type="button" class="addr" data-copy>' + esc(addr()) + ic('copy') + '</button><p class="note">Share it anywhere. Neighbors can read your page and send you a note without seeing your email.</p><div class="stack"><a class="btn" href="/mypage?edit=1">' + ic('edit') + 'Edit my page</a><a class="btn ghost" href="https://' + esc(addr()) + '/" target="_blank" rel="noopener">' + ic('open') + 'Open in a new tab</a></div></div>' +
      '<div class="card"><h2>At a glance</h2><dl><dt>Status</dt><dd><span class="tag ' + (site.is_hidden ? 'off' : 'on') + '">' + (site.is_hidden ? 'Hidden' : 'Live') + '</span></dd><dt>Name on the page</dt><dd>' + esc(site.title || '–') + '</dd><dt>Town</dt><dd>' + esc([site.city, site.state].filter(Boolean).join(', ') || '–') + '</dd><dt>Last changed</dt><dd>' + esc(new Date(site.updated_at || site.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })) + '</dd></dl></div></div></div>';
  }

  // ---------- notes neighbors send from the page ----------
  var notes = [], note = null, boxNow = 'friends';
  function loadNotes() {
    if (!site) return Promise.resolve();
    return db.from('agent_leads').select('id, name, email, phone, message, is_read, created_at, last_at').eq('site_slug', site.slug).order('last_at', { ascending: false, nullsFirst: false }).limit(100).then(function (r) {
      notes = r.data || []; var n = notes.filter(function (x) { return !x.is_read; }).length; $('b-notes').hidden = !n; $('b-notes').textContent = n; tally(); if (tab === 'chat' && boxNow === 'notes') drawChatSide(); stats();
    });
  }
  function tally() { var n = friends.reduce(function (t, f) { return t + (f.status === 'accepted' ? +f.unread || 0 : 0); }, 0) + notes.filter(function (x) { return !x.is_read; }).length; $('b-chat').hidden = !n; $('b-chat').textContent = n; }
  function box(k) { if (k !== boxNow) closeChat(); boxNow = k; document.querySelectorAll('[data-box]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.box === k)); }); drawChatSide(); }
  document.querySelector('.chat .seg').addEventListener('click', function (e) { var b = e.target.closest('[data-box]'); if (b) box(b.dataset.box); });
  function openNote(id) {
    note = notes.filter(function (n) { return String(n.id) === String(id); })[0]; if (!note) return; current = null; drawChatSide(); document.querySelector('.chat').classList.add('open'); var N = note;
    $('chat-head').innerHTML = '<button type="button" class="back" aria-label="Back">' + ic('left') + '</button><span><b>' + esc(N.name) + '</b><small>' + [N.email ? '<a href="mailto:' + esc(N.email) + '">' + esc(N.email) + '</a>' : '', N.phone ? '<a href="tel:' + esc(N.phone.replace(/[^0-9+]/g, '')) + '">' + esc(N.phone) + '</a>' : ''].filter(Boolean).join(' · ') + '</small></span>'; $('compose').hidden = false; $('msg').placeholder = 'Reply to ' + N.name.split(/\s+/)[0] + '…';
    db.from('lead_replies').select('id, sender, body, created_at').eq('lead_id', N.id).order('id').then(function (r) {
      if (note !== N) return; $('thread').innerHTML = [{ sender: 'visitor', body: N.message, created_at: N.created_at }].concat(r.data || []).map(function (m) { return '<div class="bubble' + (m.sender === 'owner' ? ' me' : '') + '">' + esc(m.body) + '<time>' + esc(when(m.created_at)) + '</time></div>'; }).join(''); $('thread').scrollTop = 1e6;
    });
    if (!N.is_read) db.from('agent_leads').update({ is_read: true }).eq('id', N.id).then(function (r) { if (!r.error) { N.is_read = true; loadNotes(); } });
  }

  // ---------- calendar ----------
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function pd(s) { var p = String(s).split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function tm(t) { var m = /^(\d{1,2}):(\d\d)/.exec(String(t)); if (!m || /[ap]m/i.test(t)) return String(t); var h = +m[1]; return (h % 12 || 12) + ':' + m[2] + (h < 12 ? ' AM' : ' PM'); }
  function dayWord(s) { var n = Math.round((pd(s) - pd(ymd(new Date()))) / 864e5); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : pd(s).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }); }
  var cm = new Date(), cd = ymd(new Date()), ce = [], cx = null; cm.setDate(1);
  function cal() {
    var a = new Date(cm), z; a.setDate(1 - a.getDay()); z = new Date(a); z.setDate(z.getDate() + 41); calDraw(a);
    db.from('member_calendar').select('id, day, at_time, title, note').gte('day', ymd(a)).lte('day', ymd(z)).order('day').order('at_time', { nullsFirst: true }).then(function (r) { if (r.error) { toast('Your calendar didn’t load. Try again in a minute.'); return; } ce = r.data || []; calDraw(a); });
  }
  function calDraw(a) {
    var h = '', d = new Date(a), t = ymd(new Date()); for (var i = 0; i < 42; i++) { var k = ymd(d), E = ce.filter(function (x) { return x.day === k; }); h += '<button type="button" data-cd="' + k + '" class="' + (d.getMonth() !== cm.getMonth() ? 'out ' : '') + (k === t ? 'today ' : '') + (k === cd ? 'sel' : '') + '" aria-label="' + d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) + (E.length ? ', ' + E.length + ' planned' : '') + '"><b>' + d.getDate() + '</b>' + E.slice(0, 2).map(function (x) { return '<span>' + esc(x.title) + '</span>'; }).join('') + (E.length > 2 ? '<small>+' + (E.length - 2) + ' more</small>' : '') + '</button>'; d.setDate(d.getDate() + 1); }
    $('cal-grid').innerHTML = '<div class="cardhead"><h2>' + cm.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) + '</h2><div class="row"><button type="button" class="btn ghost sm" data-cm="0">Today</button><button type="button" class="ib" data-cm="-1" aria-label="Previous month">' + ic('left') + '</button><button type="button" class="ib" data-cm="1" aria-label="Next month">' + ic('right') + '</button></div></div><div class="wk">' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(function (x) { return '<i>' + x + '</i>'; }).join('') + '</div><div class="mo">' + h + '</div>';
    var L = ce.filter(function (x) { return x.day === cd; });
    $('cal-day').innerHTML = '<h2>' + esc(dayWord(cd)) + '</h2>' + (L.length ? '<ul class="plain evs">' + L.map(function (x) { return '<li><span class="nm"><b>' + esc(x.title) + '</b><small>' + esc([x.at_time ? tm(x.at_time) : 'All day', x.note].filter(Boolean).join(' · ')) + '</small></span><button type="button" class="ib" data-ce="' + x.id + '" aria-label="Edit">' + ic('edit') + '</button><button type="button" class="ib" data-cx="' + x.id + '" aria-label="Delete">' + ic('trash') + '</button></li>'; }).join('') + '</ul>' : '<p class="note">Nothing planned.</p>') +
      '<form class="form" id="cal-form"><h3>' + (cx ? 'Change it' : 'Add to this day') + '</h3><label>What<input name="title" maxlength="120" required value="' + esc(cx ? cx.title : '') + '"></label><label>Time <i>optional</i><input type="time" name="at" value="' + esc(cx && cx.at_time && /^\d\d:\d\d/.test(cx.at_time) ? cx.at_time.slice(0, 5) : '') + '"></label><label>Note <i>optional</i><input name="note" maxlength="300" value="' + esc(cx ? cx.note || '' : '') + '"></label><div class="row"><button class="btn" type="submit">' + (cx ? 'Save' : 'Add') + '</button>' + (cx ? '<button type="button" class="btn ghost" data-ccancel>Cancel</button>' : '') + '</div></form>';
  }
  document.querySelector('[data-pane="cal"]').addEventListener('click', function (e) {
    var g = function (k) { var x = e.target.closest('[data-' + k + ']'); return x ? x.dataset[k] : null; }, v;
    if ((v = g('cd'))) { cd = v; cx = null; if (pd(v).getMonth() !== cm.getMonth()) cm = new Date(pd(v).getFullYear(), pd(v).getMonth(), 1); cal(); }
    if ((v = g('cm')) != null) { if (v === '0') { cm = new Date(); cm.setDate(1); cd = ymd(new Date()); } else cm.setMonth(cm.getMonth() + +v); cx = null; cal(); }
    if ((v = g('ce'))) { cx = ce.filter(function (x) { return String(x.id) === v; })[0]; cal(); }
    if (g('ccancel') != null) { cx = null; cal(); }
    if ((v = g('cx'))) { var b = e.target.closest('[data-cx]'); if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Delete?'; b.classList.add('arm'); return; } db.from('member_calendar').delete().eq('id', v).then(function () { cx = null; cal(); }); }
  });
  document.querySelector('[data-pane="cal"]').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target, row = { title: f.title.value.trim(), at_time: f.at.value || null, note: f.note.value.trim() || null }; if (!row.title) return;
    (cx ? db.from('member_calendar').update(row).eq('id', cx.id) : db.from('member_calendar').insert(Object.assign({ day: cd }, row))).then(function (r) { if (r.error) { toast('That didn’t save. Please try again.'); return; } toast(cx ? 'Saved' : 'Added to your calendar'); cx = null; cal(); });
  });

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
    setInterval(function () { if (!document.hidden) { loadFriends(true); loadNotes(); } }, 60000);
  }

  // ---------- friends ----------
  function loadFriends(quiet) {
    return db.rpc('mlc_friends_list').then(function (r) {
      friends = r.data || [];
      var incoming = friends.filter(function (f) { return f.incoming; }).length;
      $('b-friends').hidden = !incoming; $('b-friends').textContent = incoming; tally(); stats(); steps(); homeMsgs();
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
  function addBubble(m) {
    var t = $('thread'), e0 = t.querySelector('.empty'); if (e0) e0.remove();
    if (t.querySelector('[data-id="' + m.id + '"]')) return;
    var mine = m.sender === me.id, d = document.createElement('div');
    d.className = 'bubble' + (mine ? ' me' : ''); d.dataset.id = m.id;
    d.innerHTML = (mine ? '<button class="del" type="button" aria-label="Delete this message" title="Delete">✕</button>' : '') + esc(m.body) + '<time>' + esc(when(m.created_at)) + '</time>';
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
