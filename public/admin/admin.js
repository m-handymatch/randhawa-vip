// Admin page for localconnect.site (served on mandeepsr.us, IP-locked by the Worker).
// Data comes from Supabase tables that only admins can read: admin_ledger,
// admin_next, plus admin_stats() for live numbers.
(function () {
  var db = window.supabase.createClient(
    'https://pipzvzxcfvsxyiwmqpyv.supabase.co',
    'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN' // public key; the tables check for an admin login
  );
  window.__adminDb = db;   // the key manager (keys.js) uses the same sign-in
  var $ = function (id) { return document.getElementById(id); };
  var ledger = [], editing = false;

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

  function money(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = Number(v);
    return '$' + (n % 1 ? n.toFixed(2) : n.toLocaleString());
  }
  // A row with no price at all says "Not entered" once (in Yearly); other empty boxes show a dash.
  function costCell(v, flag) {
    var td = document.createElement('td'); td.className = 'num';
    var m = money(v);
    if (m === null && flag) { var s = document.createElement('span'); s.className = 'missing'; s.textContent = 'Not entered'; td.appendChild(s); }
    else if (m === null) { td.textContent = '\u2014'; td.classList.add('dash'); }
    else { td.textContent = m; if (Number(v) === 0) td.classList.add('free'); }
    return td;
  }
  function inputCell(row, field, type) {
    var td = document.createElement('td'); td.className = type === 'date' ? '' : 'num';
    var inp = document.createElement('input');
    inp.type = type === 'date' ? 'date' : 'number';
    if (type !== 'date') { inp.min = '0'; inp.step = '0.01'; inp.placeholder = '—'; }
    inp.value = row[field] === null || row[field] === undefined ? '' : row[field];
    inp.setAttribute('aria-label', row.name + ' ' + field.replace('_', ' '));
    inp.addEventListener('change', function () {
      var val = inp.value === '' ? null : (type === 'date' ? inp.value : Number(inp.value));
      var patch = {}; patch[field] = val; patch.updated_at = new Date().toISOString();
      db.from('admin_ledger').update(patch).eq('id', row.id).then(function (r) {
        if (r.error) { $('ledger-hint').textContent = 'Couldn’t save: ' + r.error.message; return; }
        row[field] = val; $('ledger-hint').textContent = 'Saved ' + row.name + '.'; renderTotals();
      });
    });
    td.appendChild(inp);
    return td;
  }

  function renderTotals() {
    var month = 0, year = 0, once = 0, missing = 0;
    ledger.forEach(function (r) {
      month += Number(r.monthly_cost || 0);
      year += Number(r.yearly_cost || 0) + 12 * Number(r.monthly_cost || 0);
      once += Number(r.one_time_cost || 0);
      if (r.monthly_cost === null && r.yearly_cost === null && r.one_time_cost === null) missing++;
    });
    $('t-month').textContent = money(month);
    $('t-year').textContent = money(year);
    $('t-once').textContent = money(once);
    $('t-year-note').textContent = missing ? missing + (missing === 1 ? ' price' : ' prices') + ' not entered yet' : 'Includes 12 months of monthly costs';
  }

  function renderLedger() {
    var body = $('ledger'); body.innerHTML = '';
    var group = null;
    ledger.forEach(function (r) {
      if (r.category !== group) {
        group = r.category;
        var g = document.createElement('tr'); g.className = 'group';
        var gc = document.createElement('td'); gc.colSpan = 6; gc.textContent = group; g.appendChild(gc); body.appendChild(g);
      }
      var tr = document.createElement('tr');
      var svc = document.createElement('td');
      var name = document.createElement('div'); name.className = 'svc-name';
      if (r.link) { var a = document.createElement('a'); a.href = r.link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = r.name; name.appendChild(a); }
      else name.textContent = r.name;
      svc.appendChild(name);
      if (r.purpose) { var p = document.createElement('div'); p.className = 'svc-purpose'; p.textContent = r.purpose; svc.appendChild(p); }
      if (r.note) { var n = document.createElement('div'); n.className = 'svc-note'; n.textContent = r.note; svc.appendChild(n); }
      var plan = document.createElement('td'); plan.textContent = r.plan || '';
      tr.append(svc, plan);
      if (editing) {
        tr.append(inputCell(r, 'monthly_cost'), inputCell(r, 'yearly_cost'), inputCell(r, 'one_time_cost'), inputCell(r, 'renews_on', 'date'));
      } else {
        var renews = document.createElement('td');
        renews.textContent = r.renews_on ? new Date(r.renews_on + 'T12:00:00').toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : '';
        var none = r.monthly_cost === null && r.yearly_cost === null && r.one_time_cost === null;
        tr.append(costCell(r.monthly_cost), costCell(r.yearly_cost, none), costCell(r.one_time_cost), renews);
      }
      body.appendChild(tr);
    });
    renderTotals();
    renderSaas();
  }

  // ---------- Sign-in vault: user names and passwords, encrypted in this browser ----------
  // AES-GCM with a key made from the vault password (PBKDF2, SHA-256). The database only stores scrambled text,
  // and the vault password never leaves the browser. Locks itself after 10 minutes without use.
  var vault = { key: null, have: null, rows: {}, timer: null, open: null };
  var enc = new TextEncoder(), dec = new TextDecoder();
  function b64(buf) { var s = '', b = new Uint8Array(buf); for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function unb64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function deriveKey(pass, salt, iters) {
    return crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iters, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function seal(key, obj) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(JSON.stringify(obj))).then(function (ct) { return { iv: b64(iv), data: b64(ct) }; });
  }
  function unseal(key, iv, data) {
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(data)).then(function (pt) { return JSON.parse(dec.decode(pt)); });
  }
  function vaultTouch() {
    clearTimeout(vault.timer);
    if (vault.key) vault.timer = setTimeout(vaultLock, 10 * 60 * 1000);
  }
  function vaultLock() { vault.key = null; vault.rows = {}; vault.open = null; clearTimeout(vault.timer); vaultDraw(); }
  function vaultHint(t, bad) { var h = $('vault-hint'); if (h) { h.textContent = t || ''; h.className = 'hint' + (bad ? ' bad' : t ? ' ok' : ''); } }
  function vaultLoad() {
    return db.from('admin_vault_key').select('*').eq('id', 1).maybeSingle().then(function (r) { vault.have = r.data || false; vaultDraw(); });
  }
  function vaultRows() {
    return db.from('admin_vault').select('*').then(function (r) {
      vault.rows = {};
      return Promise.all((r.data || []).map(function (v) {
        return unseal(vault.key, v.iv, v.data).then(function (o) { vault.rows[v.ledger_id] = o; }, function () { vault.rows[v.ledger_id] = { broken: true }; });
      }));
    });
  }
  function vaultBar() {
    var bar = $('vault-bar'); if (!bar) return;
    bar.innerHTML = '';
    if (vault.have === null) return;
    var f = document.createElement('form'); f.className = 'vault-form'; f.autocomplete = 'off';
    if (!vault.have) {
      f.innerHTML = '<span>🔐 <b>Sign-in vault</b>: choose a vault password (12+ characters). It encrypts every saved user name and password in this browser; nobody can read them without it, and it can’t be reset.</span>' +
        '<input type="password" name="p1" placeholder="Vault password" minlength="12" required autocomplete="new-password">' +
        '<input type="password" name="p2" placeholder="Type it again" minlength="12" required autocomplete="new-password">' +
        '<button class="btn" type="submit">Create vault</button>';
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        if (f.p1.value.length < 12) return vaultHint('Use at least 12 characters.', true);
        if (f.p1.value !== f.p2.value) return vaultHint('The two passwords don’t match.', true);
        var salt = crypto.getRandomValues(new Uint8Array(16)), iters = 310000;
        deriveKey(f.p1.value, salt, iters).then(function (k) {
          return seal(k, { check: 'localconnect' }).then(function (c) {
            return db.from('admin_vault_key').insert({ id: 1, salt: b64(salt), check_iv: c.iv, check_data: c.data, iterations: iters }).then(function (r) {
              if (r.error) throw r.error;
              vault.key = k; vault.have = { salt: b64(salt) }; vault.rows = {}; vaultTouch(); vaultHint('Vault created and unlocked.'); vaultDraw();
            });
          });
        }).catch(function () { vaultHint('Couldn’t create the vault. Try again.', true); });
      });
    } else if (!vault.key) {
      f.innerHTML = '<span>🔒 <b>Sign-in vault is locked.</b></span>' +
        '<input type="password" name="p" placeholder="Vault password" required autocomplete="current-password">' +
        '<button class="btn" type="submit">Unlock</button>';
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var h = vault.have;
        deriveKey(f.p.value, unb64(h.salt), h.iterations || 310000).then(function (k) {
          return unseal(k, h.check_iv, h.check_data).then(function () {
            vault.key = k; vaultTouch(); vaultHint('');
            var card = document.querySelector('.card.saas'); if (card && card.classList.contains('is-folded')) { var fb = card.querySelector('.fold-btn'); if (fb) fb.click(); }
            return vaultRows().then(vaultDraw);
          });
        }).catch(function () { vaultHint('That vault password isn’t right.', true); f.p.select(); });
      });
    } else {
      f.innerHTML = '<span>🔓 <b>Sign-in vault is open.</b> It locks itself after 10 minutes, or when you leave the page.</span><button class="btn-quiet" type="button">Lock now</button>';
      f.querySelector('button').addEventListener('click', vaultLock);
    }
    bar.appendChild(f);
  }
  function copyText(t, btn) {
    navigator.clipboard.writeText(t).then(function () { var o = btn.textContent; btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = o; }, 1200); });
    // Clear the clipboard after 30 seconds if it still holds this.
    setTimeout(function () { navigator.clipboard.readText && navigator.clipboard.readText().then(function (c) { if (c === t) navigator.clipboard.writeText(''); }, function () {}); }, 30000);
  }
  function vaultDraw() {
    vaultBar();
    [].slice.call(document.querySelectorAll('.vault-cell')).forEach(function (td) {
      var id = Number(td.dataset.id), item = vault.rows[id];
      td.innerHTML = '';
      if (!vault.have) return;
      if (!vault.key) { td.textContent = '🔒'; td.title = 'Unlock the vault to see sign-in details'; return; }
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn-quiet vault-btn';
      b.textContent = item ? '🔑 Sign-in' : '+ Add';
      b.addEventListener('click', function () { vault.open = vault.open === id ? null : id; vaultTouch(); vaultDraw(); });
      td.appendChild(b);
      var old = td.parentNode.nextSibling;
      if (old && old.classList && old.classList.contains('vault-row')) old.remove();
      if (vault.open !== id) return;
      var tr = document.createElement('tr'); tr.className = 'vault-row';
      var cell = document.createElement('td'); cell.colSpan = 6; tr.appendChild(cell);
      td.parentNode.parentNode.insertBefore(tr, td.parentNode.nextSibling);
      var f = document.createElement('form'); f.className = 'vault-edit'; f.autocomplete = 'off';
      f.innerHTML = '<label>User name or email<span class="vault-field"><input name="u" autocomplete="off" spellcheck="false"><button type="button" class="btn-quiet" data-copy="u">Copy</button></span></label>' +
        '<label>Password<span class="vault-field"><input name="p" type="password" autocomplete="new-password" spellcheck="false"><button type="button" class="btn-quiet" data-show>Show</button><button type="button" class="btn-quiet" data-copy="p">Copy</button></span></label>' +
        '<label class="vault-wide">Notes (2-step sign-in, recovery email…)<input name="n" autocomplete="off"></label>' +
        '<div class="vault-acts"><button class="btn" type="submit">Save</button>' + (item ? '<button type="button" class="btn-quiet vault-del">Delete</button>' : '') + '<button type="button" class="btn-quiet vault-close">Close</button></div>';
      if (item && !item.broken) { f.u.value = item.u || ''; f.p.value = item.p || ''; f.n.value = item.n || ''; }
      else { var lr = ledger.filter(function (x) { return x.id === id; })[0]; if (lr && lr.account) f.u.value = lr.account.replace(/^GitHub user /, ''); }
      f.querySelector('[data-show]').addEventListener('click', function () { var on = f.p.type === 'password'; f.p.type = on ? 'text' : 'password'; this.textContent = on ? 'Hide' : 'Show'; vaultTouch(); });
      [].slice.call(f.querySelectorAll('[data-copy]')).forEach(function (c) { c.addEventListener('click', function () { copyText(f[c.dataset.copy].value, c); vaultTouch(); }); });
      f.querySelector('.vault-close').addEventListener('click', function () { vault.open = null; vaultDraw(); });
      var del = f.querySelector('.vault-del');
      if (del) del.addEventListener('click', function () {
        if (!window.confirm('Delete the saved sign-in for this service?')) return;
        db.from('admin_vault').delete().eq('ledger_id', id).then(function () { delete vault.rows[id]; vault.open = null; vaultDraw(); });
      });
      f.addEventListener('input', vaultTouch);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var o = { u: f.u.value.trim(), p: f.p.value, n: f.n.value.trim() };
        seal(vault.key, o).then(function (c) {
          return db.from('admin_vault').upsert({ ledger_id: id, iv: c.iv, data: c.data, updated_at: new Date().toISOString() }).then(function (r) {
            if (r.error) throw r.error;
            vault.rows[id] = o; vault.open = null; vaultHint('Saved, encrypted.'); vaultDraw();
          });
        }).catch(function () { vaultHint('Couldn’t save. Try again.', true); });
      });
      cell.appendChild(f);
    });
  }
  window.addEventListener('pagehide', vaultLock);

  // SaaS products: every online service the site uses, what it costs a month now, and the next paid plan.
  function renderSaas() {
    var body = $('saas'); if (!body) return;
    body.innerHTML = '';
    var rows = ledger.filter(function (r) { return r.category !== 'Business' && r.category !== 'Domain'; });
    var now = 0, unknown = 0, upgraded = 0;
    rows.forEach(function (r) {
      var m = r.monthly_cost === null ? null : Number(r.monthly_cost) + (r.yearly_cost ? Number(r.yearly_cost) / 12 : 0);
      if (m === null) unknown++; else now += m;
      upgraded += r.next_monthly != null ? Number(r.next_monthly) : (m || 0);
      var tr = document.createElement('tr');
      var svc = document.createElement('td');
      var name = document.createElement('div'); name.className = 'svc-name';
      if (r.link) { var a = document.createElement('a'); a.href = r.link; a.target = '_blank'; a.rel = 'noopener'; a.textContent = r.name; name.appendChild(a); } else name.textContent = r.name;
      svc.appendChild(name);
      if (r.purpose) { var p = document.createElement('div'); p.className = 'svc-purpose'; p.textContent = r.purpose; svc.appendChild(p); }
      // The account the service is under (not secret; passwords go in the vault).
      var acct = document.createElement('div'); acct.className = 'svc-acct';
      acct.appendChild(document.createTextNode(r.account ? '👤 ' + r.account + ' ' : ''));
      var ae = document.createElement('button'); ae.type = 'button'; ae.className = 'link-btn'; ae.textContent = r.account ? 'change' : '+ account name';
      ae.addEventListener('click', function () {
        var v = window.prompt('Account or user name for ' + r.name + ' (not the password):', r.account || '');
        if (v === null) return;
        v = v.trim() || null;
        db.from('admin_ledger').update({ account: v }).eq('id', r.id).then(function (res) { if (!res.error) { r.account = v; renderSaas(); } });
      });
      acct.appendChild(ae); svc.appendChild(acct);
      var plan = document.createElement('td'); plan.textContent = r.plan || '';
      var mo = document.createElement('td'); mo.className = 'num';
      mo.textContent = m === null ? 'enter price' : m === 0 ? 'Free' : money(m);
      if (m === null) mo.classList.add('muted');
      var nx = document.createElement('td');
      nx.textContent = r.next_plan ? r.next_plan : (m === 0 ? 'stays free' : '');
      var nm = document.createElement('td'); nm.className = 'num'; nm.textContent = r.next_monthly != null ? money(r.next_monthly) : '';
      var key = document.createElement('td'); key.className = 'vault-cell'; key.dataset.id = r.id;
      tr.append(svc, plan, mo, nx, nm, key);
      body.appendChild(tr);
    });
    vaultDraw();
    $('saas-count').textContent = rows.length + ' services';
    $('saas-now').textContent = money(now) + '/month' + (unknown ? ' + ' + unknown + ' to enter' : '');
    $('saas-up').textContent = money(upgraded) + '/month';
  }

  function nextItem(r) {
    var li = document.createElement('li');
    var box = document.createElement('input'); box.type = 'checkbox'; box.checked = r.done;
    box.setAttribute('aria-label', 'Done: ' + r.title);
    box.addEventListener('change', function () {
      db.from('admin_next').update({ done: box.checked, updated_at: new Date().toISOString() }).eq('id', r.id)
        .then(function (res) { if (!res.error) { r.done = box.checked; loadNext(); } });
    });
    var text = document.createElement('div');
    var t = document.createElement('p'); t.className = 'next-title'; t.textContent = r.title; text.appendChild(t);
    if (r.detail) { var d = document.createElement('p'); d.className = 'next-detail'; d.textContent = r.detail; text.appendChild(d); }
    if (r.link) {
      var a = document.createElement('a'); a.className = 'next-link'; a.href = r.link; a.target = '_blank'; a.rel = 'noopener';
      a.textContent = r.link_label || 'Open'; text.appendChild(a);
    }
    li.append(box, text);
    return li;
  }
  function loadNext() {
    return db.from('admin_next').select('*').order('sort').then(function (r) {
      var rows = r.data || [];
      var todo = rows.filter(function (x) { return !x.done; }), done = rows.filter(function (x) { return x.done; });
      $('next').innerHTML = ''; todo.forEach(function (x) { $('next').appendChild(nextItem(x)); });
      $('done').innerHTML = ''; done.forEach(function (x) { $('done').appendChild(nextItem(x)); });
      $('next-count').textContent = todo.length + ' to do';
      $('done-count').textContent = done.length; $('done-wrap').hidden = !done.length;
    });
  }

  // ---------- Notes (admins only; table admin_notes) ----------
  function noteWhen(t) {
    return new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  function noteHint(msg) { $('notes-hint').textContent = msg; }
  // Dec 23: web addresses in notes open as links (text stays text; nothing is run as HTML)
  function linkify(box, text) {
    String(text || '').split(/(https?:\/\/[^\s<>"']+)/g).forEach(function (part, i) {
      if (i % 2) { var a = document.createElement('a'); a.href = part.replace(/[).,;:!?]+$/, ''); a.textContent = part; a.target = '_blank'; a.rel = 'noopener noreferrer'; box.append(a); }
      else if (part) box.append(document.createTextNode(part));
    });
  }
  // Dec 23: drag text or links onto the page (or paste into the drop box) and it's saved as a note
  function dropText(dt) {
    if (!dt) return '';
    var html = dt.getData('text/html'), plain = dt.getData('text/plain'), uri = (dt.getData('text/uri-list') || '').split('\n').filter(function (l) { return l && l[0] !== '#'; }).join('\n');
    var t = plain;
    if (html && (!plain || plain.length < 2)) {
      var d = new DOMParser().parseFromString(html, 'text/html');
      d.querySelectorAll('br').forEach(function (b) { b.replaceWith('\n'); });
      d.querySelectorAll('p,div,li,h1,h2,h3,h4,tr,pre').forEach(function (b) { b.append('\n'); });
      d.querySelectorAll('li').forEach(function (b) { b.prepend('• '); });
      t = d.body.textContent;
    }
    if (uri && t.indexOf(uri.trim()) < 0) t = t ? t + '\n' + uri : uri;
    return String(t || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  }
  function saveDrop(text, files) {
    var msg = $('drop-msg');
    if (!text) { msg.className = 'drop-msg bad'; msg.textContent = files ? 'Files and pictures can’t be saved here yet. Drop text or links.' : 'Nothing to save there.'; return; }
    if (text.length > 20000) text = text.slice(0, 20000);
    msg.className = 'drop-msg'; msg.textContent = 'Saving…';
    db.from('admin_notes').insert({ body: text }).then(function (r) {
      if (r.error) { msg.className = 'drop-msg bad'; msg.textContent = 'Not saved: ' + r.error.message; return; }
      msg.textContent = '✓ Saved to Notes'; setTimeout(function () { if (msg.textContent === '✓ Saved to Notes') msg.textContent = ''; }, 5000);
      loadNotes();
    });
  }
  (function () {
    var veil = $('drop-veil'), zone = $('drop'), depth = 0;
    function own(e) { return e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], 'Files') < 0 || true; }
    function inField(e) { return e.target && e.target.closest && e.target.closest('textarea, input, [contenteditable]'); }
    document.addEventListener('dragenter', function (e) { if ($('app').hidden || inField(e) || !own(e)) return; depth++; veil.hidden = false; zone.classList.add('over'); });
    document.addEventListener('dragleave', function () { if (depth > 0 && --depth === 0) { veil.hidden = true; zone.classList.remove('over'); } });
    document.addEventListener('dragover', function (e) { if ($('app').hidden || inField(e)) return; e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; });
    document.addEventListener('drop', function (e) {
      depth = 0; veil.hidden = true; zone.classList.remove('over');
      if ($('app').hidden || inField(e)) return;
      e.preventDefault();
      saveDrop(dropText(e.dataTransfer), e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length);
    });
    zone.addEventListener('paste', function (e) { e.preventDefault(); saveDrop(dropText(e.clipboardData), e.clipboardData && e.clipboardData.files && e.clipboardData.files.length); });
    zone.addEventListener('click', function (e) { if (!e.target.closest('a')) zone.focus(); });
  })();
  function noteItem(n) {
    var li = document.createElement('li'); if (n.pinned) li.className = 'pinned';
    var body = document.createElement('p'); body.className = 'note-body'; linkify(body, n.body);
    var meta = document.createElement('div'); meta.className = 'note-meta';
    var when = document.createElement('span'); when.textContent = (n.pinned ? '📌 ' : '') + noteWhen(n.updated_at) + (n.updated_at !== n.created_at ? ' (edited)' : '');
    function btn(label, fn) { var b = document.createElement('button'); b.type = 'button'; b.className = 'link-btn'; b.textContent = label; b.addEventListener('click', fn); return b; }
    var pin = btn(n.pinned ? 'Unpin' : 'Pin', function () {
      db.from('admin_notes').update({ pinned: !n.pinned }).eq('id', n.id).then(function (r) { if (r.error) noteHint('Could not change it: ' + r.error.message); else loadNotes(); });
    });
    var edit = btn('Edit', function () {
      var ta = document.createElement('textarea'); ta.value = n.body; ta.rows = Math.min(12, Math.max(3, n.body.split('\n').length + 1)); ta.maxLength = 20000;
      var save = btn('Save', function () {
        var v = ta.value.trim(); if (!v) return;
        db.from('admin_notes').update({ body: v, updated_at: new Date().toISOString() }).eq('id', n.id).then(function (r) { if (r.error) noteHint('Could not save: ' + r.error.message); else loadNotes(); });
      });
      var cancel = btn('Cancel', loadNotes);
      body.replaceWith(ta); meta.replaceChildren(save, cancel); ta.focus();
    });
    var del = btn('Delete', function () {
      if (del.dataset.sure) {
        db.from('admin_notes').delete().eq('id', n.id).then(function (r) { if (r.error) noteHint('Could not delete: ' + r.error.message); else loadNotes(); });
      } else { del.dataset.sure = '1'; del.textContent = 'Really delete?'; setTimeout(function () { delete del.dataset.sure; del.textContent = 'Delete'; }, 4000); }
    });
    meta.append(when, pin, edit, del);
    li.append(body, meta);
    return li;
  }
  function loadNotes() {
    return db.from('admin_notes').select('*').order('pinned', { ascending: false }).order('updated_at', { ascending: false }).then(function (r) {
      if (r.error) { noteHint('Notes could not load: ' + r.error.message); return; }
      var rows = r.data || [];
      $('notes').innerHTML = ''; rows.forEach(function (x) { $('notes').appendChild(noteItem(x)); });
      $('notes-count').textContent = rows.length ? rows.length + (rows.length === 1 ? ' note' : ' notes') : '';
    });
  }
  $('notes-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var ta = $('notes-new'), v = ta.value.trim(); if (!v) return;
    db.from('admin_notes').insert({ body: v }).then(function (r) {
      if (r.error) { noteHint('Could not save: ' + r.error.message); return; }
      ta.value = ''; noteHint('Saved.'); loadNotes();
    });
  });
  $('notes-new').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('notes-form').requestSubmit(); }
  });

  // ---------- Business money ----------
  function loadMoney() {
    return db.from('admin_money').select('*').order('happened_on', { ascending: false }).order('id', { ascending: false }).then(function (r) {
      var rows = r.data || [], have = 0, planned = 0;
      var list = $('money-list'); list.innerHTML = '';
      rows.forEach(function (m) {
        var amt = Number(m.amount);
        if (m.planned) planned += amt; else have += amt;
        var li = document.createElement('li');
        var d = document.createElement('span'); d.textContent = m.description;
        var a = document.createElement('span'); a.className = 'amt' + (amt > 0 ? ' in' : '');
        a.textContent = (amt < 0 ? '\u2212' : '+') + money(Math.abs(amt));
        var sub = document.createElement('span'); sub.className = 'sub';
        var when = document.createElement('span');
        when.textContent = new Date(m.happened_on + 'T12:00:00').toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) + ', ' + m.account;
        sub.appendChild(when);
        if (m.planned) {
          var tag = document.createElement('span'); tag.className = 'planned'; tag.textContent = 'Planned';
          var done = document.createElement('button'); done.type = 'button'; done.className = 'linkbtn'; done.textContent = 'Mark as done today';
          done.addEventListener('click', function () {
            db.from('admin_money').update({ planned: false, happened_on: new Date().toISOString().slice(0, 10) }).eq('id', m.id).then(loadMoney);
          });
          sub.append(tag, done);
        }
        var del = document.createElement('button'); del.type = 'button'; del.className = 'linkbtn'; del.textContent = 'Remove';
        del.addEventListener('click', function () {
          if (window.confirm('Remove "' + m.description + '"?')) db.from('admin_money').delete().eq('id', m.id).then(loadMoney);
        });
        sub.appendChild(del);
        li.append(d, a, sub);
        list.appendChild(li);
      });
      $('money-balance').textContent = (have < 0 ? '\u2212' : '') + money(Math.abs(have));
      $('money-planned').hidden = !planned;
      $('money-planned').textContent = money(Math.abs(planned)) + (planned >= 0 ? ' planned to come in' : ' planned to go out');
    });
  }
  $('money-form').happened_on.value = new Date().toISOString().slice(0, 10);
  $('money-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, amt = Number(f.amount.value);
    if (!amt) { $('money-hint').textContent = 'Enter an amount (negative for spending).'; return; }
    db.from('admin_money').insert({ description: f.description.value.trim(), amount: amt, happened_on: f.happened_on.value })
      .then(function (r) {
        if (r.error) { $('money-hint').textContent = 'Couldn\u2019t save: ' + r.error.message; return; }
        f.description.value = ''; f.amount.value = '';
        $('money-hint').textContent = 'Added.'; loadMoney();
      });
  });

  // ---------- Invoices (sent from PayPal, tracked here) ----------
  function fmtDate(d) {
    return d ? new Date(d + 'T12:00:00').toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  }
  function linkBtn(text, fn) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'linkbtn'; b.textContent = text;
    b.addEventListener('click', fn); return b;
  }
  function loadInvoices() {
    return db.from('admin_invoices').select('*').order('sent_on', { ascending: false }).order('id', { ascending: false }).then(function (r) {
      var rows = r.data || [], body = $('inv-list'), today = new Date().toISOString().slice(0, 10), year = today.slice(0, 4);
      var open = 0, paid = 0, fees = 0;
      body.innerHTML = '';
      rows.forEach(function (v) {
        var amt = Number(v.amount);
        if (v.status === 'sent') open += amt;
        if (v.status === 'paid' && (v.paid_on || '').slice(0, 4) === year) { paid += amt; fees += Number(v.fee || 0); }
        var tr = document.createElement('tr');
        var who = document.createElement('td');
        var name = document.createElement('div'); name.className = 'svc-name'; name.textContent = v.customer; who.appendChild(name);
        if (v.invoice_number) { var no = document.createElement('div'); no.className = 'inv-sub'; no.textContent = '#' + v.invoice_number; who.appendChild(no); }
        if (v.customer_email) { var em = document.createElement('div'); em.className = 'inv-sub'; em.textContent = v.customer_email; who.appendChild(em); }
        var what = document.createElement('td'); what.textContent = v.description || '';
        if (v.recurring) { var rc = document.createElement('div'); rc.className = 'inv-sub'; rc.textContent = 'Monthly'; what.appendChild(rc); }
        var am = document.createElement('td'); am.className = 'num'; am.textContent = money(amt);
        if (v.status === 'paid' && v.fee) { var fe = document.createElement('div'); fe.className = 'inv-sub'; fe.textContent = money(v.fee) + (v.fee_estimated ? ' fee (est.)' : ' fee'); am.appendChild(fe); }
        var sent = document.createElement('td'); sent.textContent = fmtDate(v.sent_on);
        var due = document.createElement('td'); due.textContent = fmtDate(v.due_on);
        var st = document.createElement('td'), tag = document.createElement('span');
        var overdue = v.status === 'sent' && v.due_on && v.due_on < today;
        tag.className = 'inv-status ' + (overdue ? 'overdue' : v.status);
        tag.textContent = overdue ? 'Overdue' : v.status === 'paid' ? 'Paid ' + fmtDate(v.paid_on) : v.status.charAt(0).toUpperCase() + v.status.slice(1);
        st.appendChild(tag);
        var act = document.createElement('td'); act.className = 'inv-actions';
        if (v.paypal_url) { var a = document.createElement('a'); a.href = v.paypal_url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'PayPal'; act.appendChild(a); }
        if (v.status === 'sent' || v.status === 'draft') {
          act.appendChild(linkBtn('Mark paid', function () { markPaid(v); }));
          act.appendChild(linkBtn('Void', function () {
            if (window.confirm('Void the invoice to ' + v.customer + '?')) db.from('admin_invoices').update({ status: 'void' }).eq('id', v.id).then(loadInvoices);
          }));
        }
        tr.append(who, what, am, sent, due, st, act);
        body.appendChild(tr);
      });
      $('inv-empty').hidden = rows.length > 0;
      $('inv-open').textContent = money(open);
      $('inv-paid').textContent = money(paid);
      $('inv-paid-label').textContent = 'paid in ' + year;
      $('inv-fees').textContent = money(Math.round(fees * 100) / 100);
    });
  }
  // Paid: record it, and add the money in and PayPal's fee out to Business money.
  function markPaid(v) {
    var amt = Number(v.amount);
    var guess = (Math.round((amt * 0.0299 + 0.49) * 100) / 100).toFixed(2);
    var feeText = window.prompt('PayPal fee for this payment? (card payments: 2.99% + $0.49 = $' + guess + '; PayPal/Venmo: 3.49% + $0.49; bank: 1%, max $10). Check the amount in PayPal.', guess);
    if (feeText === null) return;
    var fee = Math.max(0, Number(feeText) || 0), today = new Date().toISOString().slice(0, 10);
    db.from('admin_invoices').update({ status: 'paid', paid_on: today, fee: fee }).eq('id', v.id).then(function (r) {
      if (r.error) { $('inv-hint').textContent = 'Couldn\u2019t save: ' + r.error.message; return; }
      var entries = [{ description: 'Invoice paid: ' + v.customer + (v.description ? ' (' + v.description + ')' : ''), amount: amt, happened_on: today }];
      if (fee) entries.push({ description: 'PayPal fee: ' + v.customer, amount: -fee, happened_on: today });
      db.from('admin_money').insert(entries).then(function () {
        $('inv-hint').textContent = 'Marked paid and added to Business money.';
        loadInvoices(); loadMoney();
      });
    });
  }
  // ---------- Send invoices through PayPal (paypal-invoice function) ----------
  // Suggested prices; change them on each invoice as needed.
  var ITEMS = [
    { name: 'City sponsor (monthly)', description: 'Your business featured as the sponsor of one city on localconnect.site for one month.', amount: 100 },
    { name: 'Featured event listing', description: 'Your event pinned at the top of Local events for its city until the event date.', amount: 25 },
    { name: 'Featured garage or estate sale', description: 'Your sale pinned at the top of Garage & estate sales for one week.', amount: 10 },
    { name: 'Business listing (monthly)', description: 'An enhanced business listing with photos and a contact link for one month.', amount: 15 },
    { name: 'Other', description: '', amount: 0 }
  ];
  function callPaypal(body) {
    return db.functions.invoke('paypal-invoice', { body: body }).then(function (r) {
      if (r.error) {
        return (r.error.context && r.error.context.json ? r.error.context.json() : Promise.resolve(null)).then(function (j) {
          throw new Error((j && j.error) || r.error.message);
        });
      }
      return r.data;
    });
  }
  function itemRow(preset) {
    var row = document.createElement('div'); row.className = 'send-item';
    var sel = document.createElement('select'); sel.setAttribute('aria-label', 'Item');
    ITEMS.forEach(function (it, i) { var o = document.createElement('option'); o.value = i; o.textContent = it.name; sel.appendChild(o); });
    var name = document.createElement('input'); name.maxLength = 200; name.setAttribute('aria-label', 'Item name');
    var desc = document.createElement('input'); desc.maxLength = 1000; desc.placeholder = 'Description (optional)';
    var qty = document.createElement('input'); qty.type = 'number'; qty.min = '1'; qty.step = '1'; qty.value = '1';
    var price = document.createElement('input'); price.type = 'number'; price.min = '0.01'; price.step = '0.01';
    function lab(text, el) { var l = document.createElement('label'); l.append(text, el); return l; }
    function apply() {
      var it = ITEMS[Number(sel.value)];
      name.value = it.name === 'Other' ? '' : it.name;
      desc.value = it.description; price.value = it.amount || '';
      name.hidden = it.name !== 'Other'; sumUp();
    }
    sel.addEventListener('change', apply);
    [qty, price].forEach(function (el) { el.addEventListener('input', sumUp); });
    var pick = lab('Item', sel); pick.appendChild(name); name.placeholder = 'What is it for?';
    var rm = document.createElement('button'); rm.type = 'button'; rm.className = 'rm'; rm.textContent = '\u00d7'; rm.setAttribute('aria-label', 'Remove item');
    rm.addEventListener('click', function () { if ($('send-items').children.length > 1) { row.remove(); sumUp(); } });
    row.append(pick, lab('Description', desc), lab('Qty', qty), lab('Price ($)', price), rm);
    row.read = function () { return { name: name.value.trim(), description: desc.value.trim(), quantity: Number(qty.value) || 1, amount: Number(price.value) || 0 }; };
    sel.value = String(preset || 0); apply();
    return row;
  }
  function sumUp() {
    var total = 0;
    Array.prototype.forEach.call($('send-items').children, function (r) { if (r.read) { var it = r.read(); total += it.quantity * it.amount; } });
    $('send-total').textContent = money(Math.round(total * 100) / 100);
  }
  function resetSendForm() {
    var f = $('send-form'); f.reset();
    f.due_on.value = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
    $('send-items').innerHTML = ''; $('send-items').appendChild(itemRow(0)); sumUp();
  }
  $('add-item').addEventListener('click', function () { $('send-items').appendChild(itemRow(1)); sumUp(); });
  $('send-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, btn = $('send-btn');
    var items = Array.prototype.map.call($('send-items').children, function (r) { return r.read(); })
      .filter(function (it) { return it.name && it.amount > 0; });
    if (!items.length) { $('send-hint').textContent = 'Add at least one item with a price.'; return; }
    var total = items.reduce(function (s, it) { return s + it.quantity * it.amount; }, 0);
    if (!window.confirm('Send a ' + money(total) + ' invoice to ' + f.email.value.trim() + ' through PayPal now?')) return;
    btn.disabled = true; $('send-hint').textContent = 'Sending through PayPal\u2026';
    callPaypal({
      action: 'send', customer: f.customer.value.trim(), email: f.email.value.trim(), due_on: f.due_on.value,
      note: f.note.value.trim(), recurring: f.recurring.checked, items: items
    }).then(function (d) {
      $('send-hint').textContent = 'Sent invoice #' + d.invoice_number + ' for ' + money(Number(d.total || total)) + '.' + (d.warning ? ' ' + d.warning : '');
      resetSendForm(); loadInvoices();
    }).catch(function (err) {
      $('send-hint').textContent = 'Not sent: ' + err.message;
    }).finally(function () { btn.disabled = false; });
  });
  function syncPaypal(quiet) {
    if (!quiet) $('send-hint').textContent = 'Checking PayPal\u2026';
    return callPaypal({ action: 'sync' }).then(function (d) {
      if (!quiet || d.paid) $('send-hint').textContent = d.paid ? d.paid + ' invoice' + (d.paid === 1 ? '' : 's') + ' paid since last check; added to Business money.' : 'Checked ' + d.checked + ' open invoice' + (d.checked === 1 ? '' : 's') + '. Nothing new.';
      if (d.paid || d.cancelled) { loadInvoices(); loadMoney(); }
    }).catch(function (err) { if (!quiet) $('send-hint').textContent = 'Couldn\u2019t check PayPal: ' + err.message; });
  }
  $('inv-sync').addEventListener('click', function () { syncPaypal(false); });
  function setupPaypal() {
    return callPaypal({ action: 'status' }).then(function (d) {
      $('inv-setup').hidden = !!d.configured; $('send-form').hidden = !d.configured; $('inv-sync').hidden = !d.configured;
      if (d.configured) { resetSendForm(); syncPaypal(true); }
    }).catch(function () { $('inv-setup').hidden = false; });
  }

  $('inv-form').sent_on.value = new Date().toISOString().slice(0, 10);
  $('inv-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    var row = {
      customer: f.customer.value.trim(), customer_email: f.customer_email.value.trim() || null,
      description: f.description.value.trim() || null, amount: Number(f.amount.value),
      sent_on: f.sent_on.value, due_on: f.due_on.value || null,
      paypal_url: /^https:\/\//.test(f.paypal_url.value.trim()) ? f.paypal_url.value.trim() : null,
      recurring: f.recurring.checked
    };
    db.from('admin_invoices').insert(row).then(function (r) {
      if (r.error) { $('inv-hint').textContent = 'Couldn\u2019t save: ' + r.error.message; return; }
      f.reset(); f.sent_on.value = new Date().toISOString().slice(0, 10);
      $('inv-hint').textContent = 'Invoice recorded.'; loadInvoices();
    });
  });

  function stat(label, value, meter) {
    var d = document.createElement('div'); d.className = 'stat';
    var n = document.createElement('p'); n.className = 'stat-num'; n.textContent = value;
    var l = document.createElement('p'); l.className = 'stat-label'; l.textContent = label;
    d.append(n, l);
    if (meter !== undefined) {
      var m = document.createElement('div'); m.className = 'meter' + (meter > 0.9 ? ' full' : meter > 0.8 ? ' high' : '');
      var s = document.createElement('span'); s.style.width = Math.min(100, Math.round(meter * 100)) + '%';
      m.appendChild(s); d.appendChild(m);
    }
    return d;
  }
  function loadStats() {
    return db.rpc('admin_stats').then(function (r) {
      var s = r.data; if (!s) return;
      var box = $('stats'); box.innerHTML = '';
      var mb = function (b) { return Math.round(b / 1048576) + ' MB'; };
      box.append(
        stat('Members', s.members.toLocaleString()),
        stat('Member pages', s.member_pages.toLocaleString()),
        stat('Forum posts and replies', (s.posts + s.replies).toLocaleString()),
        stat('Businesses (' + s.business_emails.toLocaleString() + ' with email)', s.businesses.toLocaleString()),
        stat('Database: ' + mb(s.db_bytes) + ' used of ' + mb(s.db_limit_bytes) + ' (' + mb(Math.max(0, s.db_limit_bytes - s.db_bytes)) + ' free)', Math.round(100 * s.db_bytes / s.db_limit_bytes) + '% used', s.db_bytes / s.db_limit_bytes),
        stat('Event searches this month (of ' + s.serpapi_limit + ' free)', s.serpapi_month.toLocaleString(), s.serpapi_month / s.serpapi_limit)
      );
    });
  }


  // ---------- People and access ----------
  var EVENTS = {
    page_view: ['Visited', 'visit'], admin_page_view: ['Opened admin page', 'visit'],
    blocked: ['Blocked (IP or country not allowed)', 'blocked'], admin_blocked: ['Admin page blocked', 'blocked'],
    sign_in: ['Signed in', 'ok'], sign_in_failed: ['Sign-in failed', 'failed'],
    admin_sign_in: ['Admin signed in', 'ok'], admin_sign_in_failed: ['Admin sign-in failed', 'failed'],
    sign_up: ['Signed up', 'ok'], sign_up_failed: ['Sign-up failed', 'failed'], sign_out: ['Signed out', ''],
    password_reset_requested: ['Password reset requested', ''], password_changed: ['Password changed', 'ok'],
    account_created: ['Account created', 'ok'], email_confirmed: ['Email confirmed', 'ok'], account_deleted: ['Account deleted', 'failed']
  };
  var acc = { lastId: null, filter: 'all', q: '', site: 'all' };
  try { acc.site = localStorage.getItem('admin-acc-site') || 'all'; } catch (e) { /* storage blocked */ }
  var SITE_NOTES = {
    lc: 'localconnect.site and its member pages (name.localconnect.site).',
    admin: 'This admin site: admin visits, admin sign-ins and blocked attempts. Members shows admin accounts.',
    mlc: 'mylocalcircle.us doesn’t log visits or IP addresses, as its privacy page promises, so only its member accounts show here.'
  };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function td(content, cls) {
    var c = el('td', cls);
    (Array.isArray(content) ? content : [content]).forEach(function (x) {
      if (x === null || x === undefined || x === '') return;
      c.append(typeof x === 'string' || typeof x === 'number' ? document.createTextNode(String(x)) : x);
    });
    if (!c.childNodes.length) c.append(el('span', 'dash', '—'));
    return c;
  }
  function when(t) {
    if (!t) return '';
    var d = new Date(t);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) +
      ', ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }
  function ago(t) {
    if (!t) return '';
    var m = Math.round((Date.now() - new Date(t).getTime()) / 60000);
    if (m < 1) return 'just now'; if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60); if (h < 48) return h + ' h ago';
    return Math.round(h / 24) + ' days ago';
  }
  // "Chrome on Windows", "Safari on iPhone" from a user-agent string.
  function device(ua) {
    if (!ua) return '';
    var b = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' :
      /Firefox\//.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' :
      /curl|wget|python|bot|crawl|spider/i.test(ua) ? 'Script/bot' : 'Other browser';
    var o = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /CrOS/.test(ua) ? 'ChromeOS' :
      /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
    return o ? b + ' on ' + o : b;
  }
  function place(r, prefix) {
    prefix = prefix || '';
    var city = r[prefix + 'city'], region = r[prefix + 'region'], postal = r[prefix + 'postal'], country = r[prefix + 'country'];
    var parts = [city, [region, postal].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    if (country && country !== 'US') parts = [parts, country].filter(Boolean).join(' · ');
    return parts;
  }
  function ipLink(ip) {
    var b = el('button', 'linkbtn acc-ip', ip);
    b.type = 'button'; b.title = 'Show all activity from this IP address';
    b.addEventListener('click', function (e) { e.stopPropagation(); showLog('all', ip); });
    return b;
  }
  function tag(text, warn) { return el('span', 'acc-tag' + (warn ? ' warn' : ''), text); }

  function loadAccessSummary() {
    return db.rpc('admin_access_summary', { p_site: acc.site }).then(function (r) {
      var s = r.data; if (!s) return;
      var box = $('acc-stats'); box.innerHTML = '';
      var failed = stat('Failed sign-ins, 7 days', s.failed_7d.toLocaleString());
      if (s.failed_7d > 0) failed.classList.add('alert');
      box.append(
        stat('Members (' + s.new_7d + ' new this week' + (s.unconfirmed ? ', ' + s.unconfirmed + ' unconfirmed' : '') + ')', s.members.toLocaleString()),
        stat('Sign-ins, 7 days', s.sign_ins_7d.toLocaleString()),
        failed,
        stat('Blocked visits, 7 days', s.blocked_7d.toLocaleString()),
        stat('Page visits, 7 days', s.visits_7d.toLocaleString()),
        stat('Different IP addresses, 7 days', s.ips_7d.toLocaleString())
      );
      // The admin page itself is logged on load, so no recent entry means LOG_KEY isn't set.
      // That entry is saved in the background, so look again a few seconds later before warning.
      if (isRecent(s.last_logged)) { $('acc-off').hidden = true; return; }
      setTimeout(function () {
        db.rpc('admin_access_summary', { p_site: acc.site }).then(function (r2) {
          $('acc-off').hidden = !!(r2.data && isRecent(r2.data.last_logged));
        });
      }, 5000);
    });
  }
  function isRecent(t) { return !!t && Date.now() - new Date(t).getTime() < 3600000; }

  // Members: set a new password, or delete the account (through the admin-members function).
  var member = null;
  function memberActions(p) {
    var pw = el('button', 'btn-quiet acc-act', 'Password');
    pw.type = 'button'; pw.title = 'Set a new password for ' + p.email;
    pw.addEventListener('click', function (e) { e.stopPropagation(); openPw(p); });
    var out = [pw];
    if (!p.is_admin) {
      var del = el('button', 'btn-quiet acc-act acc-act-del', 'Delete');
      del.type = 'button'; del.title = 'Delete ' + p.email + "'s account";
      del.addEventListener('click', function (e) { e.stopPropagation(); openDel(p); });
      out.push(del);
    }
    return out;
  }
  function callMembers(body) {
    return db.functions.invoke('admin-members', { body: body }).then(function (r) {
      if (r.error) {
        var ctx = r.error.context;
        if (ctx && ctx.json) return ctx.json().then(function (j) { throw new Error(j.error || r.error.message); }, function () { throw r.error; });
        throw r.error;
      }
      if (r.data && r.data.error) throw new Error(r.data.error);
      return r.data;
    });
  }
  function openPw(p) {
    member = p;
    $('pw-dlg-who').textContent = (p.display_name ? p.display_name + ' · ' : '') + p.email;
    $('pw-new').value = ''; $('pw-new').type = 'password'; $('pw-show').checked = false;
    $('pw-msg').textContent = ''; $('pw-save').disabled = false;
    $('pw-dlg').showModal(); $('pw-new').focus();
  }
  $('pw-show').addEventListener('change', function () { $('pw-new').type = this.checked ? 'text' : 'password'; });
  $('pw-cancel').addEventListener('click', function () { $('pw-dlg').close(); });
  $('pw-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('pw-new').value;
    if (v.length < 8) { $('pw-msg').textContent = 'Use at least 8 characters.'; return; }
    $('pw-save').disabled = true; $('pw-msg').textContent = 'Saving…';
    callMembers({ action: 'password', user_id: member.user_id, password: v }).then(function () {
      $('pw-msg').textContent = 'Password changed for ' + member.email + '.';
      setTimeout(function () { $('pw-dlg').close(); }, 1400);
    }, function (err) { $('pw-save').disabled = false; $('pw-msg').textContent = 'Not changed: ' + err.message; });
  });
  function openDel(p) {
    member = p;
    $('del-dlg-who').textContent = (p.display_name ? p.display_name + ' · ' : '') + p.email;
    $('del-confirm').value = ''; $('del-yes').disabled = true; $('del-msg').textContent = '';
    $('del-dlg').showModal(); $('del-confirm').focus();
  }
  $('del-confirm').addEventListener('input', function () {
    $('del-yes').disabled = this.value.trim().toLowerCase() !== String(member.email).toLowerCase();
  });
  $('del-cancel').addEventListener('click', function () { $('del-dlg').close(); });
  $('del-form').addEventListener('submit', function (e) {
    e.preventDefault();
    if ($('del-yes').disabled) return;
    $('del-yes').disabled = true; $('del-msg').textContent = 'Deleting…';
    callMembers({ action: 'delete', user_id: member.user_id }).then(function () {
      $('del-msg').textContent = 'Deleted ' + member.email + '.';
      setTimeout(function () { $('del-dlg').close(); loadPeople(); }, 1000);
    }, function (err) { $('del-yes').disabled = false; $('del-msg').textContent = 'Not deleted: ' + err.message; });
  });

  function loadPeople() {
    return db.rpc('admin_people', { p_site: acc.site }).then(function (r) {
      var rows = r.data || [], body = $('acc-people');
      body.innerHTML = '';
      $('acc-people-empty').hidden = rows.length > 0;
      rows.forEach(function (p) {
        var tr = el('tr', 'click');
        tr.title = 'Show this member’s activity';
        tr.addEventListener('click', function () { showLog('all', p.email); });
        var who = [el('div', 'acc-who', p.display_name || '(no name)')];
        if (p.is_admin) who[0].append(tag('admin'));
        if (!p.email_confirmed_at) who[0].append(tag('unconfirmed', true));
        who.push(el('div', 'acc-sub', p.email));
        if (p.has_page) {
          var dom = acc.site === 'mlc' ? '.mylocalcircle.us' : '.localconnect.site';
          var a = el('a', 'acc-sub', p.has_page + dom);
          a.href = 'https://' + p.has_page + dom; a.target = '_blank'; a.rel = 'noopener';
          a.addEventListener('click', function (e) { e.stopPropagation(); });
          who.push(el('div')); who[who.length - 1].append(a);
        }
        var seen = [];
        if (p.last_ip) {
          seen.push(ipLink(p.last_ip));
          seen.push(el('div', 'acc-sub', place(p, 'last_')));
          if (p.last_seen) seen.push(el('div', 'acc-sub', ago(p.last_seen)));
        }
        tr.append(
          td(who),
          td([p.zip || '', p.zip_place ? el('div', 'acc-sub', p.zip_place) : '']),
          td([when(p.created_at)], 'acc-when'),
          td(p.last_sign_in_at ? [when(p.last_sign_in_at), el('div', 'acc-sub', ago(p.last_sign_in_at))] : '', 'acc-when'),
          td(String(p.sign_ins), 'num'),
          td(p.failed > 0 ? el('span', 'acc-bad', String(p.failed)) : '0', 'num'),
          td(String(p.visits), 'num'),
          td(String(p.devices), 'num'),
          td(seen),
          td([device(p.last_user_agent), p.last_network ? el('div', 'acc-sub', p.last_network) : '']),
          td(memberActions(p), 'acc-row-acts')
        );
        body.append(tr);
      });
    });
  }

  function loadLog(more) {
    if (!more) acc.lastId = null;
    return db.rpc('admin_access_log', { p_limit: 100, p_before: acc.lastId, p_filter: acc.filter, p_search: acc.q || null, p_site: acc.site })
      .then(function (r) {
        var rows = r.data || [], body = $('acc-entries');
        if (r.error) { $('acc-hint').textContent = r.error.message; return; }
        if (!more) body.innerHTML = '';
        rows.forEach(function (e) {
          var ev = EVENTS[e.event] || [e.event, ''];
          var tr = el('tr');
          var loc = [];
          if (place(e)) loc.push(place(e));
          if (e.latitude && e.longitude) {
            var m = el('a', 'acc-map', 'map');
            m.href = 'https://www.openstreetmap.org/?mlat=' + e.latitude + '&mlon=' + e.longitude + '#map=11/' + e.latitude + '/' + e.longitude;
            m.target = '_blank'; m.rel = 'noopener'; loc.push(' '); loc.push(m);
          }
          if (e.timezone) loc.push(el('div', 'acc-sub', e.timezone));
          tr.append(
            td([when(e.at), el('div', 'acc-sub', ago(e.at))], 'acc-when'),
            td(el('span', 'acc-ev ' + ev[1], ev[0])),
            td(e.email || ''),
            td(e.ip ? ipLink(e.ip) : ''),
            td(loc),
            td([e.network || '', e.asn ? el('div', 'acc-sub', 'AS' + e.asn) : '']),
            td(e.user_agent ? (function () { var d = el('span', null, device(e.user_agent)); d.title = e.user_agent; return d; })() : ''),
            td(e.path === '/api/access' ? e.host : e.host ? (e.host === 'localconnect.site' ? '' : e.host) + (e.path || '') : ''),
            td(e.detail || '')
          );
          body.append(tr);
          acc.lastId = e.id;
        });
        $('acc-log-empty').hidden = more || rows.length > 0;
        $('acc-more').hidden = rows.length < 100;
      });
  }

  function loadIps() {
    return db.rpc('admin_access_ips', { p_days: Number($('acc-days').value), p_site: acc.site }).then(function (r) {
      var rows = r.data || [], body = $('acc-iplist');
      body.innerHTML = '';
      $('acc-ips-empty').hidden = rows.length > 0;
      rows.forEach(function (x) {
        var tr = el('tr', 'click');
        tr.title = 'Show all activity from this IP address';
        tr.addEventListener('click', function () { showLog('all', x.ip); });
        tr.append(
          td(el('span', 'acc-ip', x.ip)),
          td(place(x)),
          td(x.network || ''),
          td(String(x.attempts), 'num'),
          td(x.failed > 0 ? el('span', 'acc-bad', String(x.failed)) : '0', 'num'),
          td(x.blocked > 0 ? el('span', 'acc-bad', String(x.blocked)) : '0', 'num'),
          td(String(x.sign_ins), 'num'),
          td((x.emails || []).map(function (m, i) { return el('div', i ? 'acc-sub' : null, m); })),
          td(when(x.first_seen), 'acc-when'),
          td([when(x.last_seen), el('div', 'acc-sub', ago(x.last_seen))], 'acc-when')
        );
        body.append(tr);
      });
    });
  }

  function selectTab(name) {
    ['members', 'log', 'ips'].forEach(function (t) {
      var on = t === name;
      $('tab-' + t).setAttribute('aria-selected', String(on));
      $('acc-' + t).hidden = !on;
    });
  }
  function showLog(filter, q) {
    acc.filter = filter; acc.q = q || '';
    $('acc-filter').value = filter; $('acc-search').value = acc.q;
    selectTab('log');
    loadLog(false);
    $('acc-title').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function loadAccess() {
    $('acc-hint').textContent = '';
    return Promise.all([loadAccessSummary(), loadPeople(), loadLog(false), loadIps()]).catch(function (err) {
      $('acc-hint').textContent = 'Couldn’t load access data: ' + ((err && err.message) || err);
    });
  }

  function paintSite() {
    [].forEach.call(document.querySelectorAll('.acc-site'), function (b) { b.setAttribute('aria-checked', String(b.dataset.site === acc.site)); });
    var n = $('acc-site-note'); n.textContent = SITE_NOTES[acc.site] || ''; n.hidden = !SITE_NOTES[acc.site];
  }
  [].forEach.call(document.querySelectorAll('.acc-site'), function (b) {
    b.addEventListener('click', function () {
      if (acc.site === b.dataset.site) return;
      acc.site = b.dataset.site; try { localStorage.setItem('admin-acc-site', acc.site); } catch (e) { /* storage blocked */ }
      paintSite(); loadAccess();
    });
  });
  paintSite();
  $('tab-members').addEventListener('click', function () { selectTab('members'); });
  $('tab-log').addEventListener('click', function () { selectTab('log'); });
  $('tab-ips').addEventListener('click', function () { selectTab('ips'); });
  $('acc-refresh').addEventListener('click', loadAccess);
  // Clear log: pick the kinds of entries (and how old), see how many that is, then delete.
  // Admins only, checked in the database.
  var wipeCounts = {};
  function wipeGroups() {
    return [].filter.call(document.querySelectorAll('input[name="acc-group"]'), function (c) { return c.checked; })
      .map(function (c) { return c.value; });
  }
  function wipeTotal() {
    return wipeGroups().reduce(function (t, g) { return t + (wipeCounts[g] || 0); }, 0);
  }
  function showWipeTotal() {
    var n = wipeTotal(), groups = wipeGroups(), yes = $('acc-wipe-yes');
    yes.disabled = n === 0;
    yes.textContent = n ? 'Delete ' + n.toLocaleString() + (n === 1 ? ' entry' : ' entries') : 'Delete';
    var note = n ? 'This can’t be undone. Member accounts, pages and messages aren’t affected.' : 'Nothing to delete with these choices.';
    if (n && groups.indexOf('visits') >= 0) note += ' Clearing site visits also resets agents’ page stats.';
    $('acc-confirm-note').textContent = note;
  }
  function loadWipeCounts() {
    $('acc-wipe-yes').disabled = true;
    return db.rpc('admin_access_log_counts', { p_older_days: +$('acc-age').value }).then(function (r) {
      wipeCounts = r.data || {};
      [].forEach.call(document.querySelectorAll('.acc-n'), function (sp) {
        sp.textContent = '(' + (wipeCounts[sp.dataset.g] || 0).toLocaleString() + ')';
      });
      showWipeTotal();
    });
  }
  [].forEach.call(document.querySelectorAll('input[name="acc-group"]'), function (c) { c.addEventListener('change', showWipeTotal); });
  $('acc-age').addEventListener('change', loadWipeCounts);
  $('acc-wipe').addEventListener('click', function () {
    $('acc-confirm').hidden = false; $('acc-wipe').disabled = true;
    loadWipeCounts();
    $('acc-wipe-no').focus();
  });
  // The Activity tab has its own button for this, next to the search.
  $('acc-wipe2').addEventListener('click', function () {
    $('acc-wipe').click();
    $('acc-confirm').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('acc-wipe-no').addEventListener('click', function () {
    $('acc-confirm').hidden = true; $('acc-wipe').disabled = false; $('acc-wipe').focus();
  });
  $('acc-wipe-yes').addEventListener('click', function () {
    var btn = this, groups = wipeGroups();
    if (!groups.length) return;
    btn.disabled = true;
    db.rpc('admin_clear_access_log', { p_groups: groups, p_older_days: +$('acc-age').value }).then(function (r) {
      if (r.error) throw r.error;
      $('acc-confirm').hidden = true;
      var n = Number(r.data || 0);
      var msg = 'Cleared ' + n.toLocaleString() + (n === 1 ? ' entry.' : ' entries.') + ' New activity is recorded from now on.';
      return loadAccess().then(function () { $('acc-hint').textContent = msg; });
    }).catch(function (err) {
      $('acc-hint').textContent = 'Couldn’t clear the log: ' + ((err && err.message) || err);
      btn.disabled = false;
    }).finally(function () { $('acc-wipe').disabled = false; });
  });
  $('acc-filter').addEventListener('change', function () { acc.filter = this.value; loadLog(false); });
  $('acc-filter-form').addEventListener('submit', function (e) { e.preventDefault(); acc.q = $('acc-search').value.trim(); loadLog(false); });
  $('acc-clear').addEventListener('click', function () { showLog('all', ''); });
  $('acc-more').addEventListener('click', function () { loadLog(true); });
  $('acc-days').addEventListener('change', loadIps);

  function start() {
    $('loading').hidden = false;
    db.rpc('am_i_admin').then(function (r) {
      $('loading').hidden = true;
      if (r.data !== true) { $('not-admin').hidden = false; return; }
      $('app').hidden = false;
      return Promise.all([
        db.from('admin_ledger').select('*').order('sort').then(function (res) { ledger = res.data || []; renderLedger(); vaultLoad(); }),
        loadNext(), loadNotes(), loadStats(), loadMoney(), loadInvoices(), setupPaypal(), loadAccess()
      ]);
    });
  }

  $('edit-costs').addEventListener('click', function () {
    editing = !editing;
    this.setAttribute('aria-pressed', String(editing));
    this.textContent = editing ? 'Done editing' : 'Edit costs';
    $('ledger-hint').textContent = editing ? 'Changes save as you go. Leave a box empty for "Not entered"; type 0 for free.' : '';
    renderLedger();
  });

  $('signin-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    $('signin-hint').textContent = 'Signing in…';
    var tried = f.email.value.trim();
    db.auth.signInWithPassword({ email: tried, password: f.password.value }).then(function (r) {
      if (r.error) { track('admin_sign_in_failed', { email: tried, detail: r.error.message }); $('signin-hint').textContent = r.error.message; return; }
      track('admin_sign_in', { email: tried }, r.data.session && r.data.session.access_token);
      f.password.value = '';
    });
  });
  // Sign out here first (no network needed), then end the session on the server too.
  $('signout').addEventListener('click', function () {
    var btn = this; btn.disabled = true;
    db.auth.signOut({ scope: 'local' }).catch(function () {}).then(function () {
      try {
        Object.keys(localStorage).forEach(function (k) { if (/^sb-.*-auth-token/.test(k)) localStorage.removeItem(k); });
      } catch (e) { /* storage blocked */ }
      showSignedOut();
      btn.disabled = false;
    });
  });

  var last;
  function showSignedOut() {
    last = null;
    $('signin').hidden = false; $('who').hidden = true;
    $('app').hidden = true; $('not-admin').hidden = true; $('loading').hidden = true;
    ledger = []; $('ledger').innerHTML = ''; $('next').innerHTML = ''; $('stats').innerHTML = ''; $('money-list').innerHTML = ''; $('inv-list').innerHTML = '';
    $('acc-stats').innerHTML = ''; $('acc-people').innerHTML = ''; $('acc-entries').innerHTML = ''; $('acc-iplist').innerHTML = '';
  }
  db.auth.onAuthStateChange(function (_e, session) {
    var id = session ? session.user.id : null;
    if (id === last && last !== undefined) return;
    if (!session) { showSignedOut(); return; }
    last = id;
    $('signin').hidden = true; $('who').hidden = false;
    $('app').hidden = true; $('not-admin').hidden = true; $('loading').hidden = true;
    $('who-email').textContent = session.user.email; start();
  });
})();
