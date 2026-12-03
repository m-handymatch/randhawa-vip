/* Voice to text: a "Speak" button (microphone icon) under every text box (textarea) on the page.
   Uses the browser's own speech recognition (Chrome, Edge, Safari). Where the browser
   can't do it, no button is shown. Add data-novoice to a textarea to leave it out. */
(function () {
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) return;
  var active = null; // { rec, ta, btn }

  function stop() {
    if (!active) return;
    try { active.rec.stop(); } catch (e) { /* ignore */ }
  }

  function setBtn(btn, on, text) {
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.querySelector('.vt-label').textContent = text || (on ? 'Listening… tap to stop' : 'Speak');
  }

  function start(ta, btn) {
    if (active) { var same = active.ta === ta; stop(); if (same) return; }
    var rec = new Rec();
    rec.lang = document.documentElement.lang || navigator.language || 'en-US';
    rec.continuous = true;
    rec.interimResults = true;
    var base = ta.value, joiner = base && !/\s$/.test(base) ? ' ' : '';
    var finalText = '';
    var max = ta.maxLength > 0 ? ta.maxLength : Infinity;
    active = { rec: rec, ta: ta, btn: btn };
    setBtn(btn, true);
    rec.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t; else interim += t;
      }
      var said = (finalText + interim).replace(/\s+/g, ' ').trim();
      if (said && !base) said = said.charAt(0).toUpperCase() + said.slice(1);
      ta.value = (base + joiner + said).slice(0, max);
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      if (ta.value.length >= max) stop();
    };
    rec.onerror = function (e) {
      var msg = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Allow the microphone to use this'
        : e.error === 'no-speech' ? 'Didn’t hear anything, try again' : null;
      if (msg) { setBtn(btn, false, msg); setTimeout(function () { if (!btn.classList.contains('is-on')) setBtn(btn, false); }, 3500); }
    };
    rec.onend = function () {
      if (active && active.rec === rec) active = null;
      if (btn.classList.contains('is-on')) setBtn(btn, false);
      ta.dispatchEvent(new Event('change', { bubbles: true }));
    };
    try { rec.start(); } catch (e) { active = null; setBtn(btn, false); }
  }

  function add(ta) {
    if (ta.dataset.voice === 'on' || ta.hasAttribute('data-novoice') || ta.readOnly || ta.disabled) return;
    ta.dataset.voice = 'on';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vt-btn';
    btn.title = 'Talk instead of typing';
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = '<svg class="vt-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg><span class="vt-label">Speak</span>';
    btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); start(ta, btn); });
    var slot = ta.dataset.voiceSlot && document.getElementById(ta.dataset.voiceSlot);
    if (slot) slot.prepend(btn); else ta.insertAdjacentElement('afterend', btn);
  }

  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.tagName === 'TEXTAREA') add(root);
    root.querySelectorAll('textarea').forEach(add);
  }

  var css = document.createElement('style');
  css.textContent =
    '.vt-btn{display:inline-flex;align-items:center;gap:6px;margin-top:6px;padding:5px 12px;border-radius:999px;' +
    'border:1px solid #C9D3DD;background:#fff;color:#14284B;font:600 13px/1.2 inherit;font-family:inherit;cursor:pointer;width:auto;min-height:0;box-shadow:none}' +
    '.vt-btn:hover{background:#F1F5F9}' +
    '.vt-btn.is-on{background:#FDECEC;border-color:#E25555;color:#B42318}' +
    '.vt-btn.is-on .vt-ico{animation:vt-pulse 1s ease-in-out infinite}' +
    '@keyframes vt-pulse{50%{transform:scale(1.25)}}' +
    'label > .vt-btn{align-self:flex-start}';
  document.head.appendChild(css);

  function init() {
    scan(document.body);
    new MutationObserver(function (list) {
      list.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scan(n); }); });
    }).observe(document.body, { childList: true, subtree: true });
    // Stop listening when a dialog closes or the page is hidden.
    document.addEventListener('close', stop, true);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
