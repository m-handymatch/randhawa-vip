// Key manager: every API key the sites use, whether it's set, where to get it, and a test.
// Keys go straight to the admin-keys function, which encrypts them in Supabase Vault. They are never sent back here,
// so this page can replace, test or remove a key but can't show one.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var box = $('keys-body'), db = window.__adminDb; if (!box || !db) return;
  var KEYS = [], show = 'todo', loaded = false, busy = {};
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function day(t) { return t ? new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''; }
  function hint(t, bad) { var h = $('keys-hint'); h.textContent = t || ''; h.className = 'hint keep' + (bad ? ' bad' : ''); }
  function call(body) {
    return db.functions.invoke('admin-keys', { body: body }).then(function (r) {
      if (r.error) {
        var ctx = r.error.context;
        if (ctx && ctx.json) return ctx.json().then(function (j) { throw new Error(j.error || 'Something went wrong. Try again.'); }, function () { throw new Error('Something went wrong. Try again.'); });
        throw new Error('Couldn’t reach the key manager. Try again.');
      }
      if (r.data && r.data.error) throw new Error(r.data.error);
      return r.data;
    });
  }
  function isSet(k) { return !!k.where; }
  function pill(k) {
    if (isSet(k) && k.test_ok === false) return ['bad', 'Needs a look'];
    if (isSet(k) && k.soon) return ['wait', 'Saved, not connected yet'];
    if (isSet(k)) return ['ok', k.where === 'here' ? 'Working'.replace('Working', k.test_ok ? 'Working' : 'Saved') : k.where === 'supabase' ? 'Set in Supabase' : 'Kept in Cloudflare'];
    if (k.stage === 'requested') return ['wait', 'Requested'];
    return ['todo', 'To get'];
  }
  function row(k) {
    var p = pill(k), b = busy[k.name], id = 'key-' + k.name;
    var acts = '';
    if (k.home === 'here') {
      acts = '<form class="key-form" data-k="' + esc(k.name) + '" autocomplete="off"><label class="sr-only" for="' + id + '">' + esc(k.label) + ' key</label>' +
        '<input type="password" id="' + id + '" name="v" placeholder="' + (isSet(k) ? 'Paste a new key to replace it' : 'Paste the key here') + '" autocomplete="new-password" spellcheck="false" data-1p-ignore data-lpignore="true"' + (b ? ' disabled' : '') + '>' +
        '<button type="submit" class="btn"' + (b ? ' disabled' : '') + '>' + (b === 'save' ? 'Checking…' : 'Save') + '</button></form><div class="key-acts">' +
        (isSet(k) && k.can_test ? '<button type="button" class="btn-quiet" data-a="test" data-k="' + esc(k.name) + '"' + (b ? ' disabled' : '') + '>' + (b === 'test' ? 'Testing…' : 'Test') + '</button>' : '') +
        (!isSet(k) ? '<button type="button" class="btn-quiet" data-a="stage" data-k="' + esc(k.name) + '" aria-pressed="' + (k.stage === 'requested') + '">' + (k.stage === 'requested' ? '✓ I’ve applied' : 'I’ve applied') + '</button>' : '') +
        (k.where === 'here' ? '<button type="button" class="btn-danger-quiet" data-a="remove" data-k="' + esc(k.name) + '"' + (b ? ' disabled' : '') + '>Remove</button>' : '') + '</div>';
    } else acts = '<a class="btn-quiet key-out" target="_blank" rel="noopener" href="' + (k.home === 'supabase' ? 'https://supabase.com/dashboard/project/pipzvzxcfvsxyiwmqpyv/functions/secrets' : 'https://dash.cloudflare.com/?to=/:account/workers/services/view/localconnect-m/production/settings') + '">Change it in ' + (k.home === 'supabase' ? 'Supabase' : 'Cloudflare') + ' ↗</a>';
    return '<li class="key ' + p[0] + '"><div class="key-t"><div class="key-n"><b>' + esc(k.label) + '</b><span class="key-pill ' + p[0] + '">' + esc(p[1]) + '</span></div>' +
      '<p>' + esc(k.use) + (k.tip ? ' <i>' + esc(k.tip) + '</i>' : '') + (k.soon ? ' <i>Tell Claude once this key is saved, so it can connect this source.</i>' : '') + '</p>' +
      '<p class="key-m"><code>' + esc(k.name) + '</code>' + (k.saved_at ? ' · saved ' + esc(day(k.saved_at)) : '') + (k.tested_at && isSet(k) && k.home === 'here' ? ' · <span class="' + (k.test_ok ? 'g' : 'r') + '">' + esc(k.test_msg) + '</span> (' + esc(day(k.tested_at)) + ')' : '') + '</p></div>' +
      '<div class="key-r"><a class="key-get" href="' + esc(k.get) + '" target="_blank" rel="noopener">' + (isSet(k) ? 'Open account' : 'Get the key') + ' ↗</a>' + acts + '</div></li>';
  }
  function draw() {
    var set = KEYS.filter(isSet).length, bad = KEYS.filter(function (k) { return isSet(k) && k.test_ok === false; }).length;
    $('keys-count').textContent = set + ' of ' + KEYS.length + ' set';
    $('keys-meter').style.width = (KEYS.length ? set / KEYS.length * 100 : 0) + '%';
    $('keys-sum').innerHTML = '<b>' + set + '</b> set · <b>' + (KEYS.length - set) + '</b> to get' + (bad ? ' · <b class="r">' + bad + '</b> need' + (bad === 1 ? 's' : '') + ' a look' : '');
    [].forEach.call(document.querySelectorAll('[data-keyshow]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.keyshow === show)); });
    var L = KEYS.filter(function (k) { return show === 'all' || (show === 'set' ? isSet(k) : !isSet(k) || k.test_ok === false); }), groups = [];
    L.forEach(function (k) { if (groups.indexOf(k.group) < 0) groups.push(k.group); });
    box.innerHTML = groups.map(function (g) { return '<h3>' + esc(g) + '</h3><ul class="keys">' + L.filter(function (k) { return k.group === g; }).map(row).join('') + '</ul>'; }).join('') || '<p class="muted">Every key is set.</p>';
  }
  function load() {
    return call({ action: 'list' }).then(function (d) { KEYS = d.keys || []; loaded = true; draw(); }).catch(function (e) { hint(e.message, true); if (!loaded) box.innerHTML = '<p class="muted">The key list didn’t load.</p>'; });
  }
  function find(n) { return KEYS.filter(function (k) { return k.name === n; })[0]; }
  function act(k, what, body, done) {
    busy[k.name] = what; hint(''); draw();
    return call(body).then(function (d) { delete busy[k.name]; return load().then(function () { done(d); }); })
      .catch(function (e) { delete busy[k.name]; draw(); hint(k.label + ': ' + e.message, true); });
  }
  box.addEventListener('submit', function (e) {
    var f = e.target.closest('.key-form'); if (!f) return; e.preventDefault();
    var k = find(f.dataset.k), v = f.v.value.trim(); if (!k) return;
    if (!v) { hint('Paste the ' + k.label + ' key first.', true); return; }
    f.v.value = '';
    act(k, 'save', { action: 'save', name: k.name, value: v }, function (d) { var t = d.test || {}; hint(k.label + ' saved. ' + (t.msg || '') + (t.ok && !k.soon ? '. It turns on within about 10 minutes.' : '.'), !t.ok); });
    v = '';
  });
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return; var k = find(b.dataset.k), a = b.dataset.a; if (!k) return;
    if (a === 'test') act(k, 'test', { action: 'test', name: k.name }, function (d) { hint(k.label + ': ' + d.test.msg + '.', !d.test.ok); });
    if (a === 'stage') act(k, 'stage', { action: 'stage', name: k.name, stage: k.stage === 'requested' ? '' : 'requested' }, function () { hint(''); });
    if (a === 'remove') {
      if (b.dataset.sure) act(k, 'remove', { action: 'remove', name: k.name }, function () { hint(k.label + ' key removed.'); });
      else { b.dataset.sure = '1'; b.textContent = 'Remove for good?'; setTimeout(function () { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Remove'; } }, 4000); }
    }
  });
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-keyshow]'); if (b) { show = b.dataset.keyshow; draw(); } });
  // load once the admin is signed in and the page is showing
  var app = $('app');
  function ready() { if (!app.hidden && !loaded) load(); if (app.hidden && loaded) { loaded = false; KEYS = []; box.innerHTML = ''; } }
  new MutationObserver(ready).observe(app, { attributes: true, attributeFilter: ['hidden'] });
  ready();
})();
