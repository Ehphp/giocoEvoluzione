from plate import *
load(me=560, clover=110, fungi=90, fruit=90, berries=68, den=300)
n = title('Il fiato ti salva.', 'Quattro riserve ti tengono in vita. Quello che mangi diventa anche energia da portare a casa.', 3, 'Le risorse')
A = '#3f8ce8'
GR = MU

def tank(x, y, nm, sub, c, share, marks=()):
    rect(x, y, 52, 150, '#fff', INK, 14, 2.5)
    add(f'<clipPath id="k{x}{y}"><rect x="{x + 4}" y="{y + 4}" width="44" height="142" rx="10"/></clipPath>')
    rect(x + 4, y + 4 + 142 * (1 - share), 44, 142 * share, c, e=f'clip-path="url(#k{x}{y})"')
    for s, l, side in marks:
        yy = y + 4 + 142 * (1 - s)
        path(f'M{x - 5},{yy:.1f} H{x + 57}', INK, 1.6, dash='3 3')
        t(x - 9 if side < 0 else x + 61, yy + 4, l, 'b', 11, 'end' if side < 0 else 'start')

def pm(x, y, rows, a='start'):
    for i, (s, txt) in enumerate(rows):
        c = G if s == '+' else D
        xx = x if a == 'start' else x
        circ(xx, y + i * 19 - 4, 7, c)
        path(f'M{xx - 3.5},{y + i * 19 - 4} h7' + (f' M{xx},{y + i * 19 - 7.5} v7' if s == '+' else ''), '#fff', 2)
        t(xx + 12 if a == 'start' else xx - 12, y + i * 19, txt, '', 12, a)
t(300, 148, 'Vita', 'd', 28, f=D)
tank(300, 160, '', '', D, 0.8)
pm(286, 190, [('+', 'guarisce a pancia piena'), ('−', 'morsi e cariche'), ('−', 'digiuno')], 'end')
t(292, 258, 'a zero la partita finisce', '', 11, 'end', MU)
t(866, 148, 'Cibo', 'd', 28, 'end', '#c77f12')
tank(814, 160, '', '', Y, 0.7, [(0.45, '45', -1)])
pm(884, 190, [('+', 'stai fermo sul cibo'), ('−', 'sempre, piano piano'), ('−', 'correndo, di più')])
t(877, 258, 'parti da 70 su 100', '', 11, f=MU)
t(300, 436, 'Acqua', 'd', 28, f=A)
tank(300, 448, '', '', A, 0.8, [(0.25, '25', 1)])
pm(286, 478, [('+', 'stai fermo accanto all’acqua'), ('−', 'sempre, in estate di più'), ('−', 'correndo, il doppio')], 'end')
t(292, 546, 'a zero non si muore', '', 11, 'end', MU)
t(866, 436, 'Fiato', 'd', 28, 'end', G)
tank(814, 448, '', '', G, 0.9, [(0.25, '25', -1)])
pm(884, 478, [('+', 'torna da solo in pochi secondi'), ('−', 'scatti, colpi, schivate'), ('−', 'nuoto, salti, alberi')])
t(877, 546, 'a zero non corri finché non torna a 25', '', 11, f=MU)
add(f'<ellipse cx="583" cy="437" rx="92" ry="15" fill="{PALE}"/>')
circ(583, 348, 122, 'none', '#e6ece2', 13)
path('M583,226 A122,122 0 1 1 467,386', G, 13)
img('me', 583, 442, 184)
t(583, 498, 'Il fiato è attorno a te', 'd', 24, 'middle', G)
t(583, 515, 'è la riserva da tenere d’occhio', '', 13, 'middle', MU)
arrow('M812,206 C720,164 470,164 362,206', Y, 3.5)
t(583, 163, 'sopra 45 guarisci · a zero perdi vita', 'b', 12.5, 'middle')
arrow('M358,566 C470,606 700,606 806,566', A, 3.5)
t(583, 574, 'sotto 25 il fiato torna sempre più piano', 'b', 12.5, 'middle')
arrow('M460,330 C420,312 390,296 360,280', G, 3.5)
t(402, 338, 'schivi i morsi', 'b', 12.5, 'middle')
head(976, 304, 'Quanto fiato costa?')
for i, (a, v, u) in enumerate([('Carica', 30, '30'), ('Schivata', 20, '20'), ('Morso', 14, '14'), ('Salto', 12, '12')]):
    y = 326 + i * 19
    t(976, y, a, '', 12)
    bar(1034, y - 9, 100, 10, v / 30, G)
    t(1166, y, u, 'b', 12, 'end')
t(976, 403, 'su 100', '', 10.5, f=MU)
head(0, 304, 'Quanto dura uno scatto?')
for i, (a, v) in enumerate([('Preda', 5.3), ('Onnivoro', 4.5), ('Predatore', 3.6)]):
    y = 326 + i * 19
    t(0, y, a, '', 12)
    bar(62, y - 9, 120, 10, v / 5.3, G)
    t(226, y, f'{v:.1f} s'.replace('.', ','), 'b', 12, 'end')
t(0, 384, 'da fiato pieno a zero, senza adattamenti', '', 10.5, f=MU)
head(0, 634, 'Il raccolto')
t(0, 650, 'ogni boccone conta,', '', 11, f=MU)
t(0, 663, 'anche a pancia piena', '', 11, f=MU)
arrow('M810,286 C738,340 752,520 752,634', Y, 3.5, '7 5')
x0, x1 = (150, 990)
X = lambda v: x0 + (x1 - x0) * v / 300
rect(x0, 640, x1 - x0, 16, '#f7e3bd', r=8)
rect(x0, 640, X(160) - x0, 16, Y, r=8)
for v in (35, 90, 160):
    x = X(v)
    add(f'<g transform="translate({x},640) rotate(8)">')
    rect(-11, -22, 22, 30, '#fff', P, 4, 2.5)
    path('M0,-14 l5,7 l-5,7 l-5,-7z', P, 1, P)
    add('</g>')
    t(x, 674, str(v), 'd', 16, 'middle')
t(X(95), 692, 'a 35, 90 e 160 scegli un adattamento', '', 11.5, 'middle', MU)
t(X(300), 674, '300', 'd', 16, 'end')
t(X(300), 692, 'massimo che una partita porta a casa', '', 11.5, 'end', MU)
for i, (im, w) in enumerate([('clover', 20), ('berries', 22), ('fungi', 18), ('fruit', 18)]):
    img(im, X(190) + i * 34, 637, w)
img('den', 1076, 664, 104)
t(1076, 682, 'torni: tutto · muori: un terzo', 'b', 11.5, 'middle')
foot([(D, 'vita'), (Y, 'cibo'), (A, 'acqua'), (G, 'fiato')])
save('3-risorse', n, 'Vita, cibo, acqua, fiato e raccolto')
