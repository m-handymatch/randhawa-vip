// Hidden gems near the member's town: museums, landmarks, historic places and outdoor spots
// within about 6 miles, from Wikipedia's free API (articles that have map coordinates).
// Also the Top six (Google ratings, through the top-spots function) for things to do and places to eat.
// window.LCGems.open(kind, { city, state, lat, lon, key, top(kind) }) with kind 'see', 'eat' or 'quirky'.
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
    var key = 'lc-gems3:' + (opts.key || opts.lat.toFixed(2) + ',' + opts.lon.toFixed(2));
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
          prop: 'extracts|pageimages', exintro: 1, explaintext: 1, exsentences: 3, exlimit: 20,
          piprop: 'thumbnail', pithumbsize: 480, pilimit: 20, pilicense: 'any' }));
      })).then(function (res) {
        var ext = {}, img = {};
        res.forEach(function (r) { (r && r.query && r.query.pages || []).forEach(function (p) {
          ext[p.pageid] = p.extract;
          // Photos only, not maps, flags, logos or seals.
          var t = p.thumbnail && p.thumbnail.source;
          if (t && /\.(jpe?g|png|webp)/i.test(t) && !/map|locator|flag|logo|seal|coat_of_arms|svg/i.test(t)) img[p.pageid] = t;
        }); });
        return GROUPS.map(function (g) {
          return { id: g.id, title: g.title, icon: g.icon, items: picked.filter(function (p) { return p.group === g.id; }).map(function (p) {
            return { title: p.title.replace(/ \([^)]*\)$/, ''), url: p.fullurl, dist: Math.round(p.dist * 10) / 10, img: img[p.pageid] || null,
              text: blurb(ext[p.pageid]) || (p.description ? p.description.charAt(0).toUpperCase() + p.description.slice(1) + '.' : '') };
          }).filter(function (x) { return x.text; }) };
        }).filter(function (g) { return g.items.length; });
      });
    }).then(function (groups) {
      try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), groups: groups })); } catch (e) { /* storage full or off */ }
      return groups;
    });
  }

  // ---------- The three guides: Top six things to do · Places to eat · Quirky culture ----------
  var LOOK = {
    see: { title: 'Top six things to do', kicker: 'Best rated near', cls: 'see', emoji: '🧭' },
    eat: { title: 'Places to eat', kicker: 'Top six tables near', cls: 'eat', emoji: '🍽️' },
    quirky: { title: 'Quirky culture', kicker: 'Hidden gems & history near', cls: 'quirky', emoji: '🎭' },
    all: { title: 'Top 6 & hidden gems', kicker: 'Your guide to', cls: 'all', emoji: '✨' },
    dentist: { title: 'Find a dentist', kicker: 'Top six dentists near', cls: 'dentist', emoji: '🦷', none: 'Dentist picks' },
    eye: { title: 'Find an optometrist', kicker: 'Eye exams & glasses near', cls: 'eye', emoji: '👓', none: 'Optometrist picks' },
    chiro: { title: 'Find a chiropractor', kicker: 'Top six chiropractors near', cls: 'chiro', emoji: '💆', img: 'assets/chiro.svg?v=2', none: 'Chiropractor picks' }
  };
  // An emoji for the kind of place Google reports ("State Park", "Pizza Restaurant", "Zoo"...).
  var TYPE_EMOJI = [
    [/pizza/i, '🍕'], [/taco|mexican/i, '🌮'], [/sushi|japanese|ramen/i, '🍣'], [/chinese|thai|vietnamese|asian|indian/i, '🥢'],
    [/burger|american|diner|grill/i, '🍔'], [/steak/i, '🥩'], [/seafood|fish/i, '🦞'], [/bakery|pastry/i, '🥐'], [/coffee|cafe|café/i, '☕'],
    [/ice cream|dessert|creamery/i, '🍦'], [/brew|beer|pub|tavern/i, '🍺'], [/wine|winery|vineyard/i, '🍷'], [/bar|cocktail/i, '🍸'],
    [/restaurant|bistro|eatery|food/i, '🍽️'], [/zoo|safari|wildlife|bison|farm/i, '🦬'], [/museum|gallery|history/i, '🏛️'],
    [/theat|music|venue|cinema/i, '🎭'], [/ski|snow/i, '🎿'], [/golf/i, '⛳'], [/beach|lake|river|marina|dock/i, '🏞️'],
    [/trail|hiking|preserve|prairie|nature|forest|state park/i, '🥾'], [/park|garden|picnic/i, '🌳'], [/observ|view|lookout/i, '🔭'],
    [/visitor center|tour/i, '🗺️'], [/hotel|inn/i, '🏨'], [/shop|store|market/i, '🛍️']
  ];
  function emojiFor(text, fallback) {
    for (var i = 0; i < TYPE_EMOJI.length; i++) if (TYPE_EMOJI[i][0].test(text || '')) return TYPE_EMOJI[i][1];
    return fallback;
  }
  function distText(d) { return d == null ? '' : d < 0.2 ? 'In town' : d + ' mi away'; }

  var dlg = null;
  function dialog() {
    if (dlg) return dlg;
    dlg = el('dialog', 'lcx'); dlg.setAttribute('aria-labelledby', 'lcx-title');
    var hero = el('header', 'lcx-hero');
    var em = el('span', 'lcx-emoji'); em.setAttribute('aria-hidden', 'true');
    var txt = el('div', 'lcx-head');
    var kick = el('p', 'lcx-kicker');
    var h = el('h2', 'lcx-title'); h.id = 'lcx-title';
    txt.append(kick, h);
    var x = el('button', 'lcx-close', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', function () { dlg.close(); });
    hero.append(em, txt, x);
    var body = el('div', 'lcx-body');
    var foot = el('p', 'lcx-foot');
    dlg.append(hero, body, foot);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    document.body.appendChild(dlg);
    return dlg;
  }
  function skeleton(body, n) {
    var g = el('div', 'lcx-grid');
    for (var i = 0; i < n; i++) g.appendChild(el('div', 'lcx-card lcx-skel'));
    body.appendChild(g);
  }
  // Visitors (not signed in): the top six places to eat are for members.
  function joinMsg(join) {
    var p = el('div', 'lcx-join');
    p.appendChild(el('p', 'lcx-msg', 'The top six places to eat near you are free for members.'));
    var b = el('button', 'lcx-join-btn', 'Join free to see them'); b.type = 'button';
    b.addEventListener('click', function () { var d = b.closest('dialog'); if (d && d.close) d.close(); join(); });
    p.appendChild(b);
    return p;
  }
  function message(body, text) { body.innerHTML = ''; body.appendChild(el('p', 'lcx-msg', text)); }

  // A ranked card: big number, emoji tile, name, stars, details, "Open in Maps".
  function rankCard(i, p, kind) {
    var a = el('a', 'lcx-card lcx-rank'); a.href = p.url; a.target = '_blank'; a.rel = 'noopener';
    a.style.setProperty('--i', i);
    var num = el('span', 'lcx-num', String(i + 1));
    var tile = el('span', 'lcx-tile', LOOK[kind] && LOOK[kind].none ? LOOK[kind].emoji : emojiFor(p.type + ' ' + p.name, kind === 'eat' ? '🍽️' : '📍'));
    tile.setAttribute('aria-hidden', 'true');
    if (LOOK[kind] && LOOK[kind].img) { tile.textContent = ''; var ti = el('img', 'lcx-tile-img'); ti.src = LOOK[kind].img; ti.alt = ''; tile.appendChild(ti); }
    var info = el('span', 'lcx-info');
    info.appendChild(el('span', 'lcx-name', p.name));
    var row = el('span', 'lcx-row');
    var st = el('span', 'lcx-stars', '★ ' + Number(p.rating).toFixed(1));
    row.appendChild(st);
    row.appendChild(el('span', 'lcx-count', Number(p.reviews).toLocaleString() + ' reviews'));
    if (p.price) row.appendChild(el('span', 'lcx-chip lcx-price', p.price));
    info.appendChild(row);
    var meta = [p.type, distText(p.dist)].filter(Boolean).join(' · ');
    if (meta) info.appendChild(el('span', 'lcx-meta', meta));
    info.appendChild(el('span', 'lcx-go', 'Open in Google Maps →'));
    a.append(num, tile, info);
    return a;
  }
  // A Wikipedia card: photo (or emoji tile), name, a sentence or two, distance.
  function gemCard(i, it, icon) {
    var a = el('a', 'lcx-card lcx-gem'); a.href = it.url; a.target = '_blank'; a.rel = 'noopener';
    a.style.setProperty('--i', i);
    var pic = el('span', 'lcx-pic' + (it.img ? '' : ' lcx-pic-none'));
    if (it.img) { var im = el('img'); im.src = it.img; im.alt = ''; im.loading = 'lazy'; pic.appendChild(im); }
    else pic.textContent = icon;
    var info = el('span', 'lcx-info');
    info.appendChild(el('span', 'lcx-name', it.title));
    info.appendChild(el('span', 'lcx-text', it.text));
    var row = el('span', 'lcx-row');
    if (it.dist != null) row.appendChild(el('span', 'lcx-chip', distText(it.dist)));
    row.appendChild(el('span', 'lcx-chip lcx-src', 'Wikipedia'));
    info.appendChild(row);
    a.append(pic, info);
    return a;
  }

  // The Google top six for one kind, cached for the visit.
  function topSix(kind, opts) {
    var ck = 'lc-top:' + (opts.key || '') + ':' + kind, cached = null;
    try { cached = JSON.parse(sessionStorage.getItem(ck) || 'null'); } catch (e) { cached = null; }
    return (cached ? Promise.resolve(cached) : opts.top ? opts.top(kind) : Promise.resolve({ ready: false })).then(function (res) {
      if (res && res.ready && res.places && res.places.length) { try { sessionStorage.setItem(ck, JSON.stringify(res)); } catch (e) { /* storage off */ } }
      return res;
    });
  }
  function gemSections(body, groups) {
    var order = { culture: 0, history: 1, outdoors: 2 }, names = { culture: 'Quirky culture', history: 'Hidden history', outdoors: 'Off the beaten path' };
    groups.slice().sort(function (a, b) { return order[a.id] - order[b.id]; }).forEach(function (g) {
      var sec = el('section', 'lcx-sec');
      sec.appendChild(el('h3', 'lcx-sec-title', g.icon + ' ' + names[g.id]));
      var grid = el('div', 'lcx-grid lcx-grid-gems');
      g.items.forEach(function (it, i) { grid.appendChild(gemCard(i, it, g.icon)); });
      sec.appendChild(grid);
      body.appendChild(sec);
    });
  }

  // The combined guide (from the About card): Top 6 with tabs, then the hidden gems.
  function openAll(opts, body, foot) {
    var top = el('section', 'lcx-sec lcx-top');
    var head = el('div', 'lcx-top-head');
    head.appendChild(el('h3', 'lcx-sec-title', '🏆 Top 6'));
    var tabs = el('div', 'lcx-tabs'); tabs.setAttribute('role', 'tablist');
    var grid = el('div', 'lcx-grid'), note = el('p', 'lcx-note');
    function show(kind) {
      [].forEach.call(tabs.children, function (b) { var on = b.dataset.kind === kind; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', String(on)); });
      top.className = 'lcx-sec lcx-top lcx-top-' + kind;
      grid.className = 'lcx-grid'; grid.innerHTML = ''; note.innerHTML = '';
      for (var i = 0; i < 6; i++) grid.appendChild(el('div', 'lcx-card lcx-skel'));
      topSix(kind, opts).then(function (res) {
        grid.innerHTML = '';
        if (res && res.ready && res.places && res.places.length) {
          res.places.forEach(function (p, i) { grid.appendChild(rankCard(i, p, kind)); });
          note.innerHTML = 'Ranked by rating and number of reviews on <a href="https://maps.google.com/" target="_blank" rel="noopener">Google Maps</a>.';
          return;
        }
        if (kind === 'eat') { grid.appendChild(res && res.join ? joinMsg(res.join) : el('p', 'lcx-msg', 'Restaurant picks aren’t available right now.')); return; }
        return find(opts).then(function (groups) {
          var picks = [];
          for (var j = 0; picks.length < 6 && j < 6; j++) groups.forEach(function (g) { if (g.items[j] && picks.length < 6) picks.push([g.items[j], g.icon]); });
          grid.className = 'lcx-grid lcx-grid-gems';
          picks.forEach(function (x, k) { grid.appendChild(gemCard(k, x[0], x[1])); });
          note.textContent = 'From Wikipedia.';
        });
      }).catch(function () { grid.innerHTML = ''; grid.appendChild(el('p', 'lcx-msg', 'Couldn’t load the top 6 right now.')); });
    }
    [['see', '🧭 Things to do'], ['eat', '🍽️ Places to eat']].forEach(function (k) {
      var b = el('button', 'lcx-tab', k[1]); b.type = 'button'; b.dataset.kind = k[0]; b.setAttribute('role', 'tab');
      b.addEventListener('click', function () { show(k[0]); });
      tabs.appendChild(b);
    });
    head.appendChild(tabs);
    top.append(head, grid, note);
    body.innerHTML = '';
    body.appendChild(top);
    show('see');
    var gems = el('div', 'lcx-gems');
    gems.appendChild(el('h3', 'lcx-big', 'Hidden gems'));
    gems.appendChild(el('p', 'lcx-lede', 'Museums, history and outdoor spots within about 6 miles.'));
    body.appendChild(gems);
    find(opts).then(function (groups) {
      if (!groups.length) { gems.appendChild(el('p', 'lcx-msg', 'No hidden gems found nearby yet.')); return; }
      gemSections(gems, groups);
    }, function () { gems.appendChild(el('p', 'lcx-msg', 'Couldn’t load hidden gems right now.')); });
    foot.innerHTML = 'Top 6 from <a href="https://maps.google.com/" target="_blank" rel="noopener">Google Maps</a> ratings. Hidden gems from <a href="https://en.wikipedia.org/" target="_blank" rel="noopener">Wikipedia</a> (text CC BY-SA 4.0). Check hours before you go.';
  }

  function open(kind, opts) {
    var look = LOOK[kind] || LOOK.see;
    var d = dialog(), body = d.querySelector('.lcx-body'), foot = d.querySelector('.lcx-foot');
    d.className = 'lcx lcx-' + look.cls;
    var em = d.querySelector('.lcx-emoji');
    if (look.img) { em.textContent = ''; var ei = el('img', 'lcx-emoji-img'); ei.src = look.img; ei.alt = ''; em.appendChild(ei); }
    else em.textContent = look.emoji;
    d.querySelector('.lcx-kicker').textContent = look.kicker + ' ' + (opts.city || 'you');
    d.querySelector('.lcx-title').textContent = look.title;
    body.innerHTML = ''; foot.innerHTML = '';
    skeleton(body, kind === 'quirky' ? 4 : 6);
    if (d.showModal) { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
    body.scrollTop = 0;

    if (kind === 'all') { openAll(opts, body, foot); return; }
    if (kind === 'quirky') {
      find(opts).then(function (groups) {
        body.innerHTML = '';
        if (!groups.length) return message(body, 'We couldn’t find notable spots within about 6 miles yet.');
        var order = { culture: 0, history: 1, outdoors: 2 }, names = { culture: 'Quirky culture', history: 'Hidden history', outdoors: 'Off the beaten path' };
        groups.slice().sort(function (a, b) { return order[a.id] - order[b.id]; }).forEach(function (g) {
          var sec = el('section', 'lcx-sec');
          sec.appendChild(el('h3', 'lcx-sec-title', g.icon + ' ' + names[g.id]));
          var grid = el('div', 'lcx-grid lcx-grid-gems');
          g.items.forEach(function (it, i) { grid.appendChild(gemCard(i, it, g.icon)); });
          sec.appendChild(grid);
          body.appendChild(sec);
        });
        foot.innerHTML = 'Places within about 6 miles with their own article on <a href="https://en.wikipedia.org/" target="_blank" rel="noopener">Wikipedia</a> (text CC BY-SA 4.0). Check hours before you go.';
      }, function () { message(body, 'Couldn’t load these right now. Try again in a minute.'); });
      return;
    }

    var ck = 'lc-top:' + (opts.key || '') + ':' + kind, cached = null;
    try { cached = JSON.parse(sessionStorage.getItem(ck) || 'null'); } catch (e) { cached = null; }
    (cached ? Promise.resolve(cached) : opts.top ? opts.top(kind) : Promise.resolve({ ready: false })).then(function (res) {
      body.innerHTML = '';
      if (res && res.ready && res.places && res.places.length) {
        try { sessionStorage.setItem(ck, JSON.stringify(res)); } catch (e) { /* storage off */ }
        var grid = el('div', 'lcx-grid');
        res.places.forEach(function (p, i) { grid.appendChild(rankCard(i, p, kind)); });
        body.appendChild(grid);
        foot.innerHTML = 'Ranked by rating and number of reviews on <a href="https://maps.google.com/" target="_blank" rel="noopener">Google Maps</a>. Check hours before you go.';
        return;
      }
      if (kind === 'eat' && res && res.join) { body.appendChild(joinMsg(res.join)); return; }
      if (kind === 'eat') return message(body, 'Restaurant picks aren’t available right now. Try again later.');
      if (look.none) return message(body, res && res.ready ? 'We couldn’t find well-reviewed ones within 15 miles yet.' : look.none + ' aren’t available right now. Try again later.');
      // No Google results: the best Wikipedia picks instead.
      return find(opts).then(function (groups) {
        var picks = [];
        for (var i = 0; picks.length < 6 && i < 6; i++) groups.forEach(function (g) { if (g.items[i] && picks.length < 6) picks.push([g.items[i], g.icon]); });
        if (!picks.length) return message(body, 'No picks found nearby yet.');
        var grid = el('div', 'lcx-grid lcx-grid-gems');
        picks.forEach(function (x, i) { grid.appendChild(gemCard(i, x[0], x[1])); });
        body.appendChild(grid);
        foot.innerHTML = 'From <a href="https://en.wikipedia.org/" target="_blank" rel="noopener">Wikipedia</a> (text CC BY-SA 4.0).';
      });
    }).catch(function () { message(body, 'Couldn’t load the top six right now. Try again in a minute.'); });
  }

  window.LCGems = { open: open, find: find };
})();
