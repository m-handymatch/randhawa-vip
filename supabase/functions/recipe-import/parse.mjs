// readers shared by the importer: every one returns { title, ingredients[], steps[], ... } or nothing
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", frac12: "½", frac14: "¼", frac34: "¾", deg: "°", eacute: "é", egrave: "è", agrave: "à", acirc: "â", ecirc: "ê", ocirc: "ô", ccedil: "ç", ntilde: "ñ", uuml: "ü", ouml: "ö", auml: "ä", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…", times: "×" };
export const text = (h) => String(h).replace(/<(style|script)[\s\S]*?<\/\1>/g, "").replace(/<sup[^>]*class="[^"]*reference[\s\S]*?<\/sup>/g, "").replace(/<span[^>]*class="pageno[\s\S]*?<\/span>/g, "").replace(/<br\s*\/?>/gi, " ").replace(/<\/?(a|b|i|em|strong|span|u|small|sup|sub|abbr)\b[^>]*>/gi, "").replace(/<[^>]+>/g, " ")
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m)
  .replace(/\[\s*(?:\d+|edit|note \d+)\s*\]/g, "").replace(/\s+/g, " ").replace(/\s+([,.;:!?)])/g, "$1").replace(/\(\s+/g, "(").trim();
// one long paragraph becomes short steps, a sentence or two each
export function sentences(p) {
  const S = p.split(/(?<=[a-z)°0-9][.!])\s+(?=[A-Z“])/), out = [];
  for (const s of S) { if (out.length && out[out.length - 1].length < 45) out[out.length - 1] += " " + s; else out.push(s); }
  if (out.length > 1 && out[out.length - 1].length < 25) out[out.length - 2] += " " + out.pop();
  return out;
}
// Fannie Farmer, 1911 (Project Gutenberg 65061). Left out: canning and preserving, and food for the sick and infants, whose old advice is not safe to follow now.
export function boston(html) {
  const out = []; let ch = "", cur = null, sec = "";
  const end = () => { if (cur && cur.ingredients.length >= 3 && cur.steps.join(" ").length >= 25) out.push(cur); cur = null; };
  for (const m of html.matchAll(/<h([1-5])\b[^>]*>([\s\S]*?)<\/h\1>|<div class="line"[^>]*>([\s\S]*?)<\/div>|<p\b[^>]*>([\s\S]*?)<\/p>/g)) {
    if (m[1]) { const t = text(m[2]); if (m[1] <= 2) { end(); ch = t; sec = ""; continue; } end(); if (m[1] === "3") sec = t; cur = { title: t, chapter: ch, ingredients: [], steps: [] }; continue; }
    if (!cur) continue;
    if (m[3] != null) { const t = text(m[3]); if (cur.steps.length) { cur.bad = cur.ingredients.length ? cur.bad : 0; } if (t) { if (cur.steps.length && cur.ingredients.length >= 3) { cur.steps.push("Also needed: " + t); } else cur.ingredients.push(t); } }
    else { const t = text(m[4]); if (!t) continue; if (!cur.ingredients.length) cur.intro = (cur.intro ? cur.intro + " " : "") + t; else cur.steps.push(...sentences(t)); }
  }
  end();
  return out.filter((r) => !/cann|preserv|sick|convalesc|infant|invalid|bills? of fare|menu/i.test(r.chapter) && !/^(chapter|bill|menu|table)/i.test(r.title) && r.title.length < 90);
}
const small = /^(a|an|and|as|at|for|in|of|on|or|the|to|with|without|au|de|la|le|en|et|à)$/i;
export const titleCase = (t) => t.toLowerCase().replace(/[^\s-]+/g, (w, i) => (i && small.test(w) ? w : w.replace(/^[^a-zà-ÿ]*[a-zà-ÿ]/, (c) => c.toUpperCase())));
const FR = { "1/2": "½", "1/4": "¼", "3/4": "¾", "1/3": "⅓", "2/3": "⅔", "1/8": "⅛" };
const units = (s) => s.replace(/(\d)-(\d\/\d)/g, "$1 $2").replace(/(^|\s)(\d*)\s?([123]\/[2348])(?=\s|$|-)/g, (m, a, n, f) => (FR[f] ? a + n + FR[f] : m))
  .replace(/^([\d½¼¾⅓⅔⅛ -]+) c\.(?=\s|$)/, (_, n) => n + (/^(1|½|¼|¾|⅓|⅔|⅛)$/.test(n.trim()) ? " cup" : " cups")).replace(/(\s)c\.(?=\s|$)/g, "$1cups")
  .replace(/\bTb\./g, "tablespoons").replace(/\btsp\./g, "teaspoons").replace(/^((?:1|½|¼|¾|⅓|⅔|⅛) (?:table|tea)spoon)s\b/, "$1");
// Woman's Institute Library of Cookery, 1918-1925 (Project Gutenberg 9935-9939): capital-letter title, list, then how to do it. Volume 5's canning, jelly, preserving and pickling sections are left out (old canning times are unsafe).
export function library(html) {
  const out = []; let cur = null, title = "", sec = "", last = "";
  const end = () => { if (cur && cur.ingredients.length >= 3 && cur.steps.join(" ").length >= 40 && cur.title) out.push(cur); cur = null; };
  for (const m of html.matchAll(/<h([1-4])\b[^>]*>([\s\S]*?)<\/h\1>|<b>([\s\S]*?)<\/b>|<ul\b[^>]*>([\s\S]*?)<\/ul>|<p\b[^>]*>([\s\S]*?)<\/p>|<hr\b[^>]*>/g)) {
    if (m[1]) { const t = text(m[2]); if (m[1] <= "2") sec = t; else last = t; end(); title = ""; if (/^[A-Z][A-Z' ,-]+$/.test(t)) title = t; continue; }
    if (m[3] != null) { const t = text(m[3]); if (t.length > 2 && t.length < 80 && t === t.toUpperCase() && /[A-Z]{3}/.test(t) && !/^\d+\./.test(t)) { end(); title = t; } continue; }
    if (m[4] != null) {
      const li = [...m[4].matchAll(/<li[^>]*>([\s\S]*?)(?=<li|<\/li>|$)/g)].map((x) => units(text(x[1]))).filter((x) => x && x.length < 200);
      if (cur && !cur.steps.length) cur.ingredients.push(...li); else if (title && li.length >= 3) { end(); cur = { title: titleCase(title), chapter: sec, sub: last, ingredients: li, steps: [] }; title = ""; }
      continue;
    }
    if (m[5] != null) {
      const raw = m[5], t = text(raw); if (!t) continue;
      const b = raw.match(/^\s*<b>\s*(\d+\.)?([\s\S]*?)<\/b>/);
      if (b && b[1]) { end(); continue; }                                            // a numbered lesson paragraph
      if (/^\(?sufficient|^\(?makes/i.test(t)) { if (cur) cur.serves = t; continue; }
      if (cur) { if (/^\[illustration|^fig\./i.test(t)) continue; if (cur.steps.length < 12) cur.steps.push(...sentences(t)); } else { const c = t.replace(/\(.*$/, "").trim(); if (c.length < 80 && c === c.toUpperCase() && /[A-Z]{3}/.test(c)) title = c; }
      continue;
    }
    end();
  }
  end();
  return out.filter((r) => !/(cann|preserv|jell(y|ies)|pickl|marmalade|conserve|menu|dinner|luncheon)/i.test(r.chapter + " " + r.sub) && !/menu|dinner|luncheon|breakfast$|\bTABLE\b|preserves?$|marmalade|conserve|pickle|jam$|catsup|relish|butter$/i.test(r.title));
}
// markdown recipe boxes in the public domain (based.cooking, public-domain-recipes)
export function markdown(s) {
  const m = s.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)/); if (!m) return null;
  const clean = (x) => x.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\{\{[<%][\s\S]*?[%>]\}\}/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]{1,3}(?=\S)|(?<=\S)[*_`]{1,3}/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  const title = clean((m[1].match(/^title:\s*(.+)$/m) || [])[1] || "").replace(/^["']|["']$/g, "");
  const sect = (re) => { const h = [...m[2].matchAll(/^(#{1,4})\s*(.+)$/gm)], i = h.findIndex((x) => re.test(x[2])); if (i < 0) return ""; const n = h.slice(i + 1).find((x) => x[1].length <= h[i][1].length); return m[2].slice(h[i].index + h[i][0].length, n ? n.index : undefined); };
  const items = (x) => { const o = []; for (const l of x.split(/\r?\n/)) { const b = l.match(/^\s*(?:[-*+]|\d+[.)])\s+(.+)/); if (b) o.push(b[1]); else if (l.trim() && o.length && !/^\s*#/.test(l) && /^\s/.test(l)) o[o.length - 1] += " " + l.trim(); } return o.map(clean).filter(Boolean); };
  const ingredients = items(sect(/ingredient/i)); const d = sect(/direction|instruction|method|^steps|preparation|procedure/i); let steps = items(d);
  if (!steps.length) steps = d.split(/\n\s*\n/).map(clean).filter((x) => x.length > 15 && !x.startsWith("#"));
  const tags = [...((m[1].match(/^tags:\s*\[([^\]]*)\]/m) || [])[1] || "").matchAll(/["']?([^"',]+)["']?/g)].map((x) => x[1].trim()).filter(Boolean);
  const author = clean((m[1].match(/^author:\s*(.+)$/m) || [])[1] || "").replace(/^["']|["']$/g, "");
  return title && ingredients.length >= 3 && steps.length ? { title, ingredients, steps, tags, author } : null;
}
export const key = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\([^)]*\)/g, " ").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const NOPE = /cann(ing|ed (?:fruit|veg|corn|tom|pea|bean))|preserv|\bjell(?:y|ies)$|pickl|marmalade|conserve|catsup|chow.?chow|\bjam$|vinegar$|\bwine$|cordial|invalid|infant|bab(?:y|ies)|convalesc|\bsick\b|menu|dinner$|luncheon$|remed|cough|soap|polish/i;
const tidy = (r) => { const f = (s) => s.replace(/[,;]?\s*\(?(?:as (?:shown|illustrated|explained|directed) in |see |in )(?:Figs?\.|Arts?\.|No\.|Nos\.|page)\s*[\dIVX]+(?:\s*(?:and|or|,)\s*\d+)*\)?/gi, "").replace(/\[\s*(?:Pg|pg|p\.)?\s*\d+\s*\]/g, "").replace(/\[\w\]/g, "").replace(/\s+/g, " ").replace(/\s+([,.;])/g, "$1").trim(); return { ...r, title: r.title.replace(/[.:]+$/, "").trim(), ingredients: r.ingredients.map(f).map((s) => s.replace(/[,.;]$/, "")).filter(Boolean), steps: r.steps.map(f).filter((s) => s.length > 3) }; };
// Better Meals for Less Money, 1917 (34509): numbered titles, ingredients in a two-column table
export function green(html) {
  const out = []; let ch = "", cur = null; const end = () => { if (cur && cur.ingredients.length >= 3 && cur.steps.join(" ").length >= 25) out.push(cur); cur = null; };
  for (const m of html.matchAll(/<h([1-4])\b[^>]*>([\s\S]*?)<\/h\1>|<table\b[^>]*>([\s\S]*?)<\/table>|<p\b[^>]*>([\s\S]*?)<\/p>/g)) {
    if (m[1]) { end(); const t = text(m[2]), n = t.match(/^\d+\.\s*[—-]*\s*(.+)$/); if (n) cur = { title: titleCase(n[1]), chapter: ch, ingredients: [], steps: [] }; else ch = t; continue; }
    if (!cur) continue;
    if (m[3] != null) { const R = [...m[3].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map((x) => [...x[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((y) => text(y[1]))); const w = Math.max(0, ...R.map((x) => x.length)); for (let c = 0; c < w; c++) R.forEach((x) => { if (x[c]) cur.ingredients.push(x[c]); }); }
    else { const t = text(m[4]); if (t) cur.steps.push(...sentences(t.replace(/;\s+/g, "; "))); }
  }
  end(); return out.filter((r) => !NOPE.test(r.chapter) && !NOPE.test(r.title)).map(tidy);
}
// Mrs. Wilson's Cook Book, 1920 (17438): the lists sit inside the directions, so they are kept there and gathered on top too
export function wilson(html) {
  const out = []; let ch = "", cur = null, open = false; const end = () => { if (cur && cur.ingredients.length >= 3 && cur.t.length >= 80) { const { t, ...r } = cur; r.steps = sentences(t); out.push(r); } cur = null; open = false; };
  for (const m of html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>|<div class="stanza">([\s\S]*?)<\/div>|<p\b[^>]*>([\s\S]*?)<\/p>/g)) {
    if (m[1]) { end(); const t = text(m[2]); if (m[1] <= "4") ch = t; if (t.length < 80) cur = { title: titleCase(t), chapter: ch, ingredients: [], steps: [], t: "" }; continue; }
    if (!cur) continue;
    if (m[3] != null) { const L = [...m[3].matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map((x) => text(x[1]).replace(/[,.;]$/, "")).filter(Boolean); if (L.length) { cur.ingredients.push(...L); cur.t = (cur.t.replace(/[,.:]$/, "") + (cur.t ? ": " : "Take: ") + L.map((x) => x[0].toLowerCase() + x.slice(1)).join(", ") + ".").trim(); } }
    else { const t = text(m[4]); if (t) cur.t += (cur.t ? " " : "") + (/\.$/.test(cur.t) ? t[0].toUpperCase() + t.slice(1) : t); }
  }
  end(); return out.filter((r) => r.steps.length <= 14 && !NOPE.test(r.chapter) && !NOPE.test(r.title)).map(tidy);
}
// The Suffrage Cook Book, 1915 (26323)
export function suffrage(html) {
  const out = []; let cur = null; const end = () => { if (cur && cur.ingredients.length >= 3 && cur.steps.join(" ").length >= 30) out.push(cur); cur = null; };
  for (const m of html.matchAll(/<h([1-4])\b[^>]*>([\s\S]*?)<\/h\1>|<table\b[^>]*>([\s\S]*?)<\/table>|<p\b[^>]*>([\s\S]*?)<\/p>/g)) {
    if (m[1]) { end(); const t = text(m[2]); if (t.length < 70) cur = { title: titleCase(t), chapter: "", ingredients: [], steps: [] }; continue; }
    if (!cur) continue;
    if (m[3] != null) cur.ingredients.push(...m[3].split(/<br\s*\/?>|<\/td>|<\/tr>/).map(text).filter((x) => x && x.length < 160)); else { const t = text(m[4]); if (t) cur.steps.push(...sentences(t)); }
  }
  end(); return out.filter((r) => !NOPE.test(r.title)).map(tidy);
}
export { NOPE, tidy };
