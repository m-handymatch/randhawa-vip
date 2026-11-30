// localconnect.site/doctors.html: the Find a doctor results page, opened in a new tab from the
// "Find a doctor" card on the home page. Signs in from the saved session, then fills the
// search form from the link (q, field, spec, hosp, hname, miles, medicare) before doctors.js runs.
(function () {
  var db = window.supabase.createClient('https://pipzvzxcfvsxyiwmqpyv.supabase.co', 'sb_publishable_lt-qIsIQf8oXzk-P6b4mAQ_2BwK15ZN');
  var state = { user: null, profile: null };
  window.RV = { db: db, state: state };
  var $ = function (id) { return document.getElementById(id); };
  var P = new URLSearchParams(location.search);

  function sel(id, value, label) {
    var s = $(id); if (!value) return;
    if (!Array.prototype.some.call(s.options, function (o) { return o.value === value; })) s.add(new Option(label || value, value));
    s.value = value;
  }
  if (P.get('field')) $('doc-field').value = P.get('field');
  if (P.get('q')) $('doc-q').value = P.get('q');
  if (P.get('miles')) $('doc-miles').value = P.get('miles');
  if (P.get('medicare') === '1') $('doc-medicare').checked = true;
  sel('doc-spec', P.get('spec'));
  sel('doc-hosp', P.get('hosp'), P.get('hname'));

  db.auth.getSession().then(function (r) {
    var session = r.data && r.data.session;
    if (!session) { $('dp-signin').hidden = false; $('doctors').hidden = true; return; }
    state.user = session.user;
    return db.from('profiles').select('display_name, zip, nearby_places').eq('id', session.user.id).maybeSingle().then(function (p) {
      state.profile = p.data || { zip: null };
      document.dispatchEvent(new CustomEvent('rv:area-changed'));
    });
  });
})();
