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

  db.from('member_sites').select('slug, title, about, city, state, zip, created_at, theme, is_agent, brokerage, license_no, phone, service_area, headshot').eq('slug', slug).maybeSingle().then(function (r) {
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
    loadGallery(site); loadSold(site);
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
