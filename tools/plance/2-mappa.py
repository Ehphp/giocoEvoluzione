from plate import *
load(den=300, t1=160, t2=160, rock=120, rock2=120, grass=120, fungi=90, fruit=90, clover=110, berries=68, bush=120, me=200)
n = title('Il buono è dove rischi.', 'Ogni partita ha un bosco nuovo: si mangia lontano dalla tana, e il cibo più ricco cresce accanto ai nascondigli.', 2, 'La mappa', 'v0.2 · 2 gennaio 2027')
M = json.loads(subprocess.run(['node', '--experimental-strip-types', '--no-warnings', R + 'tools/plance/forest.mjs'], capture_output=True, check=True).stdout)
X0, Y0, W = (300, 112, 566)
k = W / 3400
px = lambda p: (X0 + p['x'] * k, Y0 + p['y'] * k)
add(f'<clipPath id="mc"><rect x="{X0}" y="{Y0}" width="{W}" height="{W}" rx="18"/></clipPath><g clip-path="url(#mc)">')
rect(X0, Y0, W, W, '#dcebcf')
r = M['river']
cr = lambda a: r['offset'] + sum((math.sin(a / b['length'] * math.pi * 2 + b['phase']) * b['height'] for b in r['bends']))
d = 'M' + ' L'.join((f'{X0 + a * k:.1f},{Y0 + cr(a) * k:.1f}' for a in range(-50, 3460, 40)))
path(d, '#d9c38f', 156 * k + 7)
path(d, '#6fb7ea', 156 * k)
for f in r['fords']:
    seg = 'M' + ' L'.join((f'{X0 + a * k:.1f},{Y0 + cr(a) * k:.1f}' for a in range(int(f['at'] - f['halfLength']), int(f['at'] + f['halfLength']) + 1, 15)))
    path(seg, '#ecd9a6', 156 * k, e='style="stroke-linecap:butt"')
for p in M['pools']:
    x, y = px(p['position'])
    circ(x, y, p['radius'] * k * 1.05, '#6fb7ea', '#d9c38f', 2) if p['kind'] == 'POND' else circ(x, y, p['radius'] * k, '#a8d5f3')
for g in M['grass']:
    x, y = px(g['position'])
    circ(x, y, g['radius'] * k, '#8fc46a', e='opacity=".55"')
sx, sy = px(M['spawn'])
circ(sx, sy, 340 * k, '#fff', G, 1.6, 'fill-opacity=".45" stroke-dasharray="4 4"')
it = []
for g in M['grass']:
    it.append((*px(g['position']), 'grass', g['radius'] * k * 1.1, 8))
for q in M['obstacles']:
    x, y = px(q['position'])
    it.append((x, y, ('t1' if int(q['position']['x']) % 2 else 't2') if q['kind'] == 'TREE' else 'rock2', q['radius'] * k * 6.2 if q['kind'] == 'TREE' else q['radius'] * k * 2.5, 4))
for f in M['foodSites']:
    x, y = px(f['position'])
    it.append((x, y - (14 if f['kind'] == 'FRUIT' else 0), {'PASTURE': 'clover', 'BERRIES': 'berries', 'FUNGI': 'fungi', 'FRUIT': 'fruit'}[f['kind']], {'PASTURE': 13, 'BERRIES': 13, 'FUNGI': 12, 'FRUIT': 11}[f['kind']], 5))
for x, y, i, w, dy in sorted(it, key=lambda z: z[1] + (20 if z[2] == 'fruit' else 0)):
    img(i, x, y + dy, w)
img('den', sx, sy + 20, 66)
add('</g>')
rect(X0, Y0, W, W, 'none', INK, 18, 2.5)

def near(items, tx, ty):
    return min(items, key=lambda q: math.hypot(px(q['position'])[0] - tx, px(q['position'])[1] - ty))

def pin(x, y, c):
    circ(x, y, 10, INK, '#fff', 2)
    t(x, y + 4.6, c, 'd', 13, 'middle', '#fff')
g = near(M['grass'], 700, 200)
x, y = px(g['position'])
pin(x, y - 14, 'A')
tr = near([q for q in M['obstacles'] if q['kind'] == 'TREE'], 790, 300)
x, y = px(tr['position'])
pin(x, y - 22, 'B')
rk = near([q for q in M['obstacles'] if q['kind'] == 'ROCK' and q['radius'] > 50], 760, 400)
x, y = px(rk['position'])
pin(x, y - 14, 'C')
f = r['fords'][1]
pin(X0 + f['at'] * k, Y0 + cr(f['at']) * k, 'D')
po = near([q for q in M['pools'] if q['kind'] == 'POND'], 760, 620)
x, y = px(po['position'])
pin(x, y, 'E')
tag(sx, sy + 38, 'la tana', G)
head(0, 128, 'Dove si mangia')
t(282, 128, 'quanto rende al secondo', '', 10, 'end', MU)
for i, (im, nm, wh, c, b) in enumerate([('clover', 'Erba', 'in campo aperto', 24, 7), ('fungi', 'Funghi', 'all’ombra degli alberi', 10, 11), ('fruit', 'Frutta', 'solo in cima agli alberi', 14, 14), ('berries', 'Bacche', 'al bordo dell’erba alta', 18, 15)]):
    y = 160 + i * 44
    img(im, 15, y + 13, 27)
    t(38, y, nm, 'd', 15)
    t(38, y + 14, wh, '', 11, f=MU)
    t(174, y + 4, f'×{c}', 'b', 12, 'end')
    bar(186, y - 5, 92, 10, b / 20, Y)
y = 336
t(38, y, 'Carcassa', 'd', 15)
t(38, y + 14, 'dove muore un animale', '', 11, f=MU)
bar(186, y - 5, 92, 10, 1, Y)
path(f'M6,{y + 8} L24,{y - 8}', '#b9ab90', 5)
circ(6, y + 10, 3.5, '#b9ab90')
circ(3, y + 6, 3.5, '#b9ab90')
circ(24, y - 10, 3.5, '#b9ab90')
circ(27, y - 6, 3.5, '#b9ab90')
t(38, y + 30, 'solo per chi mangia carne; col tempo sparisce', '', 11, f=MU)
head(0, 408, 'Quattro stagioni, 10 minuti l’una')
t(0, 424, 'Cambiano il cibo e i pericoli, uguali per tutti.', '', 11, f=MU)
for j, i in enumerate(['clover', 'berries', 'fungi']):
    img(i, 205 + j * 30, 446, 15)
for i, (nm, c, v, e) in enumerate([('Primavera', '#8fc46a', (1.3, 1.2, 1.2), ['pozzanghere ovunque,', 'la pioggia copre i passi']), ('Estate', '#f0c33c', (1, 1.15, 0.7), ['più sete, al sole il', 'fiato torna più piano']), ('Autunno', '#d98a3d', (0.8, 1.35, 1.5), ['tante bacche e funghi,', 'erba alta più rada']), ('Inverno', '#a8cde6', (0.45, 0.5, 0.6), ['più fame, la neve fa', 'rumore, il fiume gela'])]):
    y = 472 + i * 58
    circ(9, y - 5, 9, c)
    t(26, y, nm, 'd', 15)
    lines(26, y + 14, e, 11, f=MU)
    for j, q in enumerate(v):
        rect(196 + j * 30, y + 24 - q * 26, 18, q * 26, Y, r=2)
    path(f'M190,{y + 24} H282', LN, 1.5)
    path(f'M190,{y - 2} H282', MU, 0.8, dash='2 3')
t(286, 694, 'tratteggio = quantità normale', '', 10, 'end', MU)
head(890, 128, 'Cosa ti offre ogni luogo')
for i, (c, im, nm, a, b) in enumerate([('A', 'grass', 'Erba alta', 'Vai piano e sparisci.', 'Ma ti rallenta.'), ('B', 't1', 'Alberi', 'Coprono la vista. Chi sa salire', 'si nasconde e trova la frutta.'), ('C', 'rock', 'Rocce', 'Chi sa saltare vede tutto,', 'ma tutti lo vedono.'), ('D', None, 'Guadi', 'Tre punti per passare il fiume:', 'lenti e rumorosi.'), ('E', None, 'Pozze', 'Si beve anche col gelo.', 'I predatori aspettano qui.')]):
    y = 168 + i * 76
    circ(902, y - 4, 11, INK)
    t(902, y + 1, c, 'd', 14, 'middle', '#fff')
    if im:
        img(im, 948, y + 22, {'grass': 50, 't1': 44, 'rock': 48}[im])
    elif c == 'D':
        rect(924, y - 10, 48, 24, '#6fb7ea', r=4)
        rect(940, y - 10, 16, 24, '#ecd9a6')
    else:
        circ(948, y + 2, 17, '#6fb7ea', '#d9c38f', 3)
    t(984, y, nm, 'd', 16)
    lines(984, y + 15, [a, b], 11, f=MU)
head(890, 560, 'Più resti, più rischi', f=D)
for i in range(8):
    rect(892 + i * 34, 606 - i * 3.6, 22, 8 + i * 3.6, D, r=3, e=f'opacity="{0.35 + i * 0.09:.2f}"')
path('M890,617 H1164', LN, 2)
t(890, 634, 'Un predatore in più ogni 75 secondi, fino a 8.', '', 11.5)
t(890, 650, 'Non c’è limite di tempo: decidi tu quando rientrare.', '', 11.5)
t(890, 664, 'I predatori partono sazi: mezzo minuto di calma.', '', 11.5)
t(890, 680, 'Il cerchio bianco: niente cibo vicino alla tana.', '', 11, f=MU)
t(890, 694, 'Un bosco è grande circa 20 schermi di telefono.', '', 11, f=MU)
foot([(G, 'casa'), ('#6fb7ea', 'acqua'), (Y, 'cibo'), (D, 'pericolo')])
save('2-mappa', n, 'La mappa del bosco con cibo, luoghi e stagioni')
