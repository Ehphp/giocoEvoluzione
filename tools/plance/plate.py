import sys, tempfile, base64, io, math, re, glob, os, subprocess, json
from PIL import Image, ImageDraw, ImageFilter
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')).replace('\\', '/') + '/'
SC = R + 'assets-source/scenery/forest/'
DL = R + 'docs/plance/'
S = os.environ.get('PLANCE_TMP', tempfile.gettempdir()).replace('\\', '/') + '/'
G, P, Y, D, B = ('#2f8a3c', '#8b4bd6', '#f0a42c', '#d94236', '#3f8ce8')
INK = '#2c3a2a'
MU = '#5f6c5c'
LN = '#c9d2c4'
PALE = '#e3f1d8'
sys.stdout.reconfigure(encoding='utf-8')
o = []
IM = {}
used = set()

def uri(im, w):
    im = im.convert('RGBA')
    im = im.crop(im.getbbox())
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=88)
    return ('data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode(), im.height / im.width)

def font(p):
    return base64.b64encode(open(R + 'node_modules/@fontsource-variable/' + p, 'rb').read()).decode()
green = Image.open(R + 'public/assets/battle/creatures/verdant-hatchling-inked.webp').convert('RGBA')

def tint(h0, sat=0.8, poly=None, val=1):
    h, s, v = green.convert('RGB').convert('HSV').split()
    im = Image.merge('HSV', (h.point(lambda x: h0), s.point(lambda x: int(x * sat)), v.point(lambda x: int(x * val)))).convert('RGBA')
    if poly:
        m = Image.new('L', green.size, 0)
        ImageDraw.Draw(m).polygon(poly, fill=255)
        im = Image.composite(im, green, m.filter(ImageFilter.GaussianBlur(7)))
    im.putalpha(green.getchannel('A'))
    return im
TAIL = [(0, 120), (135, 120), (135, 290), (110, 345), (0, 345)]
SRC = {'den': 'gameplay/den-back-01', 't1': 'solids/tree-01', 't2': 'solids/tree-02', 'rock': 'solids/rock-large-01', 'rock2': 'solids/rock-small-01', 'bush': 'gameplay/bush-berry-01', 'grass': 'gameplay/tallgrass-01', 'grass2': 'gameplay/tallgrass-02', 'fungi': 'gameplay/fungi-01', 'fruit': 'gameplay/fruit-01', 'clover': 'gameplay/clover-01', 'berries': 'gameplay/berries-01'}

def load(**k):
    for n, w in k.items():
        im = {'me': lambda: green, 'cub': lambda: tint(192, 0.72, TAIL), 'hunter': lambda: tint(9, 0.85), 'omni': lambda: tint(28, 0.9), 'amethyst': lambda: Image.open(R + 'assets-source/battle/creatures/amethyst-hatchling.png')}.get(n, lambda: Image.open(SC + SRC[n] + '.png'))()
        IM[n] = uri(im, w)

def add(s):
    o.append(s)

def img(k, cx, bottom, w, extra=''):
    h = w * IM[k][1]
    used.add(k)
    add(f'<use href="#i-{k}" transform="translate({cx - w / 2:.1f},{bottom - h:.1f}) scale({w / 100:.4f})" {extra}/>')

def t(x, y, s, c='', size=11, a='start', f=''):
    add(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" text-anchor="{a}" class="{c}"' + (f' style="fill:{f}"' if f else '') + f'>{s}</text>')

def lines(x, y, ss, size=11, a='start', f='', c='', lh=1.25):
    for i, s in enumerate(ss):
        t(x, y + i * size * lh, s, c, size, a, f)

def num(x, y, n, r=14, c=INK):
    add(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>')
    t(x, y + r * 0.46, n, 'd', r * 1.36, 'middle', '#fff')

def head(x, y, s, a='start', f=''):
    t(x, y, s, 'd', 16, a, f)

def rect(x, y, w, h, f='none', s='none', r=0, sw=1.6, e=''):
    add(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{r}" fill="{f}" stroke="{s}" stroke-width="{sw}" {e}/>')

def circ(x, y, r, f='none', s='none', sw=1.6, e=''):
    add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{f}" stroke="{s}" stroke-width="{sw}" {e}/>')

def path(d, s=INK, w=2, f='none', dash='', end='', e=''):
    add(f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"' + (f' stroke-dasharray="{dash}"' if dash else '') + (f' marker-end="url(#a{end[1:]})"' if end else '') + f' {e}/>')

def arrow(d, c=INK, w=2, dash=''):
    path(d, c, w, dash=dash, end=c)

def tag(x, y, s, col, a='middle', size=12.5):
    w = len(s) * size * 0.536 + 18
    x0 = x - w / 2 if a == 'middle' else x - w if a == 'end' else x
    rect(x0, y - 14, w, 20, '#fff', col, 10)
    t(x0 + w / 2, y + 0.5, s, 'b', size, 'middle')

def bar(x, y, w, h, share, c, bg='#eef2ea'):
    rect(x, y, w, h, bg, r=h / 2)
    rect(x, y, max(h, w * share), h, c, r=h / 2)

def title(big, sub, n, name, version='v0.1 · 1 gennaio 2027'):
    t(0, 60, big, 'h', 76)
    t(2, 90, sub, 'b', 18, f=MU)
    t(1166, 18, f'Evori · plancia {n} di 8 · {name}', 'b', 11, 'end', MU)
    t(1166, 33, version, '', 11, 'end', MU)
    return name

def foot(leg):
    add(f'<path d="M0,704 H1166" stroke="{LN}"/>')
    xx = 0
    for c, s in leg:
        circ(xx + 6, 721, 5.5, c)
        t(xx + 16, 725, s, 'b', 11)
        xx += 36 + len(s) * 5.5
    rect(452, 710, 714, 22, 'none', MU, 4, 1, 'stroke-dasharray="4 3"')
    t(809, 725, 'Stampami e appendimi. Discutimi in riunione, senza laptop. Correggimi a matita: le note sulla carta guidano la prossima versione.', 'i', 10.6, 'middle', MU)
CHECK = "<script>document.fonts.ready.then(()=>{const V=document.querySelector('svg').getScreenCTM().inverse();const q=[...document.querySelectorAll('svg text')].map(e=>{const b=e.getBBox(),s=+e.getAttribute('font-size'),m=V.multiply(e.getScreenCTM()),Y=+e.getAttribute('y'),c=new DOMPoint(b.x+b.width/2,Y).matrixTransform(m);return{t:e.textContent,x:c.x-b.width/2,r:c.x+b.width/2,y:c.y-s*.72,b:c.y+s*.2,s}});const z=[];q.forEach((a,i)=>{if(a.x<-1||a.r>1167||a.y<0||a.b>735)z.push('FUORI '+a.t);if(a.s<9)z.push('PICCOLO '+a.t);q.slice(i+1).forEach(c=>{if(a.x<c.r-1&&c.x<a.r-1&&a.y<c.b-.5&&c.y<a.b-.5)z.push('SOPRA '+a.t+' | '+c.t)})});const p=document.createElement('pre');p.id='zz';p.textContent=z.join('\\n')||'TESTI OK';document.body.append(p)})</script>"

def save(slug, name, aria):
    sym = ''.join((f'<image id="i-{k}" href="{IM[k][0]}" width="100" height="{100 * IM[k][1]:.1f}"/>' for k in sorted(used)))
    cols = set(re.findall('url\\(#a(\\w+)\\)', ' '.join(o)))
    mk = ''.join((f'<marker id="a{c}" viewBox="0 0 10 10" refX="7" refY="5" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" orient="auto"><path d="M0,0 L10,5 L0,10z" fill="#{c}"/></marker>' for c in sorted(cols)))
    html = f'''<!doctype html>\n<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Evori · {name}</title>\n<style>\n@font-face{{font-family:Baloo;font-weight:400 800;src:url(data:font/woff2;base64,{font('baloo-2/files/baloo-2-latin-wght-normal.woff2')})}}\n@font-face{{font-family:Nunito;font-weight:200 1000;src:url(data:font/woff2;base64,{font('nunito/files/nunito-latin-wght-normal.woff2')})}}\n@page{{size:17in 11in;margin:.4in}}\n*{{box-sizing:border-box;margin:0;padding:0}} html,body{{background:#e9eaec;-webkit-print-color-adjust:exact;print-color-adjust:exact}}\n.sheet{{width:min(100vw - 32px,1632px);aspect-ratio:17/11;margin:16px auto;background:#fff;box-shadow:0 2px 24px rgba(0,0,0,.12);padding:min(2.35vw,38.4px)}}\nsvg{{display:block;width:100%;height:100%;font-family:Nunito,sans-serif;font-weight:500}} text{{fill:{INK}}}\n.h{{font-family:Baloo;font-weight:800;letter-spacing:-1.5px}} .d{{font-family:Baloo;font-weight:700}} .b{{font-weight:800}} .i{{font-style:italic}}\n@media print{{html,body{{background:#fff}} .sheet{{width:16.2in;height:10.18in;aspect-ratio:auto;margin:0;padding:0;box-shadow:none}}}}\n</style></head><body><main class="sheet"><!-- 1 unità = 1 punto di stampa -->\n<svg viewBox="0 0 1166 734" role="img" aria-label="{aria}"><defs>{mk}{sym}</defs>\n{chr(10).join(o)}\n</svg></main></body></html>'''
    f = DL + f'{slug}.html'
    open(f, 'w', encoding='utf-8', newline='\n').write(html)
    open(S + slug + '-chk.html', 'w', encoding='utf-8').write(html.replace('</body>', CHECK + '</body>'))
    C = os.environ.get('CHROME', 'C:/Program Files/Google/Chrome/Application/chrome.exe')
    run = lambda *a: subprocess.Popen([C, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--user-data-dir=' + tempfile.mkdtemp(dir=S), *a], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    ps = [run('--no-pdf-header-footer', f'--print-to-pdf={S}{slug}.pdf', 'file:///' + f), run('--window-size=1700,1100', f'--screenshot={S}{slug}.png', 'file:///' + f)]
    dom = run('--virtual-time-budget=4000', '--window-size=1700,1100', '--dump-dom', 'file:///' + S + slug + '-chk.html').communicate()[0].decode('utf-8', 'ignore')
    [p.communicate() for p in ps]
    pages = len(re.findall(b'/Type\\s*/Page[^s]', open(S + slug + '.pdf', 'rb').read()))
    z = re.search('<pre id="zz">(.*?)</pre>', dom, re.S)
    print(slug, len(html) // 1024, 'KB · pagine', pages, '·', z[1] if z else 'controllo testi non riuscito')
