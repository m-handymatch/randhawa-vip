// Shared notes between friends (Dec 31), between Messages and the private calendar. A note is seen only by its owner and the friends
// the owner picks; the database checks that on every read and save (shared_notes, note_share, note_save).
(function () {
  'use strict';
  var C, el, L = [], pane = 'list', cur = null, pick = {}, canEdit = true, seq = 0, ready = false;
  var HUE = [['#4F7BF7', '#2B4FCB'], ['#A560E8', '#6C36C4'], ['#F2709C', '#C93B72'], ['#FF9A5A', '#DD5F22'], ['#2CC295', '#0B8560'], ['#35B8E0', '#1479B5'], ['#F5B93A', '#C98309']];
  function pals() { return C.friends().filter(function (f) { return f.status === 'accepted'; }); }
  function name(id) { if (id === C.me().id) return 'You'; var f = C.friends().filter(function (x) { return x.other === id; })[0]; return f ? f.title || f.slug || 'A friend' : 'A friend'; }
  function face(id) { var n = name(id), k = 0, w = n.trim().split(/\s+/), i; for (i = 0; i < id.length; i++) k = (k * 31 + id.charCodeAt(i)) >>> 0; k = HUE[k % HUE.length]; return '<i class="sn-f" style="--a:' + k[0] + ';--b:' + k[1] + '" title="' + C.esc(n) + '">' + C.esc(((w[0] || '?')[0] + (w[1] ? w[1][0] : '')).toUpperCase()) + '</i>'; }
  function ago(ts) { var s = (Date.now() - new Date(ts)) / 1000; return s < 90 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' hr ago' : new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function link(t) { return String(t || '').split(/(https?:\/\/[^\s<>"']+)/g).map(function (p, i) { return i % 2 ? '<a href="' + C.esc(p.replace(/[).,;:!?]+$/, '')) + '" target="_blank" rel="noopener noreferrer nofollow">' + C.esc(p) + '</a>' : C.esc(p); }).join(''); }
  function names(a) { a = a.map(function (x) { return name(x).split(/\s+/)[0]; }); return a.length > 3 ? a.slice(0, 2).join(', ') + ' and ' + (a.length - 2) + ' more' : a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function head(t, back) { return '<div class="cardhead">' + (back ? '<button type="button" class="ix-b" data-sb aria-label="Back">' + C.ic('left') + '</button><h2>' + t + '</h2>' : '<h2><span class="ci c-snote">' + C.ic('people') + '</span>' + t + '</h2>' + (pals().length ? '<button type="button" class="btn sm" data-sn>' + C.ic('plus') + 'New</button>' : '')) + '</div>'; }
  function list() {
    var nw = L.filter(function (x) { return x.is_new; }).length;
    el.innerHTML = head('Shared notes' + (nw ? ' <em class="sn-n">' + nw + '</em>' : '')) + '<ul class="sn-l">' + (L.map(function (x) {
      var P = x.people.map(function (p) { return p.id; }), by = x.edited_by && x.edited_by !== x.owner || (x.edited_by && !x.mine) ? ' · ' + (x.edited_by === C.me().id ? 'you' : name(x.edited_by).split(/\s+/)[0]) + ' edited' : '';
      return '<li data-s="' + x.id + '" class="' + (x.is_new ? 'nw' : '') + '"><div class="sn-w">' + (x.mine ? P.slice(0, 3).map(face).join('') : face(x.owner)) + '<b>' + C.esc(x.mine ? (P.length ? 'With ' + names(P) : 'Not shared with anyone now') : 'From ' + name(x.owner)) + '</b>' + (x.is_new ? '<em>New</em>' : '') + '</div><p>' + link(x.body) + '</p><div class="sn-a"><span>' + C.esc(ago(x.updated_at) + by) + '</span>' + (x.can_edit ? '<button type="button" data-se>' + (x.mine ? 'Edit or share' : 'Edit') + '</button>' : '<span class="ro">View only</span>') + '<button type="button" data-sx>' + (x.mine ? 'Stop sharing' : 'Remove') + '</button></div></li>';
    }).join('') || '<li class="sn-0">' + C.ic('people') + '<b>' + (pals().length ? 'Share a note with friends' : 'Add a friend first') + '</b><p>' + (pals().length ? 'A grocery list, a plan for the weekend, who brings what. Friends you pick can read it, and add to it if you let them.' : 'Notes can be shared with people in your circle.') + '</p>' + (pals().length ? '<button type="button" class="btn sm" data-sn>Write a shared note</button>' : '<a class="btn sm" href="#friends">Add a friend</a>') + '</li>') + '</ul>';
    if (nw && el.offsetParent && !document.hidden) L.forEach(function (x) { if (x.is_new && !x.told) { x.told = 1; C.db.rpc('note_seen', { p_note: x.id }).then(function () {}, function () {}); } });
  }
  function editor() {
    var own = !cur || cur.mine, F = pals();
    el.innerHTML = head(cur && cur.id ? (own ? 'Edit or share' : 'Note from ' + C.esc(name(cur.owner).split(/\s+/)[0])) : 'New shared note', true) + '<form class="sn-e"><textarea maxlength="20000" required aria-label="Note" placeholder="Write something to share…"></textarea>' +
      (own ? '<h3>Share with</h3><div class="sn-p">' + F.map(function (f) { return '<button type="button" data-sp="' + C.esc(f.other) + '" aria-pressed="' + !!pick[f.other] + '">' + face(f.other) + C.esc(name(f.other)) + '</button>'; }).join('') + '</div><label class="sn-c"><input type="checkbox" name="ed"' + (canEdit ? ' checked' : '') + '> They can edit it too</label>' : '') +
      '<div class="sn-s"><button class="btn" type="submit">' + (own ? 'Save and share' : 'Save') + '</button><button type="button" class="btn ghost" data-sb>Cancel</button></div></form>';
    var t = el.querySelector('textarea'); t.value = cur ? cur.body || '' : ''; t.focus({ preventScroll: true });
  }
  function start(x) { cur = x; pick = {}; canEdit = !x || !x.people || !x.people.length || x.people.some(function (p) { return p.edit; }); (x && x.people || []).forEach(function (p) { pick[p.id] = 1; }); if (!x && pals().length === 1) pick[pals()[0].other] = 1; pane = 'edit'; editor(); }
  function bad(m) { C.toast(m || 'That didn’t save. Please try again.'); }
  function done(m) { C.toast(m); pane = 'list'; cur = null; return load(); }
  function save(f) {
    var v = f.querySelector('textarea').value.trim(), own = !cur || cur.mine, P = Object.keys(pick).filter(function (k) { return pick[k]; }), b = f.querySelector('[type=submit]'), db = C.db; if (!v) return;
    if (own && !P.length) { bad(pals().length ? 'Pick at least one friend to share it with.' : 'Add a friend first.'); return; } b.disabled = true;
    var body = cur && cur.id ? (v === cur.body ? Promise.resolve(cur.id) : db.rpc('note_save', { p_note: cur.id, p_body: v, p_seen: cur.updated_at }).then(function (r) { if (r.error) throw 0; if (r.data === 'changed') { bad('Someone changed this note while you were writing. Copy your text, then open the note again.'); throw 1; } if (r.data !== 'ok') { bad('You can’t edit this note anymore.'); throw 1; } return cur.id; })) : db.from('member_notes').insert({ body: v }).select('id').single().then(function (r) { if (r.error) throw 0; cur = { id: r.data.id, mine: true, body: v, updated_at: null, people: [] }; return r.data.id; });
    body.then(function (id) { if (!own) return done('Saved'); if (cur) cur.body = v; return db.rpc('note_share', { p_note: id, p_friends: P, p_edit: f.ed.checked }).then(function (r) { if (r.error || r.data !== 'ok') throw 0; C.changed(); return done('Shared with ' + names(P)); }); }).catch(function (e) { b.disabled = false; if (e !== 1) bad(); });
  }
  function click(e) {
    var p = e.target.closest('[data-sp]'); if (p) { pick[p.dataset.sp] = !pick[p.dataset.sp]; p.setAttribute('aria-pressed', String(!!pick[p.dataset.sp])); return; }
    if (e.target.closest('[data-sn]')) return start(null); if (e.target.closest('[data-sb]')) { pane = 'list'; cur = null; return list(); }
    var li = e.target.closest('[data-s]'), x = li && L.filter(function (y) { return y.id === li.dataset.s; })[0]; if (!x) return; if (e.target.closest('[data-se]')) return start(x);
    var d = e.target.closest('[data-sx]'); if (!d) return; if (!d.dataset.armed) { d.dataset.armed = 1; d.className = 'r'; d.textContent = x.mine ? 'Stop sharing?' : 'Remove it?'; return; }
    C.db.rpc(x.mine ? 'note_share' : 'note_leave', x.mine ? { p_note: x.id, p_friends: [] } : { p_note: x.id }).then(function (r) { if (r.error || (x.mine && r.data !== 'ok')) return bad('That didn’t work. Please try again.'); C.toast(x.mine ? 'Not shared anymore. It’s still in your own notes.' : 'Removed from your list'); C.changed(); load(); });
  }
  function load() { var n = ++seq; return C.db.rpc('shared_notes').then(function (r) { if (n !== seq) return; if (r.error) { if (!ready) { L = []; list(); } return; } ready = true; var told = {}; L.forEach(function (x) { if (x.told) told[x.id] = x.updated_at; }); L = Array.isArray(r.data) ? r.data : []; L.forEach(function (x) { if (told[x.id] === x.updated_at) { x.told = 1; } x.people = x.people || []; }); if (pane === 'list' && !el.querySelector('[data-armed]')) { var u = el.querySelector('.sn-l'), t = u && u.scrollTop; list(); if (t) el.querySelector('.sn-l').scrollTop = t; } }); }
  window.MLCShare = {
    // ctx: db, esc, ic, toast, me(), friends(), changed() after a note of mine changes
    show: function (host, ctx) { C = ctx; if (el !== host) { el = host; el.addEventListener('click', click); el.addEventListener('submit', function (e) { e.preventDefault(); save(e.target); }); el.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.tagName === 'TEXTAREA') { e.preventDefault(); e.target.form.requestSubmit(); } }); el.innerHTML = head('Shared notes') + '<p class="empty">Loading…</p>'; } return load(); },
    // from my own Notes: open one of them here, ready to pick friends
    open: function (n) { var x = L.filter(function (y) { return y.id === n.id; })[0]; start(x || { id: n.id, mine: true, body: n.body, updated_at: n.updated_at, people: [] }); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  };
})();
