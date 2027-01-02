// Your day (Dec 31): the top-right panel of the town page. One card at a time, in the order of a day, flipping by itself:
// weather and what to do about it, a 15-minute morning, a warm-up, coffee, local news, a talk about work, lunch, what's on, the evening's exercise, dinner.
// Words are written here ahead of time and picked by the forecast; places, news, events and recipes are the ones the page already uses. No tracking.
(function () {
  'use strict';
  var C, el, zip = null, cards = [], at = 0, timer = null, paused = false, over = false, turn = 0, front = 0, run = 0, shownAt = 0;
  var W = 'https://upload.wikimedia.org/wikipedia/commons/thumb/', WAIT = 14000;
  function u(p) { var f = p.split('/').pop(); return W + p + '/500px-' + f; }
  // photos: all CC0 or public domain, from Wikimedia Commons
  var PIC = {
    sun: ['0/04/Blue_car_under_blue_sky_%28Unsplash%29.jpg', '6/63/Rapeseed-blue-sky_%28Unsplash%29.jpg', '6/6d/Blue_Sky_%28Unsplash%29.jpg'], cloud: ['d/d3/Clouds_%28Unsplash%29.jpg', '8/89/Clouds_over_Mount_Tate_%28Unsplash%29.jpg'],
    rain: ['9/9c/Rain_on_window_%28Unsplash%29.jpg', '7/79/London_street_in_the_rain_%28Unsplash%29.jpg', '9/92/Raining_till_2am_%28Unsplash%29.jpg'], maybe: ['f/f7/Umbrella_California_St_rain_%28Unsplash%29.jpg', '9/9c/Rain_on_window_%28Unsplash%29.jpg'],
    storm: ['7/7d/Lightning_NOAA.jpg', 'e/e9/Lighting_Storm_at_Night_%28Unsplash%29.jpg'], snow: ['2/27/Snowy_tree-lined_street_in_the_Saint-Sacrement_district%2C_Quebec_City.jpg', 'e/e4/Trees_at_the_edge_of_a_snow-covered_park_in_Quebec_City.jpg'],
    fog: ['6/62/Foggy_fall_road_%28Unsplash%29.jpg', 'a/ae/Elblag_fog_%28Unsplash%29.jpg'], wind: ['f/f4/Sunset_behind_a_patch_of_reeds_%28Unsplash%29.jpg', 'c/cb/Windswept_meadow_%28Unsplash%29.jpg'], cold: ['7/7e/Netherlands_frozen_forest_%28Unsplash%29.jpg', 'e/ea/Woman_walking_winter_road_%28Unsplash%29.jpg'],
    hot: ['4/40/Desert_Empty_Highway_%28Unsplash%29.jpg', '7/74/Road_through_the_red_desert_%28Unsplash%29.jpg'], night: ['a/a1/Sunset_sky_silhouette.jpg'],
    walk: ['c/c9/Kids_walking_on_park_path_%28Unsplash%29.jpg', '1/1d/Walking_up_an_outdoor_path_%28Unsplash%29.jpg', '6/6d/Walking_in_a_canyon_%28Unsplash%29.jpg', '3/34/Bride_and_groom_walking_in_woods_%28Unsplash%29.jpg'], stretch: ['2/2c/Yoga_Uyuni_Salt_Flat_%28Unsplash%29.jpg', 'c/c1/Yoga_sunrise._%28Unsplash%29.jpg', '5/51/Yoga_by_the_sea_%28Unsplash%29.jpg', 'c/cd/Patrick_Hendry_-_Yoga_Fog_%28Unsplash%29.jpg'],
    run: ['a/a7/Running_along_the_beach_%28Unsplash%29.jpg', '4/4a/Starting_line_%28Unsplash%29.jpg', '0/0d/Running_on_a_roof_%28Unsplash%29.jpg'], gym: ['f/fc/USMC-100804-M-3909A-317.jpg', 'f/f2/Kurzhanteln_2_x_15_kg_2v2.jpg', 'c/c8/Giri_2011.jpg'],
    coffee: ['4/49/Rawpixel.com_2017-02-20_%28Unsplash%29.jpg', '0/0c/BB_Coffee_Shop_%28Unsplash%29.jpg', '7/7a/Cozy_coffee_shop_corner_%28Unsplash%29.jpg', '7/78/Coffee_shop_entrance_in_Leiden_%28Unsplash%29.jpg'], news: ['2/27/Handcraft_Vintage_Wooden_Table_%2846307576835%29.jpg'],
    lunch: ['b/b6/Budapest%2C_Hungary_%28Unsplash_oNsoDBAxybs%29.jpg', '0/0f/Fresh_Salad_%28Unsplash%29.jpg', '6/6a/Lunch_%28Unsplash%29.jpg', '8/81/Vegetable_Salad_%28Unsplash%29.jpg'], dinner: ['4/47/Salad_for_dinner_%28Unsplash%29.jpg', '3/3c/Pho_for_Dinner_%28Unsplash%29.jpg', 'b/b0/Steak_Dinner_%28Unsplash%29.jpg', 'f/fa/Steak_Dinner_for_Two_%28Unsplash%29.jpg'],
    events: ['e/e3/Sunrise_over_a_meadow_%28Unsplash%29.jpg']
  };
  PIC.severe = PIC.storm; PIC.smoke = PIC.fog; PIC.heat = PIC.hot; PIC.freeze = PIC.cold;
  // what to say for each kind of weather. bad: stay in, order in. ok: fine outside with care. good: get out there
  var SAY = {
    severe: ['bad', '🌪️', 'Severe weather. Stay in', ['Stay inside, away from windows, and keep your phone charged. Follow the official alerts at the top of the page.'], ['Charge phones and a flashlight', 'Know your safe room: lowest floor, no windows', 'Don’t drive through water on the road']],
    storm: ['bad', '⛈️', 'Storms today. Stay indoors', ['When thunder roars, go indoors. Plan your day inside and give it 30 minutes after the last thunder.', 'Lightning and outdoor plans don’t mix. Make it an inside day.'], ['Unplug what you can’t replace', 'Bring in anything that can blow around', 'Charge your phone now']],
    rain: ['bad', '🌧️', 'Rainy today. Stay dry inside', ['It’s a rainy one, so stay indoors if you can and take it slow. If you must go out, leave a little early.', 'A good day for soup, a book and dry socks. Roads will be slick.'], ['Umbrella and shoes that can get wet', 'Leave 10 extra minutes for the drive', 'Clear leaves from the drain by your curb']],
    maybe: ['ok', '🌦️', 'Rain is possible. Go prepared', ['You may catch a shower. Go about your day, just don’t leave the umbrella behind.', 'It could go either way, so plan outside things for the drier part of the day.'], ['Keep an umbrella in the car', 'Wear a light rain jacket', 'Have an inside plan B']],
    snow: ['bad', '🌨️', 'Snow or ice today. Stay warm', ['Roads and steps can be slick. Stay in if you can, and drive slowly if you can’t.', 'Let the plows go first. Today is made for staying warm.'], ['Salt or sand the steps', 'Blanket, water and a scraper in the car', 'Check on a neighbor who lives alone']],
    heat: ['bad', '🥵', 'Very hot today. Stay cool', ['Stay inside where it’s cool from late morning to evening, and drink water before you’re thirsty.', 'Do outside things early or after sunset. Never leave kids or pets in a car.'], ['Fill a big water bottle', 'Close blinds on the sunny side', 'Check on older neighbors']],
    hot: ['ok', '☀️', 'A hot one. Start early', ['It warms up fast today, so get outside in the morning and find shade after lunch.', 'Good day to be out early. Save the inside jobs for the afternoon.'], ['Sunscreen and a hat', 'Water bottle, refilled twice', 'Walk pets while the sidewalk is cool']],
    freeze: ['bad', '🥶', 'Bitter cold today. Stay in', ['It’s cold enough to be risky. Keep trips short and cover your hands, ears and face.'], ['Let faucets drip to protect pipes', 'Bring pets inside', 'Dress in three layers']],
    cold: ['ok', '🧥', 'Chilly today. Bundle up', ['Cold but workable. A warm coat makes it a fine day to be out.', 'Crisp air wakes you up. Layer up and get moving.'], ['Coat, hat and gloves', 'Warm the car up safely, outside the garage', 'Hot drink for the road']],
    fog: ['ok', '🌫️', 'Foggy out there. Go slow', ['Fog hides cars and people. Use low beams and leave more room.', 'It usually lifts by late morning, so give it time if you can.'], ['Low-beam headlights, not high', 'Leave a few minutes early', 'Wear something bright if you walk']],
    smoke: ['bad', '😷', 'Smoky or hazy air. Stay in', ['Keep windows closed and move your workout inside until the air clears.'], ['Close windows, run a fan or air cleaner', 'Skip outdoor exercise', 'Wear a well-fitted mask if you go out']],
    wind: ['ok', '💨', 'Windy today. Hold on to your hat', ['Gusts can surprise you. Fine for a short outing, away from big trees.', 'A blustery one. Keep both hands on the wheel.'], ['Bring in trash cans and patio things', 'Watch for branches on the road', 'Charge your phone in case power blinks']],
    cloud: ['good', '⛅', 'Cloudy and calm. Good to go', ['No glare, no rain: easy weather for errands or a walk.', 'Soft light and mild air. A nice day to get things done outside.'], ['Light jacket', 'Run errands on foot if you can', 'Open a window for fresh air']],
    sun: ['good', '😎', 'Sunny today. Get out there', ['It’s a beautiful day. Take your coffee outside and find a reason to walk.', 'Don’t waste this one. Even 20 minutes in the sun lifts your mood.'], ['Sunglasses and sunscreen', 'Plan one thing outdoors', 'Take the long way home']]
  };
  var PEP = ['One lap around the block beats none.', 'You never regret a walk you took.', 'Ten minutes counts. Start there.', 'Leave the phone in your pocket and look up.', 'Bring a friend. It goes faster.', 'Slow is fine. Out the door is the win.', 'Your future self says thanks.'];
  var MOVES = [['Neck and shoulder rolls', '1 min'], ['Reach up, then fold forward', '1 min'], ['Hip circles, both ways', '1 min'], ['Calf raises at the counter', '1 min']];
  function day() { var d = new Date(); return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); }
  function one(a, k) { return a[(day() + (k || 0)) % a.length]; }
  function e(s) { return C.esc(s == null ? '' : s); }
  function cut(s, n) { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s\S*$/, '') + '…' : s; }
  function kind(p) {
    if (!p) return 'cloud'; var s = String(p.short || '').toLowerCase(), d = (s + ' ' + String(p.detail || '')).toLowerCase(), t = +p.temp, pop = p.pop == null ? (/chance|slight/.test(s) ? 40 : 80) : +p.pop, w = Math.max.apply(null, (String(p.wind || '').match(/\d+/g) || [0]).map(Number));
    if (/tornado|hurricane|tropical storm/.test(d)) return 'severe'; if (/thunder/.test(s) && pop >= 40) return 'storm'; if (/snow|sleet|freezing|wintry|blizzard|\bice\b/.test(s)) return pop >= 40 ? 'snow' : 'cold';
    if (/rain|shower|drizzle/.test(s)) { if (pop >= 60) return 'rain'; if (pop >= 25) return 'maybe'; } if (t >= 95) return 'heat'; if (/smoke|haze/.test(s)) return 'smoke'; if (/fog/.test(s)) return 'fog'; if (w >= 25 || /windy|breezy|blustery/.test(s)) return 'wind';
    if (t <= 15) return 'freeze'; if (t <= 38) return 'cold'; if (t >= 86) return 'hot'; return /sunny|clear|fair/.test(s) && !/mostly cloudy/.test(s) ? 'sun' : 'cloud';
  }

  // ---------- places near the ZIP (map-places: Overture Maps), looked up ring by ring until there are enough ----------
  var PL = {};
  function miles(a, b, c, d) { var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 7917.6 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); }
  function places(la, lo) {
    var k = la + ',' + lo; if (PL[k]) return PL[k]; var n = 16384, X = Math.floor((lo + 180) / 360 * n), Y = Math.floor((1 - Math.log(Math.tan(la * Math.PI / 180) + 1 / Math.cos(la * Math.PI / 180)) / Math.PI) / 2 * n), all = [], seen = {};
    var isCof = function (v) { return v.k === 'food' && /coffee|caf[eé]\b|espresso|roaster/i.test(v.t + ' ' + v.n) && !/internet|cafeteria/i.test(v.n); }, sweet = /dessert|ice cream|donut|doughnut|bakery|juice|smoothie|candy|chocolate|frozen yogurt|drinks|cupcake|tea\b|boba|grocery|market|catering|caterer/i, fast = /mcdonald|burger king|taco bell|wendy|kfc|jack in the box|carl.?s jr|domino|little caesars|arby|sonic drive|dairy queen/i;
    var ring = function (r) {
      var T = []; for (var a = -r; a <= r; a++) for (var b = -r; b <= r; b++) if (Math.max(Math.abs(a), Math.abs(b)) === r || (r === 1 && !a && !b)) T.push([X + a, Y + b]);
      return Promise.all(T.map(function (t) { return C.getJSON(C.SB + '/functions/v1/map-places?x=' + t[0] + '&y=' + t[1]).then(function (j) { (j.items || []).forEach(function (v) { var q = v.n + '|' + v.lat.toFixed(3); if (seen[q]) return; seen[q] = 1; v.mi = miles(la, lo, v.lat, v.lon); all.push(v); }); }, function () {}); })).then(function () {
        all.sort(function (p, q) { return p.mi - q.mi; }); var o = { coffee: all.filter(isCof), gym: all.filter(function (v) { return v.k === 'gym' && v.t === 'Gym'; }), eat: all.filter(function (v) { return v.k === 'food' && !isCof(v) && !sweet.test(v.t + ' ' + v.n); }) }; o.dine = o.eat.filter(function (v) { return !fast.test(v.n) && !/fast food|delicatessen|sandwich|casual/i.test(v.t); });
        return (o.coffee.length >= 4 && o.dine.length >= 6 && o.gym.length >= 2) || r >= 3 ? o : ring(r + 1);
      });
    }; return PL[k] = ring(1);
  }
  // a few of the nearest dozen, a different mix each day
  function some(L, n, k) { var ch = {}, N = L.filter(function (v) { var c = String(v.n).toLowerCase().replace(/[^a-z ]/g, '').split(' ').slice(0, 2).join(' '); return ch[c] ? false : ch[c] = 1; }).slice(0, 12), o = [], i, s = day() + (k || 0); for (i = 0; i < N.length && o.length < n; i++) { var x = N[(s * 5 + i * 7) % N.length]; if (o.indexOf(x) < 0) o.push(x); } N.forEach(function (x) { if (o.length < n && o.indexOf(x) < 0) o.push(x); }); return o.sort(function (a, b) { return a.mi - b.mi; }); }
  function maps(q) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q); }
  function plist(L, call) { return '<ul class="dy-pl">' + L.map(function (v) { var t = /^(gym|restaurant)$/i.test(v.t) ? '' : v.t; return '<li><a href="' + e(maps(v.n + ' ' + (v.a || C.town()))) + '" target="_blank" rel="noopener"><b>' + e(cut(v.n, 40)) + '</b><small>' + e([t, v.mi < .15 ? 'close by' : v.mi.toFixed(1) + ' mi'].filter(Boolean).join(' · ')) + '</small></a>' + (call && v.p ? '<a class="cl" href="tel:' + e(String(v.p).replace(/[^+\d]/g, '')) + '" aria-label="Call ' + e(v.n) + '">Call</a>' : '') + '</li>'; }).join('') + '</ul>'; }
  function photo(k, i) { return '<img src="' + u(one(PIC[k], i)) + '" alt="" referrerpolicy="no-referrer" decoding="async">'; }
  // two looks: a full photo with words on it, or a photo strip with a list under it
  function full(pic, when, h, body) { return '<div class="dy-full">' + pic + '<div class="dy-tx"><span class="dy-w">' + when + '</span><h3>' + h + '</h3>' + body + '</div></div>'; }
  function strip(pic, when, h, body) { return '<div class="dy-strip"><div class="dy-top">' + pic + '<div><span class="dy-w">' + when + '</span><h3>' + h + '</h3></div></div><div class="dy-bd">' + body + '</div></div>'; }
  var DELIV = '<p class="dy-dl">Get it delivered: <a href="https://www.doordash.com/" target="_blank" rel="noopener">DoorDash</a> <a href="https://www.ubereats.com/" target="_blank" rel="noopener">Uber Eats</a> <a href="https://www.grubhub.com/" target="_blank" rel="noopener">Grubhub</a></p>';

  // ---------- the cards ----------
  function build(D) {
    var P = D.wx && D.wx.days || [], now = P[0], k = kind(now), S = SAY[k], night = now && now.day === false, eve = night ? now : P[1] && P[1].day === false ? P[1] : now, ek = kind(eve), next = P.filter(function (p, i) { return i && p.day; })[0], town = D.wx && D.wx.place || C.town(), L = [], pl = D.pl || { coffee: [], gym: [], eat: [], dine: [] };
    var alert = (D.alerts || [])[0], bad = S[0] === 'bad', evBad = SAY[ek][0] === 'bad' || ek === 'maybe';
    if (now) {
      var hd = night ? { sun: 'Clear tonight. Rest well', cloud: 'A quiet, cloudy night', hot: 'A warm night. Sleep cool' }[k] || S[2].replace(/today/i, 'tonight') : S[2], tx = night && (k === 'sun' || k === 'cloud' || k === 'hot') ? 'Set out what you need for tomorrow and get a good night’s sleep.' : one(S[3]);
      L.push({ i: S[1], n: 'Weather', h: full(photo(night && S[0] === 'good' ? 'night' : k), e(now.name) + ' · ' + e(now.temp) + '°' + (now.pop >= 10 ? ' · ' + now.pop + '% chance of ' + (k === 'snow' || /snow|sleet/i.test(now.short) ? 'snow' : 'rain') : ''), (night && S[0] === 'good' ? '🌙' : S[1]) + ' ' + e(hd), '<p>' + e(tx) + '</p>' + (alert ? '<p class="dy-al">⚠️ ' + e(cut(alert.title, 60)) + ' in effect</p>' : '') + '<ul class="dy-ck">' + (night && S[0] === 'good' ? ['Lock up and turn off the lights', 'Put your phone to bed too', next ? 'Tomorrow: ' + next.temp + '°, ' + String(next.short).toLowerCase() : 'Set your alarm'] : S[4]).slice(0, alert ? 2 : 3).map(function (x) { return '<li>' + e(x) + '</li>'; }).join('') + '</ul>') });
    }
    // Jan 1: a timed 15-minute morning (morning.js), in a simple, Indian or Chinese style
    var late = night || new Date().getHours() >= 11, mday = night || !late ? now && !night ? now : next : P.filter(function (p, i) { return i && p.day; })[0], mk = mday ? kind(mday) : null;
    L.push({ i: '🌅', n: 'Morning routine', mo: { when: late ? 'For tomorrow morning' : 'Start the day right', weather: mday ? mday.temp + '° and ' + String(mday.short || '').toLowerCase() + '. ' + SAY[mk][4][0] + '.' : '' }, h: full(photo('stretch', 1), late ? 'For tomorrow morning' : 'Start here', 'A calm 15-minute morning', '<p>A timer walks you through it, with a mindful pause. Choose simple, Indian or Chinese style.</p><ul class="dy-mv">' + [['Breathe', '3 min'], ['Stretch', '4 min'], ['Freshen up', '3 min'], ['Plan and pack', '4 min']].map(function (m) { return '<li><span>' + m[0] + '</span><b>' + m[1] + '</b></li>'; }).join('') + '</ul><div class="dy-two"><button type="button" class="dy-go" data-dymn>▶ Start</button><button type="button" class="dy-go" data-dymn="learn">India &amp; China videos</button></div>') });
    var goOut = now && S[0] === 'good' || k === 'hot' || k === 'cold', vid = one((D.hv || []).filter(function (v) { return /workout|yoga/.test(v.kind) && /^[\w-]{11}$/.test(v.id); }).slice(0, 12).concat([null]).filter(Boolean).concat(D.hv && D.hv.length ? [] : [null]), 2), warm = '<ul class="dy-mv">' + MOVES.map(function (m) { return '<li><span>' + m[0] + '</span><b>' + m[1] + '</b></li>'; }).join('') + '</ul>';
    L.push(goOut ? { i: '🚶', n: 'Warm up', h: full(photo('walk'), 'Stretch and warm up', 'Stretch, then take a walk', '<p>' + e(one(PEP)) + '</p>' + warm + '<a class="dy-go" target="_blank" rel="noopener" href="' + e(maps('parks and walking trails near ' + C.town())) + '">Find a park or trail</a>') }
      : { i: '🤸', n: 'Warm up', h: full(photo('stretch'), 'Stretch and warm up', 'Warm up inside today', '<p>' + (pl.gym[0] ? 'Not great for a walk, so stretch here or try ' + e(pl.gym[0].n) + ', ' + pl.gym[0].mi.toFixed(1) + ' mi away.' : 'Not great for a walk. Four easy moves will wake you up.') + '</p>' + warm + (vid ? '<button type="button" class="dy-go" data-dyv="' + e(vid.id) + '" data-t="' + e(vid.title) + '" data-by="' + e(vid.by) + '">▶ Follow along: ' + e(vid.by) + '</button>' : '')) });
    if (pl.coffee.length) L.push({ i: '☕', n: 'Coffee', h: strip(photo('coffee'), 'Morning coffee', 'Coffee near ' + e(town), '<p>' + (bad ? 'Grab it to go and stay dry.' : one(['Say good morning to a local barista.', 'Walk there if you can.', 'Try one you haven’t been to.'])) + '</p>' + plist(some(pl.coffee, 4))) });
    var A = (D.news || []).filter(function (a) { return a.title && /^https?:\/\//.test(a.link || ''); }).slice(0, 3);
    if (A.length) L.push({ i: '📰', n: 'News', h: strip(photo('news'), 'Local news in a minute', 'What’s happening near ' + e(town), '<ul class="dy-nw">' + A.map(function (a) { return '<li><a href="' + e(a.link) + '" target="_blank" rel="noopener"><b>' + e(cut(a.title, 92)) + '</b><small>' + e([a.area, a.source].filter(Boolean).join(' · ')) + '</small></a></li>'; }).join('') + '</ul>') });
    var V = (D.dv || []).filter(function (v) { return /^[\w-]{11}$/.test(v.id) && Date.now() - Date.parse(v.at || 0) < 500 * 864e5; }).slice(0, 14), v = V.length ? one(V) : null;
    if (v) L.push({ i: '💼', n: 'Work', h: '<button type="button" class="dy-full dy-vd" data-dyv="' + e(v.id) + '" data-t="' + e(v.title) + '" data-by="' + e(v.by) + '"><img src="' + e(C.ytThumb(v.id, 'hq')) + '" alt="" referrerpolicy="no-referrer"><span class="pl" aria-hidden="true">▶</span><span class="dy-tx"><span class="dy-w">A short talk for the workday</span><b class="vt">' + e(cut(v.title, 110)) + '</b><span class="by">' + e(v.by) + '</span></span></button>' });
    if (pl.eat.length) L.push({ i: '🥪', n: 'Lunch', h: strip(photo('lunch'), 'Lunch time', bad ? 'Order lunch in today' : 'Lunch near ' + e(town), '<p>' + (bad ? e(S[2].split('.')[0]) + ', so let lunch come to you.' : one(['Step away from the desk for half an hour.', 'Go with someone you like.', 'Fresh air and a real plate.'])) + '</p>' + plist(some(pl.eat, bad ? 3 : 4, 1), bad) + (bad ? DELIV : '')) });
    var t0 = new Date(), d0 = t0.getFullYear() + '-' + ('0' + (t0.getMonth() + 1)).slice(-2) + '-' + ('0' + t0.getDate()).slice(-2), far = new Date(+t0 + 14 * 864e5).toISOString().slice(0, 10), E = (D.events || []).filter(function (x) { var s = String(x.start || '').slice(0, 10); return x.title && s >= d0 && s <= far; }).slice(0, 4);
    if (E.length) L.push({ i: '🎟️', n: 'Events', h: strip(photo('events'), 'What’s on', 'Coming up near ' + e(town), (bad && E[0].start.slice(0, 10) === d0 ? '<p>Check before you go: weather can change plans.</p>' : '') + '<ul class="dy-nw">' + E.map(function (x) { var p = String(x.start).slice(0, 10).split('-'), s = '<b>' + e(cut(x.title, 70)) + '</b><small>' + e([String(x.start).slice(0, 10) === d0 ? 'Today' : new Date(+p[0], p[1] - 1, +p[2]).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), x.venue].filter(Boolean).join(' · ')) + '</small>', l = C.safeUrl(x.link || x.url); return '<li>' + (l ? '<a href="' + e(l) + '" target="_blank" rel="noopener">' + s + '</a>' : '<span class="a">' + s + '</span>') + '</li>'; }).join('') + '</ul>') });
    var g = pl.gym[0], OPT = { walk: ['🚶 Walk', 'walk', evBad ? 'Wait for a break in the weather, then take the short loop.' : 'A slow 20 minutes to let the day go.', maps('walking trails near ' + C.town()), 'Find a path'], run: ['🏃 Run', 'run', evBad ? 'Slick and dark tonight. Save the run for tomorrow.' : 'Easy pace: if you can talk, it’s right.', maps('running track or trail near ' + C.town()), 'Find a route'], gym: ['🏋️ Gym', 'gym', g ? g.n + ' is ' + g.mi.toFixed(1) + ' mi away.' : 'Warm, dry and open late in most towns.', maps(g ? g.n + ' ' + (g.a || C.town()) : 'gyms near ' + C.town()), g ? 'Directions' : 'Find a gym'] };
    L.push({ i: '🌇', n: 'Unwind', opt: OPT, pick: evBad ? 'gym' : 'walk', h: '' });
    var R = (D.rc || []).filter(function (r) { return r.ingredients && r.steps && !/cake|cookie|pie\b|muffin|bread|biscuit|candy|fudge|ice cream|sherbet|sorbet|pudding|sauce|frosting|icing|dressing|syrup|jam|jelly|juice|smoothie|punch|lemonade|coffee|tea\b|cocoa|cocktail|dip\b|brownie|doughnut|donut|scone|pancake|waffle|custard|seasoning|batter|fondant|caramel|dessert|cream\b|butter\b|drink|muesli|granola|oatmeal/i.test(r.title); }), M = R.filter(function (x) { return /chicken|turkey|beef|steak|pork|ham\b|lamb|meat|sausage|fish|salmon|cod|tuna|halibut|trout|shrimp|prawn|crab|clam|oyster|pasta|spaghetti|macaroni|lasagn|noodle|ravioli|curry|stew|chili|chowder|soup|casserole|roast|tacos?\b|enchilada|burrito|fajita|risotto|paella|pilaf|fried rice|jollof|stir.?fry|kebab|burger|meatball|meatloaf|pizza|dal\b|lentil|bean|tofu|eggplant|gumbo|jambalaya|quiche/i.test(x.title); }), r = M.length ? M[Math.floor(Math.random() * M.length)] : R.length ? R[Math.floor(Math.random() * R.length)] : null, din = some(pl.dine.length ? pl.dine : pl.eat, 4, 3);
    if (r || din.length) L.push({ i: '🍲', n: 'Dinner', rec: r, din: din, bad: SAY[ek][0] === 'bad', mode: r ? 'cook' : 'out', h: '' });
    return L;
  }
  function html(c) {
    if (c.opt) { var o = c.opt[c.pick]; return full(photo(o[1], 1), 'End of the day', 'Shake off the day', '<p>' + e(o[2]) + '</p><div class="dy-op" role="group" aria-label="Choose">' + Object.keys(c.opt).map(function (k) { return '<button type="button" data-dyo="' + k + '" aria-pressed="' + (k === c.pick) + '">' + c.opt[k][0] + '</button>'; }).join('') + '</div><a class="dy-go" target="_blank" rel="noopener" href="' + e(o[3]) + '">' + e(o[4]) + '</a>'); }
    if (c.din) { var r = c.rec, tg = r && c.din.length ? '<div class="dy-tg" role="group" aria-label="Dinner"><button type="button" data-dym="cook" aria-pressed="' + (c.mode === 'cook') + '">Cook</button><button type="button" data-dym="out" aria-pressed="' + (c.mode === 'out') + '">' + (c.bad ? 'Order in' : 'Eat out') + '</button></div>' : '';
      return strip(photo('dinner'), 'Dinner', c.mode === 'cook' ? 'Cook tonight' : c.bad ? 'Order dinner in' : 'Dinner near ' + e(C.town().split(',')[0]), tg + (c.mode === 'cook' ? '<h4>' + e(cut(r.title, 60)) + '</h4><p class="dy-ing">' + e(cut(r.ingredients.slice(0, 7).join(' · '), 120)) + '</p><button type="button" class="dy-go b" data-dyr>See the recipe</button>' : plist(c.din.slice(0, c.bad ? 3 : 4), true) + (c.bad ? DELIV : ''))); }
    return c.h;
  }

  // ---------- flipping ----------
  function still() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function bar() { [].forEach.call(el.querySelectorAll('[data-dyi]'), function (b, i) { b.setAttribute('aria-current', i === at ? 'true' : 'false'); }); var p = el.querySelector('[data-dyp]'); p.innerHTML = paused ? '▶' : '❚❚'; p.setAttribute('aria-label', paused ? 'Flip the cards by themselves' : 'Stop flipping'); }
  function fill(f, c) { f.innerHTML = html(c); size(f); }
  // the words on a picture card fill it: the largest letters that fit, spread from top to bottom
  function size(f) {
    var t = f.querySelector('.dy-full:not(.dy-vd) .dy-tx'), H = f.clientHeight; if (!t || !H) return; t.style.top = 'auto';
    for (var k = 1.45; k > .9; k -= .03) { t.style.setProperty('--k', k.toFixed(2)); if (t.offsetHeight <= H) break; } t.style.top = '';
  }
  function go(i, back) {
    if (!cards.length) return; var F = el.querySelectorAll('.dy-f'), nx = 1 - front; at = (i + cards.length) % cards.length; fill(F[nx], cards[at]); F[nx].inert = false; F[front].inert = true; F[front].setAttribute('aria-hidden', 'true'); F[nx].removeAttribute('aria-hidden'); front = nx; turn += back ? -180 : 180; el.querySelector('.dy-in').style.transform = 'rotateY(' + turn + 'deg)'; shownAt = Date.now(); bar();
    var n = cards[(at + 1) % cards.length], m = /<img src="([^"]+)"/.exec(html(n)); if (m) { var im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = m[1].replace(/&amp;/g, '&'); }   // the next photo is ready before the flip
  }
  // the town's name is always shown in full: smaller letters first, then two lines
  function fit() {
    if (el) [].forEach.call(el.querySelectorAll('.dy-f'), size); var h = el && el.querySelector('.dy-h h2'); if (!h || !h.clientWidth) return; h.style.whiteSpace = 'nowrap'; h.style.lineHeight = '';
    for (var z = 17; z >= 14; z -= .5) { h.style.fontSize = z + 'px'; if (h.scrollWidth <= h.clientWidth) return; }
    h.style.whiteSpace = 'normal'; h.style.lineHeight = '1.1'; for (z = 14; z >= 11; z -= .5) { h.style.fontSize = z + 'px'; if (h.scrollWidth <= h.clientWidth && h.scrollHeight <= 33) return; }
  }
  function tick() { if (!el || !el.isConnected || paused || over || document.hidden || el.hidden || !cards.length || C.busy() || Date.now() - shownAt < WAIT) return; var r = el.getBoundingClientRect(); if (!r.width) return; go(at + 1); }
  function click(x) {
    var t = x.target, b; if (t.closest('[data-dyp]')) { paused = !paused; shownAt = Date.now(); return bar(); }
    if ((b = t.closest('[data-dyn]'))) return go(at + +b.dataset.dyn, b.dataset.dyn < 0); if ((b = t.closest('[data-dyi]'))) { var i = +b.dataset.dyi; if (i !== at) go(i, i < at); return; }
    var c = cards[at], f = el.querySelectorAll('.dy-f')[front]; if ((b = t.closest('[data-dyo]'))) { c.pick = b.dataset.dyo; shownAt = Date.now(); fill(f, c); f.querySelector('[data-dyo="' + c.pick + '"]').focus(); return; } if ((b = t.closest('[data-dym]'))) { c.mode = b.dataset.dym; shownAt = Date.now(); fill(f, c); f.querySelector('[data-dym="' + c.mode + '"]').focus(); return; }
    if ((b = t.closest('[data-dymn]'))) return morning(Object.assign({ learn: b.dataset.dymn === 'learn' }, c.mo));
    if (t.closest('[data-dyr]')) return C.recipe(c.rec); if ((b = t.closest('[data-dyv]'))) return C.video(b.dataset.dyv, b.dataset.t, b.dataset.by);
  }
  function morning(o) { var go2 = function () { window.MLCMorning.open({ dlg: C.dlg, esc: C.esc, ytThumb: C.ytThumb, ytGuard: C.ytGuard }, o); }; if (window.MLCMorning) return go2(); var s = document.createElement('script'); s.src = '/assets/mlc/morning.js?v=20270101a'; s.onload = go2; document.head.appendChild(s); }
  function load() {
    var n = ++run, D = {}, ok = function (p, f) { return Promise.resolve(p).then(f, function () {}); }, lim = function (p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(r, ms); })]); }, d = C.data();
    var draw = function (first) { if (n !== run) return; var key = cards[at] && cards[at].n, L = build(D); if (!L.length) return; var same = cards.length && L.map(function (c) { return c.n; }).join() === cards.map(function (c) { return c.n; }).join(); if (!first && same) return; cards = L; var i = L.map(function (c) { return c.n; }).indexOf(key); at = i < 0 ? 0 : i; el.querySelector('.dy-nav').innerHTML = L.map(function (c, j) { return '<button type="button" data-dyi="' + j + '" title="' + c.n + '" aria-label="' + c.n + '">' + c.i + '</button>'; }).join(''); fill(el.querySelectorAll('.dy-f')[front], cards[at]); if (first) shownAt = Date.now(); bar(); };
    var wx = ok(d.wx, function (x) { D.wx = x; el.querySelector('h2').textContent = 'Your day in ' + (x.place || C.town().split(',')[0]); fit(); });
    lim(Promise.all([wx, ok(d.alerts, function (x) { var a = x && x.alerts || {}; D.alerts = [].concat(a.warnings || [], a.watches || [], a.advisories || []).filter(function (y) { return y && y.title; }); })]), 7000).then(function () {
      draw(true); var f = D.wx && D.wx.lat != null ? D.wx : null;
      Promise.all([ok(d.news, function (x) { D.news = x.articles || []; }), ok(d.events, function (x) { D.events = x.events || []; }), ok(C.recipes(), function (x) { D.rc = x && (x.deck || x.recipes) || []; }), ok(C.getJSON(C.SB + '/functions/v1/day-videos'), function (x) { D.dv = x.items || []; }), ok(C.getJSON(C.SB + '/functions/v1/health-videos'), function (x) { D.hv = x.items || []; }), f ? ok(lim(places(f.lat, f.lon), 12000), function (x) { D.pl = x; }) : null]).then(function () { draw(false); });
    });
  }
  window.MLCDay = {
    // ctx: SB, esc, getJSON, safeUrl, ytThumb, zip(), town() "Novato, CA", data() the page's promises (wx, alerts, news, events), recipes(), recipe(r), video(id, title, by), busy()
    show: function (host, ctx) {
      C = ctx; if (el !== host) {
        el = host; el.className = 'pt-tr dy'; el.removeAttribute('aria-hidden'); el.setAttribute('aria-label', 'Your day');
        el.innerHTML = '<div class="dy-h"><span aria-hidden="true">🗓️</span><h2>Your day</h2><button type="button" data-dyn="-1" aria-label="Previous card">‹</button><button type="button" data-dyp></button><button type="button" data-dyn="1" aria-label="Next card">›</button></div><div class="dy-st"><div class="dy-in"><div class="dy-f"><p class="dy-0">Getting your day ready…</p></div><div class="dy-f bk" aria-hidden="true"></div></div></div><div class="dy-nav" role="group" aria-label="Cards"></div>';
        el.addEventListener('error', function (x) { if (x.target.tagName === 'IMG') x.target.style.display = 'none'; }, true);
        el.addEventListener('click', click); el.addEventListener('mouseenter', function () { over = true; }); el.addEventListener('mouseleave', function () { over = false; shownAt = Math.max(shownAt, Date.now() - WAIT + 5000); }); el.addEventListener('focusin', function (x) { if (x.target.matches(':focus-visible')) over = true; }); el.addEventListener('focusout', function (x) { if (!el.contains(x.relatedTarget)) over = false; });
        if (window.ResizeObserver) new ResizeObserver(fit).observe(el); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
        paused = still(); bar(); clearInterval(timer); timer = setInterval(tick, 1000); zip = null;
      }
      if (zip !== C.zip()) { zip = C.zip(); cards = []; at = 0; load(); }
    }, kind: kind
  };
})();
