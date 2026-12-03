/* Customers: members email the people who contacted them (Mailgun, via the member-mail function).
   Used in the My Page editor (Customers tab) and right on My Page, where the Articles section is.
   LCCustomers.render(container, { db, uid, site }) */
(function () {
  var K = window.PageKit;
  var el = K.el;
  function field(label, input, help) {
    var w = el('label', 'pb-field');
    w.appendChild(el('span', 'pb-label', label));
    w.appendChild(input);
    if (help) w.appendChild(el('span', 'pb-help', help));
    return w;
  }
  function head(text, sub) {
    var w = el('div', 'pb-panehead'); w.appendChild(el('h3', null, text));
    if (sub) w.appendChild(el('p', null, sub));
    return w;
  }
  var css = document.createElement('style');
  css.textContent =
    '.pb-cust-note { margin: 0 0 12px; padding: 10px 14px; border-radius: 10px; background: #F4F7F5; border: 1px solid #DCE5DF; color: #1E293B; font-size: 13.5px; }\n' +
    '.pb-cust-msg.is-bad { color: #B42318; font-weight: 600; } .pb-cust-msg.is-ok { color: #1E6B47; font-weight: 600; }\n' +
    '.pb-cust-box { border: 1px solid #E2E6E1; border-radius: 14px; padding: 12px 14px; margin-bottom: 12px; background: #FAF9F6; display: grid; gap: 10px; }\n' +
    '.pb-cust-box > summary { cursor: pointer; font-weight: 700; font-size: 14.5px; color: #14284B; }\n' +
    '.pb-cust-list { list-style: none; margin: 0; padding: 0; max-height: 220px; overflow: auto; display: grid; gap: 2px; background: #fff; border: 1px solid #E2E8F0; border-radius: 10px; padding: 4px 10px; }\n' +
    '.pb-cust-list li { display: flex; align-items: center; gap: 8px; padding: 6px 2px; border-bottom: 1px solid #F1F5F9; }\n' +
    '.pb-cust-list li:last-child { border-bottom: 0; }\n' +
    '.pb-cust-list li.is-off { opacity: .5; }\n' +
    '.pb-cust-list input { width: 16px; height: 16px; flex: none; accent-color: #1E6B47; }\n' +
    '.pb-cust-who { display: grid; flex: 1; min-width: 0; font-size: 14px; }\n' +
    '.pb-cust-who small { color: #64748B; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n' +
    '.pb-cust-consent { display: flex !important; flex-direction: row !important; align-items: center; gap: 8px; font-size: 13.5px; font-weight: 600; color: #1E293B; }\n' +
    '.pb-cust-consent input { width: 16px; height: 16px; accent-color: #1E6B47; }\n' +
    '.pb-cust-tools { display: flex; flex-wrap: wrap; gap: 5px; }\n' +
    '.pb-cust-tools button { border: 1px solid #CBD5E1; background: #fff; color: #1E293B; border-radius: 8px; padding: 5px 10px; font: 600 13px inherit; font-family: inherit; cursor: pointer; }\n' +
    '.pb-cust-tools button:hover { background: #F1F5F9; border-color: #94A3B8; }\n' +
    '.pb-cust-ed { min-height: 160px; padding: 12px 14px; border: 1px solid #CBD5E1; border-radius: 10px; font: 15px/1.55 var(--pg-body, system-ui, sans-serif); outline: none; background: #fff; color: #0F172A; }\n' +
    '.pb-cust-ed:focus { border-color: #1E6B47; box-shadow: 0 0 0 3px rgba(30, 107, 71, .16); }\n' +
    '.pb-cust-acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 2px; }\n' +
    '.pb-cust-sent { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }\n' +
    '.pb-cust-sent li { display: grid; font-size: 14px; } .pb-cust-sent small { color: #64748B; }\n' +
    '.pb-cust-paused { background: #FEE2E2; color: #991B1B; font-weight: 600; border-color: #FECACA; }\n' +
    '.pb-cust-rules { font-size: 12px; color: #64748B; margin: 4px 0 0; line-height: 1.45; }\n' +
    '.pb-cust-btn { background: #fff !important; color: #14284B !important; border-color: #CBD5E1 !important; }\n' +
    '.pb-cust-btn:hover { background: #F1F5F9 !important; }\n' +
    '.lcc { font-family: inherit; color: #14284B; }\n' +
    '.lcc .pb-panehead h3 { margin: 0 0 4px; font-size: 20px; color: #14284B; }\n' +
    '.lcc .pb-panehead p, .lcc .pb-help { margin: 0; font-size: 13.5px; color: #475569; }\n' +
    '.lcc .pb-field { display: grid; gap: 5px; margin: 0; font-size: 13.5px; font-weight: 700; color: #1E293B; }\n' +
    '.lcc .pb-input { width: 100%; box-sizing: border-box; font: 15px/1.4 inherit; font-family: inherit; padding: 9px 12px; border: 1px solid #CBD5E1; border-radius: 10px; background: #fff; color: #0F172A; }\n' +
    '.lcc .pb-input:focus { outline: none; border-color: #1E6B47; box-shadow: 0 0 0 3px rgba(30, 107, 71, .16); }\n' +
    '.lcc .pb-btn, .lcc .pb-btn2 { padding: 9px 16px; border-radius: 10px; font: 700 14px/1.2 inherit; font-family: inherit; cursor: pointer; transition: background .15s; }\n' +
    '.lcc .pb-btn { border: 0; background: #1E6B47; color: #fff; }\n' +
    '.lcc .pb-btn:hover:not(:disabled) { background: #18593B; }\n' +
    '.lcc .pb-btn:disabled { background: #E2E8F0; color: #94A3B8; opacity: 1; cursor: not-allowed; }\n' +
    '.lcc .pb-btn2 { border: 1px solid #CBD5E1; background: #fff; color: #14284B; }\n' +
    '.lcc .pb-btn2:hover { background: #F1F5F9; border-color: #94A3B8; }\n' +
    '.lcc .pb-link { border: 0; background: none; font: 600 13px inherit; font-family: inherit; cursor: pointer; text-decoration: underline; color: #1E6B47; }\n' +
    '.lcc .pb-danger { color: #B42318; }\n' +
    '.lcc .pb-panehead { margin-bottom: 10px; }\n' +
    '.lcc .vt-btn { justify-self: start; width: auto; border-radius: 10px; }';
  document.head.appendChild(css);
  function render(pane, opts) {
    var db = opts.db, site = opts.site || {}, uid = opts.uid;
    var cust = { list: [], emails: [], stats: {}, set: null, info: null, draft: null, picked: null };
    function mailCall(body) {
      return db.functions.invoke('member-mail', { body: body }).then(function (r) {
        if (r.error) {
          var ctx = r.error.context;
          if (ctx && ctx.json) return ctx.json().then(function (j) { throw new Error(j.error || r.error.message); }, function () { throw r.error; });
          throw r.error;
        }
        return r.data;
      });
    }
    pane.innerHTML = '';
    pane.appendChild(head('📧 Email your customers', 'Email the people who contacted you through your page, plus people who said you can email them. Replies come straight to you.'));
    var msg = el('p', 'pb-help pb-cust-msg'); pane.appendChild(msg);
    var say = function (t, bad) { msg.textContent = t || ''; msg.className = 'pb-help pb-cust-msg' + (bad ? ' is-bad' : t ? ' is-ok' : ''); };
    var body = el('div'); pane.appendChild(body);
    body.appendChild(el('p', 'pb-help', 'Loading…'));
    Promise.all([
      db.from('member_contacts').select('*').eq('owner', uid).order('created_at', { ascending: false }).then(function (r) { cust.list = r.data || []; }),
      db.from('member_emails').select('*').eq('owner', uid).order('created_at', { ascending: false }).then(function (r) { cust.emails = r.data || []; }),
      db.rpc('my_email_stats').then(function (r) { cust.stats = {}; (r.data || []).forEach(function (x) { cust.stats[x.email_id] = x; }); }),
      db.from('member_mail_settings').select('*').eq('owner', uid).maybeSingle().then(function (r) { cust.set = r.data || {}; }),
      mailCall({ action: 'status' }).then(function (d) { cust.info = d; }, function () { cust.info = null; })
    ]).then(function () { draw(); });

    function draw() {
      body.innerHTML = '';
      var info = cust.info || {};
      if (info.blocked) body.appendChild(el('p', 'pb-cust-note pb-cust-paused', 'Sending emails is paused for your page. Contact LocalConnect if you have questions.'));
      else if (!info.ready) body.appendChild(el('p', 'pb-cust-note', 'Email to customers isn’t switched on for the site yet. You can still add customers and write emails.'));
      else body.appendChild(el('p', 'pb-cust-note', 'You can send ' + info.left_this_week + ' more email' + (info.left_this_week === 1 ? '' : 's') + ' this week (up to ' + info.max_people + ' people each). They come from “' + (site.title || 'You') + ' via LocalConnect”.'));

      // Mailing address (required by law in these emails)
      var setBox = el('details', 'pb-cust-box'); if (!cust.set.postal_address) setBox.open = true;
      setBox.appendChild(el('summary', null, cust.set.postal_address ? '📮 Your mailing address ✓' : '📮 Add your mailing address (required)'));
      var addr = el('input', 'pb-input'); addr.value = cust.set.postal_address || ''; addr.placeholder = 'Business address or PO box'; addr.maxLength = 200;
      var rep = el('input', 'pb-input'); rep.type = 'email'; rep.value = cust.set.reply_to || ''; rep.placeholder = (info.my_email || 'your email') + ' (default)';
      var sv = el('button', 'pb-btn2', 'Save'); sv.type = 'button';
      sv.addEventListener('click', function () {
        var row = { owner: uid, postal_address: addr.value.trim() || null, reply_to: rep.value.trim() || null, updated_at: new Date().toISOString() };
        db.from('member_mail_settings').upsert(row).then(function (r) { if (r.error) return say('Couldn’t save.', true); cust.set = row; say('Saved.'); draw(); });
      });
      setBox.append(field('Mailing address', addr, 'US law asks for it at the bottom of emails to customers.'), field('Replies go to', rep), sv);
      body.appendChild(setBox);

      // Customer list
      var live = cust.list.filter(function (c) { return !c.unsubscribed_at; });
      if (!cust.picked) cust.picked = live.map(function (c) { return c.email; });
      var lb = el('details', 'pb-cust-box'); lb.open = true;
      lb.appendChild(el('summary', null, '👥 Customers (' + live.length + (cust.list.length > live.length ? ', ' + (cust.list.length - live.length) + ' unsubscribed' : '') + ')'));
      if (!cust.list.length) lb.appendChild(el('p', 'pb-help', 'People who send you a message or start a chat on your page show up here automatically.'));
      var ul = el('ul', 'pb-cust-list');
      cust.list.forEach(function (c) {
        var li = el('li', c.unsubscribed_at ? 'is-off' : '');
        var cb = el('input'); cb.type = 'checkbox'; cb.disabled = !!c.unsubscribed_at; cb.checked = !c.unsubscribed_at && cust.picked.indexOf(c.email) >= 0;
        cb.addEventListener('change', function () { cust.picked = cb.checked ? cust.picked.concat(c.email) : cust.picked.filter(function (x) { return x !== c.email; }); sendLabel(); });
        var t = el('span', 'pb-cust-who'); t.append(el('b', null, c.name || c.email.split('@')[0]), el('small', null, c.email + ' · ' + (c.unsubscribed_at ? 'unsubscribed' : c.source === 'lead' ? 'contacted you' : 'added by you')));
        li.append(cb, t);
        if (!c.unsubscribed_at) {
          var x = el('button', 'pb-link pb-danger', 'Remove'); x.type = 'button';
          x.addEventListener('click', function () { db.from('member_contacts').delete().eq('id', c.id).then(function () { cust.list = cust.list.filter(function (y) { return y.id !== c.id; }); cust.picked = cust.picked.filter(function (y) { return y !== c.email; }); draw(); }); });
          li.appendChild(x);
        }
        ul.appendChild(li);
      });
      lb.appendChild(ul);
      // Add customers (one or many), only with their permission
      var add = el('textarea', 'pb-input'); add.rows = 3; add.placeholder = 'One per line: Name, email@example.com';
      var ok = el('label', 'pb-cust-consent'); var okc = el('input'); okc.type = 'checkbox';
      ok.append(okc, el('span', null, 'These people said I can email them.'));
      var ab = el('button', 'pb-btn2', '+ Add customers'); ab.type = 'button';
      ab.addEventListener('click', function () {
        if (!okc.checked) return say('Tick the box to confirm these people agreed to hear from you.', true);
        var rows = add.value.split(/\n+/).map(function (line) {
          var m = line.match(/[^\s,;<>]+@[^\s,;<>]+\.[^\s,;<>]+/); if (!m) return null;
          var name = line.replace(m[0], '').replace(/[<>,;]/g, ' ').trim().slice(0, 100);
          return { owner: uid, email: m[0].toLowerCase(), name: name || null, source: 'added', consent_at: new Date().toISOString() };
        }).filter(Boolean);
        if (!rows.length) return say('No email addresses found.', true);
        var have = cust.list.map(function (c) { return c.email; });
        rows = rows.filter(function (r, i) { return have.indexOf(r.email) < 0 && rows.findIndex(function (z) { return z.email === r.email; }) === i; });
        if (!rows.length) return say('Those people are already on your list.');
        db.from('member_contacts').insert(rows).select().then(function (r) {
          if (r.error) return say('Couldn’t add them. Check the addresses.', true);
          cust.list = r.data.concat(cust.list); cust.picked = cust.picked.concat(r.data.map(function (c) { return c.email; }));
          say('Added ' + r.data.length + '.'); draw();
        });
      });
      lb.append(field('Add customers', add), ok, ab);
      body.appendChild(lb);

      // Write an email
      var d = cust.draft || cust.emails.filter(function (e) { return e.status === 'draft'; })[0] || null;
      cust.draft = d;
      var wb = el('details', 'pb-cust-box'); wb.open = true;
      wb.appendChild(el('summary', null, '✉️ Write an email'));
      var subj = el('input', 'pb-input'); subj.maxLength = 150; subj.placeholder = 'Spring special: 10% off gutter cleaning'; subj.value = d ? d.subject : '';
      var tools = el('div', 'pb-cust-tools');
      [['bold', 'B'], ['italic', 'I'], ['insertUnorderedList', '• List'], ['link', '🔗 Link'], ['name', '{{first_name}}']].forEach(function (b) {
        var t = el('button', null, b[1]); t.type = 'button'; t.dataset.cmd = b[0]; tools.appendChild(t);
      });
      var ed = el('div', 'pb-cust-ed'); ed.contentEditable = 'true'; ed.setAttribute('role', 'textbox'); ed.setAttribute('aria-label', 'Message');
      ed.innerHTML = d ? d.body_html : '<p>Hi {{first_name}},</p><p><br></p><p>Thanks,<br>' + (site.title || '').replace(/[<>&]/g, '') + '</p>';
      tools.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return; ed.focus();
        if (b.dataset.cmd === 'link') { var u = window.prompt('Link address (https://…)', 'https://'); if (u && /^https?:\/\//.test(u)) document.execCommand('createLink', false, u); }
        else if (b.dataset.cmd === 'name') document.execCommand('insertText', false, '{{first_name}}');
        else document.execCommand(b.dataset.cmd, false, null);
      });
      function saveDraft() {
        var row = { owner: uid, subject: subj.value.trim(), body_html: ed.innerHTML };
        var q = cust.draft ? db.from('member_emails').update(row).eq('id', cust.draft.id).select().single() : db.from('member_emails').insert(row).select().single();
        return q.then(function (r) { if (r.error) throw r.error; cust.draft = r.data; var i = cust.emails.findIndex(function (e) { return e.id === r.data.id; }); if (i < 0) cust.emails.unshift(r.data); else cust.emails[i] = r.data; return r.data; });
      }
      var acts = el('div', 'pb-cust-acts');
      var bs = el('button', 'pb-btn2', 'Save draft'); bs.type = 'button';
      var bt = el('button', 'pb-btn2', 'Send a test to me'); bt.type = 'button';
      var bg = el('button', 'pb-btn', 'Send'); bg.type = 'button';
      function sendLabel() { var n = cust.picked.length; bg.textContent = 'Send to ' + n + ' customer' + (n === 1 ? '' : 's'); bg.disabled = !n || !info.ready || !info.left_this_week; }
      sendLabel();
      bs.addEventListener('click', function () { saveDraft().then(function () { say('Draft saved.'); }, function () { say('Couldn’t save.', true); }); });
      bt.addEventListener('click', function () {
        bt.disabled = true; say('Sending a test…');
        saveDraft().then(function (x) { return mailCall({ action: 'test', email_id: x.id }); })
          .then(function (r) { say('Test sent to ' + r.to + '.'); }, function (e) { say(e.message, true); }).finally(function () { bt.disabled = false; });
      });
      bg.addEventListener('click', function () {
        if (!subj.value.trim()) return say('Add a subject first.', true);
        if (!window.confirm('Send “' + subj.value.trim() + '” to ' + cust.picked.length + ' customer(s) now? This can’t be undone.')) return;
        bg.disabled = true; say('Sending…');
        saveDraft().then(function (x) { return mailCall({ action: 'send', email_id: x.id, only: cust.picked }); })
          .then(function (r) { say('Sent to ' + r.sent + '. Opens and clicks show below as they come in.'); cust.draft = null; render(pane, opts); }, function (e) { say(e.message, true); bg.disabled = false; });
      });
      acts.append(bs, bt, bg);
      wb.append(field('Subject', subj), tools, ed, el('span', 'pb-help', '{{first_name}} becomes each person’s first name. A link to your page and an unsubscribe link are added at the bottom.'), acts,
        el('p', 'pb-help pb-cust-rules', 'Only email people who contacted you or asked to hear from you. No spam, nothing misleading, nothing you wouldn’t want a neighbor to see. LocalConnect can pause sending for pages that get spam reports.'));
      body.appendChild(wb);

      // Sent emails
      var sent = cust.emails.filter(function (e) { return e.status !== 'draft'; });
      if (sent.length) {
        var sb = el('details', 'pb-cust-box'); sb.open = true;
        sb.appendChild(el('summary', null, '📊 Sent emails'));
        var tl = el('ul', 'pb-cust-sent');
        sent.forEach(function (e) {
          var st = cust.stats[e.id] || {}, n = e.recipients || 0;
          var li = el('li'); li.append(el('b', null, e.subject), el('small', null,
            (e.sent_at ? new Date(e.sent_at).toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' · ' : '') + (e.status === 'failed' ? 'didn’t send' : 'sent to ' + n + ' · ' + (st.opened || 0) + ' opened · ' + (st.clicked || 0) + ' clicked' + (Number(st.unsubscribed) ? ' · ' + st.unsubscribed + ' unsubscribed' : ''))));
          tl.appendChild(li);
        });
        sb.appendChild(tl); body.appendChild(sb);
      }
    }
  }

  window.LCCustomers = { render: function (pane, opts) { pane.classList.add('lcc'); render(pane, opts); } };
})();
