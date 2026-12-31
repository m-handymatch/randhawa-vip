// Select general area (Dec 31): the member taps a map; their page shows a dot and a shaded circle there. The point is rounded
// to about half a mile before it is saved, so an exact address is never stored or shown.
(function () {
  'use strict';
  var C, host, map, dot, ring, cur = null, lib = null, SZ = [[.5, 'Half a mile'], [1, '1 mile'], [2, '2 miles'], [5, '5 miles']], mi = 1;
  function load() {
    if (window.L) return Promise.resolve(); return lib = lib || new Promise(function (ok, bad) {
      var c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(c);
      var j = document.createElement('script'); j.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; j.onload = function () { ok(); }; j.onerror = function () { lib = null; bad(); }; document.head.appendChild(j);
    });
  }
  function r2(n) { return Math.round(n * 100) / 100; }
  function put(lat, lon, fit) {
    cur = { lat: r2(lat), lon: r2(((lon + 540) % 360) - 180), mi: mi }; var p = [cur.lat, cur.lon];
    if (!dot) { ring = L.circle(p, { radius: mi * 1609, color: '#1F5FE8', weight: 2, fillColor: '#1F5FE8', fillOpacity: .18, interactive: false }).addTo(map); dot = L.circleMarker(p, { radius: 9, color: '#fff', weight: 3, fillColor: '#E11D48', fillOpacity: 1, interactive: false }).addTo(map); }
    ring.setLatLng(p).setRadius(mi * 1609); dot.setLatLng(p); if (fit) map.fitBounds(ring.getBounds(), { padding: [40, 40], maxZoom: 14 }); state();
  }
  function state() { var b = host.querySelector('[data-psave]'), h = host.querySelector('.pl-now'); if (!b) return; b.disabled = !cur; h.textContent = cur ? 'Neighbors will see a circle about ' + SZ.filter(function (x) { return x[0] === mi; })[0][1].toLowerCase() + ' around this dot.' : 'Tap the map to choose your area.'; host.querySelector('[data-pdel]').hidden = !C.spot(); }
  function draw() {
    host.innerHTML = '<div class="pl"><div class="card pl-m"><div id="pl-map" role="application" aria-label="Map. Tap to choose your general area"></div></div><div class="card pl-s"><h2>Your general area</h2><p class="note">Tap the map near where you live. Your page shows a dot and a circle there. We round the spot, so your exact address is never saved or shown.</p>' +
      '<h3>How wide?</h3><div class="pl-z" role="group" aria-label="Size of the circle">' + SZ.map(function (z) { return '<button type="button" data-pz="' + z[0] + '" aria-pressed="' + (z[0] === mi) + '">' + z[1] + '</button>'; }).join('') + '</div><p class="pl-now" aria-live="polite"></p><div class="stack"><button type="button" class="btn" data-psave>Show it on my page</button><button type="button" class="btn ghost red" data-pdel hidden>Remove it</button></div></div></div>';
  }
  function busy(on) { host.querySelectorAll('[data-psave],[data-pdel]').forEach(function (b) { b.disabled = on; }); }
  function click(e) {
    var z = e.target.closest('[data-pz]'); if (z) { mi = +z.dataset.pz; host.querySelectorAll('[data-pz]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.pz === mi)); }); if (cur) put(cur.lat, cur.lon, true); return; }
    if (e.target.closest('[data-psave]') && cur) { busy(true); C.save({ lat: cur.lat, lon: cur.lon, mi: mi }).then(function () { C.toast('Your general area is on your page'); }, function () { C.toast('That didn\u2019t save. Please try again.'); }).then(function () { busy(false); state(); }); }
    if (e.target.closest('[data-pdel]')) { busy(true); C.save(null).then(function () { C.toast('Removed from your page'); cur = null; if (dot) { dot.remove(); ring.remove(); dot = ring = null; } }, function () { C.toast('That didn\u2019t save. Please try again.'); }).then(function () { busy(false); state(); }); }
  }
  window.MLCPlace = {
    // ctx: spot() the saved one or null, save(spot or null), near() a promise of [lat, lon] for the member's town, toast
    show: function (el, ctx) {
      C = ctx; if (host === el && map) { setTimeout(function () { map.invalidateSize(); }, 30); return; } host = el; var s = C.spot(); if (s) mi = s.mi; draw(); if (!host.__on) { host.__on = 1; host.addEventListener('click', click); }
      return Promise.all([load(), s ? null : C.near()]).then(function (r) {
        map = L.map('pl-map', { scrollWheelZoom: true, preferCanvas: true }); L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 16, attribution: '\u00a9 OpenStreetMap' }).addTo(map);
        map.on('click', function (e) { put(e.latlng.lat, e.latlng.lng); }); if (s) { map.setView([s.lat, s.lon], 12); put(s.lat, s.lon, true); } else { if (r[1]) map.setView(r[1], 12); else map.setView([39.5, -98.4], 4); state(); }
      }).catch(function () { map = null; host.querySelector('#pl-map').innerHTML = '<p class="empty">The map didn\u2019t load. Try again in a minute.</p>'; host.querySelector('[data-psave]').disabled = true; host = null; });
    }
  };
})();
