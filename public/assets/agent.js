// localconnect.site: agent page tools in the "Your page" box: headshot, photos (drag and drop),
// homes sold and contact-form messages. forum.js announces the member's page with 'rv:my-site'.
(function () {
  var RV = window.RV;
  if (!RV) return;
  var db = RV.db, state = RV.state;
  var $ = function (id) { return document.getElementById(id); };
  var BUCKET = 'member-photos', MAX_PHOTOS = 24;
  var site = null, photos = [], sales = [], leads = [];
  var soldPhoto = null; // { path, url } uploaded for the home being added

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function hint(id, text, kind) { var h = $(id); h.textContent = text || ''; h.className = 'hint' + (kind ? ' ' + kind : ''); }
  function url(path) { return path ? db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl : ''; }
  function money(n) { return '$' + Number(n).toLocaleString('en-US'); }
  function errText(err, fallback) {
    var m = err && (err.message || err.error_description || err.error);
    if (!m) return fallback;
    if (/row-level security|policy/i.test(m)) return 'Save your page as an agent page first.';
    if (/exceeded|too large|payload/i.test(m)) return 'That photo is too large.';
    return m;
  }

  // ---------- Photos: shrink in the browser, then upload to <user id>/<random>.jpg ----------
  // Re-drawing the photo also drops its hidden location data (EXIF).
  function shrink(file, maxSide) {
    if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name)) {
      return Promise.reject(new Error(file.name + ' isn’t a photo.'));
    }
    var load = window.createImageBitmap
      ? createImageBitmap(file, { imageOrientation: 'from-image' }).catch(function () { return viaImg(file); })
      : viaImg(file);
    return load.catch(function () {
      throw new Error('Couldn’t open ' + file.name + '. Try a JPG or PNG.');
    }).then(function (img) {
      var w = img.width, h = img.height, k = Math.min(1, maxSide / Math.max(w, h));
      var c = document.createElement('canvas');
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      var g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      if (img.close) img.close();
      return new Promise(function (res, rej) {
        c.toBlob(function (b) { b ? res(b) : rej(new Error('Couldn’t prepare ' + file.name + '.')); }, 'image/jpeg', 0.84);
      });
    });
  }
  function viaImg(file) {
    return new Promise(function (res, rej) {
      var i = new Image(), u = URL.createObjectURL(file);
      i.onload = function () { URL.revokeObjectURL(u); res(i); };
      i.onerror = function () { URL.revokeObjectURL(u); rej(new Error('decode')); };
      i.src = u;
    });
  }
  function rid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
  function upload(file, maxSide) {
    return shrink(file, maxSide).then(function (blob) {
      var path = state.user.id + '/' + rid() + '.jpg';
      return db.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false })
        .then(function (r) { if (r.error) throw r.error; return path; });
    });
  }
  function removeFile(path) {
    if (path) db.storage.from(BUCKET).remove([path]).then(function () {}, function () {});
  }

  // Drag and drop (plus tap to choose) for any .drop label wrapping a file input.
  function dropZone(zoneId, onFiles) {
    var z = $(zoneId), input = z.querySelector('input[type=file]');
    ['dragenter', 'dragover'].forEach(function (t) {
      z.addEventListener(t, function (e) { e.preventDefault(); z.classList.add('is-over'); });
    });
    ['dragleave', 'dragend', 'drop'].forEach(function (t) {
      z.addEventListener(t, function (e) { if (t !== 'dragleave' || e.target === z) z.classList.remove('is-over'); });
    });
    z.addEventListener('drop', function (e) {
      e.preventDefault();
      var files = [].slice.call((e.dataTransfer && e.dataTransfer.files) || []);
      if (files.length) onFiles(files);
    });
    input.addEventListener('change', function () {
      var files = [].slice.call(input.files || []);
      input.value = '';
      if (files.length) onFiles(files);
    });
  }
  // Dropping a photo anywhere else in the editor shouldn't open it in the browser tab.
  ['dragover', 'drop'].forEach(function (t) {
    $('studio').addEventListener(t, function (e) { if (!e.target.closest('.drop')) e.preventDefault(); });
  });

  // A headshot can be one of the gallery photos; only delete the file when nothing else uses it.
  function dropOldHeadshot(path) { if (path && !photos.some(function (x) { return x.path === path; })) removeFile(path); }

  // ---------- Headshot ----------
  function showHeadshot() {
    var has = !!(site && site.headshot);
    $('headshot-img').hidden = !has;
    if (has) $('headshot-img').src = url(site.headshot);
    $('headshot-text').hidden = has;
    $('headshot-remove').hidden = !has;
    $('headshot-drop').classList.toggle('has-img', has);
  }
  dropZone('headshot-drop', function (files) {
    var old = site.headshot;
    $('headshot-drop').classList.add('is-busy');
    upload(files[0], 700).then(function (path) {
      return db.from('member_sites').update({ headshot: path }).eq('slug', site.slug).then(function (r) {
        if (r.error) { removeFile(path); throw r.error; }
        site.headshot = path; dropOldHeadshot(old); showHeadshot();
      });
    }).catch(function (err) { hint('photo-hint', errText(err, 'Couldn’t add your photo.'), 'bad'); })
      .finally(function () { $('headshot-drop').classList.remove('is-busy'); });
  });
  $('headshot-remove').addEventListener('click', function () {
    var old = site.headshot;
    db.from('member_sites').update({ headshot: null }).eq('slug', site.slug).then(function (r) {
      if (r.error) return hint('photo-hint', errText(r.error, 'Couldn’t remove it.'), 'bad');
      site.headshot = null; dropOldHeadshot(old); showHeadshot();
    });
  });

  // ---------- Gallery ----------
  var photosLoaded = false;
  function loadPhotos() {
    photosLoaded = true;
    return db.from('site_photos').select('id, path, caption, sort, created_at').eq('site_slug', site.slug)
      .order('sort').order('created_at').then(function (r) { photos = r.data || []; drawPhotos(); });
  }
  function drawPhotos() {
    var ul = $('photo-grid'); ul.innerHTML = '';
    $('photo-count').textContent = photos.length ? '(' + photos.length + ' of ' + MAX_PHOTOS + ')' : '';
    photos.forEach(function (p, i) {
      var li = el('li', 'photo-item');
      var img = el('img'); img.src = url(p.path); img.alt = p.caption || 'Photo ' + (i + 1); img.loading = 'lazy';
      var bar = el('div', 'photo-bar');
      var left = el('button', 'icon-btn', '‹'); left.type = 'button'; left.setAttribute('aria-label', 'Move earlier'); left.disabled = i === 0;
      var right = el('button', 'icon-btn', '›'); right.type = 'button'; right.setAttribute('aria-label', 'Move later'); right.disabled = i === photos.length - 1;
      var del = el('button', 'icon-btn danger', '×'); del.type = 'button'; del.setAttribute('aria-label', 'Remove photo');
      left.addEventListener('click', function () { move(i, -1); });
      right.addEventListener('click', function () { move(i, 1); });
      del.addEventListener('click', function () { removePhoto(p); });
      bar.append(left, right, del);
      if (i === 0) li.appendChild(el('span', 'photo-cover', 'First'));
      li.append(img, bar);
      ul.appendChild(li);
    });
  }
  function move(i, d) {
    var j = i + d; if (j < 0 || j >= photos.length) return;
    var t = photos[i]; photos[i] = photos[j]; photos[j] = t;
    drawPhotos();
    photos.forEach(function (p, k) {
      if (p.sort !== k) { p.sort = k; db.from('site_photos').update({ sort: k }).eq('id', p.id).then(function () {}); }
    });
  }
  function removePhoto(p) {
    db.from('site_photos').delete().eq('id', p.id).then(function (r) {
      if (r.error) return hint('photo-hint', errText(r.error, 'Couldn’t remove it.'), 'bad');
      photos = photos.filter(function (x) { return x.id !== p.id; });
      drawPhotos();
      // If it was also the profile picture, keep the file and leave the headshot as is.
      if (site.headshot !== p.path) removeFile(p.path);
    });
  }
  dropZone('photo-drop', function (files) { addGallery(files); });
  // Adds photos to the page's gallery; also used by My Page (drop photos on the page, or "Add photos from this device").
  function addGallery(files) {
    var room = MAX_PHOTOS - photos.length;
    if (room <= 0) { hint('photo-hint', 'You have 24 photos. Remove one to add another.', 'bad'); return Promise.resolve('You have 24 photos. Remove one to add another.'); }
    var extra = files.length - room;
    files = files.slice(0, room);
    var done = 0, failed = [];
    $('photo-drop').classList.add('is-busy');
    hint('photo-hint', 'Adding ' + files.length + (files.length === 1 ? ' photo…' : ' photos…'));
    var next = photos.length;
    // One at a time keeps phones responsive and the order the same as chosen.
    return files.reduce(function (chain, f) {
      return chain.then(function () {
        return upload(f, 1800).then(function (path) {
          return db.from('site_photos').insert({ site_slug: site.slug, path: path, sort: next++ })
            .select('id, path, caption, sort, created_at').single().then(function (r) {
              if (r.error) { removeFile(path); throw r.error; }
              photos.push(r.data); done++; drawPhotos();
              hint('photo-hint', 'Added ' + done + ' of ' + files.length + '…');
            });
        }).catch(function (err) { failed.push(errText(err, f.name)); });
      });
    }, Promise.resolve()).then(function () {
      $('photo-drop').classList.remove('is-busy');
      var msg = done ? 'Added ' + done + (done === 1 ? ' photo.' : ' photos.') : '';
      if (extra > 0) msg += ' ' + extra + ' not added: the limit is 24.';
      if (failed.length) msg += ' ' + failed[0];
      hint('photo-hint', msg.trim(), failed.length || extra > 0 ? 'bad' : 'ok');
      return msg.trim();
    });
  }
  function setHeadshot(file) {
    var old = site.headshot;
    return upload(file, 700).then(function (path) {
      return db.from('member_sites').update({ headshot: path }).eq('slug', site.slug).then(function (r) {
        if (r.error) { removeFile(path); throw r.error; }
        site.headshot = path; dropOldHeadshot(old); showHeadshot();
        return path;
      });
    });
  }
  // For My Page: photos from this device.
  window.RVPhotos = {
    add: function (files) {
      if (!site) return Promise.resolve('Publish your page first, then add photos.');
      return (photosLoaded ? Promise.resolve() : loadPhotos()).then(function () { return addGallery([].slice.call(files)); });
    },
    headshot: function (file) {
      if (!site) return Promise.reject(new Error('Publish your page first, then add a photo.'));
      return setHeadshot(file);
    },
    // The page's gallery photos, for "pick from my photos".
    list: function () {
      if (!site) return Promise.resolve([]);
      return (photosLoaded ? Promise.resolve() : loadPhotos()).then(function () { return photos.map(function (x) { return { path: x.path, url: url(x.path) }; }); });
    },
    // Use a gallery photo as the profile picture.
    useAsHeadshot: function (path) {
      var old = site.headshot;
      return db.from('member_sites').update({ headshot: path, avatar: null }).eq('slug', site.slug).then(function (r) {
        if (r.error) throw r.error;
        site.headshot = path; if (old !== path) dropOldHeadshot(old); showHeadshot(); return path;
      });
    },
    // Use an avatar instead of a photo ('initials' or 'hobby:<name>').
    useAvatar: function (avatar) {
      var old = site.headshot;
      return db.from('member_sites').update({ headshot: null, avatar: avatar }).eq('slug', site.slug).then(function (r) {
        if (r.error) throw r.error;
        site.headshot = null; dropOldHeadshot(old); showHeadshot(); return avatar;
      });
    }
  };

  // ---------- Homes sold ----------
  function loadSales() {
    return db.from('agent_sales').select('id, address, city, sold_on, price, beds, baths, note, photo, created_at')
      .eq('site_slug', site.slug).order('sold_on', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false })
      .then(function (r) { sales = r.data || []; drawSales(); });
  }
  function saleLine(s) {
    var bits = [];
    if (s.city) bits.push(s.city);
    if (s.sold_on) bits.push('Sold ' + new Date(s.sold_on + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }));
    if (s.price) bits.push(money(s.price));
    var bb = [];
    if (s.beds != null) bb.push(+s.beds + ' bd'); if (s.baths != null) bb.push(+s.baths + ' ba');
    if (bb.length) bits.push(bb.join(' / '));
    return bits.join(' · ');
  }
  function drawSales() {
    var ul = $('sold-list'); ul.innerHTML = '';
    if (!sales.length) { ul.appendChild(el('li', 'muted small', 'No homes yet. Add your first one above.')); return; }
    sales.forEach(function (s) {
      var li = el('li', 'sold-item');
      var pic = el('div', 'sold-pic');
      if (s.photo) { var img = el('img'); img.src = url(s.photo); img.alt = ''; img.loading = 'lazy'; pic.appendChild(img); }
      var txt = el('div', 'sold-txt');
      txt.append(el('b', null, s.address), el('span', 'small muted', saleLine(s)));
      if (s.note) txt.appendChild(el('span', 'small', s.note));
      var del = el('button', 'linkish danger', 'Remove'); del.type = 'button';
      del.addEventListener('click', function () {
        db.from('agent_sales').delete().eq('id', s.id).then(function (r) {
          if (r.error) return hint('sold-hint', errText(r.error, 'Couldn’t remove it.'), 'bad');
          removeFile(s.photo);
          sales = sales.filter(function (x) { return x.id !== s.id; }); drawSales();
        });
      });
      li.append(pic, txt, del);
      ul.appendChild(li);
    });
  }
  function showSoldPhoto() {
    $('sold-img').hidden = !soldPhoto;
    if (soldPhoto) $('sold-img').src = soldPhoto.url;
    $('sold-text').hidden = !!soldPhoto;
    $('sold-drop').classList.toggle('has-img', !!soldPhoto);
  }
  dropZone('sold-drop', function (files) {
    var old = soldPhoto && soldPhoto.path;
    $('sold-drop').classList.add('is-busy');
    upload(files[0], 1600).then(function (path) {
      soldPhoto = { path: path, url: url(path) }; removeFile(old); showSoldPhoto(); hint('sold-hint', '');
    }).catch(function (err) { hint('sold-hint', errText(err, 'Couldn’t add the photo.'), 'bad'); })
      .finally(function () { $('sold-drop').classList.remove('is-busy'); });
  });
  function num(v) { v = String(v || '').replace(/[^0-9.]/g, ''); return v === '' ? null : Number(v); }
  $('sold-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, address = f.address.value.trim();
    if (address.length < 3) { f.address.focus(); return hint('sold-hint', 'Add the address.', 'bad'); }
    var price = num(f.price.value), beds = num(f.beds.value), baths = num(f.baths.value);
    if (price != null) price = Math.round(price);
    if (price === 0 || (price && price > 999999999)) return hint('sold-hint', 'Check the price.', 'bad');
    if ((beds != null && beds > 50) || (baths != null && baths > 50)) return hint('sold-hint', 'Check beds and baths.', 'bad');
    var row = { site_slug: site.slug, address: address, city: f.city.value.trim() || null, sold_on: f.sold_on.value || null,
      price: price, beds: beds, baths: baths, note: f.note.value.trim() || null, photo: soldPhoto ? soldPhoto.path : null };
    var btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    db.from('agent_sales').insert(row).select('id, address, city, sold_on, price, beds, baths, note, photo, created_at').single()
      .then(function (r) {
        if (r.error) throw r.error;
        sales.unshift(r.data);
        sales.sort(function (a, b) { return (b.sold_on || '').localeCompare(a.sold_on || ''); });
        drawSales();
        var keepCity = f.city.value;
        f.reset(); f.city.value = keepCity; soldPhoto = null; showSoldPhoto();
        hint('sold-hint', 'Added ' + address + '.', 'ok');
        f.address.focus();
      }).catch(function (err) {
        hint('sold-hint', /check constraint/i.test(err && err.message) ? 'Check the date, price, beds and baths.' : errText(err, 'Couldn’t add it.'), 'bad');
      }).finally(function () { btn.disabled = false; });
  });

  // ---------- Messages ----------
  function loadLeads() {
    return db.from('agent_leads').select('id, name, email, phone, message, is_read, created_at, last_at, visitor_unread')
      .order('last_at', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(200)
      .then(function (r) {
        var next = r.data || [];
        var ids = next.map(function (l) { return l.id; });
        if (!ids.length) { leads = next; drawLeads(); return; }
        return db.from('lead_replies').select('id, lead_id, sender, body, created_at').in('lead_id', ids).order('id')
          .then(function (rr) {
            var by = {}; (rr.data || []).forEach(function (x) { (by[x.lead_id] = by[x.lead_id] || []).push(x); });
            next.forEach(function (l) { l.replies = by[l.id] || []; });
            var sig = JSON.stringify(next.map(function (l) { return [l.id, l.replies.length]; }));
            if (sig === leadsSig) { leads = next; badge(); return; }   // nothing new: don't disturb a reply being typed
            leadsSig = sig; leads = next; drawLeads();
          });
      });
  }
  var leadsSig = '', drafts = {};
  function badge() {
    var n = leads.filter(function (l) { return !l.is_read; }).length;
    ['lead-badge', 'lead-badge-2', 'lead-badge-3'].forEach(function (id) { if ($(id)) { $(id).hidden = !n; $(id).textContent = n; } });
    if ($('msgs-open')) $('msgs-open').setAttribute('aria-label', n ? 'Messages, ' + n + ' new' : 'Messages');
  }
  function drawLeads() {
    badge();
    var ul = $('lead-list'); ul.innerHTML = '';
    if (!leads.length) { ul.appendChild(el('li', 'muted small', 'No messages yet. Share your page so people can reach you.')); return; }
    leads.forEach(function (l) {
      var li = el('li', 'lead' + (l.is_read ? '' : ' is-new'));
      var top = el('div', 'lead-top');
      top.append(el('b', null, l.name), el('span', 'small muted',
        new Date(l.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })));
      var how = el('div', 'lead-how small');
      if (l.email) { var a = el('a', null, l.email); a.href = 'mailto:' + l.email; how.appendChild(a); }
      if (l.phone) { var t = el('a', null, l.phone); t.href = 'tel:' + l.phone.replace(/[^0-9+]/g, ''); how.appendChild(t); }
      var del = el('button', 'linkish danger', 'Delete'); del.type = 'button';
      del.addEventListener('click', function () {
        db.from('agent_leads').delete().eq('id', l.id).then(function (r) {
          if (r.error) return;
          leads = leads.filter(function (x) { return x.id !== l.id; }); drawLeads();
        });
      });
      // The conversation: their first message, then the back-and-forth.
      var log = el('ol', 'lead-log');
      [{ sender: 'visitor', body: l.message, created_at: l.created_at }].concat(l.replies || []).forEach(function (m) {
        var b = el('li', 'lead-bubble ' + (m.sender === 'owner' ? 'from-me' : 'from-them'));
        b.append(el('span', 'lead-body', m.body), el('span', 'lead-at',
          (m.sender === 'owner' ? 'You · ' : '') + new Date(m.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })));
        log.appendChild(b);
      });
      var form = el('form', 'lead-reply'); form.noValidate = true;
      var ta = el('textarea'); ta.rows = 2; ta.maxLength = 2000; ta.placeholder = 'Reply to ' + l.name.split(/\s+/)[0] + '…';
      ta.value = drafts[l.id] || '';
      ta.addEventListener('input', function () { drafts[l.id] = ta.value; });
      ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
      var go = el('button', 'btn btn-small', 'Send'); go.type = 'submit';
      var hint = el('span', 'small muted lead-reply-hint',
        l.email ? 'They see your reply on your page, and we email it to them.' : 'They see your reply on your page if they still have it open. They didn’t leave an email' + (l.phone ? ', so you can also call or text them.' : '.'));
      form.append(ta, go, hint);
      function send() {
        var text = ta.value.trim(); if (!text) return;
        go.disabled = true;
        db.rpc('chat_reply', { p_chat: l.id, p_body: text }).then(function (r) {
          if (r.error || r.data !== 'ok') { hint.textContent = r.data === 'busy' ? 'Lots of replies; try again shortly.' : 'Couldn’t send. Try again.'; return; }
          ta.value = ''; delete drafts[l.id]; leadsSig = ''; loadLeads();
        }).finally(function () { go.disabled = false; });
      }
      form.addEventListener('submit', function (e) { e.preventDefault(); send(); });
      li.append(top, how, log, form, del);
      ul.appendChild(li);
      log.scrollTop = log.scrollHeight;
    });
  }
  function markRead() {
    var ids = leads.filter(function (l) { return !l.is_read; }).map(function (l) { return l.id; });
    if (!ids.length) return;
    db.from('agent_leads').update({ is_read: true }).in('id', ids).then(function (r) {
      if (r.error) return;
      leads.forEach(function (l) { l.is_read = true; }); badge();
    });
  }

  // ---------- Stats: visits to the agent's page ----------
  var statDays = 30;
  function loadStats() {
    ['st-views', 'st-visitors', 'st-messages'].forEach(function (id) { $(id).textContent = '…'; });
    db.rpc('my_page_stats', { p_days: statDays }).then(function (r) {
      var d = r.data;
      if (r.error || !d) { $('st-views').textContent = '–'; $('st-visitors').textContent = '–'; $('st-messages').textContent = '–'; return; }
      $('st-views').textContent = d.views.toLocaleString('en-US');
      $('st-visitors').textContent = d.visitors.toLocaleString('en-US');
      $('st-messages').textContent = d.messages.toLocaleString('en-US');
      var c = $('st-views-chg');
      if (d.views_before > 0) {
        var pct = Math.round((d.views / d.views_before - 1) * 100);
        c.textContent = (pct >= 0 ? '▲ ' : '▼ ') + Math.abs(pct) + '% vs previous ' + d.days + ' days';
        c.className = 'stat-chg ' + (pct >= 0 ? 'up' : 'down');
      } else { c.textContent = d.views ? 'New this period' : ''; c.className = 'stat-chg'; }
      drawChart(d.by_day || []);
      list('st-sources', d.sources, 'src', 'No visits yet.');
      list('st-places', d.places, 'place', 'No visits yet.');
    });
  }
  function drawChart(days) {
    var box = $('st-chart'); box.innerHTML = '';
    var max = Math.max.apply(null, days.map(function (x) { return x.n; }).concat([1]));
    days.forEach(function (x) {
      var b = el('span', 'bar');
      b.style.height = Math.max(2, Math.round(x.n / max * 100)) + '%';
      if (!x.n) b.classList.add('zero');
      b.title = new Date(x.d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ': ' + x.n + (x.n === 1 ? ' view' : ' views');
      box.appendChild(b);
    });
    var busiest = days.reduce(function (a, x) { return x.n > a.n ? x : a; }, { n: 0 });
    $('st-chart-text').textContent = busiest.n ? 'Busiest day: ' + busiest.d + ' with ' + busiest.n + ' views.' : 'No views in this period.';
  }
  function list(id, rows, key, empty) {
    var ul = $(id); ul.innerHTML = '';
    if (!rows || !rows.length) { ul.appendChild(el('li', 'muted small', empty)); return; }
    var top = rows[0].n || 1;
    rows.forEach(function (x) {
      var li = el('li');
      var fill = el('span', 'stat-fill'); fill.style.width = Math.round(x.n / top * 100) + '%';
      li.append(fill, el('span', 'stat-name', x[key]), el('span', 'stat-n', String(x.n)));
      ul.appendChild(li);
    });
  }
  [].forEach.call(document.querySelectorAll('.seg button'), function (b) {
    b.addEventListener('click', function () {
      statDays = +b.dataset.days;
      [].forEach.call(document.querySelectorAll('.seg button'), function (x) { x.classList.toggle('is-on', x === b); });
      loadStats();
    });
  });

  // ---------- Editor window ----------
  function showTab(name) {
    [].forEach.call(document.querySelectorAll('.studio-tab'), function (b) {
      var on = b.dataset.tab === name; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on));
    });
    [].forEach.call(document.querySelectorAll('.studio-pane'), function (p) { p.hidden = p.dataset.pane !== name; });
    if (name === 'leads') setTimeout(markRead, 1500);
  }
  [].forEach.call(document.querySelectorAll('.studio-tab'), function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.tab); });
  });
  function openStudio(tab) {
    if (!site) return;
    var d = $('studio');
    $('studio-view').href = 'https://' + site.slug + '.localconnect.site/';
    showHeadshot();
    showTab(tab || (leads.some(function (l) { return !l.is_read; }) ? 'leads' : 'stats'));
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    loadStats(); loadPhotos(); loadSales(); loadLeads();
  }
  $('open-studio').addEventListener('click', function () { openStudio(); });
  // Header button: straight to the messages.
  if ($('msgs-open')) $('msgs-open').addEventListener('click', function () { openStudio('leads'); });
  // Keep the unread count current while the page is open.
  setInterval(function () { if (site && !document.hidden) loadLeads(); }, 120000);
  // While the Messages tab is open, check for new messages every few seconds (a live chat).
  setInterval(function () {
    var pane = document.querySelector('.studio-pane[data-pane="leads"]');
    if (site && !document.hidden && $('studio').open && pane && !pane.hidden) { loadLeads().then(function () { markRead(); }); }
  }, 5000);
  document.addEventListener('visibilitychange', function () { if (site && !document.hidden) loadLeads(); });
  $('studio-close').addEventListener('click', function () { $('studio').close(); });
  $('studio').addEventListener('click', function (e) { if (e.target === $('studio')) $('studio').close(); });
  $('studio').addEventListener('close', function () {
    if (soldPhoto && !$('sold-form').address.value.trim()) { removeFile(soldPhoto.path); soldPhoto = null; showSoldPhoto(); }
  });

  document.addEventListener('rv:my-site', function (e) {
    site = e.detail || null;
    // Homes sold is for agent pages only; photos and messages work on every page.
    var soldTab = document.querySelector('.studio-tab[data-tab="sold"]');
    if (soldTab) soldTab.hidden = !(site && site.is_agent);
    if ($('studio-title')) $('studio-title').textContent = site && site.is_agent ? 'Your agent page' : 'Your page: photos & messages';
    if ($('top-msgs')) $('top-msgs').hidden = !site;
    if (site) loadLeads(); // for the unread count on the button
    if (site && /[?&]messages=1/.test(location.search)) {
      try { history.replaceState(null, '', location.pathname); } catch (err) { /* ignore */ }
      setTimeout(function () { openStudio('leads'); }, 300);
    }
  });
  document.addEventListener('rv:signed-out', function () {
    site = null; photos = []; sales = []; leads = []; photosLoaded = false;
    if ($('top-msgs')) $('top-msgs').hidden = true;
    if ($('studio').open) $('studio').close();
  });
})();
