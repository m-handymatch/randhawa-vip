// localconnect.site: garage and estate sales that members post.
// Lists upcoming sales near the member's ZIP in the "Garage & estate sales" box, lets members post
// and delete their own, and opens a sale from a shared link (localconnect.site/#sale-<id>).
(function () {
  var RV = window.RV;
  if (!RV) return;
  var db = RV.db, state = RV.state;
  var $ = function (id) { return document.getElementById(id); };
  var BUCKET = 'sale-photos', MAX_PHOTOS = 6;
  var KIND = { garage: 'Garage sale', estate: 'Estate sale', open_house: 'Open house' };
  var agentSite = null; // the member's agent page, if they have one (open houses are for agents)
  var photos = []; // paths uploaded for the sale being posted
  var current = null; // sale open in the view dialog

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function hint(id, text, kind) { var h = $(id); h.textContent = text || ''; h.className = 'hint' + (kind ? ' ' + kind : ''); }
  function url(path) { return db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl; }
  function openDialog(d) { if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', ''); }
  function todayPT() {
    var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    return p; // YYYY-MM-DD
  }
  function addDays(ymd, n) { var d = new Date(ymd + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function dayName(ymd) {
    var t = todayPT();
    if (ymd === t) return 'Today';
    if (ymd === addDays(t, 1)) return 'Tomorrow';
    return new Date(ymd + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }
  function clock(hm) {
    if (!hm) return '';
    var h = +hm.slice(0, 2), m = hm.slice(3, 5);
    return (h % 12 || 12) + (m !== '00' ? ':' + m : '') + (h < 12 ? ' AM' : ' PM');
  }
  function when(s) {
    var days = s.starts_on === s.ends_on ? dayName(s.starts_on) : dayName(s.starts_on) + ' – ' + dayName(s.ends_on);
    var hours = s.opens && s.closes ? clock(s.opens) + '–' + clock(s.closes) : s.opens ? 'from ' + clock(s.opens) : '';
    return days + (hours ? ' · ' + hours : '');
  }
  function money(n) { return '$' + Number(n).toLocaleString('en-US'); }
  function homeLine(s) {
    var bits = [];
    if (s.price) bits.push(money(s.price));
    if (s.beds != null) bits.push(+s.beds + ' bd');
    if (s.baths != null) bits.push(+s.baths + ' ba');
    if (s.sqft) bits.push(Number(s.sqft).toLocaleString('en-US') + ' sq ft');
    return bits.join(' · ');
  }
  function errText(err, fallback) {
    var m = err && (err.message || err.error_description || err.error);
    if (!m) return fallback;
    if (/check constraint/i.test(m)) return 'Please check the dates (up to 7 days in a row) and times.';
    return m;
  }

  // ---------- Neighbors' sales in the box ----------
  function loadNearby() {
    if (!state.profile || !state.profile.zip) return;
    db.rpc('sales_near', { p_zip: (state.profile && state.profile.zip) || null, p_miles: 15 }).then(function (r) {
      var rows = r.data || [], ul = $('nsales');
      ul.innerHTML = '';
      $('nsales-empty').hidden = rows.length > 0;
      rows.forEach(function (s) {
        var li = el('li');
        var b = el('button', 'nsale'); b.type = 'button';
        var pic = el('span', 'nsale-pic' + (s.photos && s.photos.length ? '' : ' none'));
        if (s.photos && s.photos.length) { var img = el('img'); img.src = url(s.photos[0]); img.alt = ''; img.loading = 'lazy'; pic.appendChild(img); }
        else pic.textContent = s.kind === 'estate' ? '🏠' : '🏷️';
        var txt = el('span', 'nsale-txt');
        var top = el('span', 'nsale-top');
        top.append(el('span', 'sale-tag ' + s.kind, KIND[s.kind]), el('span', 'nsale-when', when(s)));
        txt.append(top, el('b', 'nsale-title', s.title),
          el('span', 'nsale-where', s.city + (s.miles != null ? ' · ' + (s.miles < 0.5 ? 'nearby' : s.miles + ' mi') : '')));
        b.append(pic, txt);
        b.addEventListener('click', function () { showSale(s); });
        li.appendChild(b); ul.appendChild(li);
      });
    });
  }

  // ---------- One sale ----------
  function showSale(s) {
    current = s;
    $('sv-kind').textContent = KIND[s.kind]; $('sv-kind').className = 'sale-tag ' + s.kind;
    $('sv-title').textContent = s.title;
    $('sv-when').textContent = when(s);
    var oh = s.kind === 'open_house';
    $('sv-home').textContent = oh ? homeLine(s) : ''; $('sv-home').hidden = !oh || !$('sv-home').textContent;
    $('sv-agent').hidden = true; $('sv-agent').textContent = '';
    if (oh && s.agent && s.agent.slug) {
      var a = el('a', null, s.agent.name || s.agent.slug); a.href = 'https://' + s.agent.slug + '.localconnect.site/'; a.target = '_blank'; a.rel = 'noopener';
      $('sv-agent').append('Hosted by ', a, s.agent.brokerage ? ', ' + s.agent.brokerage : '');
      $('sv-agent').hidden = false;
    }
    if (s.address) {
      $('sv-where').textContent = s.address + ', ' + s.city + ', ' + s.state + ' ' + s.zip;
      $('sv-directions').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.address + ', ' + s.city + ', ' + s.state + ' ' + s.zip);
      $('sv-directions').hidden = false;
    } else {
      $('sv-where').textContent = s.city + ', ' + s.state + '. The street address appears on ' +
        new Date(addDays(s.starts_on, -1) + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) + '.';
      $('sv-directions').hidden = true;
    }
    $('sv-details').textContent = s.details || '';
    $('sv-details').hidden = !s.details;
    var ph = s.photos || [];
    $('sv-photos').hidden = !ph.length;
    $('sv-thumbs').innerHTML = '';
    if (ph.length) {
      $('sv-photo').src = url(ph[0]);
      if (ph.length > 1) ph.forEach(function (p, i) {
        var t = el('button', 'sv-thumb' + (i === 0 ? ' is-on' : '')); t.type = 'button';
        t.setAttribute('aria-label', 'Photo ' + (i + 1));
        var im = el('img'); im.src = url(p); im.alt = ''; t.appendChild(im);
        t.addEventListener('click', function () {
          $('sv-photo').src = url(p);
          [].forEach.call($('sv-thumbs').children, function (x) { x.classList.toggle('is-on', x === t); });
        });
        $('sv-thumbs').appendChild(t);
      });
    }
    hint('sv-hint', '');
    openDialog($('sale-view'));
  }
  function shareUrl(s) { return 'https://localconnect.site/#sale-' + s.id; }
  $('sv-share').addEventListener('click', function () {
    if (!current) return;
    var link = shareUrl(current);
    var done = function () { hint('sv-hint', 'Link copied. Paste it in a text or post.', 'ok'); };
    if (navigator.share && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
      navigator.share({ title: current.title, url: link }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(link).then(done, function () { hint('sv-hint', link); });
    } else hint('sv-hint', link);
  });
  $('sale-view-close').addEventListener('click', function () { $('sale-view').close(); });
  $('sale-view').addEventListener('click', function (e) { if (e.target === $('sale-view')) $('sale-view').close(); });
  $('sale-view').addEventListener('close', function () {
    if (/^#sale-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  });

  // Shared link: localconnect.site/#sale-<id>
  function openFromHash() {
    var m = location.hash.match(/^#sale-([0-9a-f-]{36})$/i);
    if (!m) return;
    db.rpc('sale_by_id', { p_id: m[1] }).then(function (r) { if (r.data) showSale(r.data); });
  }
  window.addEventListener('hashchange', openFromHash);
  openFromHash();

  // ---------- Posting ----------
  function shrink(file, maxSide) {
    var load = window.createImageBitmap
      ? createImageBitmap(file, { imageOrientation: 'from-image' }).catch(function () { return viaImg(file); })
      : viaImg(file);
    return load.catch(function () { throw new Error('Couldn’t open ' + file.name + '. Try a JPG or PNG.'); }).then(function (img) {
      var k = Math.min(1, maxSide / Math.max(img.width, img.height));
      var c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      if (img.close) img.close();
      return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error('Couldn’t prepare ' + file.name + '.')); }, 'image/jpeg', 0.84); });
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
  function rid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); }
  function removeFiles(paths) { if (paths && paths.length) db.storage.from(BUCKET).remove(paths).then(function () {}, function () {}); }

  function drawPhotos() {
    var ul = $('sale-photo-grid'); ul.innerHTML = '';
    photos.forEach(function (p, i) {
      var li = el('li', 'photo-item');
      var img = el('img'); img.src = url(p); img.alt = 'Photo ' + (i + 1);
      var bar = el('div', 'photo-bar');
      var del = el('button', 'icon-btn danger', '×'); del.type = 'button'; del.setAttribute('aria-label', 'Remove photo');
      del.addEventListener('click', function () { removeFiles([p]); photos.splice(i, 1); drawPhotos(); });
      bar.appendChild(del);
      if (i === 0) li.appendChild(el('span', 'photo-cover', 'First'));
      li.append(img, bar); ul.appendChild(li);
    });
  }
  function addFiles(files) {
    var room = MAX_PHOTOS - photos.length;
    if (room <= 0) return hint('sale-hint', 'Up to 6 photos.', 'bad');
    files = files.filter(function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name); }).slice(0, room);
    if (!files.length) return;
    var zone = $('sale-drop'); zone.classList.add('is-busy');
    hint('sale-hint', 'Adding photos…');
    files.reduce(function (chain, f) {
      return chain.then(function () {
        return shrink(f, 1600).then(function (blob) {
          var path = state.user.id + '/' + rid() + '.jpg';
          return db.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false })
            .then(function (r) { if (r.error) throw r.error; photos.push(path); drawPhotos(); });
        }).catch(function (err) { hint('sale-hint', errText(err, 'Couldn’t add ' + f.name + '.'), 'bad'); });
      });
    }, Promise.resolve()).then(function () {
      zone.classList.remove('is-busy');
      if (!$('sale-hint').classList.contains('bad')) hint('sale-hint', '');
    });
  }
  (function dropZone() {
    var z = $('sale-drop'), input = $('sale-file');
    ['dragenter', 'dragover'].forEach(function (t) { z.addEventListener(t, function (e) { e.preventDefault(); z.classList.add('is-over'); }); });
    ['dragleave', 'dragend', 'drop'].forEach(function (t) { z.addEventListener(t, function (e) { if (t !== 'dragleave' || e.target === z) z.classList.remove('is-over'); }); });
    z.addEventListener('drop', function (e) { e.preventDefault(); addFiles([].slice.call((e.dataTransfer && e.dataTransfer.files) || [])); });
    input.addEventListener('change', function () { var f = [].slice.call(input.files || []); input.value = ''; addFiles(f); });
    ['dragover', 'drop'].forEach(function (t) {
      $('sale-dialog').addEventListener(t, function (e) { if (!e.target.closest('.drop')) e.preventDefault(); });
    });
  })();

  function loadMine() {
    return db.from('sales').select('id, kind, title, details, address, zip, city, state, starts_on, ends_on, opens, closes, photos, show_address, is_hidden, price, beds, baths, sqft')
      .eq('user_id', state.user.id).gte('ends_on', todayPT()).order('starts_on').then(function (r) {
        var ul = $('my-sales'); ul.innerHTML = '';
        var rows = r.data || [];
        if (!rows.length) { ul.appendChild(el('li', 'muted small', agentSite ? 'You have no upcoming sales or open houses.' : 'You have no upcoming sales.')); return; }
        rows.forEach(function (s) {
          var li = el('li', 'sold-item');
          var pic = el('div', 'sold-pic');
          if (s.photos && s.photos.length) { var img = el('img'); img.src = url(s.photos[0]); img.alt = ''; pic.appendChild(img); }
          var txt = el('div', 'sold-txt');
          s.opens = s.opens && s.opens.slice(0, 5); s.closes = s.closes && s.closes.slice(0, 5);
          txt.append(el('b', null, s.title), el('span', 'small muted', KIND[s.kind] + ' · ' + when(s) + ' · ' + s.city + (s.is_hidden ? ' · hidden by a moderator' : '')));
          var acts = el('div', 'my-sale-acts');
          var view = el('button', 'linkish', 'View'); view.type = 'button';
          view.addEventListener('click', function () { s.address = s.address; showSale(s); });
          var del = el('button', 'linkish danger', 'Delete'); del.type = 'button';
          del.addEventListener('click', function () {
            if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Delete for good?'; return; }
            db.from('sales').delete().eq('id', s.id).then(function (res) {
              if (res.error) return hint('sale-hint', errText(res.error, 'Couldn’t delete it.'), 'bad');
              removeFiles(s.photos); loadMine(); loadNearby();
            });
          });
          acts.append(view, del);
          li.append(pic, txt, acts); ul.appendChild(li);
        });
      });
  }

  // The form doubles as the open-house form for agents.
  function setKind(kind) {
    var f = $('sale-form'), oh = kind === 'open_house';
    [].forEach.call(f.querySelectorAll('.oh-field'), function (x) { x.hidden = !oh; });
    $('sale-show-row').hidden = oh;
    $('sale-dialog-title').textContent = oh ? 'Post an open house' : 'Post your sale';
    $('sale-submit').textContent = oh ? 'Post open house' : 'Post sale';
    $('sale-details-label').textContent = oh ? 'About the home (optional)' : 'What’s for sale (optional)';
    f.headline.placeholder = oh ? '3-bed ranch with a big backyard' : 'Moving sale: furniture, tools, kids’ clothes';
    f.details.placeholder = oh ? 'Updated kitchen, two-car garage, walk to schools. Parking on the street.' : 'Furniture, tools, toys, books… Cash or Venmo.';
    f.opens.value = oh ? '13:00' : '08:00'; f.closes.value = oh ? '16:00' : '14:00';
  }
  [].forEach.call(document.querySelectorAll('#sale-form input[name=kind]'), function (r) {
    r.addEventListener('change', function () { if (r.checked) setKind(r.value); });
  });
  function resetForm(kind) {
    var f = $('sale-form'), t = todayPT();
    f.reset();
    $('sale-kind-oh').hidden = !agentSite;
    kind = kind === 'open_house' && agentSite ? 'open_house' : 'garage';
    f.kind.value = kind; setKind(kind);
    f.zip.value = (state.profile && state.profile.zip) || '';
    // Next Saturday (or today if it's Saturday) as a starting point
    var d = new Date(t + 'T12:00:00'), add = (6 - d.getDay() + 7) % 7;
    f.starts_on.value = addDays(t, add); f.ends_on.value = addDays(t, add);
    f.starts_on.min = t; f.starts_on.max = addDays(t, 60); f.ends_on.min = t;
    photos = []; drawPhotos(); hint('sale-hint', '');
  }

  function openForm(kind) {
    if (!state.user) { if (window.LCJoin) window.LCJoin(); return; }
    resetForm(kind);
    openDialog($('sale-dialog'));
    loadMine();
    setTimeout(function () { $('sale-form').headline.focus(); }, 50);
  }
  if ($('oh-post-open')) $('oh-post-open').addEventListener('click', function () {
    if ($('fx-dialog') && $('fx-dialog').open) $('fx-dialog').close();
    openForm('open_house');
  });
  function setAgent(s) {
    agentSite = s && s.is_agent ? s : null;
    if ($('oh-post-open')) $('oh-post-open').hidden = !agentSite;
    if ($('sale-kind-oh')) $('sale-kind-oh').hidden = !agentSite;
    // From the map's "Agents: post an open house" link
    if (agentSite && location.hash === '#post-open-house') {
      history.replaceState(null, '', location.pathname + location.search);
      openForm('open_house');
    }
  }
  document.addEventListener('rv:my-site', function (e) { setAgent(e.detail || null); });
  // In case the page was announced before this script ran
  function checkAgent() {
    if (!state.user || agentSite) return;
    db.from('member_sites').select('slug, is_agent').eq('user_id', state.user.id).eq('site', 'lc').eq('is_agent', true).limit(1)
      .then(function (r) { if (r.data && r.data[0] && !agentSite) setAgent(r.data[0]); });
  }
  document.addEventListener('rv:area-changed', checkAgent);
  // The map opens on the member's own ZIP
  if ($('oh-map-link')) $('oh-map-link').addEventListener('click', function () {
    var z = state.profile && state.profile.zip;
    this.href = '/map' + (z ? '?zip=' + z + '&view=map' : '');
  });
  $('sale-post-open').addEventListener('click', function () {
    if (!state.user) { if (window.LCJoin) window.LCJoin(); return; }
    if (!$('sale-dialog').open) resetForm();
    openDialog($('sale-dialog'));
    loadMine();
    setTimeout(function () { $('sale-form').headline.focus(); }, 50);
  });
  $('sale-form').starts_on.addEventListener('change', function () {
    var f = $('sale-form');
    f.ends_on.min = f.starts_on.value;
    if (!f.ends_on.value || f.ends_on.value < f.starts_on.value) f.ends_on.value = f.starts_on.value;
  });
  $('sale-dialog-close').addEventListener('click', function () { $('sale-dialog').close(); });
  $('sale-dialog').addEventListener('click', function (e) { if (e.target === $('sale-dialog')) $('sale-dialog').close(); });
  $('sale-dialog').addEventListener('close', function () {
    // Photos uploaded for a sale that was never posted
    if (photos.length) { removeFiles(photos); photos = []; drawPhotos(); }
  });

  $('sale-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    var row = {
      kind: f.kind.value, title: f.headline.value.trim(), details: f.details.value.trim() || null,
      address: f.address.value.trim(), zip: f.zip.value.trim(), starts_on: f.starts_on.value, ends_on: f.ends_on.value,
      opens: f.opens.value || null, closes: f.closes.value || null, show_address: f.show_address.checked, photos: photos.slice()
    };
    var oh = row.kind === 'open_house';
    if (oh) {
      row.price = +String(f.price.value).replace(/[^0-9]/g, '') || null;
      row.beds = f.beds.value === '' ? null : +f.beds.value;
      row.baths = f.baths.value === '' ? null : +f.baths.value;
      row.sqft = f.sqft.value === '' ? null : Math.round(+f.sqft.value);
      row.show_address = true;
      if (!row.price || row.price < 1000) { f.price.focus(); return hint('sale-hint', 'Add the asking price.', 'bad'); }
    }
    if (row.title.length < 3) { f.headline.focus(); return hint('sale-hint', oh ? 'Add a title, like “3-bed ranch with a big backyard”.' : 'Add a title, like “Moving sale: furniture and tools”.', 'bad'); }
    if (row.address.length < 3) { f.address.focus(); return hint('sale-hint', 'Add the street address.', 'bad'); }
    if (!/^\d{5}$/.test(row.zip)) { f.zip.focus(); return hint('sale-hint', 'ZIP codes are 5 digits.', 'bad'); }
    if (!row.starts_on || !row.ends_on) return hint('sale-hint', 'Pick the first and last day.', 'bad');
    if (row.ends_on < row.starts_on) return hint('sale-hint', 'The last day is before the first day.', 'bad');
    if (row.ends_on > addDays(row.starts_on, 6)) return hint('sale-hint', oh ? 'An open house can run up to 7 days in a row.' : 'A sale can run up to 7 days.', 'bad');
    if (row.opens && row.closes && row.closes <= row.opens) return hint('sale-hint', 'Closing time is before opening time.', 'bad');
    var btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    db.from('sales').insert(row).select('id').single().then(function (r) {
      if (r.error) throw r.error;
      photos = []; // now owned by the sale
      resetForm(oh ? 'open_house' : 'garage');
      hint('sale-hint', oh ? 'Posted! It’s on the open-house map now.' : 'Posted! Neighbors nearby can see it now.', 'ok');
      loadMine(); loadNearby();
    }).catch(function (err) {
      hint('sale-hint', errText(err, 'Couldn’t post it. Try again.'), 'bad');
    }).finally(function () { btn.disabled = false; });
  });

  document.addEventListener('rv:area-changed', loadNearby);
  document.addEventListener('rv:signed-out', function () {
    agentSite = null; if ($('oh-post-open')) $('oh-post-open').hidden = true;
    $('nsales').innerHTML = '';
    ['sale-dialog'].forEach(function (id) { if ($(id).open) $(id).close(); });
  });
  if (state.user) { loadNearby(); checkAgent(); }
})();
