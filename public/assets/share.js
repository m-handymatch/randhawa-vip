/* Share a link: the phone's share menu where there is one, otherwise a small menu with
   Text, Email, Facebook and Copy link. LCShare.open({ title, text, url }, anchorElement). */
(function () {
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var css = document.createElement('style');
  css.textContent =
    '.lcs-menu{position:fixed;z-index:9999;min-width:220px;background:#fff;border-radius:14px;box-shadow:0 12px 32px rgba(15,23,42,.25);padding:8px;display:grid;gap:2px;font-family:inherit}' +
    '.lcs-menu a,.lcs-menu button{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;border:0;background:none;font-family:inherit;font-weight:600;font-size:15px;line-height:1.2;color:#14284B;text-decoration:none;cursor:pointer;text-align:left}' +
    '.lcs-menu a:hover,.lcs-menu button:hover{background:#F1F5F9}' +
    '.lcs-menu .lcs-h{font-size:12px;color:#64748B;padding:6px 12px 4px;font-weight:600}' +
    '.lcs-back{position:fixed;inset:0;z-index:9998}';
  document.head.appendChild(css);
  function close() { var m = document.querySelector('.lcs-menu'), b = document.querySelector('.lcs-back'); if (m) m.remove(); if (b) b.remove(); }
  function open(d, anchor) {
    var url = d.url, msg = (d.text ? d.text + ' ' : '') + url;
    if (navigator.share && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) {
      navigator.share({ title: d.title || '', text: d.text || '', url: url }).catch(function () {});
      return;
    }
    close();
    var back = el('div', 'lcs-back'); back.addEventListener('click', close);
    var m = el('div', 'lcs-menu'); m.setAttribute('role', 'menu');
    m.appendChild(el('div', 'lcs-h', d.heading || 'Share'));
    var sms = el('a', null, '💬 Text message'); sms.href = 'sms:?&body=' + encodeURIComponent(msg);
    var mail = el('a', null, '✉️ Email'); mail.href = 'mailto:?subject=' + encodeURIComponent(d.title || 'LocalConnect') + '&body=' + encodeURIComponent(msg);
    var fb = el('a', null, '📘 Facebook'); fb.href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url); fb.target = '_blank'; fb.rel = 'noopener';
    var copy = el('button', null, '🔗 Copy link'); copy.type = 'button';
    copy.addEventListener('click', function () {
      var done = function () { copy.textContent = '✅ Link copied'; setTimeout(close, 900); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link:', url); close(); });
      else { window.prompt('Copy this link:', url); close(); }
    });
    [sms, mail, fb].forEach(function (a) { a.addEventListener('click', function () { setTimeout(close, 300); }); });
    m.append(sms, mail, fb, copy);
    document.body.append(back, m);
    var r = anchor ? anchor.getBoundingClientRect() : { left: 20, bottom: 80, top: 60 };
    var top = r.bottom + 8, left = Math.min(r.left, window.innerWidth - 240);
    if (top + m.offsetHeight > window.innerHeight - 10) top = Math.max(10, r.top - m.offsetHeight - 8);
    m.style.top = top + 'px'; m.style.left = Math.max(10, left) + 'px';
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });
  }
  window.LCShare = { open: open, close: close };
})();
