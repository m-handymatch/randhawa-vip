// Same-story detection shared with public/assets/app.js (keep the two in step).
// Same story from different outlets ("Magnitude 3.4 quake rattles Santa Rosa" / "Earthquake shakes
// Sonoma County"): titles are compared by their meaningful words, with common synonyms folded
// together, and breaking-news events (an earthquake, a fire...) a day or so apart count as one.
var STORY_STOP = ('a an and are as at be been but by for from has have in into is it its of on or that the this to was were will with after '
  + 'about amid over new news says said say report reports update updates live video photos watch here what how why who when where '
  + 'today tonight morning afternoon evening week weekend near area local county city ca california bay north south east west '
  + 'man woman people person police officials authorities more than up out off just could would may might '
  + 'girl girls boy boys basketball football soccer volleyball baseball softball hockey varsity game games match preview score scores prediction predictions highlights student athlete spotlight high school '
  + 'jan feb mar apr may jun jul aug sep sept oct nov dec january february march april june july august september october november december').split(' ');
var STORY_SYN = { quake: 'earthquake', quakes: 'earthquake', earthquakes: 'earthquake', temblor: 'earthquake', tremor: 'earthquake', aftershock: 'earthquake',
  magnitude: 'earthquake', shakes: 'shake', shaking: 'shake', shook: 'shake', rattles: 'shake', rattled: 'shake', jolts: 'shake', jolted: 'shake', felt: 'shake',
  wildfire: 'fire', blaze: 'fire', fires: 'fire', burns: 'fire', flames: 'fire', brush: 'fire', vegetation: 'fire',
  collision: 'crash', crashes: 'crash', wreck: 'crash', crashed: 'crash', killed: 'dead', dies: 'dead', died: 'dead', death: 'dead', fatal: 'dead',
  outages: 'outage', shutoff: 'outage', shutoffs: 'outage', psps: 'outage', blackout: 'outage', evacuations: 'evacuation', evacuate: 'evacuation',
  evacuated: 'evacuation', shot: 'shooting', gunfire: 'shooting', storms: 'storm', rain: 'storm', flooding: 'flood', floods: 'flood' };
var STORY_EVENTS = { earthquake: 24, fire: 36, shooting: 36, crash: 24, outage: 36, evacuation: 36, flood: 36, storm: 24, stabbing: 36, homicide: 48 };
function storyWords(a) {
  var t = String(a.title || '');
  if (a.source && t.slice(-(a.source.length + 3)) === ' - ' + a.source) t = t.slice(0, -(a.source.length + 3));
  var out = {};
  t.toLowerCase().replace(/[‘’']s\b/g, '').split(/[^a-z0-9]+/).forEach(function (w) {
    if (!w || /^\d/.test(w) || w.length < 3 || STORY_STOP.indexOf(w) >= 0) return;
    w = STORY_SYN[w] || w;
    if (w.length > 4 && /[^s]s$/.test(w)) w = w.slice(0, -1);
    if (STORY_STOP.indexOf(w) < 0) out[w] = 1;
  });
  return Object.keys(out);
}
// Numbers and short codes in a title ("Measure AA", "Nov 19", "Game 2") tell look-alike stories apart.
function storyKeys(a) {
  var out = {};
  (String(a.title || '').match(/\b(?:\d+(?:\.\d+)?|[A-Z]{1,2})\b/g) || []).forEach(function (k) { if (!/^(?:20\d\d|A|I|CA|US)$/.test(k)) out[k.toLowerCase()] = 1; });
  return Object.keys(out);
}
function sameStory(a, b) {
  var A = a._w || (a._w = storyWords(a)), B = b._w || (b._w = storyWords(b));
  if (!A.length || !B.length) return false;
  var shared = A.filter(function (w) { return B.indexOf(w) >= 0; });
  var n = shared.length, small = Math.min(A.length, B.length), union = A.length + B.length - n;
  var hours = Math.abs(Date.parse(a.published || '') - Date.parse(b.published || '')) / 3600e3;
  // Reports of the same earthquake within a day are one story whatever the magnitude reported
  if (shared.indexOf('earthquake') >= 0 && hours <= 24 && !/\b(mls|fc|soccer|playoffs?|match|dynamo)\b/i.test(a.title + ' ' + b.title)) return true;
  var KA = a._k || (a._k = storyKeys(a)), KB = b._k || (b._k = storyKeys(b));
  if (KA.length && KB.length && KA.some(function (k) { return KB.indexOf(k) < 0; }) && KB.some(function (k) { return KA.indexOf(k) < 0; })) return false;
  if (n >= 3 && n / small >= 0.7) return true;
  if (n >= 2 && n / union >= 0.6) return true;
  // Breaking news (a fire, a crash, flooding...) told with different words, a day or so apart
  for (var i = 0; i < shared.length; i++) {
    var win = STORY_EVENTS[shared[i]];
    if (win && hours <= win && n >= 3 && n / small >= 0.5) return true;
  }
  return false;
}
// Automatic earthquake reports (e.g. "Minor mag. 1.3 earthquake - 25 mi north of Santa Rosa") are
// posted for every tiny tremor; keep only ones of magnitude 3 and up, which people actually feel.
function smallQuake(a) {
  var m = /\bmag(?:nitude)?\.?\s*(\d+(?:\.\d+)?)\s*(?:earthquake|quake)/i.exec(a.title || '') || /\b(\d(?:\.\d)?)\s*(?:magnitude\s*)?(?:earthquake|quake)\b/i.exec(a.title || '');
  return !!m && parseFloat(m[1]) < 3;
}
// Keep the first (newest) copy of each story; the others are listed under it as "Also from".
function dedupeStories(articles) {
  var kept = [];
  articles.forEach(function (a) {
    for (var i = 0; i < kept.length; i++) {
      if (kept[i].link === a.link || sameStory(kept[i], a)) {
        var k = kept[i]; k.also = k.also || [];
        if (a.source && a.source !== k.source && !k.also.some(function (x) { return x.source === a.source; })) k.also.push({ source: a.source, link: a.link });
        if (!k.image && a.image) k.image = a.image;
        if (!k.summary && a.summary) k.summary = a.summary;
        return;
      }
    }
    kept.push(Object.assign({}, a, { also: (a.also || []).slice() }));
  });
  kept.forEach(function (k) { delete k._w; delete k._k; });
  return kept;
}

export { sameStory, smallQuake, dedupeStories };
