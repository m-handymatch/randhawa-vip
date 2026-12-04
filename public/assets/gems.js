// Hidden gems near the member's town: museums, landmarks, historic places and outdoor spots
// within about 6 miles, from Wikipedia's free API (articles that have map coordinates).
// window.LCGems.open({ city, state, lat, lon, key }) shows them in a dialog, grouped like a guide.
(function () {
  var API = 'https://en.wikipedia.org/w/api.php?';
  var CACHE_DAYS = 7;

  // Description and title words decide the group; places that are just towns, schools or roads are left out.
  var SKIP = /\b(city|town|village|borough|township|census[- ]designated|unincorporated|community|neighbou?rhood|suburb|county|district|school|college|university|high school|elementary|middle school|highway|interstate|road|street|avenue|boulevard|interchange|freeway|route|railway station|rail station|train station|bus station|publisher|foundation|nonprofit organization|charity|software|website|church congregation|census tract|radio station|television station|tv station|company|corporation|hospital|medical center|shopping (mall|center)|apartment|office building|power station|substation|water tower|sewage|prison|jail|police|fire station|post office|cell tower|airport|airfield|census|zip code|election|stadium seat)\b/i;
  var GROUPS = [
    { id: 'culture', title: 'Quirky culture', icon: '🎭',
      re: /\b(museum|gallery|art|arts|meteorite|rotating|wind turbine|film studio|movie ranch|parapsycholog\w*|theat(er|re)|opera|music|venue|library|zoo|aquarium|observatory|planetarium|winery|vineyard|brewery|distillery|institute|cultural|festival|studio|amusement|carousel|statue|sculpture|mural|tower|lighthouse|bridge)\b/i },
    { id: 'history', title: 'Hidden history', icon: '🏛️',
      re: /\b(historic|history|historical|land grant|rancho|former settlement|former|defunct|military base|air force|naval|army|shipwreck|rail accident|disaster|national register|nrhp|landmark|house|mansion|homestead|ranch|farm|mill|barn|cemetery|graveyard|monument|memorial|fort|mission|battle|archaeolog\w*|ruins?|site|depot|church|chapel|temple|synagogue|inn|tavern|hotel|schoolhouse|log cabin|built in \d{4}|\d{4}s?)\b/i },
    { id: 'outdoors', title: 'Outdoors', icon: '🌲',
      re: /\b(park|preserve|reserve|trail|lake|river|creek|beach|bay|falls|waterfall|mountain|peak|hill|bluff|valley|canyon|forest|woods|garden|arboretum|wildlife|refuge|marsh|wetlands?|ridge|nature reserve|open space preserve|island|state park|open space|campground|ski|golf)\b/i }
  ];

  function qs(o) { return Object.keys(o).map(function (k) { return k + '=' + encodeURIComponent(o[k]); }).join('&'); }
  function getJSON(u) { return fetch(u, { credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function miles(lat1, lon1, lat2, lon2) {
    var R = 3958.8, r = Math.PI / 180, dLat = (lat2 - lat1) * r, dLon = (lon2 - lon1) * r;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(a));
  }
  // One or two whole sentences, at most ~240 characters.
  function blurb(text) {
    text = String(text || '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').trim();
    var raw = text.match(/[^.!?]+[.!?]+["')\]]?/g) || [text], parts = [];
    // Keep "Paul N. Smith", "St. Vincent", "U.S. Army" together.
    raw.forEach(function (bit) {
      if (parts.length && /(?:\b[A-Z]|\b(?:St|Mt|Ft|Dr|Jr|Sr|Inc|Co|Corp|Mr|Mrs|Ms|No|vs|U\.S|D\.C))\.$/.test(parts[parts.length - 1].trim())) parts[parts.length - 1] += bit;
      else parts.push(bit);
    });
    var out = '';
    for (var i = 0; i < parts.length; i++) {
      var next = (out + ' ' + parts[i].trim()).trim();
      if (out && next.length > 240) break;
      out = next;
      if (out.length > 140) break;
    }
    return out.length > 260 ? out.slice(0, 257).replace(/\s+\S*$/, '') + '…' : out;
  }

  // Parks, preserves and landmarks come before the many creeks, rivers and tiny islands near most towns.
  function rank(p) { return p.dist + (/\b(river|creek|stream|island|slough|channel)\b/i.test(p.description || '') ? 4 : 0); }

  function find(opts) {
    var key = 'lc-gems2:' + (opts.key || opts.lat.toFixed(2) + ',' + opts.lon.toFixed(2));
    try {
      var c = JSON.parse(localStorage.getItem(key) || 'null');
      if (c && Date.now() - c.at < CACHE_DAYS * 864e5) return Promise.resolve(c.groups);
    } catch (e) { /* storage off */ }
    return getJSON(API + qs({
      action: 'query', format: 'json', formatversion: 2, origin: '*',
      generator: 'geosearch', ggscoord: opts.lat + '|' + opts.lon, ggsradius: 10000, ggslimit: 100,
      prop: 'description|coordinates|pageprops|info', colimit: 'max', ppprop: 'disambiguation', inprop: 'url'
    })).then(function (r) {
      var pages = (r && r.query && r.query.pages || []).filter(function (p) {
        if (!p.coordinates || !p.coordinates[0] || (p.pageprops && 'disambiguation' in p.pageprops)) return false;
        var label = p.title + ' — ' + (p.description || '');
        if (opts.city && p.title.toLowerCase().indexOf(opts.city.toLowerCase() + ',') === 0) return false; // the town itself
        return !SKIP.test(p.description || '') && !/^List of /.test(p.title) && label.length > 3;
      });
      pages.forEach(function (p) {
        p.dist = miles(opts.lat, opts.lon, p.coordinates[0].lat, p.coordinates[0].lon);
        var label = p.title + ' ' + (p.description || '');
        // Culture first (a museum in a historic house is culture), then history, then outdoors.
        for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i].re.test(label)) { p.group = GROUPS[i].id; break; }
      });
      var picked = [];
      GROUPS.forEach(function (g) {
        picked = picked.concat(pages.filter(function (p) { return p.group === g.id; })
          .sort(function (a, b) { return rank(a) - rank(b); }).slice(0, 6));
      });
      if (!picked.length) return [];
      var ids = picked.map(function (p) { return p.pageid; });
      var chunks = [];
      for (var i = 0; i < ids.length; i += 20) chunks.push(ids.slice(i, i + 20));
      return Promise.all(chunks.map(function (c) {
        return getJSON(API + qs({ action: 'query', format: 'json', formatversion: 2, origin: '*', pageids: c.join('|'),
          prop: 'extracts', exintro: 1, explaintext: 1, exsentences: 3, exlimit: 20 }));
      })).then(function (res) {
        var ext = {};
        res.forEach(function (r) { (r && r.query && r.query.pages || []).forEach(function (p) { ext[p.pageid] = p.extract; }); });
        return GROUPS.map(function (g) {
          return { id: g.id, title: g.title, icon: g.icon, items: picked.filter(function (p) { return p.group === g.id; }).map(function (p) {
            return { title: p.title.replace(/ \([^)]*\)$/, ''), url: p.fullurl, dist: Math.round(p.dist * 10) / 10,
              text: blurb(ext[p.pageid]) || (p.description ? p.description.charAt(0).toUpperCase() + p.description.slice(1) + '.' : '') };
          }).filter(function (x) { return x.text; }) };
        }).filter(function (g) { return g.items.length; });
      });
    }).then(function (groups) {
      try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), groups: groups })); } catch (e) { /* storage full or off */ }
      return groups;
    });
  }

  var dlg = null;
  function dialog() {
    if (dlg) return dlg;
    dlg = el('dialog', 'studio gems-dialog'); dlg.setAttribute('aria-labelledby', 'gems-title');
    var head = el('div', 'studio-head');
    var h = el('h2', null, 'Hidden gems'); h.id = 'gems-title';
    var x = el('button', 'studio-close', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', function () { dlg.close(); });
    head.append(h, x);
    var body = el('div', 'gems-body');
    dlg.append(head, body);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    document.body.appendChild(dlg);
    return dlg;
  }

  // Top 6: Google's best-rated places (things to do, or places to eat) when the site has a Google key;
  // otherwise the first picks from the Wikipedia guide below.
  function stars(r) { return '★ ' + (Math.round(r * 10) / 10).toFixed(1); }
  function topBlock(opts, wikiGroups) {
    var box = el('section', 'top6');
    var head = el('div', 'top6-head');
    head.appendChild(el('h3', null, 'Top 6'));
    var tabs = el('div', 'top6-tabs'); tabs.setAttribute('role', 'tablist');
    var list = el('ol', 'top6-list'), note = el('p', 'top6-note');
    var kinds = [['see', 'Things to do'], ['eat', 'Places to eat']];
    function show(kind) {
      [].forEach.call(tabs.children, function (b) { var on = b.dataset.kind === kind; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
      list.innerHTML = ''; note.textContent = '';
      list.appendChild(el('li', 'top6-wait', 'Finding the best-rated places…'));
      var ck = 'lc-top:' + (opts.key || '') + ':' + kind, cached = null;
      try { cached = JSON.parse(sessionStorage.getItem(ck) || 'null'); } catch (e) { cached = null; }
      (cached ? Promise.resolve(cached) : opts.top ? opts.top(kind) : Promise.resolve({ ready: false })).then(function (res) {
        list.innerHTML = '';
        if (res && res.ready && res.places && res.places.length) {
          try { sessionStorage.setItem(ck, JSON.stringify(res)); } catch (e) { /* storage off */ }
          res.places.forEach(function (p) {
            var li = el('li');
            var a = el('a', 'top6-name', p.name); a.href = p.url; a.target = '_blank'; a.rel = 'noopener';
            li.appendChild(a);
            var meta = el('span', 'top6-meta');
            meta.appendChild(el('span', 'top6-stars', stars(p.rating)));
            meta.appendChild(document.createTextNode(' (' + Number(p.reviews).toLocaleString() + ')' + (p.price ? ' · ' + p.price : '') + (p.type ? ' · ' + p.type : '') + (p.dist != null ? ' · ' + (p.dist < 0.2 ? 'in town' : p.dist + ' mi') : '')));
            li.appendChild(meta);
            list.appendChild(li);
          });
          note.innerHTML = 'Ranked by rating and number of reviews on <a href="https://maps.google.com/" target="_blank" rel="noopener">Google Maps</a>.';
          return;
        }
        // No Google results: the guide's own top picks (things to do only).
        if (kind === 'eat') { list.appendChild(el('li', 'top6-wait', 'Restaurant picks aren’t available yet.')); return; }
        var picks = [];
        for (var i = 0; picks.length < 6 && i < 6; i++) wikiGroups.forEach(function (g) { if (g.items[i] && picks.length < 6) picks.push(g.items[i]); });
        if (!picks.length) { list.appendChild(el('li', 'top6-wait', 'No picks found nearby.')); return; }
        picks.forEach(function (it) {
          var li = el('li');
          var a = el('a', 'top6-name', it.title); a.href = it.url; a.target = '_blank'; a.rel = 'noopener';
          li.appendChild(a);
          li.appendChild(el('span', 'top6-meta', it.dist < 0.2 ? 'In town' : it.dist + ' mi away'));
          list.appendChild(li);
        });
        note.textContent = 'From Wikipedia.';
      }, function () { list.innerHTML = ''; list.appendChild(el('li', 'top6-wait', 'Couldn’t load the top 6 right now. Try again in a minute.')); });
    }
    kinds.forEach(function (k) {
      var b = el('button', 'top6-tab', k[1]); b.type = 'button'; b.dataset.kind = k[0]; b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { show(k[0]); });
      tabs.appendChild(b);
    });
    head.appendChild(tabs);
    box.append(head, list, note);
    show('see');
    return box;
  }

  function open(opts) {
    var d = dialog(), body = d.querySelector('.gems-body');
    d.querySelector('#gems-title').textContent = 'Top 6 near ' + (opts.city || 'you');
    body.innerHTML = '';
    body.appendChild(el('p', 'gems-loading', 'Looking for the best places nearby…'));
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    find(opts).catch(function () { return []; }).then(function (groups) {
      body.innerHTML = '';
      body.appendChild(topBlock(opts, groups));
      if (!groups.length) return;
      body.appendChild(el('h3', 'gems-title2', 'Hidden gems'));
      body.appendChild(el('p', 'gems-intro', 'Places within about 6 miles that have their own Wikipedia article. Check hours before you go.'));
      groups.forEach(function (g) {
        var sec = el('section', 'gems-group');
        sec.appendChild(el('h3', null, g.icon + ' ' + g.title));
        var ul = el('ul', 'gems-list');
        g.items.forEach(function (it) {
          var li = el('li');
          var p = el('p');
          p.appendChild(el('strong', null, it.title + ': '));
          p.appendChild(document.createTextNode(it.text + ' '));
          var src = el('a', 'gems-src', 'Wikipedia'); src.href = it.url; src.target = '_blank'; src.rel = 'noopener';
          src.title = 'Read more about ' + it.title + ' on Wikipedia';
          p.appendChild(src);
          li.appendChild(p);
          li.appendChild(el('span', 'gems-dist', it.dist < 0.2 ? 'In town' : it.dist + ' mi away'));
          ul.appendChild(li);
        });
        sec.appendChild(ul);
        body.appendChild(sec);
      });
      var foot = el('p', 'gems-credit');
      foot.innerHTML = 'Descriptions from <a href="https://en.wikipedia.org/" target="_blank" rel="noopener">Wikipedia</a>, shared under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener license">CC BY-SA 4.0</a>.';
      body.appendChild(foot);
    });
  }

  window.LCGems = { open: open, find: find };
})();
