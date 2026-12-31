// My calendar (Dec 31): month, week, day and list views, and things to add from messages, booking requests and emails.
// Two calendars, one look (Dec 31): private (only the owner can read it) and public (pub = true; shown on the member's page while Public calendar is shared).
// Rows live in member_calendar, which only their owner can read; a visitor gets the public ones through member_public_calendar(). Emails are read in this browser and never uploaded; only the event is saved.
(function () {
  'use strict';
  var C, host, dlg, all = [], ev = [], P = false, replies = {}, chats = [], view = 'month', cur = new Date(), mini = new Date(), hide = {}, drag = null, seq = 0, moved = false;
  var VIEWS = [['month', 'Month'], ['week', 'Week'], ['day', 'Day'], ['list', 'List']], PX = 48;   // PX: height of an hour
  var KIND = { me: ['My events', 'cal'], appt: ['Appointments', 'people'], msg: ['From messages', 'chat'], email: ['From email', 'mail'] };
  var TYPES = [['Quick chat', 15], ['Meet up', 30], ['Appointment', 60], ['All day', 0]];
  var MON = 'january february march april may june july august september october november december'.split(' '), WD = 'sunday monday tuesday wednesday thursday friday saturday'.split(' ');

  // ---------- dates ----------
  function p2(n) { return ('0' + n).slice(-2); }
  function ymd(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function pd(s) { var p = String(s).split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function add(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return x; }
  function sun(d) { return add(d, -d.getDay()); }
  function hm(m) { m = Math.max(0, Math.min(1439, m)); return p2(Math.floor(m / 60)) + ':' + p2(m % 60); }
  function say(m) { var h = Math.floor(m / 60) % 24, n = m % 60; return (h % 12 || 12) + (n ? ':' + p2(n) : '') + (h < 12 ? ' AM' : ' PM'); }
  function mins(t) {   // '18:30', and older free text such as '6pm'
    var m = /^\s*(\d{1,2})(?::(\d\d))?(?::\d\d)?\s*([ap])?\.?m?/i.exec(String(t || '')); if (!m) return null; var h = +m[1]; if (h > 23) return null;
    if (m[3]) h = h % 12 + (/p/i.test(m[3]) ? 12 : 0); return h * 60 + (+m[2] || 0);
  }
  function fmt(d, o) { return d.toLocaleDateString('en-US', o); }
  function long(s) { return fmt(pd(s), { weekday: 'long', month: 'long', day: 'numeric' }); }
  function rel(s) { var n = Math.round((pd(s) - pd(ymd(new Date()))) / 864e5); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : ''; }
  function span(x) { var a = mins(x.at_time); return a == null ? 'All day' : say(a) + ' – ' + say(a + (x.mins || 60)); }

  // Finds a date (and a time) in ordinary writing: "tomorrow at 3", "Saturday 10-11am", "Jan 7 at 3:00 PM (30 min)", "1/7/27".
  function when(text, base) {
    var t = ' ' + String(text || '').replace(/[\u2013\u2014]/g, '-').replace(/\s+/g, ' ') + ' ', b = new Date(base || Date.now()), d = null, m, y, k;
    b = new Date(b.getFullYear(), b.getMonth(), b.getDate());
    var fix = function (mo, da, yr) {
      if (mo < 0 || mo > 11 || da < 1 || da > 31) return null; var q;
      if (yr) { yr = +yr; q = new Date(yr < 100 ? 2000 + yr : yr, mo, da); } else { q = new Date(b.getFullYear(), mo, da); if (b - q > 60 * 864e5) q = new Date(b.getFullYear() + 1, mo, da); }
      return q.getMonth() === mo ? q : null;
    };
    if ((m = /\b(20\d\d)-(\d\d)-(\d\d)\b/.exec(t))) d = fix(+m[2] - 1, +m[3], m[1]);
    if (!d && (m = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?\b(?:,? (20\d\d))?/i.exec(t))) { k = m[1].slice(0, 3).toLowerCase(); d = fix(MON.findIndex(function (x) { return x.indexOf(k) === 0; }), +m[2], m[3]); }
    if (!d && (m = /\b(\d{1,2})(?:st|nd|rd|th)? (january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\b\.?(?:,? (20\d\d))?/i.exec(t))) { k = m[2].slice(0, 3).toLowerCase(); d = fix(MON.findIndex(function (x) { return x.indexOf(k) === 0; }), +m[1], m[3]); }
    if (!d && (m = /(?:^|[\s(])(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d\d))?(?=[\s,.;)!?])/.exec(t)) && !/\d\/\d+ (cup|mile|inch|of|off|price)/i.test(t)) d = fix(+m[1] - 1, +m[2], m[3]);
    if (!d && /\b(tomorrow|tmrw)\b/i.test(t)) d = add(b, 1);
    if (!d && /\b(today|tonight|this (morning|afternoon|evening))\b/i.test(t)) d = b;
    if (!d && (m = /(?<!\blast )\b(next )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i.exec(t))) { y = WD.indexOf(m[2].toLowerCase()); k = (y - b.getDay() + 7) % 7; if (m[1] && k < 7 - b.getDay()) k += 7; d = add(b, k); }
    if (!d) return null;
    var at = null, len = null, r = /\b(\d{1,2})(?::(\d\d))? ?(a\.?m\.?|p\.?m\.?)? ?(?:-|to|until) ?(\d{1,2})(?::(\d\d))? ?(a\.?m\.?|p\.?m\.?)/i.exec(t), one = /\b(\d{1,2})(?::(\d\d))? ?(a\.?m\.?|p\.?m\.?)(?![a-z])/i.exec(t);
    var H = function (h, n, ap) { h = +h; if (h > 12 || !h) return null; return (h % 12 + (/p/i.test(ap) ? 12 : 0)) * 60 + (+n || 0); };
    if (r && +r[1] <= 12) { var e = H(r[4], r[5], r[6]); at = H(r[1], r[2], r[3] || r[6]); if (at != null && e != null && at >= e && !r[3]) at = H(r[1], r[2], 'am'); if (at != null && e > at) len = e - at; }
    else if (one) at = H(one[1], one[2], one[3]);
    else if (/\bnoon\b/i.test(t)) at = 720;
    else if ((m = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(t))) at = +m[1] * 60 + +m[2];
    else if ((m = /\bat (\d{1,2})\b(?! ?(?:\/|st|nd|rd|th|\w+ (?:st|street|ave|road|rd|dr)))/i.exec(t)) && +m[1] >= 1 && +m[1] <= 12) at = (+m[1] % 12 + (+m[1] < 8 || +m[1] === 12 ? 12 : 0)) * 60;
    if ((m = /\((\d{1,3}) min\)|\bfor (\d{1,3}) min/i.exec(t))) len = +(m[1] || m[2]);
    if (len == null && (m = /\bfor (an|one|1|two|2|three|3) hours?\b/i.exec(t))) len = { an: 60, one: 60, 1: 60, two: 120, 2: 120, three: 180, 3: 180 }[m[1].toLowerCase()];
    return { day: ymd(d), at: at, mins: len };
  }

  // ---------- emails: a dropped .ics or .eml, or pasted text. All read here, in the browser ----------
  function bytes(b, cs) { try { return new TextDecoder(cs || 'utf-8').decode(b); } catch (e) { return new TextDecoder().decode(b); } }
  function b64(s, cs) { try { var r = atob(s.replace(/[^A-Za-z0-9+/=]/g, '')); return bytes(Uint8Array.from(r, function (c) { return c.charCodeAt(0); }), cs); } catch (e) { return ''; } }
  function qp(s, cs) { s = s.replace(/=\r?\n/g, ''); var a = []; for (var i = 0; i < s.length; i++) { if (s[i] === '=' && /^[0-9A-F]{2}$/i.test(s.substr(i + 1, 2))) { a.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; } else { var c = s.charCodeAt(i); if (c < 128) a.push(c); else Array.prototype.push.apply(a, new TextEncoder().encode(s[i])); } } return bytes(new Uint8Array(a), cs); }
  function word(s) { return String(s || '').replace(/\?=\s+=\?/g, '?==?').replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=/gi, function (_, cs, k, v) { return /b/i.test(k) ? b64(v, cs) : qp(v.replace(/_/g, ' '), cs); }); }
  function plain(h) { return new DOMParser().parseFromString(String(h).replace(/<(br|\/p|\/div|\/tr|\/h\d|\/li)[^>]*>/gi, '\n'), 'text/html').body.textContent.replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(); }
  function mime(raw, out, deep) {
    out = out || { text: '', html: '', ics: '' }; if (deep > 6) return out; var cut = raw.search(/\r?\n\r?\n/); if (cut < 0) return out;
    var head = raw.slice(0, cut).replace(/\r?\n[ \t]+/g, ' '), body = raw.slice(cut).replace(/^\r?\n\r?\n/, ''), H = function (k) { return (new RegExp('^' + k + ':\\s*(.*)$', 'im').exec(head) || [])[1] || ''; };
    var ty = H('Content-Type'), bd = (/boundary="?([^";]+)"?/i.exec(ty) || [])[1], cs = (/charset="?([^";\s]+)"?/i.exec(ty) || [])[1], en = H('Content-Transfer-Encoding').toLowerCase();
    if (!deep) { out.subject = word(H('Subject')).trim(); out.from = word(H('From')).trim(); }
    if (bd) { body.split('--' + bd).slice(1).forEach(function (p) { if (!/^--/.test(p)) mime(p.replace(/^\r?\n/, ''), out, (deep || 0) + 1); }); return out; }
    if (en === 'base64') body = b64(body, cs); else if (en === 'quoted-printable') body = qp(body, cs);
    if (/text\/calendar|application\/ics/i.test(ty)) out.ics = out.ics || body; else if (/text\/html/i.test(ty)) out.html = out.html || body; else if (!ty || /text\/plain/i.test(ty)) out.text = out.text || body; return out;
  }
  function zoned(y, mo, d, h, n, tz) {   // a wall time in another zone, as local time here
    var want = Date.UTC(y, mo, d, h, n), g = want; try { for (var i = 0; i < 2; i++) { var q = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(g)).forEach(function (p) { q[p.type] = +p.value; }); g += want - Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute); } return new Date(g); } catch (e) { return new Date(y, mo, d, h, n); }
  }
  function ics(t) {
    t = t.replace(/\r?\n[ \t]/g, ''); var B = (/BEGIN:VEVENT([\s\S]*?)END:VEVENT/i.exec(t) || [])[1]; if (!B) return null; B = B.replace(/BEGIN:VALARM[\s\S]*?END:VALARM/gi, '');
    var P = function (k) { var m = new RegExp('^' + k + '((?:;[^:\\r\\n]*)?):(.*)$', 'im').exec(B); return m && { a: m[1], v: m[2].trim() }; }, un = function (p) { return p ? p.v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim() : ''; };
    var D = function (p) { if (!p) return null; var m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)\d\d(Z)?)?/.exec(p.v); if (!m) return null; if (!m[4]) return { d: new Date(+m[1], m[2] - 1, +m[3]), all: true }; if (m[6]) return { d: new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])) }; var z = (/TZID="?([^;":]+)/i.exec(p.a) || [])[1]; return { d: z ? zoned(+m[1], m[2] - 1, +m[3], +m[4], +m[5], z) : new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) }; };
    var s = D(P('DTSTART')), e = D(P('DTEND')), du = P('DURATION'), len = null; if (!s) return null;
    if (!s.all) { if (e) len = Math.round((e.d - s.d) / 6e4); else if (du) { var q = /P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/i.exec(du.v) || []; len = (+q[1] || 0) * 1440 + (+q[2] || 0) * 60 + (+q[3] || 0); } }
    var org = P('ORGANIZER'), desc = un(P('DESCRIPTION'));
    return { title: un(P('SUMMARY')), day: ymd(s.d), at: s.all ? null : s.d.getHours() * 60 + s.d.getMinutes(), mins: len && len >= 5 ? Math.min(len, 1440) : null, place: un(P('LOCATION')), text: desc, link: un(P('URL')), from: org ? org.v.replace(/^mailto:/i, '') : '', repeats: !!P('RRULE') };
  }
  function meetLink(t) { var m = /https?:\/\/[^\s<>"')\]]*(?:zoom\.us|meet\.google\.com|teams\.(?:microsoft|live)\.com|webex\.com)[^\s<>"')\]]*/i.exec(String(t || '')); return m ? m[0].slice(0, 500) : ''; }
  function fromEmail(raw) {
    raw = String(raw || ''); var o = null, m = { subject: '', from: '', text: raw };
    if (/BEGIN:VCALENDAR/i.test(raw.slice(0, 400))) o = ics(raw);
    else if (/^(received|return-path|delivered-to|mime-version|message-id|from|date|subject|dkim-signature|arc-seal|x-[\w-]+):/im.test(raw.slice(0, 600)) && /^content-type:/im.test(raw)) { m = mime(raw); if (m.ics) o = ics(m.ics); m.text = m.text || plain(m.html); }
    else { m.subject = (/^\s*subject:\s*(.+)$/im.exec(raw) || [])[1] || ''; m.from = (/^\s*from:\s*(.+)$/im.exec(raw) || [])[1] || ''; }
    if (!o) { var body = raw === m.text ? raw.replace(/^\s*(from|to|cc|sent|date|reply-to|subject):.*$/gim, '') : m.text, w = when(m.subject + ' . ' + body) || {}, pl = /^\s*(?:where|location|address|place)\s*:?\s+(.{4,120})$/im.exec(body); o = { title: m.subject || (body.trim().split('\n')[0] || '').slice(0, 100), day: w.day, at: w.at == null ? null : w.at, mins: w.mins, place: pl ? pl[1].trim() : '', text: '' }; o.text = body; }
    var who = /([^<>\s"]+@[^<>\s"]+\.[a-z]{2,})/i.exec(m.from || o.from || '') || []; o.title = String(o.title || m.subject || '').replace(/^\s*((re|fwd?|invitation|updated invitation):\s*)+/i, '').trim();
    var mt = meetLink(o.link) || meetLink(o.place) || meetLink(o.text) || (/^https?:\/\//i.test(o.link || '') ? o.link : ''); if (/^https?:\/\//i.test(o.place || '')) o.place = '';
    return { title: o.title.slice(0, 120), day: o.day || '', at: o.at, mins: o.mins, place: (o.place || '').slice(0, 200), link: mt.slice(0, 500), kind: 'email', repeats: o.repeats, src: { t: 'email', from: who[1] || '', who: (m.from || '').replace(/<.*/, '').replace(/"/g, '').trim().slice(0, 80), subject: (m.subject || o.title).slice(0, 160) } };
  }

  // ---------- things waiting to be added ----------
  function skips() { try { return JSON.parse(localStorage.getItem('mlc-cal-skip') || '[]'); } catch (e) { return []; } }
  function skip(k) { try { localStorage.setItem('mlc-cal-skip', JSON.stringify(skips().concat(k).slice(-300))); } catch (e) { /* storage off */ } }
  var REQ = /^\u{1F4C5} Booking request: /u, NO = 'Sorry, that time doesn’t work for me';
  function waiting() {
    var have = {}, S = skips(), t = ymd(new Date()), L = []; all.forEach(function (x) { if (x.src && x.src.id) have[x.src.t + x.src.id] = 1; });
    C.notes().forEach(function (n) {
      var req = REQ.test(n.message || ''), k = 'note' + n.id, line = String(n.message || '').replace(REQ, ''), w; if (have[k] || S.indexOf(k) >= 0 || (req && (replies[n.id] || []).some(function (r) { return r.indexOf(NO) === 0; }))) return;
      w = when(req ? line.split('\n')[0] : line, n.created_at); if (!w || w.day < t) return;
      L.push({ k: k, req: req, who: n.name, text: req ? line.split('\n').slice(1).join(' ') : line, w: w, kind: req ? 'appt' : 'msg', src: { t: 'note', id: String(n.id), who: n.name, email: n.email || '', phone: n.phone || '' } });
    });
    if (P) L = L.filter(function (q) { return q.req; });   // the public calendar only asks about booking requests
    var F = {}; C.friends().forEach(function (f) { F[f.other] = f.title || f.slug; });
    if (!P) chats.forEach(function (m) {
      var o = m.sender === C.me().id ? m.recipient : m.sender, k = 'chat' + m.id, w; if (!F[o] || have[k] || S.indexOf(k) >= 0) return; w = when(m.body, m.created_at); if (!w || w.day < t) return;
      L.push({ k: k, who: F[o], text: m.body, w: w, kind: 'msg', src: { t: 'chat', id: String(m.id), other: o, who: F[o] } });
    });
    return L.sort(function (a, b) { return (b.req ? 1 : 0) - (a.req ? 1 : 0) || (a.w.day < b.w.day ? -1 : a.w.day > b.w.day ? 1 : (a.w.at || 0) - (b.w.at || 0)); }).slice(0, 20);
  }
  function draftOf(q) { return { title: q.req ? 'Appointment with ' + q.who : (String(q.text).split(/[.!?\n]/)[0].trim() || 'Plan with ' + q.who).slice(0, 80), day: q.w.day, at: q.w.at, mins: q.w.mins, note: q.req ? q.text.slice(0, 500) : ('From ' + q.who + ': ' + q.text).slice(0, 500), kind: q.kind, src: q.src }; }

  // ---------- drawing ----------
  function ic(n) { return n === 'mail' ? '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>' : n === 'list' ? '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>' : C.ic(n); }
  function range() { if (view === 'month') { var a = sun(new Date(cur.getFullYear(), cur.getMonth(), 1)); return [a, add(a, 41)]; } if (view === 'week') { var s = sun(cur); return [s, add(s, 6)]; } if (view === 'day') return [cur, cur]; return [cur, add(cur, 90)]; }
  function title() { var r = range(); if (view === 'month') return fmt(cur, { month: 'long', year: 'numeric' }); if (view === 'day') return fmt(cur, { weekday: 'long', month: 'long', day: 'numeric' }); if (view === 'list') return (ymd(cur) === ymd(new Date()) ? 'Coming up' : 'From ' + fmt(cur, { month: 'long', day: 'numeric' })); return fmt(r[0], { month: 'short', day: 'numeric' }) + ' – ' + fmt(r[1], r[0].getMonth() === r[1].getMonth() ? { day: 'numeric' } : { month: 'short', day: 'numeric' }) + ', ' + r[1].getFullYear(); }
  function on(day) { return ev.filter(function (x) { return x.day === day && !hide[x.kind || 'me']; }).sort(function (a, b) { var p = mins(a.at_time), q = mins(b.at_time); return (p == null ? -1 : p) - (q == null ? -1 : q); }); }
  function chip(x) { var a = mins(x.at_time); return '<button type="button" class="cl-ev k-' + (x.kind || 'me') + (a == null ? ' all' : '') + '" data-ev="' + x.id + '" title="' + C.esc(x.title + ' · ' + span(x)) + '">' + (a == null ? '' : '<i></i><time>' + say(a).replace(' AM', 'a').replace(' PM', 'p') + '</time>') + '<span>' + C.esc(x.title) + '</span></button>'; }
  function month(W) {
    var r = range(), d = r[0], t = ymd(new Date()), h = '<div class="cl-wd">' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(function (x) { return '<i>' + x + '</i>'; }).join('') + '</div><div class="cl-mo">';
    for (var i = 0; i < 42; i++, d = add(d, 1)) { var k = ymd(d), E = on(k), P = W.filter(function (q) { return q.req && q.w.day === k; }); h += '<div class="cl-c' + (d.getMonth() !== cur.getMonth() ? ' out' : '') + (k === t ? ' now' : '') + '" data-day="' + k + '"><button type="button" class="n" data-goday="' + k + '" aria-label="' + C.esc(long(k)) + (E.length ? ', ' + E.length + ' planned' : '') + '">' + d.getDate() + '</button>' + P.slice(0, 1).map(function (q) { return '<button type="button" class="cl-ev ask" data-w="' + q.k + '"><i></i><span>' + C.esc(q.who) + '?</span></button>'; }).join('') + E.slice(0, E.length > 3 ? 2 : 3).map(chip).join('') + (E.length > 3 ? '<button type="button" class="more" data-goday="' + k + '">+' + (E.length - 2) + ' more</button>' : '') + '</div>'; }
    return h + '</div>';
  }
  function lanes(E) {   // events that overlap sit side by side
    var out = [], grp = [], end = -1; var flush = function () { var cols = []; grp.forEach(function (g) { for (var c = 0; c < cols.length; c++) if (cols[c] <= g.a) break; cols[c] = g.b; g.c = c; }); grp.forEach(function (g) { g.n = cols.length; out.push(g); }); grp = []; end = -1; };
    E.forEach(function (x) { var a = mins(x.at_time), b = Math.min(1440, a + Math.max(x.mins || 60, 20)); if (grp.length && a >= end) flush(); grp.push({ x: x, a: a, b: b }); end = Math.max(end, b); }); flush(); return out;
  }
  function grid(W) {
    var r = range(), n = view === 'day' ? 1 : 7, t = ymd(new Date()), D = [], h, i; for (i = 0; i < n; i++) D.push(add(r[0], i));
    h = '<div class="cl-tg" style="--n:' + n + '"><div class="cl-th"><span></span>' + D.map(function (d) { var k = ymd(d); return '<button type="button" data-goday="' + k + '" class="' + (k === t ? 'now' : '') + '" aria-label="' + C.esc(long(k)) + '"><small>' + fmt(d, { weekday: 'short' }) + '</small><b>' + d.getDate() + '</b></button>'; }).join('') + '</div><div class="cl-ta"><span>All day</span>' + D.map(function (d) { var k = ymd(d); return '<div data-day="' + k + '">' + on(k).filter(function (x) { return mins(x.at_time) == null; }).map(chip).join('') + '</div>'; }).join('') + '</div><div class="cl-ts"><div class="cl-hrs" aria-hidden="true">';
    for (i = 1; i < 24; i++) h += '<i style="top:' + i * PX + 'px">' + say(i * 60) + '</i>'; h += '</div>';
    D.forEach(function (d) {
      var k = ymd(d); h += '<div class="cl-col' + (k === t ? ' now' : '') + '" data-col="' + k + '">' + W.filter(function (q) { return q.req && q.w.day === k && q.w.at != null; }).map(function (q) { return '<button type="button" class="cl-bk ask" data-w="' + q.k + '" style="top:' + q.w.at / 60 * PX + 'px;height:' + Math.max(22, (q.w.mins || 30) / 60 * PX - 2) + 'px"><b>' + C.esc(q.who) + ' asked</b><small>' + say(q.w.at) + '</small></button>'; }).join('') +
        lanes(on(k).filter(function (x) { return mins(x.at_time) != null; })).map(function (g) { var x = g.x, H = Math.max(20, (g.b - g.a) / 60 * PX - 2); return '<button type="button" class="cl-bk k-' + (x.kind || 'me') + (H < 34 ? ' slim' : '') + '" data-ev="' + x.id + '" style="top:' + g.a / 60 * PX + 'px;height:' + H + 'px;left:calc(' + 100 * g.c / g.n + '% + 2px);width:calc(' + 100 / g.n + '% - 5px)" title="Drag to move it. Click for details."><b>' + C.esc(x.title) + '</b><small>' + span(x) + (x.place ? ' · ' + C.esc(x.place) : '') + '</small><i class="rz" data-rz></i></button>'; }).join('') +
        (k === t ? '<u class="cl-now" style="top:' + (new Date().getHours() * 60 + new Date().getMinutes()) / 60 * PX + 'px"></u>' : '') + '</div>';
    });
    return h + '</div></div>';
  }
  function list() {
    var a = ymd(cur), days = {}, K; ev.forEach(function (x) { if (x.day >= a && !hide[x.kind || 'me']) days[x.day] = 1; }); K = Object.keys(days).sort().slice(0, 60);
    if (!K.length) return '<div class="cl-none">' + ic('cal') + '<b>Nothing coming up</b><p>' + (P ? 'Add an event, and neighbors see it on your page.' : 'Add an event, or pick something from your messages above.') + '</p><button type="button" class="btn sm" data-new>New event</button></div>';
    return '<div class="cl-li">' + K.map(function (k) { return '<section><h3>' + (rel(k) ? '<b>' + rel(k) + '</b> ' : '') + C.esc(long(k)) + '</h3>' + on(k).map(function (x) { var q = x.src || {}; return '<button type="button" data-ev="' + x.id + '" class="k-' + (x.kind || 'me') + '"><i></i><time>' + span(x) + '</time><span><b>' + C.esc(x.title) + '</b><small>' + C.esc([q.who ? 'With ' + q.who : '', x.place, x.link ? 'Has a link' : ''].filter(Boolean).join(' · ') || KIND[x.kind || 'me'][0]) + '</small></span>' + C.ic('right') + '</button>'; }).join('') + '</section>'; }).join('') + '</div>';
  }
  function miniHTML() {
    var a = sun(new Date(mini.getFullYear(), mini.getMonth(), 1)), t = ymd(new Date()), s = ymd(cur), h = '', has = {}; ev.forEach(function (x) { has[x.day] = 1; });
    'SMTWTFS'.split('').forEach(function (x) { h += '<i aria-hidden="true">' + x + '</i>'; }); for (var i = 0; i < 42; i++) { var d = add(a, i), k = ymd(d); h += '<button type="button" data-pick="' + k + '" class="' + (d.getMonth() !== mini.getMonth() ? 'out ' : '') + (k === t ? 'now ' : '') + (k === s ? 'sel ' : '') + (has[k] ? 'has' : '') + '" aria-label="' + C.esc(long(k)) + '">' + d.getDate() + '</button>'; }
    return '<div class="cl-mh"><b>' + fmt(mini, { month: 'long', year: 'numeric' }) + '</b><button type="button" class="ib" data-mm="-1" aria-label="Previous month">' + C.ic('left') + '</button><button type="button" class="ib" data-mm="1" aria-label="Next month">' + C.ic('right') + '</button></div><div class="cl-mg">' + h + '</div>';
  }
  function draw() {
    if (!host || drag) return; var W = waiting(), s = host.querySelector('.cl-ts'), top = s && s.scrollTop, cnt = {}, st = host.querySelector('.cl-in ul'), sl = st && st.scrollLeft; ev.forEach(function (x) { cnt[x.kind || 'me'] = (cnt[x.kind || 'me'] || 0) + 1; });
    host.innerHTML = (W.length ? '<div class="cl-in"><h2>Ready to add <em>' + W.length + '</em></h2><ul>' + W.map(function (q) { return '<li class="k-' + q.kind + '" data-k="' + q.k + '"><span class="wh">' + ic(q.req ? 'people' : 'chat') + '<b>' + C.esc(q.who) + '</b>' + (q.req ? '<em>Asked for a time</em>' : '') + '<button type="button" class="x" data-skip="' + q.k + '" aria-label="Dismiss">✕</button></span><strong>' + C.esc((rel(q.w.day) || fmt(pd(q.w.day), { weekday: 'short', month: 'short', day: 'numeric' })) + (q.w.at != null ? ', ' + say(q.w.at) : '')) + (q.w.mins ? ' <small>' + q.w.mins + ' min</small>' : '') + '</strong><p>' + C.esc(q.text || 'No note') + '</p><span class="ac">' + (q.req ? '<button type="button" class="btn sm" data-yes="' + q.k + '">Accept</button><button type="button" class="btn ghost sm" data-no="' + q.k + '">Decline</button>' : '<button type="button" class="btn sm" data-add="' + q.k + '">Add</button>') + '<button type="button" class="btn ghost sm" data-open="' + q.k + '">Open</button></span></li>'; }).join('') + '</ul></div>' : '') +
      '<div class="cl"><aside><button type="button" class="btn cl-new" data-new>' + C.ic('plus') + 'New event</button><div class="card cl-mini">' + miniHTML() + '</div><div class="card"><h3>Event types</h3><p class="note">Click one, or drag it onto a day.</p><div class="cl-ty">' + TYPES.map(function (y, i) { return '<button type="button" data-type="' + i + '"><b>' + y[0] + '</b><small>' + (y[1] ? y[1] + ' min' : 'No set time') + '</small></button>'; }).join('') + '</div></div>' +
      (P ? C.hours() : '<div class="card"><h3>Show</h3><div class="cl-sh">' + Object.keys(KIND).map(function (k) { return '<label class="k-' + k + '"><input type="checkbox" data-hide="' + k + '"' + (hide[k] ? '' : ' checked') + '><i></i>' + KIND[k][0] + '<small>' + (cnt[k] || '') + '</small></label>'; }).join('') + '</div></div>') + '</aside>' +
      '<div class="card cl-main"><div class="cl-bar"><button type="button" class="btn ghost sm" data-nav="0">Today</button><button type="button" class="ib" data-nav="-1" aria-label="Earlier">' + C.ic('left') + '</button><button type="button" class="ib" data-nav="1" aria-label="Later">' + C.ic('right') + '</button><h2 aria-live="polite">' + title() + '</h2><button type="button" class="btn sm cl-new2" data-new>' + C.ic('plus') + 'New</button><button type="button" class="btn ghost sm" data-mail>' + ic('mail') + 'Add from email</button><div class="seg" role="group" aria-label="View">' + VIEWS.map(function (v) { return '<button type="button" data-view="' + v[0] + '" aria-pressed="' + (v[0] === view) + '">' + v[1] + '</button>'; }).join('') + '</div></div><div class="cl-v">' + (view === 'month' ? month(W) : view === 'list' ? list() : grid(W)) + '</div></div></div>';
    s = host.querySelector('.cl-ts'); if (s) { var first = Math.min.apply(null, [480].concat(range().map(function (d) { return on(ymd(d)); }).reduce(function (a, b) { return a.concat(b); }, []).map(function (x) { var m = mins(x.at_time); return m == null ? 480 : m; }))); s.scrollTop = top != null ? top : Math.max(0, first / 60 * PX - 20); }
    st = host.querySelector('.cl-in ul'); if (st && sl) st.scrollLeft = sl;
  }
  function mine() { ev = all.filter(function (x) { return !!x.pub === P; }); }
  var ready = Promise.resolve();
  function load() { return ready = load1(); }
  function load1() {
    var n = ++seq, from = ymd(add(new Date(Math.min(cur, new Date(), mini)), -62)); draw();
    return Promise.all([
      C.db.from('member_calendar').select('id, day, at_time, title, note, mins, kind, place, link, src, pub').gte('day', from).order('day').limit(1000),
      C.db.from('mlc_messages').select('id, sender, recipient, body, created_at').order('created_at', { ascending: false }).limit(80),
      C.loadNotes()
    ]).then(function (r) {
      if (n !== seq) return; if (r[0].error) { C.toast('Your calendar didn’t load. Try again in a minute.'); return; } all = r[0].data || []; mine(); chats = r[1].data || []; draw();
      var ids = C.notes().filter(function (x) { return REQ.test(x.message || ''); }).map(function (x) { return x.id; }).slice(0, 50); if (!ids.length) return;
      return C.db.from('lead_replies').select('lead_id, sender, body').in('lead_id', ids).then(function (q) { if (n !== seq) return; replies = {}; (q.data || []).forEach(function (m) { if (m.sender === 'owner') (replies[m.lead_id] = replies[m.lead_id] || []).push(m.body); }); draw(); });
    });
  }

  // ---------- one event ----------
  function save(x, id) {
    if (x.pub) { x.kind = 'me'; x.src = null; }   // a public event never carries who or which email it came from
    var row = { pub: !!x.pub, day: x.day, at_time: x.at == null ? null : hm(x.at), title: x.title.slice(0, 120), note: x.note || null, mins: x.at == null ? null : x.mins || 60, kind: x.kind || 'me', place: x.place || null, link: /^https?:\/\//i.test(x.link || '') ? x.link : null, src: x.src || null };
    return (id ? C.db.from('member_calendar').update(row).eq('id', id) : C.db.from('member_calendar').insert(row)).then(function (r) { if (r.error) { C.toast('That didn’t save. Please try again.'); throw r.error; } return load(); });
  }
  function move(x, day, at, len) { var old = { day: x.day, at_time: x.at_time, mins: x.mins }; x.day = day; x.at_time = at == null ? null : hm(at); x.mins = at == null ? null : len; draw(); C.db.from('member_calendar').update({ day: x.day, at_time: x.at_time, mins: x.mins }).eq('id', x.id).then(function (r) { if (r.error) { Object.assign(x, old); draw(); C.toast('That didn’t save. Please try again.'); } else C.toast('Moved to ' + fmt(pd(day), { weekday: 'long', month: 'short', day: 'numeric' }) + (at == null ? '' : ', ' + say(at))); }); }
  function out(x) {   // links to put this event in another calendar
    var a = mins(x.at_time), d = x.day.replace(/-/g, ''), e, s = a == null ? d : d + 'T' + hm(a).replace(':', '') + '00', end = a == null ? add(pd(x.day), 1) : new Date(pd(x.day).getTime() + (a + (x.mins || 60)) * 6e4), q = encodeURIComponent, body = [x.note, x.link].filter(Boolean).join('\n');
    e = ymd(end).replace(/-/g, '') + (a == null ? '' : 'T' + p2(end.getHours()) + p2(end.getMinutes()) + '00'); var iso = function (v) { return v.length > 8 ? v.replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)/, '$1-$2-$3T$4:$5:$6') : v.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'); }, il = function (t) { return String(t || '').replace(/([\\,;])/g, '\\$1').replace(/\r?\n/g, '\\n'); };
    return { g: 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + q(x.title) + '&dates=' + s + '/' + e + '&details=' + q(body) + '&location=' + q(x.place || ''), o: 'https://outlook.live.com/calendar/0/deeplink/compose?path=/calendar/action/compose&rru=addevent&subject=' + q(x.title) + '&startdt=' + iso(s) + '&enddt=' + iso(e) + (a == null ? '&allday=true' : '') + '&body=' + q(body) + '&location=' + q(x.place || ''),
      ics: ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//My Local Circle//EN', 'BEGIN:VEVENT', 'UID:' + (x.id || Date.now()) + '@mylocalcircle.us', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''), a == null ? 'DTSTART;VALUE=DATE:' + s : 'DTSTART:' + s, a == null ? 'DTEND;VALUE=DATE:' + e : 'DTEND:' + e, 'SUMMARY:' + il(x.title), 'DESCRIPTION:' + il(body), 'LOCATION:' + il(x.place), 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'),
      say: x.title + '\n' + long(x.day) + (a == null ? '' : ', ' + span(x)) + (x.place ? '\n' + x.place : '') + (x.link ? '\n' + x.link : '') };
  }
  function show(h, cls) { dlg.className = 'cl-dlg ' + (cls || ''); dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); }
  function details(x) {
    var q = x.src || {}, o = out(x), F = C.friends().filter(function (f) { return f.status === 'accepted'; }), k = x.kind || 'me', gm = /@(gmail|googlemail)\.com$/i.test(C.me().email || '');
    var from = q.t === 'chat' || q.t === 'note' ? '<button type="button" class="lk" data-src>' + C.ic('chat') + '<span><b>Open the message</b><small>From ' + C.esc(q.who || 'a neighbor') + '</small></span></button>' : '';
    if (q.t === 'email' && q.subject && gm) from += '<a class="lk" target="_blank" rel="noopener" href="https://mail.google.com/mail/u/0/#search/' + encodeURIComponent('subject:"' + q.subject.replace(/"/g, '') + '"') + '">' + ic('mail') + '<span><b>Find the email</b><small>' + C.esc(q.subject) + '</small></span></a>';
    var em = q.email || q.from; if (em) from += '<a class="lk" href="mailto:' + encodeURIComponent(em).replace('%40', '@') + '?subject=' + encodeURIComponent('About ' + x.title + ', ' + fmt(pd(x.day), { month: 'short', day: 'numeric' })) + '">' + ic('mail') + '<span><b>Email ' + C.esc(q.who || em) + '</b><small>' + C.esc(em) + '</small></span></a>';
    if (q.phone) from += '<a class="lk" href="tel:' + C.esc(q.phone.replace(/[^0-9+]/g, '')) + '">' + C.ic('chat') + '<span><b>Call ' + C.esc(q.who || '') + '</b><small>' + C.esc(q.phone) + '</small></span></a>';
    show('<header class="k-' + k + '"><i></i><div><small>' + (x.pub ? 'Public: neighbors can see this' : KIND[k][0] + ' · only you') + '</small><h2>' + C.esc(x.title) + '</h2><p>' + C.esc(long(x.day)) + '<br>' + span(x) + '</p></div><button type="button" class="ib" data-close aria-label="Close">✕</button></header><div class="bd">' +
      (x.link ? '<a class="btn" target="_blank" rel="noopener noreferrer" href="' + C.esc(x.link) + '">' + C.ic('open') + (meetLink(x.link) ? 'Join the call' : 'Open the link') + '</a>' : '') + (x.place ? '<a class="lk" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(x.place) + '">' + C.ic('town') + '<span><b>' + C.esc(x.place) + '</b><small>Directions</small></span></a>' : '') + (x.note ? '<p class="nt">' + C.esc(x.note) + '</p>' : '') + from +
      '<details><summary>Send or copy it</summary><div class="gt"><a class="btn ghost sm" target="_blank" rel="noopener" href="' + C.esc(o.g) + '">Google Calendar</a><a class="btn ghost sm" target="_blank" rel="noopener" href="' + C.esc(o.o) + '">Outlook</a><button type="button" class="btn ghost sm" data-ics>Apple or other (.ics)</button><a class="btn ghost sm" href="mailto:?subject=' + encodeURIComponent(x.title) + '&body=' + encodeURIComponent(o.say) + '">Email it</a></div>' + (F.length ? '<label class="sf">Send to a friend<select data-friend><option value="">Choose…</option>' + F.map(function (f) { return '<option value="' + C.esc(f.other) + '">' + C.esc(f.title || f.slug) + '</option>'; }).join('') + '</select></label>' : '') + '</details></div><footer><button type="button" class="btn ghost red" data-del>' + C.ic('trash') + 'Delete</button><button type="button" class="btn" data-edit>' + C.ic('edit') + 'Edit</button></footer>');
    dlg.onclick = function (e) {
      if (e.target.closest('[data-edit]')) return edit(Object.assign({}, x, { at: mins(x.at_time) }), x.id);
      if (e.target.closest('[data-src]')) { dlg.close(); return C.openSrc(q); }
      if (e.target.closest('[data-ics]')) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([o.ics], { type: 'text/calendar' })); a.download = (x.title.replace(/[^\w -]+/g, '').trim() || 'event') + '.ics'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); return; }
      var d = e.target.closest('[data-del]'); if (d) { if (!d.dataset.armed) { d.dataset.armed = 1; d.textContent = 'Delete it?'; return; } C.db.from('member_calendar').delete().eq('id', x.id).then(function (r) { if (r.error) return C.toast('That didn’t work. Please try again.'); dlg.close(); C.toast('Deleted'); load(); }); }
    };
    var s = dlg.querySelector('[data-friend]'); if (s) s.onchange = function () { if (s.value) { dlg.close(); C.openSrc({ t: 'chat', other: s.value }, '📅 ' + o.say); } };
  }
  function edit(x, id, then) {
    var L = [15, 30, 45, 60, 90, 120, 180], n = x.mins || 60, whole = x.at == null, q0 = x.src || {}, lock = q0.t === 'note' || q0.t === 'chat' || !!then, pub = !lock && (x.pub != null ? !!x.pub : P && !x.src); if (L.indexOf(n) < 0) L.push(n); L.sort(function (a, b) { return a - b; });
    show('<form method="dialog"><header class="k-' + (x.kind || 'me') + '"><i></i><div><h2>' + (id ? 'Edit event' : then ? 'Accept this time' : 'New event') + '</h2>' + (x.src && x.src.who ? '<p>From ' + C.esc(x.src.who) + '</p>' : '') + '</div><button type="button" class="ib" data-close aria-label="Close">✕</button></header><div class="bd">' + (x.repeats ? '<p class="nt">This invite repeats. Only the first date is added.</p>' : '') + (x.day || id ? '' : '<p class="nt">I couldn’t find a date in that. Pick one below.</p>') +
      '<label>What<input name="t" maxlength="120" required value="' + C.esc(x.title || '') + '"></label><div class="r"><label>Day<input type="date" name="d" required value="' + C.esc(x.day || '') + '"></label><label class="ck"><input type="checkbox" name="all"' + (whole ? ' checked' : '') + '> All day</label></div><div class="r" data-tm' + (whole ? ' hidden' : '') + '><label>Starts<input type="time" name="at" value="' + (whole ? '09:00' : hm(x.at)) + '"></label><label>Length<select name="n">' + L.map(function (m) { return '<option value="' + m + '"' + (m === n ? ' selected' : '') + '>' + (m < 60 ? m + ' min' : m % 60 ? (m / 60).toFixed(1).replace('.0', '') + ' hours' : m / 60 + (m === 60 ? ' hour' : ' hours')) + '</option>'; }).join('') + '</select></label></div>' +
      '<p class="hit" hidden></p>' + (lock ? '<p class="nt">Goes on your private calendar.</p>' : '<label>Who can see it<select name="v"><option value="">Only me (private calendar)</option><option value="1"' + (pub ? ' selected' : '') + '>Neighbors (public calendar)</option></select></label><p class="cl-pub" data-pub' + (pub ? '' : ' hidden') + '>Neighbors see everything here: what, when, where, link and note.</p>') + '<label>Where <i>optional</i><input name="p" maxlength="200" placeholder="Address or place" value="' + C.esc(x.place || '') + '"></label><label>Link <i>optional</i><input name="l" type="url" maxlength="500" placeholder="Zoom, Google Meet or a web page" value="' + C.esc(x.link || '') + '"></label><label>Note <i>optional</i><textarea name="o" maxlength="500" rows="3">' + C.esc(x.note || '') + '</textarea></label></div><footer><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn" type="submit">' + (id ? 'Save' : then ? then.label : 'Add') + '</button></footer></form>');
    var f = dlg.querySelector('form'), clash = function () { var h = dlg.querySelector('.hit'), a = mins(f.at.value), E = f.all.checked || a == null ? [] : all.filter(function (y) { var b = mins(y.at_time); return y.id !== id && y.day === f.d.value && b != null && a < b + (y.mins || 60) && b < a + +f.n.value; }); h.hidden = !E.length; h.textContent = E.length ? 'You already have “' + E[0].title + '” then (' + span(E[0]) + ').' : ''; };
    dlg.onclick = null; f.addEventListener('input', function () { dlg.querySelector('[data-tm]').hidden = f.all.checked; var v = dlg.querySelector('[data-pub]'); if (v) v.hidden = !f.v.value; clash(); }); clash(); if (!x.title) f.t.focus();
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (!f.t.value.trim() || !f.d.value) return; var b = f.querySelector('[type=submit]'); b.disabled = true;
      save({ title: f.t.value.trim(), day: f.d.value, at: f.all.checked ? null : mins(f.at.value), mins: +f.n.value, place: f.p.value.trim(), link: f.l.value.trim(), note: f.o.value.trim(), kind: x.kind, src: x.src, pub: !lock && !!f.v.value }, id).then(function () { dlg.close(); if (then) then.go(); else C.toast((id ? 'Saved in your ' : 'Added to your ') + (!lock && f.v.value ? 'public calendar' + (C.bookable() ? '' : '. Share it to show it on your page') : 'private calendar')); }).catch(function () { b.disabled = false; });
    });
  }
  function mail() {
    show('<header class="k-email"><i></i><div><h2>Add from email</h2><p>The email stays in this browser. Only the event is saved.</p></div><button type="button" class="ib" data-close aria-label="Close">✕</button></header><div class="bd"><label class="cl-drop">' + ic('mail') + '<b>Drop an invite or email here</b><span>An .ics invite or a saved email (.eml), or <u>choose a file</u></span><input type="file" accept=".ics,.eml,text/calendar,message/rfc822" hidden></label><label>Or paste the email<textarea rows="7" placeholder="Copy the email’s text, with its subject, and paste it here"></textarea></label></div><footer><button type="button" class="btn ghost" data-close>Cancel</button><button type="button" class="btn" data-read>Find the date</button></footer>');
    var d = dlg.querySelector('.cl-drop'), t = dlg.querySelector('textarea'), use = function (raw) { if (!String(raw).trim()) return t.focus(); edit(fromEmail(raw)); }, file = function (f) { if (!f) return; if (f.size > 25e6) return C.toast('That file is too big.'); f.text().then(use); };
    dlg.onclick = function (e) { if (e.target.closest('[data-read]')) use(t.value); }; d.querySelector('input').onchange = function () { file(this.files[0]); };
    ['dragover', 'dragenter'].forEach(function (k) { d.addEventListener(k, function (e) { e.preventDefault(); d.classList.add('on'); }); }); d.addEventListener('dragleave', function () { d.classList.remove('on'); });
    d.addEventListener('drop', function (e) { e.preventDefault(); d.classList.remove('on'); var x = e.dataTransfer; if (x.files.length) file(x.files[0]); else use(x.getData('text/plain')); });
  }

  // ---------- clicks and dragging ----------
  function find(k) { return waiting().filter(function (q) { return q.k === k; })[0]; }
  function answer(q, yes) {
    var t = long(q.w.day) + (q.w.at != null ? ' at ' + say(q.w.at) : ''), body = yes ? 'You’re confirmed for ' + t + '. See you then!' : NO + ' (' + t + '). Could you pick another?';
    return C.db.rpc('chat_reply', { p_chat: q.src.id, p_body: body }).then(function (r) { if (r.error || r.data !== 'ok') { C.toast(yes ? 'It’s on your private calendar, but the reply didn’t send. Open the message to tell them.' : 'That didn’t send. Please try again.'); return false; } C.toast(yes ? 'On your private calendar, and ' + q.who + ' has been told' : q.who + ' has been told'); return true; });
  }
  function click(e) {
    if (moved) { moved = false; e.preventDefault(); e.stopPropagation(); return; }
    var g = function (k) { var x = e.target.closest('[data-' + k + ']'); return x ? x.dataset[k] : null; }, v, q, x;
    if ((v = g('view'))) { view = v; try { localStorage.setItem('mlc-cal-view', v); } catch (z) { /* storage off */ } return draw(); }
    if ((v = g('nav')) != null) { cur = v === '0' ? new Date() : view === 'month' ? new Date(cur.getFullYear(), cur.getMonth() + +v, 1) : add(cur, +v * (view === 'week' ? 7 : view === 'day' ? 1 : 30)); mini = new Date(cur); return load(); }
    if ((v = g('mm'))) { mini = new Date(mini.getFullYear(), mini.getMonth() + +v, 1); return load(); }
    if ((v = g('pick'))) { cur = pd(v); mini = new Date(cur); return draw(); }
    if ((v = g('ev'))) { x = ev.filter(function (y) { return String(y.id) === v; })[0]; return x && details(x); }
    if ((v = g('w')) || (v = g('open'))) { q = find(v); return q && C.openSrc(q.src); }
    if ((v = g('goday'))) { cur = pd(v); mini = new Date(cur); view = 'day'; return draw(); }
    if ((v = g('skip'))) { skip(v); return draw(); }
    if ((v = g('add')) && (q = find(v))) return edit(draftOf(q));
    if ((v = g('yes')) && (q = find(v))) return edit(draftOf(q), null, { label: 'Accept and reply', go: function () { answer(q, true); } });
    if ((v = g('no')) && (q = find(v))) { var b = e.target.closest('[data-no]'); if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Send “no”?'; return; } b.disabled = true; return answer(q, false).then(function (ok) { if (ok) skip(q.k); load(); }); }
    if ((v = g('type'))) { var y = TYPES[v], n = new Date(), near = ymd(cur) === ymd(n) ? Math.min(1380, (n.getHours() + 1) * 60) : 540; return edit({ title: y[1] ? y[0] : '', day: ymd(cur), at: y[1] ? near : null, mins: y[1] || null }); }
    if (g('new') != null) return edit({ title: '', day: ymd(cur), at: ymd(cur) === ymd(new Date()) ? Math.min(1380, (new Date().getHours() + 1) * 60) : 540, mins: 30 });
    if (g('mail') != null) return mail();
    if (g('copybook') != null) return navigator.clipboard.writeText(C.bookLink()).then(function () { C.toast('Link copied'); }, function () { C.toast(C.bookLink()); });
    if ((x = e.target.closest('.cl-c')) && !e.target.closest('button')) return edit({ title: '', day: x.dataset.day, at: 540, mins: 30 });
    if ((x = e.target.closest('.cl-ta [data-day]')) && !e.target.closest('button')) return edit({ title: '', day: x.dataset.day, at: null });
  }
  function spot(X, Y, off) { var el = document.elementsFromPoint(X, Y).filter(function (n) { return n.matches && n.matches('.cl-col, .cl-c, .cl-ta [data-day]'); })[0]; if (!el) return null; if (!el.dataset.col) return { day: el.dataset.day, el: el, all: el.closest('.cl-ta') ? 1 : 0 }; var y = Y - el.getBoundingClientRect().top - (off || 0); return { day: el.dataset.col, el: el, at: Math.max(0, Math.min(1425, Math.round(y / PX * 4) * 15)) }; }
  function down(e) {
    moved = false; if (e.button || e.target.closest('.ib, .more, .n, .ask')) return; var b = e.target.closest('[data-ev], [data-type]'), col = e.target.closest('.cl-col'); if ((!b && !col) || (e.pointerType === 'touch' && !e.target.closest('[data-rz]'))) return;
    var x = b && b.dataset.ev ? ev.filter(function (y) { return String(y.id) === b.dataset.ev; })[0] : null, ty = b && b.dataset.type ? TYPES[b.dataset.type] : null, off = b && col ? e.clientY - b.getBoundingClientRect().top : 0;
    var s = { X: e.clientX, Y: e.clientY, id: e.pointerId, x: x, ty: ty, off: off, rz: !!e.target.closest('[data-rz]'), a: !b && col ? spot(e.clientX, e.clientY).at : null, col: col, to: null };
    var go = function (m) {
      if (!drag && Math.hypot(m.clientX - s.X, m.clientY - s.Y) < 5) return; m.preventDefault();
      if (!drag) { drag = s; document.body.classList.add('cl-dragging'); s.g = document.createElement('div'); if (b) b.classList.add('lift'); }
      if (s.rz) { var T = b.getBoundingClientRect().top, len = Math.max(15, Math.round((m.clientY - T) / PX * 4) * 15); s.len = Math.min(len, 1440 - mins(x.at_time)); b.style.height = s.len / 60 * PX - 2 + 'px'; b.querySelector('small').textContent = say(mins(x.at_time)) + ' – ' + say(mins(x.at_time) + s.len); return; }
      if (s.a != null) { var y = m.clientY - col.getBoundingClientRect().top, z = Math.max(0, Math.min(1440, Math.round(y / PX * 4) * 15)), lo = Math.min(s.a, z), hi = Math.max(s.a, z, lo + 15); s.g.className = 'cl-ghost'; s.g.style.cssText = 'top:' + lo / 60 * PX + 'px;height:' + (hi - lo) / 60 * PX + 'px'; s.g.textContent = say(lo) + ' – ' + say(hi); col.appendChild(s.g); s.to = { day: col.dataset.col, at: lo, len: hi - lo }; return; }
      var p = spot(m.clientX, m.clientY, s.off); host.querySelectorAll('.over').forEach(function (n) { n.classList.remove('over'); }); s.g.remove(); s.to = p; if (!p) return;
      if (p.at != null) { var L = x ? x.mins || 60 : ty[1] || 60; s.g.className = 'cl-ghost'; s.g.style.cssText = 'top:' + p.at / 60 * PX + 'px;height:' + L / 60 * PX + 'px'; s.g.textContent = (x ? x.title : ty[0]) + ' · ' + say(p.at); p.el.appendChild(s.g); } else p.el.classList.add('over');
    };
    var up = function (m) {
      removeEventListener('pointermove', go); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!drag) { if (s.a != null && m.type === 'pointerup') { var c = spot(m.clientX, m.clientY); if (c && c.at != null && !m.target.closest('[data-ev], .ask')) edit({ title: '', day: c.day, at: Math.floor(c.at / 30) * 30, mins: 30 }); } return; }
      drag = null; moved = true; setTimeout(function () { moved = false; }, 60); document.body.classList.remove('cl-dragging'); if (s.g) s.g.remove(); if (m.type === 'pointercancel') return draw();
      if (s.rz) return move(x, x.day, mins(x.at_time), s.len || x.mins || 60); if (!s.to) return draw(); var at = s.to.at != null ? s.to.at : null;
      if (s.a != null) { draw(); return edit({ title: '', day: s.to.day, at: at, mins: s.to.len }); }
      if (x) return move(x, s.to.day, at != null ? at : s.to.all ? null : mins(x.at_time), at != null || !s.to.all ? x.mins || 60 : null);
      draw(); edit({ title: ty[1] ? ty[0] : '', day: s.to.day, at: ty[1] ? (at != null ? at : 540) : null, mins: ty[1] || null });
    };
    addEventListener('pointermove', go, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  window.MLCCal = {
    when: when, fromEmail: fromEmail, readMail: function (raw) { var m = mime(String(raw || '')); return { subject: m.subject || '', from: m.from || '', text: m.text || plain(m.html || '') }; },
    // ctx: db, esc, ic, toast, me(), notes(), friends(), loadNotes(), openSrc(src, text), bookable(), bookLink(), hours() (the public calendar's side card)
    show: function (el, ctx, day, pub) {
      if (P !== !!pub) { hide = {}; seq++; } P = !!pub; mine(); C = ctx; if (host !== el) {
        host = el; try { view = localStorage.getItem('mlc-cal-view') || ''; } catch (e) { view = ''; } if (!VIEWS.some(function (v) { return v[0] === view; })) view = innerWidth < 700 ? 'list' : 'month';
        dlg = document.createElement('dialog'); document.body.appendChild(dlg); dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
        el.addEventListener('click', click); el.addEventListener('pointerdown', down); el.addEventListener('change', function (e) { var k = e.target.dataset.hide; if (k) { hide[k] = !e.target.checked; draw(); } });
        setInterval(function () { if (el.offsetParent && !dlg.open && !drag) draw(); }, 6e4);
      }
      if (day) { cur = pd(day); mini = new Date(cur); if (view === 'month') view = 'day'; } return load();
    },
    // from a message: opens the event if this message is on the calendar already
    draft: function (x) { ready.then(function () { var h = x.src && x.src.id && all.filter(function (y) { return y.src && y.src.t === x.src.t && y.src.id === x.src.id; })[0]; if (h) details(h); else edit(x); }); }, make: draftOf, redraw: draw
  };
})();
