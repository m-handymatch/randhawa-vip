// Member home (Dec 31): the Summary box and Notes, beside the public calendar. Both are private: only the signed-in member can read them.
// The summary is worked out here in the browser from the member's own messages and notes. Nothing is sent to an AI or anywhere else.
(function () {
  'use strict';
  var C, sumEl, noteEl, N = [], seq = 0, D = { msgs: [], reps: {}, cal: [] }, last = '';
  var REQ = /^\u{1F4C5} Booking request: /u, ACK = /^\s*(ok(ay)?|k|thanks?( you)?( so much| again)?|thank you|ty|great|perfect|cool|sounds good|got it|yes|yep|no problem|np|you.?re welcome|will do|see you( then| there)?|bye|good ?night|[\p{Extended_Pictographic}\s\uFE0F]+)[\s.!\p{Extended_Pictographic}\uFE0F]*$/iu;
  var DO = /^(?:[-*•]|\[ ?\]|to.?do:?|\d+[.)])\s*(.{3,})|^((?:please |remember to |don.?t forget (?:to )?|need to |i need to |must |have to )?(?:call|text|email|message|buy|get|pick up|drop off|pay|book|order|renew|cancel|return|fix|clean|send|schedule|sign|register|check|ask|remind|finish|submit|mail|visit|bring|update|print|file|replace|follow up)\b.{2,})/i;
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function pd(s) { var p = String(s).split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function dayName(s) { var n = Math.round((pd(s) - pd(ymd(new Date()))) / 864e5); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : pd(s).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
  function clock(m) { var h = Math.floor(m / 60) % 24, n = m % 60; return (h % 12 || 12) + (n ? ':' + ('0' + n).slice(-2) : '') + (h < 12 ? ' AM' : ' PM'); }
  function cut(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : s; }
  function first(s) { return String(s || '').split(/\s+/)[0]; }
  function plural(n, a, b) { return n + ' ' + (n === 1 ? a : b); }
  function list(a) { return a.length < 2 ? a.join('') : a.length === 2 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  // ---------- summary ----------
  function read() {
    var me = C.me().id, today = ymd(new Date()), far = ymd(new Date(Date.now() + 45 * 864e5)), old = Date.now() - 30 * 864e5, F = {}, T = {}, wait = [], dates = [], todo = [], have = {};
    C.friends().forEach(function (f) { if (f.status === 'accepted') F[f.other] = f.title || f.slug; });
    D.cal.forEach(function (x) { if (x.src && x.src.id) have[x.src.t + x.src.id] = 1; have[x.day + '|' + String(x.title).toLowerCase()] = 1; });
    D.msgs.forEach(function (m) { var o = m.sender === me ? m.recipient : m.sender; if (F[o]) (T[o] = T[o] || []).push(m); });   // newest first
    Object.keys(T).forEach(function (o) { var m = T[o][0]; if (m.sender === o && new Date(m.created_at) > old && !ACK.test(m.body)) wait.push({ who: F[o], text: m.body, at: m.created_at, src: { t: 'chat', id: String(m.id), other: o, who: F[o] } }); });
    C.notes().forEach(function (n) {
      var R = D.reps[n.id] || [], l = R[R.length - 1], body = l ? l.body : n.message, at = l ? l.created_at : n.created_at; if (l && l.sender === 'owner') return; if (new Date(at) < old || ACK.test(body)) return;
      wait.push({ who: n.name, text: body, at: at, req: REQ.test(body), src: { t: 'note', id: String(n.id), who: n.name, email: n.email || '', phone: n.phone || '' } });
    });
    wait.sort(function (a, b) { return (b.req ? 1 : 0) - (a.req ? 1 : 0) || new Date(b.at) - new Date(a.at); });
    var W = window.MLCCal && window.MLCCal.when, add = function (text, at, who, src, key, kind) {
      if (!W) return; var w = W(text, at); if (!w || w.day < today || w.day > far || (src && have[src.t + src.id]) || dates.some(function (d) { return d.w.day === w.day && d.who === who; })) return;
      dates.push({ w: w, who: who, text: text, k: key, src: src, kind: kind });
    };
    D.msgs.slice(0, 80).forEach(function (m) { var o = m.sender === me ? m.recipient : m.sender; if (F[o]) add(m.body, m.created_at, F[o], { t: 'chat', id: String(m.id), other: o, who: F[o] }, 'sc' + m.id, 'msg'); });
    C.notes().forEach(function (n) { if (!REQ.test(n.message || '')) add(n.message, n.created_at, n.name, { t: 'note', id: String(n.id), who: n.name, email: n.email || '', phone: n.phone || '' }, 'sn' + n.id, 'msg'); });
    N.forEach(function (n) {
      String(n.body).split('\n').forEach(function (l, i) {
        l = l.trim(); if (!l || /^\[x\]|^✓|^✔|^done\b/i.test(l)) return; var m = DO.exec(l);
        if (m && todo.length < 12) todo.push({ text: m[1] || m[2] || l, id: n.id });
        if (W) { var w = W(l, n.updated_at); if (w && w.day >= today && w.day <= far && !have[w.day + '|' + cut(l, 80).toLowerCase()]) dates.push({ w: w, who: '', text: l, k: 'sm' + n.id + '-' + i, note: n.id, kind: 'me' }); }
      });
    });
    dates.sort(function (a, b) { return a.w.day < b.w.day ? -1 : a.w.day > b.w.day ? 1 : (a.w.at || 0) - (b.w.at || 0); });
    var wk = ymd(new Date(Date.now() + 7 * 864e5)); return { wait: wait, dates: dates, todo: todo, soon: D.cal.filter(function (x) { return x.day >= today && x.day <= wk; }) };
  }
  function say(S) {
    var a = []; if (S.wait.length) a.push(S.wait.length > 3 ? plural(S.wait.length, 'person is', 'people are') + ' waiting to hear from you' : list(S.wait.map(function (x) { return first(x.who); })) + (S.wait.length > 1 ? ' are' : ' is') + ' waiting to hear from you');
    if (S.soon.length) a.push('you have ' + plural(S.soon.length, 'plan', 'plans') + ' in the next 7 days'); if (S.todo.length) a.push(plural(S.todo.length, 'to-do is', 'to-dos are') + ' in your notes');
    if (!a.length) return N.length || D.msgs.length || C.notes().length ? 'You’re all caught up. No one is waiting on you.' : 'As you chat and write notes, the important parts show up here.'; var s = list(a) + '.'; return s[0].toUpperCase() + s.slice(1);
  }
  function drawSum() {
    var S = read(), e = C.esc, h = '<p class="dk-say">' + e(say(S)) + '</p>', part = function (t, L) { return L.length ? '<h3>' + t + '</h3><ul>' + L.join('') + '</ul>' : ''; };
    h += part('Waiting for your reply', S.wait.slice(0, 4).map(function (x, i) { var w = x.req && window.MLCCal && window.MLCCal.when(x.text.replace(REQ, '').split('\n')[0], x.at); return '<li><button type="button" data-dk="w' + i + '"><i class="' + (x.req ? 'g' : 'b') + '">' + C.ic(x.req ? 'cal' : 'chat') + '</i><span><b>' + e(x.who) + '</b><small>' + e(w ? 'Asked for ' + dayName(w.day) + (w.at != null ? ', ' + clock(w.at) : '') : cut(x.text, 84)) + '</small></span></button></li>'; }));
    h += part('Dates that came up', S.dates.slice(0, 4).map(function (x, i) { return '<li><button type="button" data-dk="d' + i + '"><i class="p">' + C.ic('cal') + '</i><span><b>' + e(dayName(x.w.day) + (x.w.at != null ? ', ' + clock(x.w.at) : '')) + '</b><small>' + e((x.who ? x.who + ': ' : 'Your note: ') + cut(x.text, 74)) + '</small></span></button><button type="button" class="ad" data-dkadd="' + i + '" title="Add to calendar" aria-label="Add to calendar">' + C.ic('plus') + '</button></li>'; }));
    h += part('To do, from your notes', S.todo.slice(0, 5).map(function (x) { return '<li><button type="button" data-dkn="' + e(x.id) + '"><i class="o">' + C.ic('check') + '</i><span><b class="n">' + e(cut(x.text, 90)) + '</b></span></button></li>'; }));
    drawSum.S = S; if (h === last) return; last = h; var b = sumEl.querySelector('.dk-b'), top = b.scrollTop; b.innerHTML = h; b.scrollTop = top;
  }
  function sumClick(e) {
    var x = e.target.closest('[data-dkadd]'), S = drawSum.S, q; if (x) { q = S.dates[+x.dataset.dkadd]; if (q) C.toCalNow({ req: false, who: q.who, text: q.text, w: q.w, kind: q.kind, src: q.src || null, own: !q.who }); return; }
    x = e.target.closest('[data-dkn]'); if (x) return flash(x.dataset.dkn);
    x = e.target.closest('[data-dk]'); if (!x) return; q = (x.dataset.dk[0] === 'w' ? S.wait : S.dates)[+x.dataset.dk.slice(1)]; if (q) { if (q.src) C.openSrc(q.src); else flash(q.note); }
  }
  function flash(id) { var li = noteEl.querySelector('[data-n="' + id + '"]'); if (!li) return; li.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); li.classList.remove('hit'); void li.offsetWidth; li.classList.add('hit'); }

  // ---------- notes ----------
  function link(t) { return String(t || '').split(/(https?:\/\/[^\s<>"']+)/g).map(function (p, i) { return i % 2 ? '<a href="' + C.esc(p.replace(/[).,;:!?]+$/, '')) + '" target="_blank" rel="noopener noreferrer">' + C.esc(p) + '</a>' : C.esc(p); }).join(''); }
  function when(t) { return new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  function drawNotes() {
    var ul = noteEl.querySelector('.dk-l'); if (ul.querySelector('textarea')) return;
    noteEl.querySelector('.dk-c').textContent = N.length ? N.length : ''; ul.innerHTML = N.map(function (n) { return '<li data-n="' + n.id + '" class="' + (n.pinned ? 'pin' : '') + '"><p>' + link(n.body) + '</p><div><span>' + (n.pinned ? '📌 ' : '') + when(n.updated_at) + '</span><button type="button" data-np>' + (n.pinned ? 'Unpin' : 'Pin') + '</button><button type="button" data-ne>Edit</button><button type="button" data-nh>Share</button><button type="button" data-nd>Delete</button></div></li>'; }).join('') || '<li class="dk-0">No notes yet. Write one above, or drag text or a link here.</li>';
  }
  function loadNotes() { return C.db.from('member_notes').select('id, body, pinned, created_at, updated_at').order('pinned', { ascending: false }).order('updated_at', { ascending: false }).limit(200).then(function (r) { if (r.error) { C.toast('Your notes didn’t load. Try again in a minute.'); return; } N = r.data || []; drawNotes(); drawSum(); }); }
  function saveNew(v) { v = String(v || '').trim().slice(0, 20000); if (!v) return Promise.resolve(false); return C.db.from('member_notes').insert({ body: v }).then(function (r) { if (r.error) { C.toast('That didn’t save. Please try again.'); return false; } C.toast('Note saved'); return loadNotes().then(function () { return true; }); }); }
  function noteClick(e) {
    var li = e.target.closest('[data-n]'); if (!li) return; var n = N.filter(function (x) { return String(x.id) === li.dataset.n; })[0]; if (!n) return; var bad = function () { C.toast('That didn’t save. Please try again.'); };
    if (e.target.closest('[data-np]')) C.db.from('member_notes').update({ pinned: !n.pinned }).eq('id', n.id).then(function (r) { if (r.error) bad(); else loadNotes(); });
    if (e.target.closest('[data-nh]')) return C.shareNote(n);
    if (e.target.closest('[data-ne]')) { li.innerHTML = '<textarea maxlength="20000" aria-label="Edit note"></textarea><div><button type="button" class="s" data-ns>Save</button><button type="button" data-nx>Cancel</button></div>'; var t = li.firstChild; t.value = n.body; t.rows = Math.min(10, Math.max(3, n.body.split('\n').length + 1)); t.focus(); return; }
    if (e.target.closest('[data-nx]')) { li.querySelector('textarea').remove(); drawNotes(); }
    if (e.target.closest('[data-ns]')) { var v = li.querySelector('textarea').value.trim(); if (!v) return; C.db.from('member_notes').update({ body: v, updated_at: new Date().toISOString() }).eq('id', n.id).then(function (r) { if (r.error) return bad(); li.querySelector('textarea').remove(); loadNotes(); }); }
    var d = e.target.closest('[data-nd]'); if (d) { if (!d.dataset.armed) { d.dataset.armed = 1; d.textContent = 'Delete it?'; d.className = 'r'; return; } C.db.from('member_notes').delete().eq('id', n.id).then(function (r) { if (r.error) bad(); else loadNotes(); }); }
  }
  function dropped(dt) {
    var plain = dt.getData('text/plain'), html = dt.getData('text/html'), uri = (dt.getData('text/uri-list') || '').split('\n').filter(function (l) { return l && l[0] !== '#'; }).join('\n').trim(), t = plain;
    if (html && (!plain || plain.length < 2)) t = new DOMParser().parseFromString(html, 'text/html').body.textContent; if (uri && String(t).indexOf(uri) < 0) t = t ? t + '\n' + uri : uri; return String(t || '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  }
  function head(ci, icon, t, extra) { return '<div class="cardhead"><h2><span class="ci ' + ci + '">' + C.ic(icon) + '</span>' + t + '</h2><span class="dk-lock">' + C.ic('lock') + 'Only you</span></div>' + (extra || ''); }
  window.MLCDesk = {
    notes: function () { if (noteEl) return loadNotes(); },
    // ctx: db, esc, ic, toast, me(), friends(), notes() from the page, openSrc(src), toCalNow(q)
    show: function (a, b, ctx) {
      C = ctx; if (sumEl !== a) {
        sumEl = a; noteEl = b; last = ''; a.innerHTML = head('c-sum', 'eye', 'Summary') + '<div class="dk-b"><p class="dk-say">Reading your messages and notes…</p></div><p class="dk-f">Made on this device from your messages and notes. Never on your public page.</p>'; a.addEventListener('click', sumClick);
        b.innerHTML = head('c-notes', 'edit', 'Notes <em class="dk-c"></em>') + '<form><textarea rows="2" maxlength="20000" required aria-label="New note" placeholder="Write a note… (Ctrl+Enter to save)"></textarea><button class="btn sm">Save</button></form><ul class="dk-l"></ul>'; b.addEventListener('click', noteClick);
        var f = b.querySelector('form'), t = f.querySelector('textarea'); f.addEventListener('submit', function (e) { e.preventDefault(); var x = f.querySelector('button'); x.disabled = true; saveNew(t.value).then(function (ok) { x.disabled = false; if (ok) t.value = ''; }, function () { x.disabled = false; }); });
        b.addEventListener('keydown', function (e) { if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.target.tagName !== 'TEXTAREA') return; e.preventDefault(); if (e.target === t) f.requestSubmit(); else e.target.parentNode.querySelector('[data-ns]').click(); });
        var inT = function (e) { return e.target.closest('textarea'); }; b.addEventListener('dragover', function (e) { if (inT(e)) return; e.preventDefault(); b.classList.add('over'); }); b.addEventListener('dragleave', function (e) { if (!b.contains(e.relatedTarget)) b.classList.remove('over'); });
        b.addEventListener('drop', function (e) { b.classList.remove('over'); if (inT(e)) return; e.preventDefault(); e.stopPropagation(); var v = dropped(e.dataTransfer); if (v) saveNew(v); else C.toast('Drop text or a link. Files can’t be saved here yet.'); });
        loadNotes();
      }
      var n = ++seq, ids = C.notes().map(function (x) { return x.id; }).slice(0, 60), db = C.db;
      return Promise.all([db.from('mlc_messages').select('id, sender, recipient, body, created_at').order('created_at', { ascending: false }).limit(200), ids.length ? db.from('lead_replies').select('lead_id, sender, body, created_at').in('lead_id', ids).order('created_at') : { data: [] }, db.from('member_calendar').select('id, day, title, src').gte('day', ymd(new Date())).order('day').limit(200)]).then(function (r) {
        if (n !== seq) return; D = { msgs: r[0].data || [], reps: {}, cal: r[2].data || [] }; (r[1].data || []).forEach(function (m) { (D.reps[m.lead_id] = D.reps[m.lead_id] || []).push(m); }); drawSum();
      });
    }
  };
})();
