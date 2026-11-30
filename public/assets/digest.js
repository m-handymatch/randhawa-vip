// localconnect.site: the "Weekly email" setting (turn on/off, preview this week's email).
// The email itself is built and sent by the weekly-digest edge function.
(function () {
  var RV = window.RV;
  if (!RV) return;
  var db = RV.db, state = RV.state;
  var $ = function (id) { return document.getElementById(id); };
  function hint(t, kind) { var h = $('dg-hint'); h.textContent = t || ''; h.className = 'hint' + (kind ? ' ' + kind : ''); }

  document.addEventListener('rv:area-changed', function () { if (state.user) $('top-digest').hidden = false; });
  document.addEventListener('rv:signed-out', function () { $('top-digest').hidden = true; if ($('dg-dialog').open) $('dg-dialog').close(); });

  $('digest-open').addEventListener('click', function () {
    var d = $('dg-dialog');
    hint(''); $('dg-frame').hidden = true;
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    $('dg-on').disabled = true;
    db.rpc('my_digest').then(function (r) { $('dg-on').checked = !!r.data; $('dg-on').disabled = false; });
  });
  $('dg-close').addEventListener('click', function () { $('dg-dialog').close(); });
  $('dg-dialog').addEventListener('click', function (e) { if (e.target === this) this.close(); });

  $('dg-on').addEventListener('change', function () {
    var on = this.checked, box = this; box.disabled = true;
    db.rpc('set_digest', { p_on: on }).then(function (r) {
      if (r.error) throw r.error;
      hint(on ? 'You’re signed up. Your first email arrives Saturday morning.' : 'Weekly email turned off.', 'ok');
    }).catch(function () { box.checked = !on; hint('Couldn’t save. Try again.', 'bad'); })
      .finally(function () { box.disabled = false; });
  });

  $('dg-preview').addEventListener('click', function () {
    var btn = this; btn.disabled = true; hint('Putting this week’s email together…');
    db.functions.invoke('weekly-digest', { body: { preview: true } }).then(function (r) {
      if (r.error || !r.data || !r.data.html) throw r.error || new Error('empty');
      var f = $('dg-frame'); f.srcdoc = r.data.html; f.hidden = false;
      hint('Subject: ' + r.data.subject);
    }).catch(function () { hint('Couldn’t make a preview right now.', 'bad'); })
      .finally(function () { btn.disabled = false; });
  });
})();
