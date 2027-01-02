from plate import *
load(me=600, den=300)
n = title('Cosa passa ai figli?', 'Un ricordo riportato alla tana cambia il corpo di un cucciolo: più leggero, ma per sempre.', 6, 'Dal bosco ai figli')
LP = '#dcc6f5'
W = 206

def part(x, y, nm, rows, to):
    t(x, y, nm, 'd', 20, f=P)
    path(f'M{x},{y + 7} H{x + W}', P, 2)
    for i, (a, m, v, w, txt) in enumerate(rows):
        yy = y + 26 + i * 35
        t(x, yy, a, 'b', 12.5)
        t(x + W, yy, txt, 'b', 12, 'end')
        t(x + len(a) * 6.9 + 8, yy, m, '', 11, f=MU)
        rect(x, yy + 6, W, 7, '#f3eefa', r=3.5)
        if v:
            rect(x, yy + 6, W * v / 70, 7, LP, r=3.5)
        rect(x, yy + 6, W * w / 70, 7, P, r=3.5)
    path(to, P, 2, dash='2 5')
    ex, ey = to.split(' ')[-1].split(',')
    circ(float(ex), float(ey), 5, P, '#fff', 2)
img('me', 583, 506, 214)
Lx, Rx = (238, 722)
part(Lx, 136, 'Dorso', [('Coriaceo', 'danni', 32, 10, '−32% → −10%')], 'M450,140 C520,160 540,300 556,370')
part(Lx, 216, 'Coda', [('Acrobata', 'sterzata', 30, 20, '+30% → +20%')], 'M450,236 C480,250 498,320 499,386')
part(Lx, 296, 'Corpo', [('Maratoneta', 'fiato', 25, 12, '+25% → +12%'), ('Colosso', 'vita', 50, 14, '+50% → +14%'), ('Folletto', 'fame', 28, 15, '−28% → −15%'), ('Previdente', '', 0, 14, 'scorte → vita +14%'), ('Mangiatutto', '', 0, 15, 'carne → fame −15%')], 'M450,390 C500,400 560,410 612,440')
part(Rx, 136, 'Testa', [('Ariete', 'forza', 70, 25, '+70% → +25%'), ('Tritaossi', 'forza', 50, 25, '+50% → +25%'), ('Sentinella', 'udito', 60, 30, '+60% → +30%'), ('Guardaspalle', 'lati', 45, 20, '+45% → +20%')], 'M716,180 C680,210 664,270 650,330')
part(Rx, 412, 'Zampe', [('Velocista', 'scatto', 9, 2.5, '+9% → +2,5%')], 'M716,440 C700,470 680,480 652,480')
part(Rx, 332, 'Pelle', [('Fantasma', '', 0, 25, 'vista → rumore −25%')], 'M716,352 C690,366 660,384 634,412')
rect(516, 128, 14, 9, LP, r=3)
t(535, 137, 'in partita', '', 12)
rect(600, 128, 14, 9, P, r=3)
t(619, 137, 'nel cucciolo', '', 12)
t(583, 548, 'Un ricordo, una parte', 'd', 26, 'middle', P)
t(583, 566, 'contano le ultime 3 parti evolute', '', 13, 'middle', MU)
head(300, 606, 'Più volte lo riporti, più è probabile')
for i, a in enumerate(['Velocista'] * 3 + ['Fantasma']):
    c = P if i < 3 else LP
    path(f'M{312 + i * 34},616 l13,16 l-13,16 l-13,-16z', c, 1.5, c)
t(346, 664, 'Velocista ×3', 'b', 12, 'middle')
t(430, 664, 'Fantasma ×1', 'b', 12, 'middle')
arrow('M446,632 H520', INK, 2.5)
t(483, 624, 'pesca', '', 11, 'middle', MU)
rect(530, 621, 150, 22, P, r=4)
rect(682, 621, 50, 22, LP, r=4)
t(605, 637, '75%', 'd', 16, 'middle', '#fff')
t(707, 637, '25%', 'd', 16, 'middle')
t(530, 664, 'quando un cucciolo eredita', '', 12)
t(752, 629, 'Non scegli tu: pesca il server.', '', 11, f=MU)
t(752, 643, 'La cucciolata consuma i ricordi.', '', 11, f=MU)
head(0, 136, 'Cosa torna a casa?')
t(138, 160, 'torni', 'b', 12, 'middle', G)
t(186, 160, 'muori', 'b', 12, 'middle', D)

def dot(x, y, s, c):
    circ(x, y, 9, '#fff', c, 2)
    if s == 1:
        circ(x, y, 9, c, c, 2)
    elif s > 0:
        a = math.radians(360 * s - 90)
        add(f'<path d="M{x},{y} V{y - 9} A9,9 0 0 1 {x + 9 * math.cos(a):.1f},{y + 9 * math.sin(a):.1f}Z" fill="{c}"/>')
for i, (a, b, r_, m_, c) in enumerate([('Energia', 'paga i cuccioli', 1, 1 / 3, Y), ('Adattamenti', 'diventano ricordi', 1, 0, P), ('DNA e imprese', 'segno sul disegno', 1, 0, P), ('Carne', 'dieta dei figli', 1, 1 / 3, Y)]):
    y = 188 + i * 46
    t(0, y, a, 'b', 13)
    t(0, y + 14, b, '', 11, f=MU)
    dot(138, y, r_, c)
    dot(186, y, m_, c)
    path(f'M0,{y + 24} H200', LN, 1)
t(0, 388, 'Ferite e animali abbattuti', '', 11, f=MU)
t(0, 401, 'non contano per i figli.', '', 11, f=MU)
img('den', 90, 520, 140)
t(90, 538, 'è qui che la vita diventa ricordo', '', 11, 'middle', MU)
arrow('M166,486 C196,486 212,470 232,452', P, 3)
head(0, 606, 'I ricordi bastano?')
lines(0, 624, ['Senza ricordi decide il caso.', 'Con almeno uno, il primo', 'cucciolo eredita sempre.'], 12)
head(960, 136, 'Anche il costo si alleggerisce')
t(960, 160, 'Velocista', 'b', 12.5)
t(1030, 160, 'sterzata', '', 11, f=MU)
t(1166, 160, '−28% → −14%', 'b', 12, 'end', D)
rect(960, 167, 206, 7, '#fbe9e7', r=3.5)
rect(960, 167, 206 * 0.4, 7, '#f0b3ad', r=3.5)
rect(960, 167, 206 * 0.2, 7, D, r=3.5)
t(960, 194, 'Ogni ricordo porta un pregio e un costo.', '', 11, f=MU)
head(960, 246, 'Il modo in cui hai vissuto')
t(960, 262, 'rende una capacità più probabile', '', 12, f=MU)
B2 = '#3f8ce8'
for i, (a, b) in enumerate([('6 s nell’acqua', 'nuotare'), ('provi a salire sugli alberi', 'arrampicarsi'), ('provi a saltare sulle rocce', 'saltare')]):
    y = 296 + i * 58
    t(960, y, a, 'b', 12)
    for j in range(3):
        path(f'M{968 + j * 20},{y + 9} l8,10 l-8,10 l-8,-10z', P, 1.4, P)
    arrow(f'M1026,{y + 19} H1050', INK, 2)
    t(1058, y + 24, b, 'd', 16)
lines(960, 472, ['Le forme che lo permettono escono', '3 volte più spesso. Mai garantite.'], 11, f=MU)
t(960, 520, 'Una capacità resta', 'b', 12)
lines(960, 535, ['finché quella parte del corpo', 'non cambia di nuovo.'], 11, f=MU)
head(960, 606, 'Che cosa non passa mai')
lines(960, 624, ['L’adattamento intero: al figlio arriva', 'la versione leggera, così chi inizia', 'oggi può ancora vincere.'], 11.5)
foot([(P, 'ciò che si eredita'), (Y, 'energia e cibo'), (D, 'costo o morte')])
save('6-eredita', n, 'Cosa passa dal bosco ai figli, parte per parte')
