// Top stories panel: today's world and U.S. headlines (via /api/top-stories, cached 20 minutes).
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  if (!$('top-stories')) return;
  var edition = 'world', loaded = {}, timer = null;
  try { edition = localStorage.getItem('rv-top-edition') === 'us' ? 'us' : 'world'; } catch (e) { /* storage off */ }

  function ago(iso) {
    var t = Date.parse(iso || ''); if (isNaN(t)) return '';
    var m = Math.max(1, Math.round((Date.now() - t) / 60000));
    if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60); if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
    var d = Math.round(h / 24); return d + (d === 1 ? ' day ago' : ' days ago');
  }
  function a(href, text) {
    var l = document.createElement('a'); l.href = href; l.target = '_blank'; l.rel = 'noopener noreferrer'; l.textContent = text; return l;
  }
  function draw(stories) {
    var list = $('top-stories'); list.innerHTML = '';
    $('top-loading').hidden = true;
    $('top-empty').hidden = stories.length > 0;
    stories.slice(0, 25).forEach(function (s) {
      var li = document.createElement('li'); li.className = 'story no-image';
      var box = document.createElement('div');
      var h3 = document.createElement('h3'); h3.appendChild(a(s.link, s.title));
      var from = document.createElement('p'); from.className = 'from';
      from.textContent = [s.source, ago(s.published)].filter(Boolean).join(', ');
      box.append(h3, from);
      if (s.also && s.also.length) {
        var also = document.createElement('p'); also.className = 'also';
        also.appendChild(document.createTextNode('Also from '));
        s.also.slice(0, 3).forEach(function (x, i) {
          if (i) also.appendChild(document.createTextNode(', '));
          also.appendChild(a(x.link, x.source.replace(/ - .*$/, '').replace(/ – .*$/, '')));
        });
        box.appendChild(also);
      }
      li.appendChild(box); list.appendChild(li);
    });
  }
  function load(force) {
    var ed = edition;
    if (loaded[ed] && !force) { draw(loaded[ed]); return; }
    if (!loaded[ed]) { $('top-loading').hidden = false; $('top-empty').hidden = true; $('top-stories').innerHTML = ''; }
    fetch('/api/top-stories?edition=' + ed).then(function (r) { return r.ok ? r.json() : { stories: [] }; })
      .then(function (d) { loaded[ed] = d.stories || []; if (ed === edition) draw(loaded[ed]); })
      .catch(function () { if (ed === edition) draw(loaded[ed] || []); });
  }
  function setEdition(ed) {
    edition = ed;
    try { localStorage.setItem('rv-top-edition', ed); } catch (e) { /* storage off */ }
    document.querySelectorAll('.top-seg .seg-btn').forEach(function (b) {
      var on = b.getAttribute('data-edition') === ed;
      b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    load(false);
  }
  document.querySelectorAll('.top-seg .seg-btn').forEach(function (b) {
    b.addEventListener('click', function () { setEdition(b.getAttribute('data-edition')); });
  });
  setEdition(edition);
  // Fresh headlines every 20 minutes while the page is open.
  timer = setInterval(function () { loaded = {}; load(true); }, 20 * 60 * 1000);
})();
