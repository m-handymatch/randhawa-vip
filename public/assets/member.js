// A member's page: <slug>.localconnect.site, drawn by PageKit from the member's chosen template,
// sections, colors and fonts. ?u=<slug> works too (previews). With ?edit=1 inside the "My page"
// editor on localconnect.site, the page redraws live from the editor's unsaved changes.
(function () {
  var db = window.supabase.createClient('https://pipzvzxcfvsxyiwmqpyv.supabase.co', 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN');
  var K = window.PageKit, el = K.el, BASE = K.BASE;
  var $ = function (id) { return document.getElementById(id); };
  var params = new URLSearchParams(location.search);
  var EDIT = params.get('edit') === '1' && window.parent !== window;

  var host = location.hostname.toLowerCase();
  var m = host.match(/^([a-z0-9-]+)\.localconnect\.site$/);
  var slug = (m && m[1] !== 'www') ? m[1] : (params.get('u') || '').toLowerCase();

  function photoUrl(path) { return db.storage.from('member-photos').getPublicUrl(path).data.publicUrl; }
  function getJSON(u) { return fetch(u, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function getData(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }

  function missing() {
    $('pg-root').hidden = true;
    $('mp-missing').hidden = false;
    document.title = 'Not found · ' + BASE;
  }

  var site = null, design = null, photos = [], sold = null;
  function draw() {
    if (!site) return;
    K.render($('pg-root'), site, design, {
      photoUrl: photoUrl, photos: photos, onPhoto: openShot, preview: EDIT,
      onLead: EDIT ? function (f) { hintOn(f, 'This is a preview: messages are sent from your published page.', false); } : sendLead,
      extra: { market: drawMarketSection, sold: drawSold, weather: drawWeather }
    });
    document.title = site.title + (site.page_type === 'agent' && site.brokerage ? ' · ' + site.brokerage : '') + ' · ' + BASE;
    if (!EDIT) resumeChat();
  }

  if (EDIT) {
    // Draft from the editor (same site only).
    window.addEventListener('message', function (e) {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'pb-draft') return;
      var first = !site;
      site = e.data.site; design = e.data.design;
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
  db.from('member_sites').select('slug, title, about, city, state, zip, created_at, theme, is_agent, page_type, design, brokerage, license_no, phone, service_area, headshot, market_zips')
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
  var shotAt = 0;
  function openShot(i) {
    if (!photos.length) return;
    shotAt = (i + photos.length) % photos.length;
    $('lightbox-img').src = photoUrl(photos[shotAt].path);
    $('lightbox-img').alt = photos[shotAt].caption || 'Photo ' + (shotAt + 1);
    $('lb-prev').hidden = $('lb-next').hidden = photos.length < 2;
    var d = $('lightbox'); if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
  }
  $('lb-prev').addEventListener('click', function () { openShot(shotAt - 1); });
  $('lb-next').addEventListener('click', function () { openShot(shotAt + 1); });
  $('lb-close').addEventListener('click', function () { $('lightbox').close(); });
  $('lightbox').addEventListener('click', function (e) { if (e.target === $('lightbox')) $('lightbox').close(); });
  $('lightbox').addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') openShot(shotAt - 1);
    if (e.key === 'ArrowRight') openShot(shotAt + 1);
  });

  // ---------- Contact form ----------
  function hintOn(f, text, bad) { var h = f.querySelector('.pg-hint'); h.textContent = text; h.className = 'pg-hint' + (bad ? ' bad' : ' ok'); }

  // ---------- Chat: the first message starts a conversation the owner can answer ----------
  // The visitor's conversation key lives in this browser (and in the link emailed with each reply).
  var CHAT_KEY = 'lc-chat:' + slug, chat = null, chatTimer = null, chatSeen = 0;
  function saveChat(c) { try { if (c) localStorage.setItem(CHAT_KEY, JSON.stringify(c)); else localStorage.removeItem(CHAT_KEY); } catch (e) { /* storage off */ } }
  function savedChat() {
    var c = null;
    if (params.get('chat') && params.get('t')) {
      c = { chat: params.get('chat'), token: params.get('t') }; saveChat(c);
      try { history.replaceState(null, '', location.pathname + '#contact'); } catch (e) { /* ignore */ }
    } else { try { c = JSON.parse(localStorage.getItem(CHAT_KEY) || 'null'); } catch (e) { c = null; } }
    return c && /^[0-9a-f-]{36}$/.test(c.chat) && /^[0-9a-f]{32,}$/.test(c.token) ? c : null;
  }
  function resumeChat() {
    var c = savedChat();
    if (c && document.getElementById('contact')) openChat(c, false);
  }
  function openChat(c, justSent) {
    chat = c;
    var sec = document.getElementById('contact'); if (!sec) return;
    var form = sec.querySelector('.pg-form'); if (form) form.hidden = true;
    var box = sec.querySelector('.pg-chat');
    if (!box) {
      box = el('div', 'pg-chat');
      box.innerHTML = '<div class="pg-chat-head"><b class="pg-chat-title"></b><button type="button" class="pg-chat-new">Start a new message</button></div>' +
        '<ol class="pg-chat-log" aria-live="polite"></ol>' +
        '<form class="pg-chat-send" novalidate><label class="sr-only" for="pg-chat-text">Your message</label>' +
        '<textarea id="pg-chat-text" name="body" rows="2" maxlength="2000" placeholder="Write a message…"></textarea>' +
        '<button class="pg-btn" type="submit">Send</button></form><p class="pg-chat-note"></p>';
      sec.appendChild(box);
      box.querySelector('.pg-chat-new').addEventListener('click', function () {
        stopChat(); saveChat(null); chat = null; box.remove(); if (form) { form.hidden = false; form.reset(); }
      });
      var sf = box.querySelector('.pg-chat-send');
      sf.body.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sf.requestSubmit ? sf.requestSubmit() : sf.dispatchEvent(new Event('submit')); } });
      sf.addEventListener('submit', function (e) {
        e.preventDefault();
        var text = sf.body.value.trim(); if (!text || !chat) return;
        var btn = sf.querySelector('button'); btn.disabled = true;
        db.rpc('chat_send', { p_chat: chat.chat, p_token: chat.token, p_body: text }).then(function (r) {
          var st = r.error ? 'error' : r.data;
          if (st === 'ok') { sf.body.value = ''; pollChat(); return; }
          note(st === 'busy' ? 'Lots of messages. Try again in a little while.' : st === 'too_long' ? 'That message is too long.' : 'Couldn’t send. Try again.', true);
        }).finally(function () { btn.disabled = false; sf.body.focus(); });
      });
    }
    function note(t, bad) { var n = box.querySelector('.pg-chat-note'); n.textContent = t; n.className = 'pg-chat-note' + (bad ? ' bad' : ''); }
    box.note = note;
    if (justSent) note('Sent. You can keep this page open to see ' + site.title.split(/\s+/)[0] + '’s reply here' + (justSent.email ? ', and we’ll email you when they answer.' : '.'));
    pollChat();
    stopChat();
    chatTimer = setInterval(function () { if (!document.hidden) pollChat(); }, 5000);
  }
  function stopChat() { if (chatTimer) clearInterval(chatTimer); chatTimer = null; }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && chat) pollChat(); });
  function pollChat() {
    if (!chat) return;
    var box = document.querySelector('#contact .pg-chat'); if (!box) return;
    db.rpc('chat_thread', { p_chat: chat.chat, p_token: chat.token }).then(function (r) {
      var d = r.data;
      if (!d || d.status !== 'ok') {
        if (d && d.status === 'not_found') { stopChat(); saveChat(null); box.querySelector('.pg-chat-new').click(); }
        return;
      }
      box.querySelector('.pg-chat-title').textContent = 'Your conversation with ' + (d.owner || site.title);
      var msgs = d.messages || [];
      if (msgs.length === chatSeen) return;
      chatSeen = msgs.length;
      var log = box.querySelector('.pg-chat-log'); log.innerHTML = '';
      msgs.forEach(function (m) {
        var li = el('li', 'pg-msg ' + (m.who === 'owner' ? 'from-owner' : 'from-me'));
        li.appendChild(el('span', 'pg-msg-who', m.who === 'owner' ? (d.owner || site.title) : 'You'));
        li.appendChild(el('span', 'pg-msg-body', m.body));
        var t = new Date(m.at);
        li.appendChild(el('span', 'pg-msg-at', t.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })));
        log.appendChild(li);
      });
      if (!msgs.some(function (m) { return m.who === 'owner'; })) {
        log.appendChild(el('li', 'pg-msg-wait', site.title.split(/\s+/)[0] + ' hasn’t replied yet. Replies show up here.'));
      }
      log.scrollTop = log.scrollHeight;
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
        if (st === 'ok' && d.chat) { var c = { chat: d.chat, token: d.token }; saveChat(c); chatSeen = 0; f.reset(); openChat(c, { email: !!email }); return; }
        if (st === 'ok') { f.reset(); hintOn(f, 'Sent. ' + first + ' will get back to you.'); return; }
        hintOn(f, { bad_email: 'Check your email address.', missing_contact: 'Add an email or phone.', busy: 'Lots of messages right now. Try again in a little while.',
          too_long: 'Your message is too long.', missing: 'Add your name and a message.' }[st] || 'Couldn’t send. Try again.', true);
      }).finally(function () { btn.disabled = false; });
  }

  // ---------- Homes sold (agents) ----------
  function drawSold(w, s) {
    var go = sold ? Promise.resolve(sold) : db.from('agent_sales').select('address, city, sold_on, price, beds, baths, note, photo').eq('site_slug', s.slug)
      .order('sold_on', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(100)
      .then(function (r) { sold = r.data || []; return sold; });
    go.then(function (rows) {
      if (!rows.length) { if (!EDIT) w.remove(); else w.appendChild(el('p', 'pg-placeholder', 'Homes you add with “Photos & messages” show here.')); return; }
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
  function drawWeather(w, s) {
    if (!s.zip) { if (!EDIT) w.remove(); return; }
    var line = el('p', 'pg-wx', 'Checking the forecast…'); w.appendChild(line);
    db.from('zip_zcta').select('zcta').eq('zip', s.zip).maybeSingle().then(function (r) {
      if (!r.data) return null;
      return db.from('zcta_centroids').select('lat, lon').eq('zcta', r.data.zcta).maybeSingle();
    }).then(function (r) {
      if (!r || !r.data) return null;
      return getJSON('https://api.weather.gov/points/' + Number(r.data.lat).toFixed(4) + ',' + Number(r.data.lon).toFixed(4));
    }).then(function (p) { return p ? getJSON(p.properties.forecast) : null; }).then(function (f) {
      var ps = f && f.properties && f.properties.periods;
      if (!ps || !ps.length) { if (!EDIT) w.remove(); else line.textContent = 'Forecast unavailable right now.'; return; }
      line.textContent = ps[0].temperature + '° ' + ps[0].shortForecast + (ps[1] ? ' · ' + ps[1].name + ' ' + ps[1].temperature + '°' : '');
      w.appendChild(el('p', 'pg-muted', 'National Weather Service'));
    }).catch(function () { if (!EDIT) w.remove(); else line.textContent = 'Forecast unavailable right now.'; });
  }

  // ---------- Market snapshot (agents; Zillow Research, refreshed monthly into /data/market/) ----------
  function bigMoney(v) { return v >= 1e6 ? '$' + (v / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M' : '$' + Math.round(v / 1e3) + 'K'; }
  function monthName(ym, short) { return ym ? new Date(ym + '-15T12:00:00').toLocaleDateString('en-US', { month: short ? 'short' : 'long', year: 'numeric' }) : ''; }
  function addMonths(ym, n) { var d = new Date(ym + '-15T12:00:00'); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 7); }

  function drawMarketSection(w, s) {
    var zips = (s.market_zips || s.zip || '').split(',').map(function (z) { return z.trim(); }).filter(function (z) { return /^\d{5}$/.test(z); }).slice(0, 3);
    if (!zips.length) { if (!EDIT) w.remove(); else w.appendChild(el('p', 'pg-placeholder', 'Add ZIP codes in Details to show a market snapshot.')); return; }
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
        if (!items.length) { if (!EDIT) w.remove(); return; }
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
