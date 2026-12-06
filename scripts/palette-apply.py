"""Map hard-coded colors in a stylesheet to the palette tokens.
Usage: python3 apply.py FILE [--dry]"""
import re, sys, colorsys, collections

EXCLUDE = re.compile(r'\.theme-|\.mp-|--mp-|\.slide|\.s-(cover|news|events|guides|homes|meet|well|pro|biz|web|social)\b|\.deck|\.mk-|\.lp-|\.x-|on-landing|\.pm-|\.lp\b|#landing|\.landing|\.doc-av\.t\d|\.rate-|\.mq-stars|\.wx-|\.aqi|\.cond')
SEM = [(re.compile(r'err|danger|invalid|bad|fail|delete|remove|alert-tile|warn-red'), 'error'),
       (re.compile(r'warn|caution|pending|alert'), 'warning'),
       (re.compile(r'success|\bok\b|saved|done|valid|good'), 'success')]

def hsl(h):
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(c * 2 for c in h)
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    H, L, S = colorsys.rgb_to_hls(r, g, b)
    return H * 360, S, L

def classify(hexc, prop, sel):
    H, S, L = hsl(hexc)
    neutral = S < 0.2 or (S < 0.35 and (L > 0.93 or L < 0.12))
    is_bg = prop.startswith('background') or prop in ('fill',)
    is_border = prop.startswith('border') or prop.startswith('outline') or prop in ('stroke', 'caret-color', 'text-decoration-color', 'box-shadow', 'column-rule-color')
    is_text = prop == 'color'
    sem = next((k for rx, k in SEM if rx.search(sel)), None)
    if neutral:
        if L >= 0.985:                     # white
            return 'var(--on-accent)' if is_text else 'var(--surface)'
        if L >= 0.94:
            return 'var(--on-inverse)' if is_text else ('var(--border)' if is_border else 'var(--surface-2)')
        if L >= 0.84:
            if is_text: return 'var(--on-inverse-muted)'
            return 'var(--border)' if is_border else 'var(--surface-3)'
        if L >= 0.55:
            if is_text: return 'var(--on-inverse-muted)'
            return 'var(--border-strong)'
        if L >= 0.3:
            return 'var(--text-muted)' if (is_text or is_border) else 'var(--border-strong)'
        return 'var(--text)' if (is_text or is_border) else 'var(--inverse)'
    # saturated
    if sem:
        if L >= 0.85: return f'var(--{sem}-bg)' if not is_border else f'var(--{sem}-border)' if sem == 'warning' else f'var(--{sem}-bg)'
        return f'var(--{sem})'
    if L >= 0.86:
        return 'var(--accent-soft)'
    if L >= 0.62:                          # light but saturated: on dark bands these were highlights
        return 'var(--accent-on-inverse)' if is_text else ('var(--accent-soft)' if is_bg else 'var(--accent)')
    if L <= 0.16:
        return 'var(--text)' if is_text else 'var(--inverse)'
    if is_text or is_border: return 'var(--accent)'
    return 'var(--accent)'

COLOR = re.compile(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|\bwhite\b')
GRAD = re.compile(r'(?:linear|radial)-gradient\((?:[^()]|\([^()]*\))*\)')

def fix_value(prop, val, sel, stats):
    if prop.startswith('--'):
        return val                         # custom properties are set by the token block or left as data
    def grad_sub(m):
        g = m.group(0)
        cols = COLOR.findall(g)
        if not cols or 'rgba' in g and len(cols) < 2: return g
        # a gradient of solid colors becomes the solid token for its first stop
        stats['gradient'] += 1
        return classify(cols[0] if cols[0] != 'white' else '#FFFFFF', prop, sel)
    v = GRAD.sub(grad_sub, val) if prop.startswith('background') else val
    def col_sub(m):
        c = m.group(0)
        hexc = '#FFFFFF' if c == 'white' else c
        out = classify(hexc, prop, sel)
        stats[out] += 1
        return out
    return COLOR.sub(col_sub, v)

def run(path, dry):
    s = open(path).read()
    stats = collections.Counter()
    def rule_sub(m):
        sel, body = m.group(1), m.group(2)
        if EXCLUDE.search(sel) or sel.strip().startswith('@') or ':root' in sel:
            return m.group(0)
        def decl_sub(d):
            prop, val = d.group(1).strip().lower(), d.group(2)
            return d.group(1) + ':' + fix_value(prop, val, sel, stats)
        body2 = re.sub(r'([a-zA-Z-]+)\s*:([^;{}]+)', decl_sub, body)
        return sel + '{' + body2 + '}'
    s2 = re.sub(r'([^{}]+)\{([^{}]*)\}', rule_sub, s)
    print(path, sum(v for k, v in stats.items() if k != 'gradient'), 'colors mapped,', stats['gradient'], 'gradients flattened')
    for k, v in stats.most_common(): print('  ', v, k)
    if not dry: open(path, 'w').write(s2)

if __name__ == '__main__':
    run(sys.argv[1], '--dry' in sys.argv)
