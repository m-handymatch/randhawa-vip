// mylocalcircle.us: keep open pages on the latest build.
// Asks /api/mlc-ver when the tab comes back into view, when the page is restored from history, and every 10 minutes.
// If a newer build is out: a tab that was out of view reloads as it comes back; a tab in use shows a small "Refresh" bar instead,
// so nobody loses what they're typing or reading. Layouts and bookmarks live in the browser, so a reload keeps them.
(function () {
  var me = document.currentScript && (document.currentScript.src.match(/[?&]v=([^&]+)/) || [])[1];
  if (!me || window.top !== window) return;
  var last = 0, pending = false, wasHidden = false;
  function busy() {
    var a = document.activeElement;
    return document.body.classList.contains('editing') || !!document.querySelector('dialog[open]') ||
      (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || (a && a.isContentEditable);
  }
  function bar() {
    if (document.getElementById('mlc-fresh')) return;
    var b = document.createElement('div'); b.id = 'mlc-fresh'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>✨ mylocalcircle.us has been updated</span><button type="button">Refresh</button><button type="button" class="x" aria-label="Later">×</button>';
    b.querySelector('button').onclick = function () { location.reload(); };
    b.querySelector('.x').onclick = function () { b.remove(); };
    var st = document.createElement('style');
    st.textContent = '#mlc-fresh{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:99999;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 16px;border-radius:99px;background:#1E3F78;color:#fff;font:600 14px/1.2 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.25)}' +
      '#mlc-fresh button{border:0;border-radius:99px;padding:7px 14px;font:700 13px/1 system-ui,sans-serif;cursor:pointer;background:#fff;color:#1E3F78}#mlc-fresh .x{background:transparent;color:#fff;padding:7px 9px;font-size:18px}';
    document.head.appendChild(st); document.body.appendChild(b);
  }
  function act() {
    if (!pending) return;
    if (document.hidden) return;                       // wait until it's in view again
    if (wasHidden && !busy()) { location.reload(); return; }
    bar();
  }
  function check(force) {
    var now = Date.now(); if (!force && now - last < 60000) return; last = now;
    fetch('/api/mlc-ver', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && j.v && j.v !== me) { pending = true; act(); }
    }).catch(function () {});
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { wasHidden = true; return; }
    if (pending) act(); else check();
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { wasHidden = true; check(true); } });
  setInterval(function () { if (!document.hidden) { wasHidden = false; check(true); } }, 10 * 60 * 1000);
  setTimeout(function () { check(true); }, 5000);
})();
