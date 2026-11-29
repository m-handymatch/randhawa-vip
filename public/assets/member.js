// A member's page: <slug>.localconnect.site (read-only; posting happens on localconnect.site).
(function () {
  var db = window.supabase.createClient('https://pipzvzxcfvsxyiwmqpyv.supabase.co', 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN');
  var $ = function (id) { return document.getElementById(id); };
  var CATEGORIES = { 'general': 'General', 'recommendations': 'Recommendations', 'for-sale': 'For sale & free',
    'lost-found': 'Lost & found', 'safety': 'Safety', 'events': 'Events' };

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function when(iso) {
    var t = Date.parse(iso); if (isNaN(t)) return '';
    var mins = Math.round((Date.now() - t) / 60000);
    if (mins < 60) return mins < 1 ? 'just now' : mins + ' min ago';
    var h = Math.round(mins / 60); if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
    var d = Math.round(h / 24); if (d < 7) return d + (d === 1 ? ' day ago' : ' days ago');
    return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function getJSON(u) { return fetch(u, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }

  // Slug from the address (singh.localconnect.site -> singh). ?u=singh works for previews.
  var host = location.hostname.toLowerCase();
  var m = host.match(/^([a-z0-9-]+)\.localconnect\.site$/);
  var BASE = 'localconnect.site';
  var slug = (m && m[1] !== 'www') ? m[1] : (new URLSearchParams(location.search).get('u') || '').toLowerCase();

  function missing() {
    $('mp-title').textContent = slug ? slug + '.' + BASE : BASE;
    $('mp-address').textContent = '';
    $('mp-missing').hidden = false;
    document.title = 'Not found · ' + BASE;
  }

  if (!/^[a-z0-9-]{3,30}$/.test(slug)) { missing(); return; }

  db.from('member_sites').select('slug, title, about, city, state, zip, created_at, theme, is_agent, brokerage, license_no, phone, service_area, headshot, market_zips').eq('slug', slug).maybeSingle().then(function (r) {
    var site = r.data;
    if (!site) { missing(); return; }
    document.title = site.title + ' · ' + BASE;
    if (/^(neighborhood|garden|coast|sunset|porch)$/.test(site.theme || '')) document.body.classList.add('theme-' + site.theme);
    $('mp-address').textContent = site.slug + '.' + BASE;
    $('mp-title').textContent = site.title;
    $('mp-where').textContent = site.city ? 'Neighbor in ' + site.city + ', ' + site.state : 'Neighbor on ' + BASE;
    $('mp-about').textContent = site.about || ('Hi! I’m ' + site.title + (site.city ? ', a neighbor in ' + site.city : '') + '. Say hello on ' + BASE + '.');
    $('mp-since').textContent = 'Member since ' + new Date(site.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    if (site.is_agent) showAgent(site);
    $('mp-content').hidden = false;
    loadPosts(site);
    if (site.zip) loadWeather(site);
  }).catch(missing);

  function loadPosts(site) {
    db.from('posts').select('id, category, title, body, created_at, edited_at').eq('site_slug', site.slug)
      .order('created_at', { ascending: false }).limit(50).then(function (r) {
        var rows = r.data || [];
        if (!rows.length) {
          if (site.is_agent) $('mp-posts').hidden = true; else $('mp-empty').hidden = false;
          return;
        }
        rows.forEach(function (p) {
          var li = el('li', 'post');
          var top = el('div', 'post-top');
          top.appendChild(el('span', 'cat cat-' + p.category, CATEGORIES[p.category] || 'General'));
          top.appendChild(el('span', 'post-meta', when(p.created_at) + (p.edited_at ? ' · edited' : '')));
          li.appendChild(top);
          li.appendChild(el('h3', 'post-title', p.title));
          li.appendChild(el('p', 'post-body', p.body));
          var actions = el('div', 'post-actions');
          var rb = el('button', 'act', 'Replies'); rb.type = 'button';
          var join = el('a', 'act', 'Reply on localconnect.site'); join.href = 'https://' + BASE + '/#forum';
          actions.append(rb, join);
          li.appendChild(actions);
          var thread = el('ul', 'replies'); thread.hidden = true; li.appendChild(thread);
          rb.addEventListener('click', function () {
            thread.hidden = !thread.hidden;
            if (thread.dataset.loaded) return;
            thread.dataset.loaded = '1';
            db.from('replies').select('author_name, author_slug, body, created_at').eq('post_id', p.id).order('created_at').then(function (res) {
              var reps = res.data || [];
              if (!reps.length) { thread.appendChild(el('li', 'muted small', 'No replies yet.')); return; }
              reps.forEach(function (rep) {
                var r2 = el('li', 'reply');
                var meta = el('div', 'post-meta');
                if (rep.author_slug) { var a = el('a', 'author', rep.author_name); a.href = 'https://' + rep.author_slug + '.' + BASE + '/'; meta.appendChild(a); }
                else meta.appendChild(el('span', 'author', rep.author_name));
                meta.append(' · ' + when(rep.created_at));
                r2.append(meta, el('p', 'reply-body', rep.body));
                thread.appendChild(r2);
              });
            });
          });
          $('mp-feed').appendChild(li);
        });
      });
  }

  // ---------- Agent pages: photo, license, photos, homes sold, contact form ----------
  function photoUrl(path) { return db.storage.from('member-photos').getPublicUrl(path).data.publicUrl; }
  function showAgent(site) {
    document.body.classList.add('is-agent');
    document.title = site.title + (site.brokerage ? ' · ' + site.brokerage : '') + ' · ' + BASE;
    if (site.headshot) { $('mp-headshot').src = photoUrl(site.headshot); $('mp-headshot').alt = site.title; $('mp-headshot').hidden = false; }
    $('mp-where').textContent = 'Real estate agent' + (site.service_area ? ' · Serving ' + site.service_area
      : site.city ? ' in ' + site.city + ', ' + site.state : '');
    $('mp-agent-line').textContent = [site.brokerage, site.license_no ? 'License ' + site.license_no.replace(/^\s*(lic(ense)?\.?\s*(no\.?|#)?\s*)/i, '') : ''].filter(Boolean).join(' · ');
    $('mp-agent-line').hidden = false;
    if (site.phone) {
      $('mp-call').href = 'tel:' + site.phone.replace(/[^0-9+]/g, '');
      $('mp-call').textContent = 'Call ' + site.phone;
      $('mp-call').hidden = false;
    }
    $('mp-cta').hidden = false;
    if (!site.about) $('mp-about').textContent = 'Hi! I’m ' + site.title + ', a real estate agent' + (site.brokerage ? ' with ' + site.brokerage : '') + '. Send me a message any time.';
    $('mp-contact-name').textContent = site.title.split(/\s+/)[0];
    $('mp-contact').hidden = false;
    $('mp-hello').hidden = true;
    $('mp-eho').hidden = false;
    loadGallery(site); loadSold(site); loadMarket(site);
    $('lead-form').addEventListener('submit', function (e) { sendLead(e, site); });
  }

  var shots = [], shotAt = 0;
  function loadGallery(site) {
    db.from('site_photos').select('path, caption').eq('site_slug', site.slug).order('sort').order('created_at').then(function (r) {
      shots = r.data || [];
      if (!shots.length) return;
      var ul = $('mp-photos');
      shots.forEach(function (p, i) {
        var li = el('li'), b = el('button', 'mp-photo'); b.type = 'button';
        b.setAttribute('aria-label', 'Open photo ' + (i + 1) + ' of ' + shots.length);
        var img = el('img'); img.src = photoUrl(p.path); img.alt = p.caption || ''; img.loading = 'lazy';
        b.appendChild(img); b.addEventListener('click', function () { openShot(i); });
        li.appendChild(b); ul.appendChild(li);
      });
      $('mp-gallery').hidden = false;
    });
  }
  function openShot(i) {
    shotAt = (i + shots.length) % shots.length;
    $('lightbox-img').src = photoUrl(shots[shotAt].path);
    $('lightbox-img').alt = shots[shotAt].caption || 'Photo ' + (shotAt + 1);
    $('lb-prev').hidden = $('lb-next').hidden = shots.length < 2;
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

  function loadSold(site) {
    db.from('agent_sales').select('address, city, sold_on, price, beds, baths, note, photo').eq('site_slug', site.slug)
      .order('sold_on', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(100).then(function (r) {
        var rows = r.data || [];
        if (!rows.length) return;
        $('mp-sold-count').textContent = rows.length + (rows.length === 1 ? ' home' : ' homes');
        rows.forEach(function (h) {
          var li = el('li', 'mp-home-card');
          var pic = el('div', 'mp-home-pic');
          if (h.photo) { var img = el('img'); img.src = photoUrl(h.photo); img.alt = h.address; img.loading = 'lazy'; pic.appendChild(img); }
          else pic.classList.add('no-pic');
          pic.appendChild(el('span', 'mp-sold-tag', 'Sold'));
          var body = el('div', 'mp-home-body');
          body.appendChild(el('h3', null, h.address));
          var bits = [];
          if (h.city) bits.push(h.city);
          var bb = []; if (h.beds != null) bb.push(+h.beds + ' bd'); if (h.baths != null) bb.push(+h.baths + ' ba');
          if (bb.length) bits.push(bb.join(' / '));
          if (bits.length) body.appendChild(el('p', 'muted small', bits.join(' · ')));
          if (h.price) body.appendChild(el('p', 'mp-home-price', '$' + Number(h.price).toLocaleString('en-US')));
          if (h.sold_on) body.appendChild(el('p', 'small muted', 'Sold ' + new Date(h.sold_on + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })));
          if (h.note) body.appendChild(el('p', 'small', h.note));
          li.append(pic, body);
          $('mp-sold-list').appendChild(li);
        });
        $('mp-sold').hidden = false;
      });
  }

  // ---------- Market snapshot (Zillow Research, refreshed monthly into /data/market/) ----------
  function getData(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
  function bigMoney(v) { return v >= 1e6 ? '$' + (v / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M' : '$' + Math.round(v / 1e3) + 'K'; }
  function monthName(ym, short) { return ym ? new Date(ym + '-15T12:00:00').toLocaleDateString('en-US', { month: short ? 'short' : 'long', year: 'numeric' }) : ''; }
  function addMonths(ym, n) { var d = new Date(ym + '-15T12:00:00'); d.setMonth(d.getMonth() + n); return d.toISOString().slice(0, 7); }

  function loadMarket(site) {
    var zips = (site.market_zips || site.zip || '').split(',').filter(function (z) { return /^\d{5}$/.test(z); }).slice(0, 3);
    if (!zips.length) return;
    db.from('zip_zcta').select('zip, city, state').in('zip', zips).then(function (r) {
      var where = {}; (r.data || []).forEach(function (x) { where[x.zip] = x; });
      var prefixes = zips.map(function (z) { return z.slice(0, 3); }).filter(function (p, i, a) { return a.indexOf(p) === i; });
      var states = zips.map(function (z) { return where[z] && where[z].state; }).filter(function (s, i, a) { return s && a.indexOf(s) === i; });
      return Promise.all([
        Promise.all(prefixes.map(function (p) { return getData('/data/market/' + p + '.json'); })),
        Promise.all(states.map(function (st) { return getData('/data/home-values/' + st + '.json'); }))
      ]).then(function (res) {
        var market = {}, metros = {}, month = null, hv = {}, hvMonth = null;
        res[0].forEach(function (f) { if (!f) return; month = f.month; Object.assign(market, f.zips || {}); Object.assign(metros, f.metros || {}); });
        res[1].forEach(function (f) { if (!f) return; hvMonth = f.month; Object.assign(hv, f.zips || {}); });
        var items = zips.map(function (z) {
          var m = market[z], w = where[z] || {};
          if (m && m.v && m.v.length) {
            var v = m.v, last = v[v.length - 1], yr = v.length > 12 ? v[v.length - 13] : null;
            return { zip: z, city: w.city, value: last * 1000, chg: yr ? (last / yr - 1) * 100 : null, series: v, month: month,
              rent: m.rent, metro: m.metro && metros[m.metro] ? { name: m.metro, d: metros[m.metro] } : null };
          }
          if (hv[z]) return { zip: z, city: w.city, value: hv[z][0], chg: hv[z][1], month: hvMonth };
          return null;
        }).filter(Boolean);
        if (!items.length) return;
        drawMarket(site, items);
      });
    }).catch(function () {});
  }

  function drawMarket(site, items) {
    var tabs = $('mk-tabs');
    function show(i) {
      [].forEach.call(tabs.children, function (b, k) { b.classList.toggle('is-on', k === i); b.setAttribute('aria-selected', String(k === i)); });
      $('mk-body').innerHTML = '';
      $('mk-body').appendChild(marketCard(site, items[i]));
      var it = items[i];
      $('mk-credit').textContent = 'Typical home value: Zillow Home Value Index' + (it.rent ? '; rent: Zillow Observed Rent Index' : '') +
        (it.metro ? '; market speed and heat: Zillow Research' : '') + ' (' + monthName(it.month) + '). These are figures for the whole ZIP code or metro area, not a value for any one home.';
    }
    if (items.length > 1) items.forEach(function (it, i) {
      var b = el('button', 'mk-tab', (it.city ? it.city + ' ' : '') + it.zip); b.type = 'button'; b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { show(i); });
      tabs.appendChild(b);
    });
    show(0);
    $('mp-market').hidden = false;
  }

  function sparkline(series, month) {
    var W = 560, H = 120, P = 6, min = Math.min.apply(null, series), max = Math.max.apply(null, series);
    if (max === min) { max += 1; min -= 1; }
    var pts = series.map(function (v, i) {
      return [P + i * (W - 2 * P) / (series.length - 1), P + (1 - (v - min) / (max - min)) * (H - 2 * P)];
    });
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
    var wrap = el('div', 'mk-chart');
    var axis = el('div', 'mk-axis');
    axis.append(el('span', null, monthName(addMonths(month, -(series.length - 1)), true) + ' · ' + bigMoney(first)),
                el('span', null, monthName(month, true) + ' · ' + bigMoney(last)));
    wrap.append(svg, axis);
    return wrap;
  }

  function change(pct, what) {
    if (pct == null || isNaN(pct)) return null;
    var s = el('span', 'mk-chg ' + (pct >= 0 ? 'up' : 'down'), (pct >= 0 ? '▲ ' : '▼ ') + Math.abs(pct).toFixed(1) + '%');
    s.title = what || 'Change over the last 12 months';
    return s;
  }

  function marketCard(site, it) {
    var box = el('div', 'mk-card');
    var head = el('div', 'mk-head');
    var main = el('div', 'mk-main');
    main.appendChild(el('span', 'mk-label', 'Typical home value' + (it.city ? ' in ' + it.city + ' ' + it.zip : ' in ' + it.zip)));
    var val = el('div', 'mk-value', bigMoney(it.value));
    var c = change(it.chg); if (c) { val.appendChild(c); val.appendChild(el('span', 'mk-sub', 'past year')); }
    main.appendChild(val);
    head.appendChild(main);
    if (it.rent) {
      var rent = el('div', 'mk-side');
      rent.appendChild(el('span', 'mk-label', 'Typical rent'));
      var rv = el('div', 'mk-value small', '$' + it.rent[0].toLocaleString('en-US') + '/mo');
      var rc = change(it.rent[1]); if (rc) rv.appendChild(rc);
      rent.appendChild(rv);
      head.appendChild(rent);
    }
    box.appendChild(head);
    if (it.series && it.series.length > 2) box.appendChild(sparkline(it.series, it.month));
    if (it.metro) {
      var d = it.metro.d, facts = el('ul', 'mk-facts');
      var area = it.metro.name.split(/[-,]/)[0] + ' area';
      if (d.dtp && d.dtp[0] != null) {
        var t = 'Homes went under contract in about ' + d.dtp[0] + ' days' + (d.dtp[1] != null ? ' (' + d.dtp[1] + ' a year ago)' : '');
        facts.appendChild(fact(t, area + ', average'));
      }
      if (d.inv && d.inv[0] != null) {
        var ip = d.inv[1] ? (d.inv[0] / d.inv[1] - 1) * 100 : null;
        facts.appendChild(fact(d.inv[0].toLocaleString('en-US') + ' homes for sale' + (ip != null ? ' (' + (ip >= 0 ? 'up ' : 'down ') + Math.abs(ip).toFixed(0) + '% from a year ago)' : ''), area));
      }
      if (d.heat != null) {
        var lean = d.heat >= 55 ? 'favors sellers' : d.heat <= 45 ? 'favors buyers' : 'is fairly balanced';
        facts.appendChild(fact('Market heat ' + d.heat + ': the market ' + lean, area + '; 50 is balanced, higher favors sellers'));
      }
      if (facts.children.length) box.appendChild(facts);
    }
    var first = site.title.split(/\s+/)[0];
    var ask = el('a', 'btn btn-small mk-ask', 'What’s my home worth? Ask ' + first);
    ask.href = '#mp-contact';
    ask.addEventListener('click', function () {
      var msg = $('lead-message');
      if (!msg.value.trim()) msg.value = 'Hi ' + first + ', I’d like to know what my home might sell for. My address is: ';
      setTimeout(function () { $('lead-name').focus(); }, 300);
    });
    box.appendChild(ask);
    return box;
  }
  function fact(text, note) {
    var li = el('li');
    li.append(el('span', null, text), el('span', 'mk-note', note));
    return li;
  }

  function sendLead(e, site) {
    e.preventDefault();
    var f = e.target, h = $('lead-hint');
    function say(t, bad) { h.textContent = t; h.className = 'hint' + (bad ? ' bad' : ' ok'); }
    var name = f.name.value.trim(), email = f.email.value.trim(), phone = f.phone.value.trim(), msg = f.message.value.trim();
    if (!name) { f.name.focus(); return say('Add your name.', true); }
    if (!email && !phone) { f.email.focus(); return say('Add an email or phone so ' + site.title.split(/\s+/)[0] + ' can reply.', true); }
    if (!msg) { f.message.focus(); return say('Add a message.', true); }
    var btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    db.rpc('send_lead', { p_slug: site.slug, p_name: name, p_email: email, p_phone: phone, p_message: msg, p_trap: f.website.value })
      .then(function (r) {
        var st = r.error ? 'error' : r.data;
        if (st === 'ok') { f.reset(); say('Sent. ' + site.title.split(/\s+/)[0] + ' will get back to you.'); return; }
        say({ bad_email: 'Check your email address.', missing_contact: 'Add an email or phone.', busy: 'Lots of messages right now. Try again in a little while.',
          too_long: 'Your message is too long.', missing: 'Add your name and a message.' }[st] || 'Couldn’t send. Try again.', true);
      }).finally(function () { btn.disabled = false; });
  }

  function loadWeather(site) {
    db.from('zip_zcta').select('zcta').eq('zip', site.zip).maybeSingle().then(function (r) {
      if (!r.data) return null;
      return db.from('zcta_centroids').select('lat, lon').eq('zcta', r.data.zcta).maybeSingle();
    }).then(function (r) {
      if (!r || !r.data) return null;
      return getJSON('https://api.weather.gov/points/' + Number(r.data.lat).toFixed(4) + ',' + Number(r.data.lon).toFixed(4));
    }).then(function (p) {
      return p ? getJSON(p.properties.forecast) : null;
    }).then(function (f) {
      var ps = f && f.properties && f.properties.periods;
      if (!ps || !ps.length) return;
      $('mp-weather-city').textContent = site.city;
      $('mp-wx').textContent = ps[0].temperature + '° ' + ps[0].shortForecast + (ps[1] ? ' · ' + ps[1].name + ' ' + ps[1].temperature + '°' : '');
      $('mp-weather').hidden = false;
    }).catch(function () {});
  }
})();
