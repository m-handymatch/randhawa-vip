// Outings (group plans): an evening out, dinner, golf, game night... A member starts a plan, invites people with a
// link, everyone votes on places and times, says if they're in, and chats live. Guests join with just a name.
// Used by the Plans button on mylocalcircle.us (app.js) and by the invite page /p/<token> (plan.html).
//   LCPlans.view(container, { db, token, onBack })     a plan
//   LCPlans.start(container, { db, city, suggest(), onCreated(token), onBack })   the "Start a plan" form
//   LCPlans.list(container, { db, onOpen(token), onStart() })   my plans
(function () {
  var TZ = (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles'; } catch (e) { return 'America/Los_Angeles'; } })();
  var KINDS = [
    { id: 'evening', emoji: '🌆', label: 'Evening out', title: 'Evening out' },
    { id: 'dinner', emoji: '🍽️', label: 'Dinner', title: 'Dinner' },
    { id: 'golf', emoji: '⛳', label: 'Golf', title: 'Golf foursome', spots: 4 },
    { id: 'game', emoji: '🎲', label: 'Game night', title: 'Game night' },
    { id: 'hike', emoji: '🥾', label: 'Hike', title: 'Morning hike' },
    { id: 'other', emoji: '✨', label: 'Something else', title: '' }
  ];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn) { var b = el('button', cls, text); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
  function when(iso, long) {
    if (!iso) return '';
    var d = new Date(iso);
    try {
      return d.toLocaleString([], long ? { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }
        : { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    } catch (e) { return d.toString(); }
  }
  function ago(iso) {
    var s = (Date.now() - Date.parse(iso)) / 1000;
    if (s < 60) return 'now';
    if (s < 3600) return Math.floor(s / 60) + 'm';
    if (s < 86400) return Math.floor(s / 3600) + 'h';
    return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
  // Guests get one random key in this browser; it identifies them in every plan they join.
  function guestKey() {
    var k = null;
    try { k = localStorage.getItem('lc-plan-guest'); } catch (e) { k = null; }
    if (!k || !/^[A-Za-z0-9_-]{20,64}$/.test(k)) {
      var a = new Uint8Array(24); (window.crypto || window.msCrypto).getRandomValues(a);
      k = btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      try { localStorage.setItem('lc-plan-guest', k); } catch (e) { /* storage off: key lasts for this visit */ }
    }
    return k;
  }
  function planUrl(token) { return 'https://mylocalcircle.us/p/' + token; }
  function calUrl(p) {
    if (!p.starts_at) return null;
    var s = new Date(p.starts_at), e = new Date(s.getTime() + 2 * 3600e3);
    var f = function (d) { return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); };
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(p.title) +
      '&dates=' + f(s) + '/' + f(e) + '&details=' + encodeURIComponent((p.note ? p.note + '\n\n' : '') + 'Outing on My Local Circle') +
      (p.place ? '&location=' + encodeURIComponent(p.place) : '');
  }
  function errText(e) { var m = (e && (e.message || e.error_description)) || ''; return m.replace(/^.*?:\s*/, '').replace(/\ba meetup/g, 'an outing').replace(/meetup/g, 'outing') || 'Something went wrong. Try again.'; }

  // ---------- A plan ----------
  function view(root, opts) {
    var db = opts.db, token = opts.token, gk = null, data = null, chan = null, timer = null, signedIn = false, alive = true, drafts = {};
    root.innerHTML = '';
    root.classList.add('lcp-view');
    var top = el('div', 'lcp-bar');
    if (opts.onBack) top.appendChild(btn('lcp-back', '← My outings', function () { stop(); opts.onBack(); }));
    root.appendChild(top);
    var body = el('div', 'lcp-body'); root.appendChild(body);
    body.appendChild(el('p', 'lcp-wait', 'Opening the outing…'));

    function rpc(name, args) {
      return db.rpc(name, args).then(function (r) { if (r.error) throw r.error; return r.data; });
    }
    function ping() { if (chan) chan.send({ type: 'broadcast', event: 'changed', payload: {} }); }
    function act(name, args, keepInput) {
      return rpc(name, Object.assign({ p_token: token, p_guest_key: gk }, args)).then(function () { ping(); return load(keepInput); });
    }
    function load() {
      return rpc('plan_get', { p_token: token, p_guest_key: gk }).then(function (d) {
        if (!alive) return;
        if (!d) { body.innerHTML = ''; body.appendChild(el('p', 'lcp-wait', 'This outing link isn’t valid anymore.')); return; }
        data = d; draw(); if (opts.onData) opts.onData(d);
      }).catch(function (e) { body.innerHTML = ''; body.appendChild(el('p', 'lcp-wait', errText(e))); });
    }
    function stop() { alive = false; clearInterval(timer); if (chan) { db.removeChannel(chan); chan = null; } }
    root._stop = stop;

    db.auth.getSession().then(function (s) {
      signedIn = !!(s.data && s.data.session);
      gk = signedIn ? null : guestKey();
      load();
      try {
        chan = db.channel('plan-' + token, { config: { broadcast: { self: false } } })
          .on('broadcast', { event: 'changed' }, function () { load(); }).subscribe();
      } catch (e) { chan = null; }
      // A slow check as well, in case the live connection drops.
      timer = setInterval(function () { if (!document.hidden) load(); }, 20000);
    });

    function draw() {
      var p = data.plan, people = data.people || [], me = data.me, owner = data.is_owner;
      var going = people.filter(function (x) { return x.rsvp === 'in'; });
      var chatWas = body.querySelector('.lcp-msgs'), atBottom = !chatWas || chatWas.scrollHeight - chatWas.scrollTop - chatWas.clientHeight < 40;
      var typed = body.querySelector('.lcp-say input'); if (typed) drafts.say = typed.value;
      body.innerHTML = '';

      // Plan card
      var card = el('section', 'lcp-card lcp-' + p.kind + (p.status === 'confirmed' ? ' is-set' : '') + (p.status === 'cancelled' ? ' is-off' : ''));
      var head = el('div', 'lcp-card-head');
      head.appendChild(el('span', 'lcp-emoji', p.emoji || '✨'));
      var ht = el('div', 'lcp-card-title');
      ht.appendChild(el('h3', null, p.title));
      ht.appendChild(el('p', 'lcp-by', 'Organized by ' + (p.organizer || 'a neighbor')));
      head.appendChild(ht);
      head.appendChild(el('span', 'lcp-status', p.status === 'confirmed' ? 'It’s on ✓' : p.status === 'cancelled' ? 'Cancelled' : 'Deciding'));
      card.appendChild(head);
      if (p.note) card.appendChild(el('p', 'lcp-note', p.note));
      var facts = el('div', 'lcp-facts');
      var places = data.options.filter(function (o) { return o.kind === 'place'; }), times = data.options.filter(function (o) { return o.kind === 'time'; });
      var lead = function (list) { return list.slice().sort(function (a, b) { return b.votes - a.votes; })[0]; };
      var wPlace = p.place || (lead(places) && lead(places).votes ? lead(places).label + ' (leading)' : places.length && p.status === 'open' ? 'Vote below' : 'To be decided');
      var wTime = p.starts_at ? when(p.starts_at, true) : (lead(times) && lead(times).votes ? when(lead(times).starts_at) + ' (leading)' : times.length && p.status === 'open' ? 'Vote below' : 'To be decided');
      [['📍', 'Where', wPlace, p.place_url], ['🕒', 'When', wTime], ['🙋', 'Going', going.length + (p.spots ? ' of ' + p.spots : '') + (p.spots && going.length >= p.spots ? ' · full' : '')]].forEach(function (f) {
        var d = el('div', 'lcp-fact');
        d.appendChild(el('span', 'lcp-fact-ico', f[0]));
        var t = el('span', 'lcp-fact-txt'); t.appendChild(el('small', null, f[1]));
        if (f[3]) { var a = el('a', null, f[2]); a.href = f[3]; a.target = '_blank'; a.rel = 'noopener'; t.appendChild(a); } else t.appendChild(el('strong', null, f[2]));
        d.appendChild(t); facts.appendChild(d);
      });
      card.appendChild(facts);
      if (p.spots) {
        var bar = el('div', 'lcp-spots'); var fill = el('span'); fill.style.width = Math.min(100, Math.round(going.length / p.spots * 100)) + '%'; bar.appendChild(fill); card.appendChild(bar);
      }
      var acts = el('div', 'lcp-acts');
      acts.appendChild(btn('lcp-btn lcp-invite', '➕ Invite', function () {
        var d = { title: p.title, heading: 'Invite to ' + p.title, text: (p.organizer ? p.organizer + ' invited you: ' : 'Join us: ') + p.title + (p.starts_at ? ', ' + when(p.starts_at) : '') + '. Vote and chat here:', url: planUrl(token) };
        if (window.LCShare) LCShare.open(d, this);
        else if (navigator.share) navigator.share({ title: d.title, text: d.text, url: d.url }).catch(function () {});
        else { navigator.clipboard && navigator.clipboard.writeText(d.url); this.textContent = 'Link copied ✓'; }
      }));
      var cal = calUrl(p);
      if (cal && p.status === 'confirmed') { var ca = el('a', 'lcp-btn lcp-ghost', '📅 Add to calendar'); ca.href = cal; ca.target = '_blank'; ca.rel = 'noopener'; acts.appendChild(ca); }
      card.appendChild(acts);
      body.appendChild(card);

      // Not in the plan yet: join (guests give a name).
      if (!me) {
        var join = el('section', 'lcp-join');
        join.appendChild(el('h4', null, 'You’re invited!'));
        var f = el('form', 'lcp-join-form');
        var name = el('input'); name.type = 'text'; name.maxLength = 40; name.placeholder = 'Your first name'; name.required = !signedIn; name.autocomplete = 'given-name';
        if (!signedIn) f.appendChild(name);
        var go = el('button', 'lcp-btn', signedIn ? 'Join this outing' : 'Join'); go.type = 'submit'; f.appendChild(go);
        var hint = el('p', 'lcp-hint', signedIn ? '' : 'Just your first name: no account needed.');
        f.addEventListener('submit', function (e) {
          e.preventDefault(); go.disabled = true;
          rpc('plan_join', { p_token: token, p_name: name.value.trim(), p_guest_key: gk })
            .then(function () { return rpc('plan_rsvp', { p_token: token, p_guest_key: gk, p_rsvp: 'in' }); })
            .then(function () { ping(); return load(); })
            .catch(function (er) { go.disabled = false; hint.textContent = errText(er); });
        });
        join.append(f, hint);
        body.appendChild(join);
      } else if (p.status !== 'cancelled') {
        // Are you in?
        var mine = people.filter(function (x) { return x.id === me; })[0] || {};
        var rs = el('div', 'lcp-rsvp');
        rs.appendChild(el('span', 'lcp-label', 'Are you in?'));
        [['in', '👍 I’m in'], ['maybe', '🤔 Maybe'], ['out', '🙅 Can’t']].forEach(function (o) {
          var b = btn('lcp-chip' + (mine.rsvp === o[0] ? ' is-on' : ''), o[1], function () { act('plan_rsvp', { p_rsvp: mine.rsvp === o[0] ? null : o[0] }); });
          rs.appendChild(b);
        });
        body.appendChild(rs);
      }

      // Votes
      if (me && (places.length || times.length || p.status === 'open')) {
        var polls = el('div', 'lcp-polls');
        [['place', '📍 Where?', places], ['time', '🕒 When?', times]].forEach(function (g) {
          var box = el('section', 'lcp-poll');
          box.appendChild(el('h4', null, g[1]));
          var max = Math.max.apply(null, g[2].map(function (o) { return o.votes; }).concat([1]));
          g[2].forEach(function (o) {
            var row = btn('lcp-opt' + (o.mine ? ' is-on' : ''), null, function () { act('plan_vote', { p_option: o.id, p_on: !o.mine }); });
            if (p.status !== 'open') row.disabled = true;
            var fill = el('span', 'lcp-opt-fill'); fill.style.width = Math.round(o.votes / max * 100) + '%';
            row.appendChild(fill);
            row.appendChild(el('span', 'lcp-opt-check', o.mine ? '✓' : ''));
            row.appendChild(el('span', 'lcp-opt-label', g[0] === 'time' ? when(o.starts_at) : o.label));
            row.appendChild(el('span', 'lcp-opt-votes', o.votes ? String(o.votes) : ''));
            box.appendChild(row);
          });
          if (p.status === 'open') {
            var add = el('form', 'lcp-add');
            var inp = el('input'); inp.type = g[0] === 'time' ? 'datetime-local' : 'text'; inp.maxLength = 120;
            inp.placeholder = g[0] === 'time' ? '' : 'Suggest a place'; inp.setAttribute('aria-label', g[0] === 'time' ? 'Suggest a time' : 'Suggest a place');
            var ab = el('button', 'lcp-add-btn', '+ Add'); ab.type = 'submit';
            add.append(inp, ab);
            add.addEventListener('submit', function (e) {
              e.preventDefault(); if (!inp.value.trim()) return;
              act('plan_add_option', { p_kind: g[0], p_label: g[0] === 'time' ? '' : inp.value.trim(), p_url: '', p_at: g[0] === 'time' ? inp.value : '', p_tz: TZ })
                .catch(function (er) { alert(errText(er)); });
            });
            box.appendChild(add);
          }
          polls.appendChild(box);
        });
        body.appendChild(polls);
      }

      // Organizer tools
      if (owner) {
        var tools = el('div', 'lcp-tools');
        if (p.status === 'open') tools.appendChild(btn('lcp-btn lcp-go', '✓ Lock it in', function () {
          // The choice with the most votes; with no votes yet, the first one suggested.
          var lp = lead(places), lt = lead(times);
          act('plan_manage', { p_action: 'confirm', p_place: lp ? lp.id : null, p_time: lt ? lt.id : null });
        }));
        else if (p.status === 'confirmed') tools.appendChild(btn('lcp-btn lcp-ghost', '↺ Reopen voting', function () { act('plan_manage', { p_action: 'reopen' }); }));
        tools.appendChild(btn('lcp-link', p.paused ? 'Resume chat' : 'Pause chat', function () { act('plan_manage', { p_action: 'pause' }); }));
        if (p.status !== 'cancelled') tools.appendChild(btn('lcp-link lcp-danger', 'Cancel outing', function () {
          if (confirm('Cancel this outing for everyone?')) act('plan_manage', { p_action: 'cancel' });
        }));
        if (p.status === 'open') tools.appendChild(el('span', 'lcp-hint', 'Lock it in uses the places and times with the most votes.'));
        body.appendChild(tools);
      }

      // Who's coming
      var who = el('section', 'lcp-people');
      who.appendChild(el('h4', null, 'Who’s coming'));
      var chips = el('div', 'lcp-faces');
      var order = { in: 0, maybe: 1, out: 3 };
      var shown = people.slice().sort(function (a, b) { return (a.owner ? -1 : 0) - (b.owner ? -1 : 0) || (order[a.rsvp] == null ? 2 : order[a.rsvp]) - (order[b.rsvp] == null ? 2 : order[b.rsvp]); });
      var LIMIT = 24, hiddenCount = drafts.allPeople ? 0 : Math.max(0, shown.length - LIMIT);
      if (hiddenCount) shown = shown.slice(0, LIMIT);
      who.querySelector('h4').textContent = 'Who’s coming (' + going.length + ' in' + (people.length > going.length ? ' · ' + people.length + ' joined' : '') + ')';
      shown.forEach(function (x) {
        var c = el('span', 'lcp-face lcp-' + (x.rsvp || 'none'));
        c.appendChild(el('span', 'lcp-avatar', (x.name || '?').charAt(0).toUpperCase()));
        c.appendChild(el('span', null, x.name + (x.owner ? ' (organizer)' : '')));
        c.appendChild(el('small', null, x.rsvp === 'in' ? 'in' : x.rsvp === 'maybe' ? 'maybe' : x.rsvp === 'out' ? 'can’t' : '–'));
        if (owner && !x.owner) {
          var rm = btn('lcp-x', '×', function () { if (confirm('Remove ' + x.name + ' from this outing?')) act('plan_manage', { p_action: 'remove_person', p_target: x.id }); });
          rm.title = 'Remove'; c.appendChild(rm);
        }
        chips.appendChild(c);
      });
      if (hiddenCount) chips.appendChild(btn('lcp-face lcp-more-people', '+' + hiddenCount + ' more', function () { drafts.allPeople = true; draw(); }));
      who.appendChild(chips);
      body.appendChild(who);

      // Chat
      if (me) {
        var chat = el('section', 'lcp-chat');
        chat.appendChild(el('h4', null, '💬 Chat'));
        var list = el('div', 'lcp-msgs');
        if (!data.messages.length) list.appendChild(el('p', 'lcp-empty', 'No messages yet. Say hi!'));
        data.messages.forEach(function (m) {
          var row = el('div', 'lcp-msg' + (m.mine ? ' is-mine' : ''));
          var bub = el('div', 'lcp-bubble');
          if (!m.mine) bub.appendChild(el('span', 'lcp-who', m.who));
          bub.appendChild(el('span', 'lcp-text', m.body));
          var meta = el('span', 'lcp-meta', ago(m.at));
          if (!m.mine) {
            var rep = btn('lcp-tiny', owner ? 'Hide' : 'Report', function () {
              if (owner) act('plan_manage', { p_action: 'hide_message', p_message: m.n });
              else if (confirm('Report this message to the organizer?')) act('plan_report', { p_message: m.n }).then(function () { rep.textContent = 'Reported'; });
            });
            meta.appendChild(rep);
          }
          bub.appendChild(meta);
          row.appendChild(bub);
          list.appendChild(row);
        });
        chat.appendChild(list);
        var say = el('form', 'lcp-say');
        var inp = el('input'); inp.type = 'text'; inp.maxLength = 1000; inp.placeholder = p.paused ? 'The organizer paused the chat' : 'Write a message…';
        inp.disabled = !!p.paused; inp.value = drafts.say || ''; inp.setAttribute('aria-label', 'Message');
        var send = el('button', 'lcp-send', 'Send'); send.type = 'submit'; send.disabled = !!p.paused;
        say.append(inp, send);
        say.addEventListener('submit', function (e) {
          e.preventDefault(); var t = inp.value.trim(); if (!t) return;
          send.disabled = true; drafts.say = ''; inp.value = '';
          act('plan_say', { p_body: t }).then(function () { var i = body.querySelector('.lcp-say input'); if (i) i.focus(); })
            .catch(function (er) { drafts.say = t; alert(errText(er)); load(); });
        });
        chat.appendChild(say);
        chat.appendChild(el('p', 'lcp-rules', 'Be kind. Messages are seen by everyone in this outing.'));
        body.appendChild(chat);
        if (atBottom) list.scrollTop = list.scrollHeight;
        if (typed && document.activeElement === document.body) inp.focus();
      }
    }
  }

  // ---------- Start a plan ----------
  function start(root, opts) {
    root.innerHTML = '';
    root.classList.remove('lcp-view');
    var top = el('div', 'lcp-bar');
    if (opts.onBack) top.appendChild(btn('lcp-back', '← My outings', opts.onBack));
    root.appendChild(top);
    var f = el('form', 'lcp-form');
    f.appendChild(el('h3', 'lcp-form-title', 'Start an outing'));
    f.appendChild(el('p', 'lcp-hint', 'Pick a few places and times, invite people, and let everyone vote and chat.'));
    var kind = KINDS[0];
    var kinds = el('div', 'lcp-kinds');
    var title = el('input'); title.type = 'text'; title.maxLength = 80; title.required = true; title.value = kind.title;
    var spots = el('input'); spots.type = 'number'; spots.min = 2; spots.placeholder = 'No limit';
    KINDS.forEach(function (k, i) {
      var b = btn('lcp-kind' + (i === 0 ? ' is-on' : ''), null, function () {
        kind = k;
        [].forEach.call(kinds.children, function (c) { c.classList.toggle('is-on', c === b); });
        if (!title.value || KINDS.some(function (x) { return x.title === title.value; })) title.value = k.title;
        spots.value = k.spots || '';
        title.focus();
      });
      b.appendChild(el('span', 'lcp-kind-emoji', k.emoji)); b.appendChild(el('span', null, k.label));
      kinds.appendChild(b);
    });
    f.appendChild(kinds);
    function field(label, input, extra) { var l = el('label', 'lcp-field'); l.appendChild(el('span', null, label)); l.appendChild(input); if (extra) l.appendChild(extra); return l; }
    f.appendChild(field('Name of the outing', title));
    var note = el('input'); note.type = 'text'; note.maxLength = 400; note.placeholder = 'Optional: dinner then drinks, bring clubs…';
    f.appendChild(field('Details', note));

    var placeBox = el('div', 'lcp-multi'), timeBox = el('div', 'lcp-multi');
    function addPlace(v, url) {
      if (placeBox.querySelectorAll('input').length >= 3) return;
      var i = el('input'); i.type = 'text'; i.maxLength = 120; i.placeholder = 'A restaurant, course, park…'; i.value = v || ''; if (url) i.dataset.url = url;
      i.addEventListener('input', function () { delete i.dataset.url; });
      placeBox.insertBefore(i, placeBox.querySelector('.lcp-more'));
    }
    function addTime() {
      if (timeBox.querySelectorAll('input').length >= 3) return;
      var i = el('input'); i.type = 'datetime-local';
      timeBox.insertBefore(i, timeBox.querySelector('.lcp-more'));
    }
    placeBox.appendChild(btn('lcp-more', '+ Another place', function () { addPlace(); }));
    timeBox.appendChild(btn('lcp-more', '+ Another time', function () { addTime(); }));
    addPlace(); addTime();
    var sug = el('div', 'lcp-sug');
    if (opts.suggest) {
      sug.appendChild(btn('lcp-link', '✨ Suggest places near ' + (opts.city || 'me'), function () {
        var s = this; s.disabled = true; s.textContent = 'Finding places…';
        opts.suggest(kind.id).then(function (list) {
          s.remove();
          (list || []).slice(0, 6).forEach(function (pl) {
            sug.appendChild(btn('lcp-sug-chip', (pl.rating ? '★ ' + Number(pl.rating).toFixed(1) + ' · ' : '') + pl.name, function () {
              var empty = [].filter.call(placeBox.querySelectorAll('input'), function (x) { return !x.value; })[0];
              if (empty) { empty.value = pl.name; if (pl.url) empty.dataset.url = pl.url; } else addPlace(pl.name, pl.url);
              this.disabled = true;
            }));
          });
          if (!list || !list.length) sug.appendChild(el('span', 'lcp-hint', 'No suggestions right now.'));
        }, function () { s.textContent = 'Suggestions aren’t available right now'; });
      }));
    }
    f.appendChild(field('Where? (up to 3 to vote on)', placeBox, sug));
    f.appendChild(field('When? (up to 3 to vote on)', timeBox));
    f.appendChild(field('Headcount limit (optional: leave empty for no limit)', spots));
    var msg = el('p', 'lcp-hint lcp-err');
    var go = el('button', 'lcp-btn lcp-create', 'Create outing & invite'); go.type = 'submit';
    f.append(go, msg);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); go.disabled = true; msg.textContent = '';
      var places = [].map.call(placeBox.querySelectorAll('input'), function (i) { return { label: i.value.trim(), url: i.dataset.url || '' }; }).filter(function (x) { return x.label; });
      var times = [].map.call(timeBox.querySelectorAll('input'), function (i) { return { at: i.value }; }).filter(function (x) { return x.at; });
      opts.db.rpc('plan_create', { p_title: title.value.trim(), p_kind: kind.id, p_emoji: kind.emoji, p_note: note.value.trim(),
        p_spots: spots.value ? Math.max(2, Math.round(+spots.value)) : null, p_places: places, p_times: times, p_tz: TZ })
        .then(function (r) { if (r.error) throw r.error; opts.onCreated(r.data); })
        .catch(function (er) { go.disabled = false; msg.textContent = errText(er); });
    });
    root.appendChild(f);
    title.focus();
  }

  // ---------- My plans ----------
  function list(root, opts) {
    root.innerHTML = '';
    root.classList.remove('lcp-view');
    var head = el('div', 'lcp-list-head');
    head.appendChild(btn('lcp-btn lcp-start', '➕ Start an outing', opts.onStart));
    root.appendChild(head);
    var box = el('div', 'lcp-list'); box.appendChild(el('p', 'lcp-wait', 'Loading your outings…'));
    root.appendChild(box);
    opts.db.rpc('my_plans').then(function (r) {
      box.innerHTML = '';
      var plans = (r && r.data) || [];
      if (!plans.length) {
        var e = el('div', 'lcp-empty-state');
        e.appendChild(el('p', 'lcp-big-emoji', '🌆⛳🎲'));
        e.appendChild(el('h4', null, 'Meet up with friends and neighbors'));
        e.appendChild(el('p', null, 'An evening out, dinner, golf or game night: start an outing, invite people with a link, vote on where and when, and chat in one place.'));
        box.appendChild(e);
        return;
      }
      plans.forEach(function (p) {
        var b = btn('lcp-item' + (p.status === 'cancelled' ? ' is-off' : ''), null, function () { opts.onOpen(p.token); });
        b.appendChild(el('span', 'lcp-item-emoji', p.emoji || '✨'));
        var t = el('span', 'lcp-item-txt');
        t.appendChild(el('strong', null, p.title));
        t.appendChild(el('small', null, [p.status === 'confirmed' ? 'It’s on ✓' : p.status === 'cancelled' ? 'Cancelled' : 'Deciding',
          p.starts_at ? when(p.starts_at) : '', p.going + ' going', p.mine ? 'You organized' : ''].filter(Boolean).join(' · ')));
        b.appendChild(t);
        b.appendChild(el('span', 'lcp-item-arrow', '→'));
        box.appendChild(b);
      });
    });
  }

  window.LCPlans = { view: view, start: start, list: list, guestKey: guestKey, url: planUrl };
})();
