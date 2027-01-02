from plate import *
load(me=560, cub=300, hunter=300, omni=300, clover=110)
n = title('Pochi o tanti figli?', 'Il peso del genitore decide quanti ne nascono e quanto somigliano alla sua vita.', 7, 'La cucciolata')
X = lambda kg: 236 + 694 * (math.log(kg) - math.log(2)) / (math.log(600) - math.log(2))

def egg(x, y, c, s=1):
    add(f'<path transform="translate({x},{y}) scale({s})" d="M0,-30 C15,-30 20,-6 20,6 C20,20 11,26 0,26 C-11,26 -20,20 -20,6 C-20,-6 -15,-30 0,-30Z" fill="{c}" stroke="{INK}" stroke-width="2"/>')
LP = '#efe6fb'
for a, b, c in [(2, 20, '#f7faf4'), (20, 100, '#eff6ea'), (100, 600, '#e3f1d8')]:
    rect(X(a) + 2, 118, X(b) - X(a) - 4, 314, c, r=14)
cols = [((X(2) + X(20)) / 2, 74, 'Piccola', '4-5 uova', 0.25, 5, 0, '#'), ((X(20) + X(100)) / 2, 104, 'Media', '3 uova', 0.6, 3, 0, ''), ((X(100) + X(600)) / 2, 150, 'Grande', '1-2 cuccioli', 0.9, 2, 1, '')]
for cx, w, a, b, f, k_, live, _ in cols:
    img('me', cx, 276, w)
    t(cx, 306, b, 'd', 26, 'middle')
    for i in range(k_):
        x = cx + (i - (k_ - 1) / 2) * 34
        lived = i == 0 or (k_ == 3 and i == 1) or k_ == 2
        if live:
            img('cub' if lived else 'me', cx + (i - 0.5) * 58, 356, 42)
        else:
            egg(x, 340, P if lived else '#fff', 0.62)
    t(cx, 390, f'{int(f * 100)}%', 'd', 28, 'middle', P)
    t(cx, 407, 'somiglianza per ogni figlio', '', 11.5, 'middle', MU)
t(cols[2][0], 423, 'il primo prende il ricordo più forte', 'b', 11.5, 'middle', P)
t(cols[0][0], 423, 'il primo eredita sempre', 'b', 11.5, 'middle', P)
t(cols[1][0], 423, 'il primo eredita sempre', 'b', 11.5, 'middle', P)
path(f'M{X(2)},446 H{X(600)}', INK, 3)
for kg in (2, 8, 20, 100, 600):
    path(f'M{X(kg):.1f},440 V452', INK, 2.5)
    t(X(kg), 468, f'{kg} kg', 'd', 15 if kg in (20, 100) else 13, 'middle')
t(X(8), 482, 'qui nasce la specie', '', 11, 'middle', MU)
t(583, 508, 'Nella cucciolata c’è proprio quello che cerchi?', 'd', 16, 'middle')
for (cx, *_), s, m in zip(cols, (81, 84, 100), (55, 22, 1)):
    for j, (v, c, l) in enumerate([(s, P, 'vissuto spesso'), (m, '#b9b2c4', 'mai vissuto')]):
        y = 522 + j * 17
        bar(cx - 10, y, 64, 10, v / 100, c)
        t(cx - 16, y + 9, l, '', 11, 'end')
        t(cx + 60, y + 9, f'{v}%', 'b', 12)
path('M236,570 H930', LN, 1.5)
t(583, 592, 'E cosa mangerà? Un passo alla volta', 'd', 20, 'middle')
for im, x, a, c in [('me', 300, 'Preda', G), ('omni', 583, 'Onnivoro', '#b87514'), ('hunter', 866, 'Predatore', D)]:
    img(im, x, 664, 62)
    t(x, 684, a, 'd', 16, 'middle', c)
arrow('M540,624 H344', G, 3)
t(442, 618, 'meno del 30% di carne', 'b', 12, 'middle')
arrow('M344,654 H540', Y, 3)
t(442, 671, 'ricordo di Mangiatutto', 'b', 12, 'middle')
arrow('M626,624 H822', D, 3)
t(724, 618, 'almeno 30% di carne', 'b', 12, 'middle')
arrow('M822,654 H626', Y, 3)
t(724, 671, 'ricordo del digiuno', 'b', 12, 'middle')
head(0, 136, 'La taglia è a sorte')
for x, w, a, b in [(26, 34, '×0,7', 'più piccolo'), (92, 46, '×1', 'uguale'), (162, 60, '×1,45', 'più grande')]:
    img('me', x, 216, w)
    t(x, 238, a, 'd', 17, 'middle')
    t(x, 252, b, '', 11, 'middle', MU)
t(0, 282, 'poi conta ciò che eredita:', '', 12)
for i, (a, v) in enumerate([('Colosso', 1.8), ('Previdente', 1.4), ('Folletto', 0.5)]):
    y = 304 + i * 20
    t(0, y, a, 'b', 12)
    bar(70, y - 9, 84, 10, v / 1.8, P)
    t(200, y, f'×{v}'.replace('.', ','), 'b', 12, 'end')
lines(0, 378, ['Sei tu a guidare il peso della', 'specie, scegliendo chi allevare.'], 11.5, f=MU)
head(0, 456, 'Quanto costa')
rect(0, 468, 76, 24, Y)
rect(78, 468, 114, 24, Y)
t(38, 485, '120', 'd', 15, 'middle')
t(135, 485, '180', 'd', 15, 'middle')
t(0, 508, 'nascono', '', 11.5)
t(78, 508, 'ne allevi uno', '', 11.5)
lines(0, 540, ['Energia, da più partite.', 'Gli altri restano nel nido fino', 'alla cucciolata dopo.'], 11, f=MU)
t(0, 620, 'La dieta nuova:', 'b', 12)
lines(0, 636, ['la prende un figlio solo, mai', 'l’unico: se serve ne nasce uno', 'in più. Un onnivoro deve aver', 'riportato almeno 60 di energia.'], 11, f=MU)
arrow('M166,636 C190,632 210,632 250,638', Y, 2, '4 4')
head(960, 136, 'Chi decide?')
for i, (w, a, b) in enumerate([('Tu', 'cosa vivi', 'gli adattamenti riportati alla tana'), ('Il server', 'chi nasce', 'ricordi, caso e taglia'), ('Tu', 'chi allevare', 'guardi pregio, taglia e dieta'), ('Tu', 'con chi giocare', 'il genitore resta disponibile')]):
    y = 170 + i * 58
    c = G if w == 'Tu' else INK
    circ(974, y, 14, c)
    t(974, y + 5, i + 1, 'd', 15, 'middle', '#fff')
    t(998, y - 2, f'{w}: {a}', 'b', 13, f=c)
    t(998, y + 13, b, '', 11, f=MU)
    if i < 3:
        path(f'M974,{y + 18} V{y + 40}', LN, 2.5)
head(960, 430, 'Sempre vero')
for i, a in enumerate(['mai due fratelli uguali', 'senza ricordi decide il caso', 'la dieta non cambia mai in vita', 'ogni specie parte onnivora']):
    y = 454 + i * 20
    circ(965, y - 4, 4, P)
    t(976, y, a, '', 12)
head(960, 566, 'Più scelta o più controllo?')
lines(960, 584, ['Piccola: tante sorprese.', 'Grande: pochi figli, ma fedeli.'], 12)
t(960, 622, 'Percentuali al centro: simulazione', '', 11, f=MU)
t(960, 635, 'su specie vissute per 100 partite.', '', 11, f=MU)
t(960, 662, 'Oggi sotto i 100 kg si nasce sempre', '', 11, f=MU)
t(960, 675, 'dalle uova, anche con la pelliccia.', '', 11, f=MU)
foot([(P, 'ereditato'), ('#b9b2c4', 'caso'), (Y, 'energia, onnivoro'), (G, 'preda, tu')])
save('7-cucciolata', n, 'Peso, numero di figli, somiglianza e dieta')
