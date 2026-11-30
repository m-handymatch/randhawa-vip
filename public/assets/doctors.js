// localconnect.site: "Find a doctor" — doctors near the member's ZIP from Medicare's
// Doctors and Clinicians data, with medical groups, hospital affiliations, and insurer
// networks (Kaiser Permanente and Humana public directories, looked up per doctor).
(function () {
  var RV = window.RV;
  if (!RV) return;
  var db = RV.db, state = RV.state;
  var $ = function (id) { return document.getElementById(id); };
  var PAGE = 15;
  var q = { offset: 0, total: 0, busy: false, token: 0 };
  var filtersFor = null; // ZIP + miles the menus were built for

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function openDialog(d) { if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', ''); }
  function closeDialog(d) { if (d.close) d.close(); else d.removeAttribute('open'); }
  function phone(p) { var d = String(p || '').replace(/\D/g, ''); return d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : (p || ''); }
  function zip() { return (state.profile && state.profile.zip) || null; }
  function miles() { return +$('doc-miles').value || 10; }
  function nameLine(d) { return d.name + (d.credential ? ', ' + d.credential : ''); }
  function initials(d) { var p = (d.name || '').split(' ').filter(Boolean); return ((p[0] || '')[0] || '') + ((p[p.length - 1] || '')[0] || ''); }
  function mapUrl(l) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([l.address1, l.city, 'CA', l.zip].filter(Boolean).join(', ')); }
  function hospitals(d) { return (d.facilities || []).filter(function (f) { return f.type === 'Hospital'; }); }
  // Distances are between ZIP-code centers, so same-ZIP doctors read as "In your ZIP"
  function distance(m) { return m === 0 ? 'In your ZIP' : m < 1 ? 'Under 1 mi' : (m < 10 ? m.toFixed(1) : Math.round(m)) + ' mi'; }
  var TONES = ['t1', 't2', 't3', 't4', 't5', 't6'];
  function tone(s) { var h = 0; s = s || ''; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return TONES[h % TONES.length]; }

  // ---------- Filter menus (specialties and hospitals near the member) ----------
  function loadFilters() {
    var key = zip() + '|' + miles();
    if (!zip() || filtersFor === key) return;
    filtersFor = key;
    db.rpc('doctor_filters', { p_zip: zip(), p_miles: miles() }).then(function (r) {
      var f = r.data || {}, spec = $('doc-spec'), hosp = $('doc-hosp');
      var keepS = spec.value, keepH = hosp.value;
      spec.length = 1; hosp.length = 1;
      (f.specialties || []).forEach(function (s) { spec.add(new Option(s.name + ' (' + s.count + ')', s.name)); });
      fillList('doc-dl-spec', (f.specialties || []).map(function (x) { return x.name; }));
      fillList('doc-dl-group', (f.groups || []).map(function (x) { return x.name; }));
      (f.facilities || []).forEach(function (h) { hosp.add(new Option(h.name + (h.city ? ' · ' + h.city : ''), h.ccn)); });
      spec.value = keepS; if (spec.value !== keepS) spec.value = '';
      hosp.value = keepH; if (hosp.value !== keepH) hosp.value = '';
    });
  }

  function fillList(id, names) {
    var dl = $(id); dl.innerHTML = '';
    names.forEach(function (n) { var o = document.createElement('option'); o.value = n; dl.appendChild(o); });
  }
  var FIELD = {
    any: { ph: 'Name, specialty or group', list: null },
    name: { ph: 'e.g. Agarwal', list: null },
    specialty: { ph: 'e.g. Cardiology', list: 'doc-dl-spec' },
    group: { ph: 'e.g. Sutter or Kaiser', list: 'doc-dl-group' },
  };
  function setField() {
    var f = FIELD[$('doc-field').value] || FIELD.any, input = $('doc-q');
    input.placeholder = f.ph;
    if (f.list) input.setAttribute('list', f.list); else input.removeAttribute('list');
  }

  // New-patient status, from whichever insurer directory lists it (Medicare's data doesn't say)
  function newPatients(nets) {
    var best = null, rank = { yes: 3, existing: 2, no: 1 };
    (nets || []).forEach(function (n) {
      var a = n.accepting || '', st = /^(Taking|Accepting) new/i.test(a) ? 'yes' : /existing/i.test(a) ? 'existing' : /^Not/i.test(a) ? 'no' : null;
      if (st && (!best || rank[st] > rank[best.state])) best = { state: st, payer: n.payer };
    });
    return best;
  }
  var NP_TEXT = { yes: '✓ Taking new patients', existing: 'Existing patients only', no: 'Not taking new patients' };
  function npChip(nets) { var np = newPatients(nets); if (!np) return null; var c = el('span', 'doc-chip np-' + np.state, NP_TEXT[np.state]); c.title = 'Per ' + np.payer + '’s provider directory'; return c; }

  // Look up insurer networks for the doctors on screen in the background (two at a time),
  // so cards can show networks and new-patient status without opening each doctor.
  var lookQueue = [], looking = 0, cards = {};
  function queueLookups(rows) {
    rows.forEach(function (d) { if (!(d.networks || []).length) lookQueue.push(d); });
    pump();
  }
  function pump() {
    while (looking < 2 && lookQueue.length) {
      var d = lookQueue.shift(); looking++;
      (function (d, tok) {
        db.functions.invoke('doctor-networks', { body: { npi: d.npi } }).then(function (res) {
          looking--;
          if (tok === q.token && res.data && res.data.networks && cards[d.npi]) {
            d.networks = res.data.networks;
            var old = cards[d.npi], fresh = card(d);
            if (old.parentNode) old.parentNode.replaceChild(fresh, old);
          }
          pump();
        }, function () { looking--; pump(); });
      })(d, q.token);
    }
  }

  // ---------- Member ratings ----------
  var RATING = { average: 'Average', good: 'Good', excellent: 'Excellent' };
  var SCORE = { average: 1, good: 2, excellent: 3 };
  function overall(r) {
    if (!r || !r.count) return null;
    var avg = (r.average * 1 + r.good * 2 + r.excellent * 3) / r.count;
    return avg >= 2.5 ? 'excellent' : avg >= 1.5 ? 'good' : 'average';
  }
  function ratingChip(r) {
    var o = overall(r); if (!o) return null;
    var c = el('span', 'doc-chip rate-' + o, '★ ' + RATING[o] + ' · ' + r.count + (r.count === 1 ? ' review' : ' reviews'));
    c.title = 'Members rated: ' + ['excellent', 'good', 'average'].map(function (k) { return RATING[k] + ' ' + r[k]; }).join(', ');
    return c;
  }
  function when(iso) { return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }

  function drawReviews(box, npi, onChange) {
    box.innerHTML = '';
    box.appendChild(el('p', 'dv-small', 'Loading reviews…'));
    db.from('doctor_reviews').select('id, author_id, author_name, rating, body, created_at, edited_at, is_hidden').eq('npi', npi).order('created_at', { ascending: false }).then(function (r) {
      box.innerHTML = '';
      var rows = (r.data || []).filter(function (x) { return !x.is_hidden || x.author_id === state.user.id; });
      var mine = rows.filter(function (x) { return x.author_id === state.user.id; })[0];
      var others = rows.filter(function (x) { return x !== mine; });

      // Summary bars
      var counts = { excellent: 0, good: 0, average: 0 };
      rows.forEach(function (x) { if (!x.is_hidden) counts[x.rating]++; });
      var total = counts.excellent + counts.good + counts.average;
      if (total) {
        var sum = el('div', 'rv-sum');
        var o = overall({ count: total, excellent: counts.excellent, good: counts.good, average: counts.average });
        sum.appendChild(el('p', 'rv-overall rate-' + o, '★ ' + RATING[o] + ' overall · ' + total + (total === 1 ? ' review' : ' reviews')));
        ['excellent', 'good', 'average'].forEach(function (k) {
          var row = el('div', 'rv-bar');
          row.appendChild(el('span', 'rv-bar-k', RATING[k]));
          var track = el('span', 'rv-track'); var fill = el('span', 'rv-fill rate-' + k); fill.style.width = (100 * counts[k] / total) + '%'; track.appendChild(fill);
          row.appendChild(track);
          row.appendChild(el('span', 'rv-bar-n', String(counts[k])));
          sum.appendChild(row);
        });
        box.appendChild(sum);
      } else {
        box.appendChild(el('p', 'dv-small', 'No reviews yet. Have you seen this doctor? Be the first to rate them.'));
      }

      // Your review: form, or your posted review with Edit / Delete
      if (mine) box.appendChild(reviewItem(mine, true, function () { box.replaceChild(reviewForm(npi, mine, done), box.querySelector('.rv-item.mine')); }));
      else box.appendChild(reviewForm(npi, null, done));
      function done() { drawReviews(box, npi, onChange); if (onChange) onChange(); }

      if (others.length) {
        var list = el('ul', 'rv-list');
        others.forEach(function (x) { list.appendChild(reviewItem(x, false)); });
        box.appendChild(list);
      }
    });
  }

  function reviewItem(x, own, onEdit) {
    var li = el(own ? 'div' : 'li', 'rv-item' + (own ? ' mine' : ''));
    var head = el('div', 'rv-head');
    head.appendChild(el('span', 'rv-pill rate-' + x.rating, RATING[x.rating]));
    head.appendChild(el('strong', null, own ? 'Your review' : x.author_name || 'Neighbor'));
    head.appendChild(el('span', 'rv-date', when(x.created_at) + (x.edited_at ? ' · edited' : '')));
    li.appendChild(head);
    if (x.body) li.appendChild(el('p', 'rv-body', x.body));
    if (own && x.is_hidden) li.appendChild(el('p', 'dv-small', 'Hidden by a moderator, so only you can see it.'));
    var acts = el('div', 'rv-acts');
    if (own) {
      var ed = el('button', 'act', 'Edit'); ed.type = 'button'; ed.addEventListener('click', onEdit); acts.appendChild(ed);
      var del = el('button', 'act', 'Delete'); del.type = 'button';
      del.addEventListener('click', function () {
        if (!confirm('Delete your review?')) return;
        db.from('doctor_reviews').delete().eq('id', x.id).then(function (r) { if (!r.error) { var box = li.closest('.rv-box'); drawReviews(box, box.dataset.npi, box._onChange); } });
      });
      acts.appendChild(del);
    } else {
      var rep = el('button', 'act', 'Report'); rep.type = 'button';
      rep.addEventListener('click', function () {
        var reason = prompt('What’s wrong with this review? (optional)') ;
        if (reason === null) return;
        db.from('reports').insert({ review_id: x.id, reason: (reason || '').slice(0, 500) }).then(function (r) {
          rep.textContent = r.error && !/duplicate/i.test(r.error.message || '') ? 'Couldn’t report' : 'Reported'; rep.disabled = true;
        });
      });
      acts.appendChild(rep);
    }
    li.appendChild(acts);
    return li;
  }

  function reviewForm(npi, existing, done) {
    var f = el('form', 'rv-form');
    f.appendChild(el('p', 'rv-form-title', existing ? 'Edit your review' : 'Rate this doctor'));
    var picks = el('div', 'rv-picks'); picks.setAttribute('role', 'radiogroup'); picks.setAttribute('aria-label', 'Your rating');
    var chosen = existing ? existing.rating : null;
    ['average', 'good', 'excellent'].forEach(function (k) {
      var b = el('button', 'rv-pick rate-' + k, RATING[k]); b.type = 'button'; b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(chosen === k));
      b.addEventListener('click', function () {
        chosen = k;
        Array.prototype.forEach.call(picks.children, function (c) { c.setAttribute('aria-checked', String(c === b)); });
      });
      picks.appendChild(b);
    });
    f.appendChild(picks);
    var ta = el('textarea'); ta.maxLength = 1000; ta.rows = 3; ta.placeholder = 'What was your visit like? (optional)';
    ta.setAttribute('aria-label', 'Your review'); ta.value = existing && existing.body || '';
    f.appendChild(ta);
    f.appendChild(el('p', 'dv-small', 'Share your experience with the doctor and office. Please leave out health details and anyone’s private information. Your display name is shown with your review.'));
    var row = el('div', 'rv-form-row');
    var save = el('button', 'btn btn-small', existing ? 'Save changes' : 'Post review'); save.type = 'submit';
    row.appendChild(save);
    if (existing) { var cancel = el('button', 'btn btn-small btn-quiet', 'Cancel'); cancel.type = 'button'; cancel.addEventListener('click', done); row.appendChild(cancel); }
    var msg = el('span', 'hint'); msg.setAttribute('aria-live', 'polite'); row.appendChild(msg);
    f.appendChild(row);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!chosen) { msg.textContent = 'Pick Average, Good or Excellent.'; msg.className = 'hint bad'; return; }
      save.disabled = true; msg.textContent = 'Saving…'; msg.className = 'hint';
      var body = ta.value.trim() || null;
      var op = existing
        ? db.from('doctor_reviews').update({ rating: chosen, body: body }).eq('id', existing.id)
        : db.from('doctor_reviews').insert({ npi: npi, rating: chosen, body: body });
      op.then(function (r) {
        save.disabled = false;
        if (r.error) { msg.textContent = /duplicate/i.test(r.error.message || '') ? 'You’ve already reviewed this doctor.' : 'Couldn’t save. Please try again.'; msg.className = 'hint bad'; return; }
        done();
      });
    });
    return f;
  }

  // ---------- Google rating (live) ----------
  function stars(n) { var r = Math.round(n || 0); return '★★★★★'.slice(0, r) + '☆☆☆☆☆'.slice(0, 5 - r); }
  function drawGoogle(box, g) {
    box.innerHTML = '';
    if (g.error) { box.appendChild(el('p', 'dv-small', 'Couldn’t reach Google right now.')); return; }
    var p = g.place;
    if (!p) { box.appendChild(el('p', 'dv-small', 'No Google listing found for this doctor.')); return; }
    var head = el('div', 'gg-head');
    var left = el('div');
    left.appendChild(el('strong', 'gg-name', p.name || 'Google listing'));
    if (p.address) left.appendChild(el('span', 'gg-addr', p.address));
    head.appendChild(left);
    if (p.rating != null) {
      var sc = el('div', 'gg-score');
      sc.appendChild(el('span', 'gg-num', p.rating.toFixed(1)));
      sc.appendChild(el('span', 'gg-stars', stars(p.rating)));
      sc.appendChild(el('span', 'gg-count', (p.count || 0).toLocaleString() + ' Google reviews'));
      head.appendChild(sc);
    }
    box.appendChild(head);
    var list = el('ul', 'gg-list');
    (p.reviews || []).forEach(function (r) {
      var li = el('li', 'gg-item');
      var top = el('div', 'gg-top');
      if (r.author_photo) { var img = el('img', 'gg-ph'); img.src = r.author_photo; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer'; top.appendChild(img); }
      var who = r.author_url ? el('a', 'gg-author', r.author) : el('span', 'gg-author', r.author);
      if (r.author_url) { who.href = r.author_url; who.target = '_blank'; who.rel = 'noopener'; }
      top.appendChild(who);
      if (r.rating != null) top.appendChild(el('span', 'gg-stars small', stars(r.rating)));
      if (r.when) top.appendChild(el('span', 'rv-date', r.when));
      li.appendChild(top);
      if (r.text) li.appendChild(el('p', 'rv-body', r.text));
      list.appendChild(li);
    });
    if ((p.reviews || []).length) box.appendChild(list);
    var foot = el('p', 'gg-foot');
    foot.appendChild(el('span', 'gg-by', 'Reviews from Google'));
    if (p.url) { var a = el('a', null, 'See all on Google Maps'); a.href = p.url; a.target = '_blank'; a.rel = 'noopener'; foot.appendChild(a); }
    box.appendChild(foot);
    box.appendChild(el('p', 'dv-small', 'Shown live from Google and not stored here. The listing is Google’s best match for this doctor and may be their practice.'));
  }

  // ---------- Results ----------
  function card(d) {
    var li = el('li');
    var b = el('button', 'doc-card'); b.type = 'button';
    b.addEventListener('click', function () { openDoctor(d.npi); });
    var av = el('span', 'doc-av ' + tone(d.specialty), initials(d));
    av.setAttribute('aria-hidden', 'true');
    var main = el('span', 'doc-main');
    var top = el('span', 'doc-top');
    top.appendChild(el('span', 'doc-name', nameLine(d)));
    if (d.location && d.location.miles != null) top.appendChild(el('span', 'doc-mi', distance(d.location.miles)));
    main.appendChild(top);
    main.appendChild(el('span', 'doc-spec ' + tone(d.specialty), d.specialty || 'Clinician'));
    var l = d.location || {};
    var where = [l.group, [l.address1, l.city].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
    if (where) main.appendChild(el('span', 'doc-where', where));
    var chips = el('span', 'doc-chips');
    var hs = hospitals(d);
    hs.slice(0, 2).forEach(function (h) { chips.appendChild(el('span', 'doc-chip hosp', '🏥 ' + h.name)); });
    if (hs.length > 2) chips.appendChild(el('span', 'doc-chip more', '+' + (hs.length - 2) + ' more'));
    if (l.medicare) chips.appendChild(el('span', 'doc-chip mc', 'Takes Medicare rate'));
    if (d.telehealth) chips.appendChild(el('span', 'doc-chip tele', 'Telehealth'));
    var npc = npChip(d.networks); if (npc) chips.insertBefore(npc, chips.firstChild);
    var rc = ratingChip(d.rating); if (rc) chips.insertBefore(rc, chips.firstChild);
    (d.networks || []).filter(function (n) { return n.in_network; }).forEach(function (n) { chips.appendChild(el('span', 'doc-chip net', n.payer)); });
    if (chips.childNodes.length) main.appendChild(chips);
    b.appendChild(av); b.appendChild(main);
    li.appendChild(b);
    cards[d.npi] = li;
    return li;
  }

  function search(reset) {
    if (!state.user) return;
    if (!zip()) { $('doc-count').textContent = 'Add your ZIP code in “Your area” to see doctors near you.'; $('doc-list').innerHTML = ''; $('doc-more').hidden = true; return; }
    if (reset) q.offset = 0;
    var my = ++q.token;
    q.busy = true;
    $('doc-count').textContent = reset ? 'Searching…' : $('doc-count').textContent;
    $('doc-more').disabled = true;
    loadFilters();
    db.rpc('doctors_search', {
      p_zip: zip(), p_miles: miles(), p_q: $('doc-q').value.trim() || null,
      p_specialty: $('doc-spec').value || null, p_ccn: $('doc-hosp').value || null,
      p_medicare: $('doc-medicare').checked ? true : null, p_limit: PAGE, p_offset: q.offset,
      p_field: $('doc-field').value || 'any',
    }).then(function (r) {
      if (my !== q.token) return;
      q.busy = false; $('doc-more').disabled = false;
      if (r.error) { $('doc-count').textContent = 'Couldn’t search right now. Please try again.'; return; }
      var res = r.data || {}, rows = res.results || [], ul = $('doc-list');
      if (reset) { ul.innerHTML = ''; $('doc-body').scrollTop = 0; lookQueue = []; cards = {}; }
      rows.forEach(function (d) { ul.appendChild(card(d)); });
      queueLookups(rows);
      q.total = res.total || 0; q.offset += rows.length;
      $('doc-count').textContent = q.total
        ? q.total.toLocaleString() + (q.total === 1 ? ' doctor' : ' doctors') + ' within ' + res.miles + ' miles of ' + res.zip + (q.offset < q.total ? ' · showing ' + q.offset : '')
        : 'No doctors match within ' + (res.miles || miles()) + ' miles. Try a wider distance or fewer filters.';
      $('doc-more').hidden = q.offset >= q.total;
      $('doc-close').hidden = q.offset <= PAGE;
    });
  }

  // ---------- Doctor details ----------
  function section(title) { var s = el('section', 'dv-sec'); s.appendChild(el('h3', null, title)); return s; }

  function drawNetworks(box, rows, errors, loading) {
    box.innerHTML = '';
    var payers = ['Kaiser Permanente', 'Humana'];
    payers.forEach(function (p) {
      var n = (rows || []).filter(function (x) { return x.payer === p; })[0];
      var row = el('div', 'dv-net' + (n ? (n.in_network ? ' yes' : ' no') : ''));
      row.appendChild(el('strong', null, p));
      if (!n) row.appendChild(el('span', 'dv-net-state', loading ? 'Checking…' : 'Couldn’t check right now'));
      else if (!n.in_network) row.appendChild(el('span', 'dv-net-state', 'Not listed in this plan’s directory'));
      else {
        var npx = newPatients([n]);
        row.appendChild(el('span', 'dv-net-state', 'In network' + (npx ? ' · ' + NP_TEXT[npx.state].replace('✓ ', '') : '')));
        if (n.networks && n.networks.length) {
          var tags = el('span', 'dv-net-tags');
          n.networks.forEach(function (x) { tags.appendChild(el('span', 'dv-tag', x)); });
          row.appendChild(tags);
        }
      }
      box.appendChild(row);
    });
    var note = el('p', 'dv-small', 'From each insurer’s public provider directory. Networks change, so confirm with your plan before booking. Other insurers (Aetna, Anthem, Blue Shield, UnitedHealthcare) aren’t connected yet.');
    box.appendChild(note);
  }

  function openDoctor(npi) {
    var dlg = $('doc-view'), body = $('dv-body');
    $('dv-title').textContent = 'Loading…'; $('dv-spec').textContent = '';
    body.innerHTML = '';
    openDialog(dlg);
    db.rpc('doctor_detail', { p_npi: npi, p_zip: zip() }).then(function (r) {
      var d = r.data;
      if (!d) { $('dv-title').textContent = 'Doctor not found'; return; }
      $('dv-title').textContent = nameLine(d);
      $('dv-spec').textContent = [d.specialty].concat(d.other_specialties || []).filter(Boolean).join(' · ');

      var np = el('p', 'dv-np');
      function drawNP(nets, loading) {
        var x = newPatients(nets);
        np.className = 'dv-np ' + (x ? 'np-' + x.state : 'np-unknown');
        np.textContent = x ? NP_TEXT[x.state] + ' · per ' + x.payer + '’s directory'
          : loading ? 'Checking whether they’re taking new patients…'
          : 'New patients: not listed in the insurer directories we check. Call the office to ask.';
      }
      drawNP(d.networks, true);
      body.appendChild(np);
      var badges = el('div', 'dv-badges');
      if (d.location && d.location.medicare) badges.appendChild(el('span', 'doc-chip mc', 'Takes Medicare rate'));
      if (d.telehealth) badges.appendChild(el('span', 'doc-chip tele', 'Offers telehealth'));
      if (badges.childNodes.length) body.appendChild(badges);

      // Where they practice
      var s1 = section('Where they practice');
      var locs = (d.all_locations || []).slice(0, 8);
      locs.forEach(function (l) {
        var row = el('div', 'dv-loc');
        var t = el('div', 'dv-loc-txt');
        if (l.group) t.appendChild(el('strong', null, l.group));
        t.appendChild(el('span', null, [l.address1, l.address2, l.city].filter(Boolean).join(', ') + (l.miles != null ? ' · ' + distance(l.miles) : '')));
        row.appendChild(t);
        var acts = el('div', 'dv-loc-acts');
        if (l.phone) { var a = el('a', 'btn btn-small btn-quiet', phone(l.phone)); a.href = 'tel:' + String(l.phone).replace(/\D/g, ''); acts.appendChild(a); }
        if (l.address1) { var m = el('a', 'btn btn-small btn-quiet', 'Map'); m.href = mapUrl(l); m.target = '_blank'; m.rel = 'noopener'; acts.appendChild(m); }
        row.appendChild(acts);
        s1.appendChild(row);
      });
      if ((d.all_locations || []).length > locs.length) s1.appendChild(el('p', 'dv-small', '+' + (d.all_locations.length - locs.length) + ' more locations'));
      body.appendChild(s1);

      // Hospitals and facilities
      var fac = d.facilities || [];
      var s2 = section('Hospitals & facilities');
      if (!fac.length) s2.appendChild(el('p', 'dv-small', 'Medicare doesn’t list any hospital affiliations for this doctor.'));
      var groups = {};
      fac.forEach(function (f) { (groups[f.type || 'Other'] = groups[f.type || 'Other'] || []).push(f); });
      Object.keys(groups).sort(function (a, b) { return (a === 'Hospital' ? -1 : 0) - (b === 'Hospital' ? -1 : 0) || a.localeCompare(b); }).forEach(function (k) {
        var g = el('div', 'dv-fac');
        var PLURAL = { 'Hospital': 'Hospitals', 'Nursing home': 'Nursing homes', 'Home health agency': 'Home health agencies', 'Hospice': 'Hospices',
          'Dialysis facility': 'Dialysis facilities', 'Inpatient rehabilitation facility': 'Rehabilitation facilities', 'Long-term care hospital': 'Long-term care hospitals',
          'Skilled nursing facility': 'Skilled nursing facilities' };
        g.appendChild(el('span', 'dv-fac-type', PLURAL[k] || k));
        var list = el('ul');
        groups[k].forEach(function (f) { list.appendChild(el('li', null, f.name + (f.city ? ' · ' + f.city : ''))); });
        g.appendChild(list);
        s2.appendChild(g);
      });
      body.appendChild(s2);

      // Insurance networks (looked up live, then cached)
      var s3 = section('Insurance networks');
      var nets = el('div', 'dv-nets');
      s3.appendChild(nets);
      body.appendChild(s3);
      drawNetworks(nets, d.networks, [], true);
      db.functions.invoke('doctor-networks', { body: { npi: npi } }).then(function (res) {
        if (res.error || !res.data) { drawNetworks(nets, d.networks, [], false); drawNP(d.networks, false); return; }
        drawNetworks(nets, res.data.networks, res.data.errors, false);
        drawNP(res.data.networks, false);
        if (cards[npi]) { var dd = Object.assign({}, d, { networks: res.data.networks }); var fresh = card(dd); cards[npi].parentNode && cards[npi].parentNode.replaceChild(fresh, cards[npi]); }
      });

      // Member reviews
      var s5 = section('Member reviews');
      var rbox = el('div', 'rv-box'); rbox.dataset.npi = npi;
      rbox._onChange = function () {
        // refresh this doctor's card so its rating badge updates
        db.rpc('doctor_detail', { p_npi: npi, p_zip: zip() }).then(function (rr) {
          if (rr.data && cards[npi] && cards[npi].parentNode) { var fresh = card(rr.data); cards[npi].parentNode.replaceChild(fresh, cards[npi]); }
        });
      };
      s5.appendChild(rbox);
      body.appendChild(s5);
      drawReviews(rbox, npi, rbox._onChange);

      // Google reviews (live from Google; nothing stored but Google's place ID)
      var sg = section('Google reviews'); sg.hidden = true;
      var gbox = el('div', 'gg-box'); sg.appendChild(gbox); body.appendChild(sg);
      db.functions.invoke('doctor-google', { body: { npi: npi } }).then(function (res) {
        var g = res.data;
        if (!g || g.configured === false) return; // not set up yet: keep hidden
        sg.hidden = false;
        drawGoogle(gbox, g);
      });

      // Medicare patient survey for the doctor's medical group
      if ((d.patient_survey || []).length) {
        var sp = section('Patient survey (Medicare)');
        d.patient_survey.forEach(function (g) {
          var box = el('div', 'ps-group');
          box.appendChild(el('p', 'ps-name', g.group + (g.year ? ' · ' + g.year + ' survey' : '') + (g.patients ? ' · ' + g.patients + ' patients' : '')));
          (g.measures || []).forEach(function (m) {
            if (m.score == null) return;
            var row = el('div', 'ps-row');
            row.appendChild(el('span', 'ps-k', m.title));
            var tr = el('span', 'ps-track'), fill = el('span', 'ps-fill'); fill.style.width = Math.max(0, Math.min(100, m.score)) + '%'; tr.appendChild(fill);
            row.appendChild(tr);
            row.appendChild(el('span', 'ps-n', m.score + '/100'));
            box.appendChild(row);
          });
          sp.appendChild(box);
        });
        sp.appendChild(el('p', 'dv-small', 'Scores out of 100 from Medicare’s CAHPS patient survey of people with Medicare seen by this medical group (not just this doctor).'));
        body.appendChild(sp);
      }

      // Medicare quality star ratings for this doctor
      if ((d.quality || []).length) {
        var sq = section('Medicare quality ratings');
        var ul = el('ul', 'mq-list');
        d.quality.slice(0, 12).forEach(function (m) {
          var li = el('li', 'mq-item');
          var st = el('span', 'mq-stars', '★★★★★'.slice(0, m.stars) + '☆☆☆☆☆'.slice(0, 5 - m.stars));
          st.setAttribute('aria-label', m.stars + ' out of 5 stars');
          li.appendChild(st);
          li.appendChild(el('span', 'mq-title', m.title));
          ul.appendChild(li);
        });
        sq.appendChild(ul);
        var yr = d.quality[0] && d.quality[0].year;
        sq.appendChild(el('p', 'dv-small', 'From Medicare’s Quality Payment Program' + (yr ? ' (' + yr + ')' : '') + '. Each measure is rated 1 to 5 stars compared with other clinicians reporting it; more stars is better.'));
        body.appendChild(sq);
      }

      // Background
      var s4 = section('Background');
      var dl = el('dl', 'dv-dl');
      function item(k, v) { if (!v) return; dl.appendChild(el('dt', null, k)); dl.appendChild(el('dd', null, v)); }
      item('Medical school', d.med_school && d.med_school !== 'Other' ? d.med_school : null);
      item('Graduated', d.grad_year ? String(d.grad_year) : null);
      item('Medical groups', (d.groups || []).join(', '));
      item('NPI', d.npi);
      s4.appendChild(dl);
      body.appendChild(s4);

      var src = el('p', 'dv-small', 'Doctor, group and hospital details come from Medicare’s Doctors and Clinicians data, updated monthly. ');
      var cc = el('a', null, 'Compare on Medicare.gov'); cc.href = 'https://www.medicare.gov/care-compare/?providerType=Physician'; cc.target = '_blank'; cc.rel = 'noopener';
      src.appendChild(cc);
      body.appendChild(src);
    });
  }

  // ---------- Wiring ----------
  var timer = null;
  $('doc-form').addEventListener('submit', function (e) { e.preventDefault(); search(true); });
  ['doc-spec', 'doc-hosp', 'doc-medicare'].forEach(function (id) { $(id).addEventListener('change', function () { search(true); }); });
  $('doc-field').addEventListener('change', function () { setField(); if ($('doc-q').value.trim()) search(true); $('doc-q').focus(); });
  setField();
  $('doc-miles').addEventListener('change', function () { filtersFor = null; search(true); });
  $('doc-q').addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { search(true); }, 450); });
  $('doc-more').addEventListener('click', function () { if (!q.busy) search(false); });
  $('doc-close').addEventListener('click', function () { search(true); });
  $('dv-close').addEventListener('click', function () { closeDialog($('doc-view')); });
  $('doc-view').addEventListener('click', function (e) { if (e.target === this) closeDialog(this); });

  function start() { filtersFor = null; search(true); }
  // Used by the "Find a doctor" card in the wellness box
  RV.findDoctor = function (text) {
    $('doc-field').value = 'any'; setField();
    $('doc-q').value = text || '';
    $('doc-spec').value = '';
    search(true);
    $('doctors').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  document.addEventListener('rv:area-changed', start);
  document.addEventListener('rv:signed-out', function () { $('doc-list').innerHTML = ''; $('doc-count').textContent = ''; filtersFor = null; });
  if (state.user && state.profile) start(); // otherwise rv:area-changed fires once the profile loads
})();
