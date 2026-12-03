// Marketing page: email campaigns sent through Mailgun (edge function mailgun-send).
// Uses the admin sign-in from the Admin page (same site, same browser).
(function () {
  var box = document.getElementById('em');
  if (!box || !window.supabase) return;
  var db = window.supabase.createClient('https://pipzvzxcfvsxyiwmqpyv.supabase.co', 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN');
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var settings = null, campaigns = [], stats = {}, towns = [], cur = null, status = null, members = [];

  function hint(t, kind) { var h = $('em-hint'); h.textContent = t || ''; h.className = 'hint' + (kind ? ' ' + kind : ''); }
  function call(body) {
    return db.functions.invoke('mailgun-send', { body: body }).then(function (r) {
      if (r.error) {
        // The function's own message is in the response body.
        var ctx = r.error.context;
        if (ctx && ctx.json) return ctx.json().then(function (j) { throw new Error(j.error || r.error.message); }, function () { throw r.error; });
        throw r.error;
      }
      return r.data;
    });
  }

  db.auth.getSession().then(function (s) {
    if (!s.data.session) { $('em-gate').hidden = false; return; }
    return db.rpc('am_i_admin').then(function (r) {
      if (r.data !== true) { $('em-gate').hidden = false; $('em-gate').textContent = 'This account isn’t an admin.'; return; }
      $('em-app').hidden = false;
      load();
    });
  });

  function load() {
    return Promise.all([
      db.from('email_settings').select('*').eq('id', 1).single().then(function (r) { settings = r.data || {}; }),
      db.from('email_campaigns').select('*').order('created_at', { ascending: false }).then(function (r) { campaigns = r.data || []; }),
      db.rpc('email_campaign_stats').then(function (r) { stats = {}; (r.data || []).forEach(function (x) { stats[x.campaign_id] = x; }); }),
      db.rpc('email_audience_towns').then(function (r) { towns = r.data || []; }),
      call({ action: 'status' }).then(function (d) { status = d; }, function () { status = { ready: false }; }),
      db.rpc('admin_member_mail').then(function (r) { members = r.data || []; })
    ]).then(draw);
  }

  function draw() {
    // Setup checklist
    var total = towns.reduce(function (a, t) { return a + Number(t.n); }, 0);
    var steps = [
      [status && status.ready, 'Mailgun API key added in Supabase (secret MAILGUN_API_KEY)'],
      [settings && settings.postal_address, 'Postal address for the footer (Email settings below)'],
      [total > 0, total + ' member' + (total === 1 ? '' : 's') + ' with the weekly email on']
    ];
    $('em-steps').innerHTML = steps.map(function (s) { return '<li class="' + (s[0] ? 'ok' : 'todo') + '">' + (s[0] ? '✅ ' : '⬜ ') + esc(s[1]) + '</li>'; }).join('');
    drawMembers();
    // Settings
    var f = $('em-settings');
    f.from_name.value = settings.from_name || ''; f.from_email.value = settings.from_email || '';
    f.reply_to.value = settings.reply_to || ''; f.postal_address.value = settings.postal_address || '';
    // Campaign list
    var tb = $('em-list'); tb.innerHTML = '';
    if (!campaigns.length) tb.innerHTML = '<tr><td colspan="8" class="muted">No campaigns yet. Click “New campaign”.</td></tr>';
    campaigns.forEach(function (c) {
      var st = stats[c.id] || {}, n = c.recipients || 0;
      var pct = function (x) { return n && x != null ? ' <small>' + Math.round(Number(x) / n * 100) + '%</small>' : ''; };
      var tr = document.createElement('tr');
      tr.innerHTML = '<td><b>' + esc(c.subject || '(no subject)') + '</b><div class="svc-purpose">' + esc(c.towns && c.towns.length ? c.towns.join(', ') : 'All opted-in members') + '</div></td>' +
        '<td><span class="em-st em-st-' + c.status + '">' + c.status + '</span></td>' +
        '<td class="num">' + (c.recipients != null ? n : '') + '</td>' +
        '<td class="num">' + (st.delivered || 0) + pct(st.delivered) + '</td>' +
        '<td class="num">' + (st.opened || 0) + pct(st.opened) + '</td>' +
        '<td class="num">' + (st.clicked || 0) + pct(st.clicked) + '</td>' +
        '<td class="num">' + ((Number(st.unsubscribed) || 0) + (Number(st.complained) || 0)) + '</td>' +
        '<td></td>';
      var act = tr.lastChild;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'btn-quiet';
      b.textContent = c.status === 'draft' ? 'Edit' : 'Copy';
      b.addEventListener('click', function () { c.status === 'draft' ? edit(c) : edit({ subject: c.subject, preheader: c.preheader, body_html: c.body_html, towns: c.towns }); });
      act.appendChild(b);
      tb.appendChild(tr);
    });
  }

  // Member emails: activity per member, with a pause switch.
  function drawMembers() {
    var tb = $('mm-list'); if (!tb) return; tb.innerHTML = '';
    if (!members.length) { tb.innerHTML = '<tr><td colspan="7" class="muted">No member has customers or emails yet.</td></tr>'; return; }
    members.forEach(function (m) {
      var tr = document.createElement('tr');
      var warn = Number(m.complaints) > 0 || (Number(m.people_30d) > 0 && Number(m.unsubscribed) / Number(m.people_30d) > 0.05);
      tr.innerHTML = '<td><b>' + esc(m.title || m.slug || m.email) + '</b>' + (m.slug ? ' <a href="https://' + esc(m.slug) + '.localconnect.site/" target="_blank" rel="noopener">page</a>' : '') +
        '<div class="svc-purpose">' + esc(m.email || '') + (m.blocked ? ' · <b style="color:#B42318">paused</b>' + (m.reason ? ': ' + esc(m.reason) : '') : '') + '</div></td>' +
        '<td class="num">' + m.contacts + '</td><td class="num">' + m.sends_30d + '</td><td class="num">' + m.people_30d + '</td>' +
        '<td class="num">' + m.unsubscribed + '</td><td class="num"' + (warn ? ' style="color:#B42318;font-weight:700"' : '') + '>' + m.complaints + '</td><td></td>';
      var b = document.createElement('button'); b.type = 'button'; b.className = m.blocked ? 'btn-quiet' : 'btn-quiet mm-pause';
      b.textContent = m.blocked ? 'Resume' : 'Pause';
      b.addEventListener('click', function () {
        if (m.blocked) {
          db.from('member_mail_blocks').delete().eq('owner', m.owner).then(function (r) { if (!r.error) { m.blocked = false; m.reason = null; drawMembers(); } });
        } else {
          var why = window.prompt('Pause emails from ' + (m.title || m.email) + '? Reason (they won’t see it):', 'Too many spam reports');
          if (why === null) return;
          db.from('member_mail_blocks').upsert({ owner: m.owner, reason: why.trim() || null, blocked_at: new Date().toISOString() }).then(function (r) { if (!r.error) { m.blocked = true; m.reason = why.trim(); drawMembers(); } });
        }
      });
      tr.lastChild.appendChild(b);
      tb.appendChild(tr);
    });
  }

  $('em-settings').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, from = f.from_email.value.trim().toLowerCase();
    if (!/^[^@\s]+@localconnect\.site$/.test(from)) return hint('The From address has to end in @localconnect.site (your Mailgun domain).', 'bad');
    if (!f.postal_address.value.trim()) return hint('Add a postal address. A PO box is fine.', 'bad');
    var row = { from_name: f.from_name.value.trim() || 'LocalConnect', from_email: from, reply_to: f.reply_to.value.trim() || null, postal_address: f.postal_address.value.trim(), updated_at: new Date().toISOString() };
    db.from('email_settings').update(row).eq('id', 1).then(function (r) {
      if (r.error) return hint('Couldn’t save the settings.', 'bad');
      settings = Object.assign(settings, row); hint('Email settings saved.', 'ok'); draw();
    });
  });

  // ---------- Editor ----------
  var ed = $('em-editor'), body = $('em-body');
  function edit(c) {
    cur = c || { subject: '', preheader: '', body_html: '<p>Hi {{first_name}},</p><p><br></p><p>See you around the neighborhood,<br>LocalConnect</p>', towns: null };
    $('em-subject').value = cur.subject || '';
    $('em-pre').value = cur.preheader || '';
    body.innerHTML = cur.body_html || '';
    var tl = $('em-towns'); tl.innerHTML = '';
    var all = document.createElement('label'); all.className = 'em-town em-town-all';
    all.innerHTML = '<input type="checkbox" value="__all"> <b>All opted-in members</b>';
    tl.appendChild(all);
    towns.forEach(function (t) {
      var l = document.createElement('label'); l.className = 'em-town';
      l.innerHTML = '<input type="checkbox" value="' + esc(t.town) + '"> ' + esc(t.town) + ' <small>' + t.n + '</small>';
      tl.appendChild(l);
    });
    var picked = cur.towns && cur.towns.length ? cur.towns : null;
    [].slice.call(tl.querySelectorAll('input')).forEach(function (i) { i.checked = picked ? picked.indexOf(i.value) >= 0 : i.value === '__all'; });
    tl.onchange = function (e) {
      if (e.target.value === '__all' && e.target.checked) [].slice.call(tl.querySelectorAll('input')).forEach(function (i) { i.checked = i.value === '__all'; });
      else if (e.target.checked) tl.querySelector('input[value="__all"]').checked = false;
      count();
    };
    count();
    ed.hidden = false; $('em-new').hidden = true;
    $('em-preview').hidden = true;
    ed.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function chosenTowns() {
    var tl = $('em-towns');
    if (tl.querySelector('input[value="__all"]').checked) return null;
    var v = [].slice.call(tl.querySelectorAll('input:checked')).map(function (i) { return i.value; });
    return v.length ? v : null;
  }
  function count() {
    var t = chosenTowns(), n = 0;
    towns.forEach(function (x) { if (!t || t.indexOf(x.town) >= 0) n += Number(x.n); });
    $('em-count').textContent = n;
    $('em-send').disabled = !n;
    $('em-send').textContent = 'Send to ' + n + ' member' + (n === 1 ? '' : 's');
  }
  function save() {
    var row = { subject: $('em-subject').value.trim(), preheader: $('em-pre').value.trim() || null, body_html: body.innerHTML, towns: chosenTowns(), updated_at: new Date().toISOString() };
    var q = cur.id ? db.from('email_campaigns').update(row).eq('id', cur.id).select().single() : db.from('email_campaigns').insert(row).select().single();
    return q.then(function (r) { if (r.error) throw r.error; cur = r.data; return cur; });
  }
  $('em-new').addEventListener('click', function () { edit(null); });
  $('em-cancel').addEventListener('click', function () { ed.hidden = true; $('em-new').hidden = false; cur = null; });
  $('em-save').addEventListener('click', function () {
    save().then(function () { hint('Draft saved.', 'ok'); return load(); }).catch(function () { hint('Couldn’t save the draft.', 'bad'); });
  });
  $('em-test').addEventListener('click', function () {
    var b = this; b.disabled = true; hint('Sending a test to your admin email…');
    save().then(function (c) { return call({ action: 'test', campaign_id: c.id }); })
      .then(function (d) { hint('Test sent to ' + d.to + '. Check your inbox (and spam).', 'ok'); load(); })
      .catch(function (e) { hint(e.message || 'Couldn’t send the test.', 'bad'); })
      .finally(function () { b.disabled = false; });
  });
  $('em-send').addEventListener('click', function () {
    var n = $('em-count').textContent, b = this;
    if (!$('em-subject').value.trim()) return hint('Add a subject first.', 'bad');
    if (!window.confirm('Send “' + $('em-subject').value.trim() + '” to ' + n + ' member(s) now? This can’t be undone.')) return;
    b.disabled = true; hint('Sending…');
    save().then(function (c) { return call({ action: 'send', campaign_id: c.id }); })
      .then(function (d) { hint('Sent to ' + d.sent + ' member(s). Opens and clicks appear in the list as they come in.', 'ok'); ed.hidden = true; $('em-new').hidden = false; cur = null; load(); })
      .catch(function (e) { hint(e.message || 'Couldn’t send.', 'bad'); load(); })
      .finally(function () { b.disabled = false; });
  });
  // Toolbar: bold, italic, heading, list, link, button-style link
  $('em-tools').addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    body.focus();
    var c = t.dataset.cmd;
    if (c === 'link' || c === 'button') {
      var u = window.prompt('Link address (https://…)', 'https://localconnect.site/');
      if (!u || !/^https?:\/\//.test(u)) return;
      if (c === 'link') document.execCommand('createLink', false, u);
      else {
        var label = window.prompt('Button text', 'Visit LocalConnect') || 'Visit LocalConnect';
        document.execCommand('insertHTML', false, '<p><a href="' + esc(u) + '" style="display:inline-block;background:#2F8F4E;color:#ffffff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">' + esc(label) + '</a></p>');
      }
    } else if (c === 'h2') document.execCommand('formatBlock', false, 'h2');
    else if (c === 'p') document.execCommand('formatBlock', false, 'p');
    else if (c === 'name') document.execCommand('insertText', false, '{{first_name}}');
    else document.execCommand(c, false, null);
  });
  $('em-show').addEventListener('click', function () {
    var p = $('em-preview');
    if (!p.hidden) { p.hidden = true; return; }
    var s = settings || {};
    var html = '<div style="background:#EEF2F5;padding:18px;font-family:Arial,sans-serif;color:#14284B"><div style="max-width:600px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden">' +
      '<div style="background:#14284B;color:#fff;padding:16px 22px;font-size:19px;font-weight:bold">localconnect<span style="color:#8FD16F">.site</span></div>' +
      '<div style="padding:22px;font-size:16px;line-height:1.6">' + body.innerHTML.replace(/\{\{\s*first_name\s*\}\}/gi, 'Mike') + '</div>' +
      '<div style="padding:14px 22px 22px;font-size:12px;color:#64748B;border-top:1px solid #E2E8F0">You’re getting this because you turned on the weekly email on LocalConnect.<br><u>Unsubscribe</u> · <u>Change email settings</u><br>' + esc(s.from_name || 'LocalConnect') + ' · ' + esc(s.postal_address || '(postal address)') + '</div></div></div>';
    p.innerHTML = '<p class="muted">Inbox line: <b>' + esc(s.from_name || 'LocalConnect') + '</b> — ' + esc($('em-subject').value) + ' <span style="color:#94A3B8">' + esc($('em-pre').value) + '</span></p>' + html;
    p.hidden = false;
  });
})();
