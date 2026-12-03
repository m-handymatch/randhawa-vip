// Admin page extras: every card folds to a short summary (click its title to open), and the
// Marketing kit's printable flyer with a QR code.
(function () {
  var $ = function (id) { return document.getElementById(id); };

  // ---------- Fold / unfold cards ----------
  var KEY = 'lc-admin-open';
  var open = {};
  try { open = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { open = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(open)); } catch (e) { /* private mode */ } }
  [].slice.call(document.querySelectorAll('#app .card')).forEach(function (card) {
    var head = card.querySelector('.card-head'), h2 = head && head.querySelector('h2');
    if (!head || !h2) return;
    var id = h2.id || h2.textContent;
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'fold-btn';
    btn.setAttribute('aria-controls', card.id || '');
    head.insertBefore(btn, head.firstChild);
    function set(on) {
      card.classList.toggle('is-folded', !on);
      btn.setAttribute('aria-expanded', String(on));
      btn.setAttribute('aria-label', (on ? 'Fold ' : 'Open ') + h2.textContent);
      btn.textContent = on ? '▾' : '▸';
    }
    // Cards marked data-open start open the first time.
    set(id in open ? !!open[id] : card.hasAttribute('data-open'));
    function toggle() { var on = card.classList.contains('is-folded'); open[id] = on; save(); set(on); }
    btn.addEventListener('click', toggle);
    h2.addEventListener('click', toggle);
    h2.style.cursor = 'pointer';
  });

  // ---------- Printable flyer ----------
  var form = $('mk-form');
  if (!form) return;
  function slugTown(t) {
    var m = /^(.*?),\s*([A-Za-z]{2})$/.exec(String(t).trim());
    if (!m) return null;
    return m[1].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + m[2].toLowerCase();
  }
  function link() {
    var v = $('mk-link').value, t = $('mk-town').value;
    if (v === 'town' && slugTown(t)) return 'https://localconnect.site/town/' + slugTown(t);
    if (v === 'home') return 'https://localconnect.site/';
    return 'https://localconnect.site/?join=1';
  }
  function qrSvg(url) {
    if (!window.qrcode) return '<div class="fl-noqr">' + url + '</div>';
    var q = window.qrcode(0, 'M'); q.addData(url); q.make();
    return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function flyer() {
    var town = $('mk-town').value.trim() || 'your town', head = $('mk-head').value.trim() || 'Meet your neighbors', url = link();
    var shortUrl = url.replace(/^https:\/\//, '');
    return '<div class="fl">' +
      '<div class="fl-top"><img src="/assets/logo-192.png" alt=""><span>localconnect<b>.site</b></span></div>' +
      '<h1>' + esc(head) + '</h1>' +
      '<p class="fl-town">in ' + esc(town) + '</p>' +
      '<ul class="fl-list"><li>🏷️ Garage &amp; estate sales near you</li><li>🥕 Farmers markets &amp; local events</li><li>🛠️ Trusted local pros: plumbers, gardeners, cleaners</li><li>🏡 Your own free neighbor page in 2 minutes</li></ul>' +
      '<div class="fl-qr">' + qrSvg(url) + '</div>' +
      '<p class="fl-scan">Scan with your phone camera</p>' +
      '<p class="fl-url">' + esc(shortUrl) + '</p>' +
      '<p class="fl-free">Free for neighbors. No ads from strangers.</p>' +
    '</div>';
  }
  function draw() {
    $('mk-preview').innerHTML = flyer();
    $('mk-url').textContent = 'QR code opens ' + link();
  }
  form.addEventListener('input', draw);
  form.addEventListener('change', draw);
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  draw();

  var PRINT_CSS =
    '@page{size:letter;margin:0.4in}*{box-sizing:border-box}body{margin:0;font-family:"Public Sans",Arial,sans-serif;color:#14284B}' +
    '.sheet{display:grid;gap:0.3in;height:10.1in}.sheet.n1{grid-template-columns:1fr}.sheet.n2{grid-template-rows:1fr 1fr}.sheet.n4{grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}' +
    '.fl{border:3px solid #2F8F4E;border-radius:22px;padding:4% 6%;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;background:linear-gradient(180deg,#F3FBF4,#fff 45%)}' +
    '.fl-top{display:flex;align-items:center;gap:8px;font-weight:700;font-size:var(--fs-top)}.fl-top img{width:var(--logo);height:var(--logo)}.fl-top b{color:#2F8F4E}' +
    '.fl h1{font-family:Newsreader,Georgia,serif;font-size:var(--fs-h);margin:.25em 0 0;line-height:1.05}.fl-town{font-size:var(--fs-town);margin:.1em 0 .5em;color:#2F8F4E;font-weight:700}' +
    '.fl-list{list-style:none;padding:0;margin:0 0 .6em;font-size:var(--fs-li);line-height:1.55;text-align:left}' +
    '.fl-qr{width:var(--qr);height:var(--qr)}.fl-qr svg{width:100%;height:100%}.fl-scan{margin:.3em 0 0;font-weight:700;font-size:var(--fs-li)}' +
    '.fl-url{margin:.15em 0 0;font-size:var(--fs-url);color:#334155}.fl-free{margin:.4em 0 0;font-size:var(--fs-url);color:#64748B}' +
    '.n1 .fl{--fs-top:20px;--logo:44px;--fs-h:64px;--fs-town:32px;--fs-li:22px;--qr:2.6in;--fs-url:16px}' +
    '.n2 .fl{--fs-top:15px;--logo:30px;--fs-h:40px;--fs-town:22px;--fs-li:15px;--qr:1.5in;--fs-url:12px}' +
    '.n4 .fl{--fs-top:11px;--logo:22px;--fs-h:24px;--fs-town:14px;--fs-li:10.5px;--qr:1.25in;--fs-url:9px;padding:5%}';
  $('mk-print').addEventListener('click', function () {
    var n = Number($('mk-copies').value) || 1, one = flyer(), body = '';
    for (var i = 0; i < n; i++) body += one;
    var w = window.open('', '_blank');
    if (!w) { $('mk-url').textContent = 'Allow pop-ups for this page to print the flyer.'; return; }
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>LocalConnect flyer</title>' +
      '<base href="' + location.origin + '/">' +
      '<link href="https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,700&family=Public+Sans:wght@400;700&display=swap" rel="stylesheet">' +
      '<style>' + PRINT_CSS + '</style></head><body><div class="sheet n' + n + '">' + body + '</div>' +
      '<script>window.onload=function(){setTimeout(function(){window.print();},400);};<\/script></body></html>');
    w.document.close();
  });
})();
