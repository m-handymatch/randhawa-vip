// The Messages panel on the member home (Dec 31): one list for friend chats and notes from the member's page, read and answered in place.
// Texting goes through the member's own phone or computer (an sms: link); no phone number is stored here and nothing is sent by the site.
(function () {
  'use strict';
  var C, el, L = [], tab = 'all', q = '', open = null, pane = 'list', msgs = [], last = [], reps = {}, seq = 0, via = 'site', marked = '';
  var TABS = [['all', 'All'], ['chat', 'Friends'], ['note', 'My page'], ['text', 'Can text']];
  var HUE = [['#4F7BF7', '#2B4FCB'], ['#A560E8', '#6C36C4'], ['#F2709C', '#C93B72'], ['#FF9A5A', '#DD5F22'], ['#2CC295', '#0B8560'], ['#35B8E0', '#1479B5'], ['#F5B93A', '#C98309']];
  var I = {
    find: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>', send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/></svg>', big: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>'
  };
  function hue(s) { var n = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0; return HUE[n % HUE.length]; }
  function av(x, big) { var h = hue(x.key), w = String(x.name || '?').trim().split(/\s+/); return '<span class="ix-av' + (big ? ' big' : '') + '" style="--a:' + h[0] + ';--b:' + h[1] + '">' + C.esc(((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase()) + '<i class="s-' + x.t + '">' + C.ic(x.t === 'chat' ? 'chat' : 'globe') + '</i></span>'; }
  function num(p) { var d = String(p || '').replace(/[^0-9+]/g, ''); return d.replace(/\D/g, '').length >= 7 && d.replace(/\D/g, '').length <= 15 ? d : ''; }
  function ago(ts) { var d = new Date(ts), n = new Date(), k = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return k <= 0 ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : k === 1 ? 'Yesterday' : k < 7 ? d.toLocaleDateString('en-US', { weekday: 'short' }) : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function dayName(ts) { var d = new Date(ts), n = new Date(), k = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return k <= 0 ? 'Today' : k === 1 ? 'Yesterday' : d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }); }

  function build() {
    var me = C.me().id, by = {}; last.forEach(function (m) { var o = m.sender === me ? m.recipient : m.sender; if (!by[o]) by[o] = m; });
    L = C.friends().filter(function (f) { return f.status === 'accepted'; }).map(function (f) { var m = by[f.other]; return { key: 'c' + f.other, t: 'chat', id: f.other, name: f.title || f.slug, slug: f.slug, at: m ? m.created_at : '', text: m ? (m.sender === me ? 'You: ' : '') + m.body : 'Say hello', nw: +f.unread || 0, quiet: !m }; });
    C.notes().forEach(function (n) { var r = (reps[n.id] || []).slice(-1)[0]; L.push({ key: 'n' + n.id, t: 'note', id: String(n.id), name: n.name, email: n.email, phone: num(n.phone), shown: n.phone, at: (r && r.created_at) || n.last_at || n.created_at, text: r ? (r.sender === 'owner' ? 'You: ' : '') + r.body : n.message, nw: n.is_read ? 0 : 1 }); });
    L.sort(function (a, b) { return a.at && b.at ? new Date(b.at) - new Date(a.at) : a.at ? -1 : b.at ? 1 : a.name.localeCompare(b.name); });
  }
  function find(k) { return L.filter(function (x) { return x.key === k; })[0]; }
  function rows() {
    var R = C.friends().filter(function (f) { return f.incoming; }), Q = q.toLowerCase(), S = L.filter(function (x) { return (tab === 'all' || x.t === tab || (tab === 'text' && x.phone)) && (!Q || (x.name + ' ' + x.text).toLowerCase().indexOf(Q) >= 0); });
    return (tab === 'all' && !Q ? R.map(function (f) { var x = { key: 'c' + f.other, t: 'chat', name: f.title || f.slug }; return '<li class="ix-req">' + av(x) + '<span class="ix-n"><b>' + C.esc(x.name) + '</b><small>wants to be friends</small></span><button type="button" class="btn sm" data-hacc="' + C.esc(f.other) + '">Accept</button><button type="button" class="btn ghost sm" data-hdec="' + C.esc(f.other) + '">Decline</button></li>'; }).join('') : '') +
      S.map(function (x) { return '<li><button type="button" data-ix="' + C.esc(x.key) + '" class="' + (x.nw ? 'nw' : '') + (x.quiet ? ' quiet' : '') + '">' + av(x) + '<span class="ix-n"><b>' + C.esc(x.name) + '</b><small>' + C.esc(String(x.text).replace(/\s+/g, ' ').slice(0, 120)) + '</small></span><span class="ix-m"><time>' + (x.at ? C.esc(ago(x.at)) : '') + '</time>' + (x.nw ? '<em aria-label="' + x.nw + ' new">' + x.nw + '</em>' : '') + '</span></button></li>'; }).join('') ||
      '<li class="ix-none">' + C.ic('chat') + '<p>' + (Q ? 'Nothing matches “' + C.esc(q) + '”.' : tab === 'text' ? 'People who leave a phone number on your page show here, so you can text them.' : tab === 'note' ? 'Notes neighbors send from your page show here.' : 'No messages yet. Add a friend to start a private chat.') + '</p>' + (!Q && (tab === 'all' || tab === 'chat') ? '<a class="btn ghost sm" href="#friends">Add a friend</a>' : '') + '</li>';
  }
  function list() {
    var n = L.reduce(function (t, x) { return t + x.nw; }, 0);
    el.innerHTML = '<div class="ix-h"><h2>Messages' + (n ? ' <em>' + n + '</em>' : '') + '</h2><button type="button" class="ix-b" data-new title="New message" aria-label="New message">' + C.ic('edit') + '</button><a class="ix-b" href="#chat" title="Open the full screen" aria-label="Open the full screen">' + I.big + '</a></div>' +
      '<label class="ix-q">' + I.find + '<input type="search" placeholder="Search messages" aria-label="Search messages" value="' + C.esc(q) + '"></label>' +
      '<div class="ix-t" role="group" aria-label="Which messages">' + TABS.map(function (t) { return '<button type="button" data-it="' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div><ul class="ix-l">' + rows() + '</ul>';
  }
  function fresh() {
    el.innerHTML = '<div class="ix-h th"><button type="button" class="ix-b" data-back aria-label="Back">' + C.ic('left') + '</button><h2>New message</h2></div><form class="ix-tx" data-text><label for="ix-num">Text a phone number</label><div><input id="ix-num" type="tel" inputmode="tel" autocomplete="off" maxlength="24" placeholder="415 555 0123" required><button class="btn sm">' + I.phone + 'Text</button></div><small>Opens the texting app on this phone or computer.</small></form>' +
      '<p class="ix-s">Or chat with a friend</p><ul class="ix-l">' + (L.filter(function (x) { return x.t === 'chat'; }).map(function (x) { return '<li><button type="button" data-ix="' + C.esc(x.key) + '">' + av(x) + '<span class="ix-n"><b>' + C.esc(x.name) + '</b><small>' + C.esc(x.slug || '') + '.mylocalcircle.us</small></span></button></li>'; }).join('') || '<li class="ix-none"><p>Friends you add show here.</p><a class="btn ghost sm" href="#friends">Add a friend</a></li>') + '</ul>';
  }
  function bubbles() {
    var me = C.me().id, day = '', prev = null, h = '';
    msgs.forEach(function (m, i) {
      var mine = m.sender === me || m.sender === 'owner', d = dayName(m.created_at), nx = msgs[i + 1], tail = !nx || nx.sender !== m.sender || dayName(nx.created_at) !== d; if (d !== day) { h += '<p class="ix-d"><span>' + d + '</span></p>'; day = d; prev = null; }
      h += '<div class="ix-u' + (mine ? ' me' : '') + (tail ? ' tail' : '') + (prev === m.sender ? ' next' : '') + '"><p>' + C.esc(m.body).replace(/https:\/\/mylocalcircle\.us\/p\/[A-Za-z0-9_-]{16,40}/g, function (u) { return '<a href="' + u + '" target="_blank" rel="noopener">' + (/\/p\/g-/.test(u) ? 'Open the game' : 'Open the outing') + '</a>'; }) + '<time>' + C.esc(new Date(m.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })) + '</time></p>' + (mine ? '' : C.calBtn(open.t === 'chat' ? { k: 'c' + m.id, who: open.name, text: m.body, at: m.created_at, kind: 'msg', src: { t: 'chat', id: String(m.id), other: open.id, who: open.name } } : note(m))) + '</div>'; prev = m.sender;
    });
    return h || '<p class="ix-d"><span>Say hello. Only you and ' + C.esc(open.name) + ' can read this.</span></p>';
  }
  function note(m) { var RQ = /^\u{1F4C5} Booking request: /u, rq = RQ.test(m.body), b = m.body.replace(RQ, ''); return { k: 'n' + open.id + '-' + (m.id || 0), line: b, req: rq, who: open.name, text: rq ? b.split('\n').slice(1).join(' ') : b, at: m.created_at, kind: rq ? 'appt' : 'msg', src: { t: 'note', id: open.id, who: open.name, email: open.email || '', phone: open.shown || '' } }; }
  function thread() {
    var x = open;
    el.innerHTML = '<div class="ix-h th"><button type="button" class="ix-b" data-back aria-label="Back">' + C.ic('left') + '</button>' + av(x) + '<span class="ix-n"><b>' + C.esc(x.name) + '</b><small>' + (x.t === 'chat' ? 'Friend · private chat' : 'From your page' + (x.shown ? ' · ' + C.esc(x.shown) : '')) + '</small></span><button type="button" class="ix-b" data-full title="Open the full screen" aria-label="Open the full screen">' + I.big + '</button></div><div class="ix-c" aria-live="polite"><p class="ix-d"><span>Loading…</span></p></div>' +
      '<form class="ix-w" data-send>' + (x.phone ? '<div class="ix-v" role="group" aria-label="Send as"><button type="button" data-via="site" aria-pressed="' + (via === 'site') + '">Reply here</button><button type="button" data-via="text" aria-pressed="' + (via === 'text') + '">' + I.phone + 'Text</button></div>' : '') + '<textarea rows="1" maxlength="2000" aria-label="Message" placeholder="' + (via === 'text' ? 'Write a text…' : 'Message ' + C.esc(x.name.split(/\s+/)[0]) + '…') + '"></textarea><button class="go" aria-label="' + (via === 'text' ? 'Open in your texting app' : 'Send') + '">' + I.send + '</button></form>';
  }
  function fill(stay) { var c = el.querySelector('.ix-c'); if (!c) return; var end = c.scrollHeight - c.scrollTop - c.clientHeight < 60, h = bubbles(); if (c.__h === h) return; c.__h = h; c.innerHTML = h; if (!stay || end) c.scrollTop = c.scrollHeight; }
  function read(stay) {
    var x = open, me = C.me().id; if (!x) return Promise.resolve();
    return (x.t === 'chat' ? C.db.from('mlc_messages').select('id, sender, recipient, body, created_at').or('and(sender.eq.' + me + ',recipient.eq.' + x.id + '),and(sender.eq.' + x.id + ',recipient.eq.' + me + ')').order('created_at', { ascending: false }).limit(100) : C.db.from('lead_replies').select('id, sender, body, created_at').eq('lead_id', x.id).order('id')).then(function (r) {
      if (open !== x) return; if (r.error) { C.toast('That didn’t load. Try again in a minute.'); return; }
      if (x.t === 'chat') msgs = (r.data || []).slice().reverse(); else { var n = C.notes().filter(function (y) { return String(y.id) === x.id; })[0]; msgs = (n ? [{ sender: 'visitor', body: n.message, created_at: n.created_at }] : []).concat(r.data || []); }
      fill(stay); var k = x.key + '|' + msgs.length + '|' + (msgs.length ? msgs[msgs.length - 1].created_at : ''); if (x.nw && el.offsetParent && marked !== k) { marked = k; C.seen(x); }   // once per new message, even if marking fails
    });
  }
  function go(k) { var x = find(k); if (!x) return; open = x; pane = 'thread'; via = 'site'; msgs = []; thread(); read().then(function () { var t = el.querySelector('textarea'); if (t && innerWidth > 700) t.focus({ preventScroll: true }); }); }
  function text(n, body) { var a = document.createElement('a'); a.href = 'sms:' + n + (body ? '?&body=' + encodeURIComponent(body) : ''); a.click(); C.toast('Opening your texting app. If nothing opens, use your phone.'); }
  function send(f) {
    var t = f.querySelector('textarea'), v = t.value.trim(), b = f.querySelector('.go'), x = open; if (!v || !x || b.disabled) return; if (via === 'text') { text(x.phone, v); return; }
    b.disabled = true; var bad = function (m) { C.toast(m); }, p = x.t === 'chat' ? C.db.from('mlc_messages').insert({ recipient: x.id, body: v.slice(0, 2000) }).select('id, sender, recipient, body, created_at').single().then(function (r) { if (r.error) { bad(/Too many/.test(r.error.message) ? 'Too many messages. Wait a minute.' : 'Couldn’t send. Are you still friends?'); return false; } last.unshift(r.data); return true; })
      : C.db.rpc('chat_reply', { p_chat: x.id, p_body: v.slice(0, 2000) }).then(function (r) { if (r.error || r.data !== 'ok') { bad('Couldn’t send. Please try again.'); return false; } (reps[x.id] = reps[x.id] || []).push({ sender: 'owner', body: v, created_at: new Date().toISOString() }); return true; });
    p.then(function (ok) { b.disabled = false; if (!ok) return; t.value = ''; t.style.height = ''; return read(); }, function () { b.disabled = false; bad('Couldn’t send. Please try again.'); });
  }
  function click(e) {
    var g = function (k) { var y = e.target.closest('[data-' + k + ']'); return y && el.contains(y) ? y.dataset[k] : null; }, v;
    if ((v = g('ix'))) return go(v); if ((v = g('it'))) { tab = v; return list(); }
    if (g('back') != null) { open = null; pane = 'list'; build(); return list(); } if (g('new') != null) { pane = 'new'; return fresh(); }
    if (g('full') != null) return C.openSrc(open.t === 'chat' ? { t: 'chat', other: open.id } : { t: 'note', id: open.id });
    if ((v = g('via'))) { via = v; var f = el.querySelector('.ix-w'), keep = f.querySelector('textarea').value; f.querySelectorAll('[data-via]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.via === v)); }); f.querySelector('textarea').placeholder = v === 'text' ? 'Write a text…' : 'Message ' + open.name.split(/\s+/)[0] + '…'; f.querySelector('.go').setAttribute('aria-label', v === 'text' ? 'Open in your texting app' : 'Send'); f.querySelector('textarea').value = keep; return; }
    if ((v = g('tocal'))) return C.toCal(v);
  }
  window.MLCInbox = {
    // ctx: db, esc, ic, toast, me(), friends(), notes(), openSrc(), seen(x), calBtn(q), toCal(key)
    show: function (host, ctx) {
      C = ctx; if (el !== host) {
        el = host; el.className = 'card ix'; el.addEventListener('click', click);
        el.addEventListener('input', function (e) { if (e.target.type === 'search') { q = e.target.value.trim(); el.querySelector('.ix-l').innerHTML = rows(); } if (e.target.tagName === 'TEXTAREA') { e.target.style.height = 'auto'; e.target.style.height = Math.min(96, e.target.scrollHeight) + 'px'; } });
        el.addEventListener('keydown', function (e) { if (e.target.tagName === 'TEXTAREA' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(e.target.form); } });
        el.addEventListener('submit', function (e) { e.preventDefault(); if (e.target.dataset.send != null) send(e.target); else { var n = num(e.target.querySelector('input').value); if (n) text(n, ''); else C.toast('That doesn’t look like a phone number.'); } });
        build(); list();
      }
      var n = ++seq, ids = C.notes().map(function (x) { return x.id; }).slice(0, 60);
      return Promise.all([C.db.from('mlc_messages').select('id, sender, recipient, body, created_at, read_at').order('created_at', { ascending: false }).limit(200), ids.length ? C.db.from('lead_replies').select('lead_id, sender, body, created_at').in('lead_id', ids).order('created_at') : { data: [] }]).then(function (r) {
        if (n !== seq) return; last = r[0].data || []; reps = {}; (r[1].data || []).forEach(function (m) { (reps[m.lead_id] = reps[m.lead_id] || []).push(m); });
        build(); if (pane === 'list') { var s = el.querySelector('input[type=search]'), busy = s && document.activeElement === s, ul = el.querySelector('.ix-l'), top = ul && ul.scrollTop; if (busy) el.querySelector('.ix-l').innerHTML = rows(); else { list(); if (top) el.querySelector('.ix-l').scrollTop = top; } }
        if (pane === 'thread' && open) { var x = find(open.key); if (x) open = x; return read(true); }
      });
    }
  };
})();
