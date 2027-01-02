from plate import *
load(me=300, hunter=300, omni=300, amethyst=160, grass=160)
n = title('Chi vede prima, vince.', 'Tre diete, tre modi di stare nel bosco: ognuna vede, corre e colpisce in modo diverso.', 4, 'Diete e scontri')
k = 0.2

def fan(cx, cy, deg, rng, c, h=-90):
    r = rng * k
    a, b = (math.radians(h - deg / 2), math.radians(h + deg / 2))
    add(f'<path d="M{cx},{cy} L{cx + r * math.cos(a):.1f},{cy + r * math.sin(a):.1f} A{r},{r} 0 {(1 if deg > 180 else 0)} 1 {cx + r * math.cos(b):.1f},{cy + r * math.sin(b):.1f}Z" fill="{c}" fill-opacity=".2" stroke="{c}" stroke-width="2"/>')
O = Y
fan(583, 292, 150, 760, D)
fan(372, 520, 300, 620, G)
fan(778, 520, 220, 680, O)
for im, x, y, w, nm, c, f in [('hunter', 583, 328, 92, 'Predatore', D, 'solo carne'), ('me', 372, 556, 92, 'Preda', G, 'solo piante'), ('omni', 778, 556, 92, 'Onnivoro', '#b87514', 'tutto, al 70%')]:
    img(im, x, y, w)
t(583, 354, 'Predatore', 'd', 26, 'middle', D)
t(583, 371, 'solo carne · vede a 150°, lontano', '', 12.5, 'middle', MU)
t(372, 668, 'Preda', 'd', 26, 'middle', G)
t(372, 686, 'solo piante · vede a 300°', '', 12.5, 'middle', MU)
t(778, 584, 'Onnivoro', 'd', 26, 'middle', '#b87514')
t(778, 601, 'mangia tutto, rende il 70% · 220°', '', 12.5, 'middle', MU)
arrow('M516,380 C490,394 476,408 462,436', D, 4)
t(470, 396, 'morso 36', 'b', 13, 'end')
arrow('M494,470 C520,450 540,420 552,388', G, 4)
t(548, 446, 'carica 24', 'b', 13)
t(548, 461, 'stordisce 1,2 s', '', 11.5, f=MU)
arrow('M640,380 C656,392 664,406 672,424', D, 4)
t(668, 388, 'morso 36', 'b', 13)
arrow('M660,540 C620,560 560,560 502,540', O, 4)
t(583, 576, 'morso 25', 'b', 13, 'middle')
t(583, 520, 'Si colpisce solo chi', '', 11.5, 'middle', MU)
t(583, 534, 'ha un’altra dieta', '', 11.5, 'middle', MU)
head(0, 128, 'L’agguato', f=D)
img('grass', 46, 182, 76)
img('hunter', 52, 174, 40)
img('grass', 46, 190, 66)
arrow('M92,164 H134', D, 3)
img('amethyst', 166, 184, 54)
bar(0, 202, 100, 11, 1 / 1.9, D)
t(108, 212, 'visto: 36', '', 11.5)
bar(0, 220, 100, 11, 1, D)
t(108, 230, 'non visto né sentito: 68', 'b', 11.5)
head(0, 276, 'Quanto ti sentono?')
cx, cy = (92, 392)
q = 0.14
for r, c, op in [(640, D, 0.12), (210, Y, 0.35)]:
    circ(cx, cy, r * q, c, c, 1.6, f'fill-opacity="{op}"')
circ(cx, cy, 5, G)
t(cx, cy - 60, 'di corsa: 640', 'b', 11.5, 'middle')
t(cx, cy - 15, 'al passo: 210', 'b', 11.5, 'middle')
t(cx, cy + 18, 'piano: silenzio', 'b', 11.5, 'middle', G)
t(0, 500, 'Nell’erba alta, piano', '', 11, f=MU)
t(0, 514, 'o fermo, sei invisibile.', '', 11, f=MU)
head(0, 560, 'Lo scatto: veloce o lungo?')
for i, (a, v, s, c) in enumerate([('Predatore', 350, 3.6, D), ('Onnivoro', 322, 4.5, O), ('Preda', 300, 5.3, G)]):
    y = 584 + i * 32
    t(0, y, a, 'b', 11.5)
    rect(66, y - 10, s * 22, (v - 240) * 0.16, c, r=3)
    t(72 + s * 22, y, f'{s:.1f} s'.replace('.', ','), '', 11)
t(0, 686, 'alto = veloce · lungo = dura', '', 10.5, f=MU)
head(930, 128, 'La carica arriva prima')
t(930, 144, 'tempi in secondi, dal primo gesto', '', 11, f=MU)
z = 150

def seq(y, nm, ps, c):
    t(930, y, nm, 'b', 12)
    x = 930
    for d, l, op in ps:
        rect(x, y + 7, d * z - 1.5, 16, c, r=2, e=f'opacity="{op}"')
        x += d * z
    return x
seq(168, 'Morso: 0,35 di preparazione', [(0.35, '', 0.35), (0.25, '', 1), (0.35, '', 0.15), (0.45, '', 0.07)], D)
seq(212, 'Carica: 0,20 di preparazione', [(0.2, '', 0.35), (0.4, '', 1), (0.3, '', 0.15), (0.4, '', 0.07)], G)
for i, (op, l) in enumerate([(0.35, 'prepara'), (1, 'colpisce'), (0.15, 'si ferma')]):
    rect(930 + i * 78, 248, 11, 11, INK, r=2, e=f'opacity="{op}"')
    t(945 + i * 78, 257.5, l, '', 11)
t(930, 278, 'Chi manca il colpo resta fermo più a lungo.', '', 11, f=MU)
head(930, 326, 'Tu guidi, l’istinto colpisce')
circ(958, 376, 27, '#f2f5ef', LN, 2)
circ(967, 368, 12, INK)
arrow('M982,354 L996,341', INK, 2.5)
for i, (a, b) in enumerate([('Vai addosso', 'morde o carica da sola'), ('Arriva un morso', 'schiva, se lo vede e ha fiato'), ('Ha corna o corazza', 'risponde da ferma')]):
    t(1010, 352 + i * 34, a, 'b', 12.5)
    t(1010, 366 + i * 34, b, '', 11, f=MU)
head(930, 486, 'Chi c’è nel bosco: 14')
x = 938
for i in range(14):
    c = INK if i == 0 else D if i > 9 else O if i == 9 else G
    xx, yy = (940 + i % 7 * 31, 508 + i // 7 * 27)
    circ(xx, yy, 10, c)
t(940, 512.5, 'tu', 'b', 10, 'middle', '#fff')
t(930, 562, '8 prede, 4 predatori, 1 onnivoro e tu onnivoro', '', 11)
t(930, 577, '(cambia un po’ con la tua dieta)', '', 10.5, f=MU)
for i, (a, b) in enumerate([('Comune', 'nessuna dote, 4'), ('Corridore', 'piccolo e veloce, sale e salta, 3'), ('Corazzato', 'corna e corazza, 1')]):
    t(930, 602 + i * 17, a, 'b', 11.5, f=G)
    t(998, 602 + i * 17, b, '', 11)
t(930, 660, 'Un predatore su tre si arrampica,', '', 11)
t(930, 673, 'un altro salta.', '', 11)
t(930, 692, 'Chi pesa di più spinge più lontano.', '', 11, f=MU)
foot([(G, 'preda'), (D, 'predatore'), (O, 'onnivoro')])
save('4-diete', n, 'Tre diete con i loro campi visivi e colpi')
