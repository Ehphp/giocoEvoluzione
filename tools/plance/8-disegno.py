from plate import *
load(me=300, cub=640)
n = title('Parte, bisogno, risposta.', 'Ogni evoluzione risponde a tre domande. Così lo stesso adattamento può dare corpi molto diversi.', 8, 'Il disegno', 'v0.2 · 2 gennaio 2027')
LP = '#e9dcfa'
for x, q, a, c in [(345, 'Dove?', 'la coda', P), (583, 'Perché?', 'curvare stretto', G), (821, 'Come?', 'una forma animale', '#b87514')]:
    t(x, 140, q, 'd', 30, 'middle', c)
    t(x, 159, a, 'b', 14, 'middle')
for x in (464, 702):
    t(x, 146, '+', 'd', 32, 'middle', MU)
add(f'<ellipse cx="583" cy="450" rx="112" ry="17" fill="{PALE}"/>')
circ(583, 350, 136, 'none', P, 2, 'stroke-dasharray="3 7"')
img('cub', 583, 456, 212)
t(583, 512, 'Acrobata, 14 forme', 'd', 26, 'middle')
t(583, 530, 'eccone sei: ne esce una a sorte', '', 13, 'middle', MU)
S1 = f'fill="{LP}" stroke="{INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"'

def tube(d, w):
    return f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{w + 4.4}" stroke-linecap="round"/><path d="{d}" fill="none" stroke="{LP}" stroke-width="{w}" stroke-linecap="round"/>'
tails = [('canguro', 'grossa alla radice', '', f'<path {S1} d="M112,14 C76,16 44,40 2,50 C44,58 84,58 112,48Z"/>'), ('leopardo delle nevi', 'folta fino in punta', '', tube('M102,32 C74,54 42,50 18,24', 20)), ('varano', 'piatta come un remo', 'nuota bene', f'<path {S1} d="M112,26 C76,4 30,6 2,30 C30,54 76,56 112,42Z"/><path d="M100,24 C72,13 40,14 18,26" fill="none" stroke="{INK}" stroke-width="1.5"/>'), ('anchilosauro', 'mazza in fondo', '', tube('M106,34 H34', 11) + f'<ellipse {S1} cx="22" cy="34" rx="20" ry="16"/>'), ('opossum', 'gancio che afferra', 'si arrampica bene', tube('M106,46 C70,56 30,50 24,28 C20,10 48,6 48,22 C48,30 38,30 37,24', 8)), ('castoro', 'larga e a scaglie', 'nuota bene', f'<path {S1} d="M112,26 C98,24 88,8 52,8 C14,8 2,22 2,34 C2,46 14,60 52,60 C88,60 98,44 112,42Z"/>' + ''.join((f'<path d="M{a},14 L{a + 34},54 M{a + 34},14 L{a},54" stroke="{INK}" stroke-width=".9"/>' for a in (12, 30, 48))))]
for i, (a, b, ab, s) in enumerate(tails):
    x = 250 if i < 3 else 802
    y = 196 + i % 3 * 112
    add(f'<g transform="translate({x + (0 if i < 3 else 114)},{y}) scale({(1 if i < 3 else -1)},1)">{s}</g>')
    m = x + 57
    t(m, y + 78, a, 'd', 15, 'middle')
    if not ab:
        t(m, y + 91, b, '', 11, 'middle', MU)
    if ab:
        tag(m, y + 98, ab, '#3f8ce8' if 'nuota' in ab else G, size=11)
    yy = y + 34
    p = f'M{x + 122},{yy} L{(446 if i % 3 != 1 else 440)},{350 + (i % 3 - 1) * 56}' if i < 3 else f'M{x - 8},{yy} L{(720 if i % 3 != 1 else 726)},{350 + (i % 3 - 1) * 56}'
    path(p, LN, 2)
t(583, 560, 'Hai vissuto a lungo nell’acqua?', 'b', 12.5, 'middle')
for j, (l, v, tx) in enumerate([('di solito', 3 / 14, '21%'), ('dopo l’impresa', 9 / 20, '45%')]):
    y = 570 + j * 17
    t(520, y + 9, l, '', 11.5, 'end')
    bar(528, y, 140, 10, v, '#3f8ce8')
    t(676, y + 9, tx + ' una coda che nuota', 'b', 11.5)
head(0, 136, 'Di nuovo lo stesso?')
for i, (s_, l) in enumerate([(0.5, 'nasce'), (0.68, 'cresce'), (0.86, 'è piena')]):
    add(f'<g transform="translate({[0, 60, 124][i]},{196 - 58 * s_:.0f}) scale({s_ * 0.74:.2f},{s_})"><path {S1} d="M4,56 C4,16 30,4 56,4 C82,4 108,16 108,56Z M38,7 V56 M74,7 V56 M5,38 H107"/></g>')
    t([20, 86, 160][i], 214, l, 'b', 11.5, 'middle')
lines(0, 236, ['Testa e dorso maturano: stessa', 'struttura, più sviluppata. Il dorso', 'due volte, poi cambia forma.'], 11, f=MU)
t(0, 292, 'Zampe, corpo, coda e pelle', 'b', 12)
lines(0, 307, ['una forma nuova ogni volta, mai', 'una delle ultime due.'], 11, f=MU)
head(0, 366, 'La pelle lega tutto')
rect(0, 380, 196, 20, P, r=4)
rect(0, 380, 49, 20, LP, r=4)
t(0, 416, 'pelle nuova: un quarto ricorda la vecchia', '', 11)
rect(0, 432, 196, 20, P, r=4)
rect(0, 432, 65, 20, LP, r=4)
t(0, 468, 'altra parte: un terzo riprende la pelle', '', 11)
lines(0, 490, ['Così, generazione dopo generazione,', 'si riconosce la stessa specie.'], 11, f=MU)
head(960, 136, 'Una volta su 4')
t(960, 152, 'se il corpo lo permette, cambia struttura', '', 11, f=MU)

def stick(x, y, k_):
    add(f'<g transform="translate({x},{y})" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round">')
    if k_ == 'bip':
        add(f'<path d="M0,0 V-26" stroke="{P}"/><path d="M0,0 L-7,20 M0,0 L8,20 M0,-20 L14,-12 M0,-20 L13,-4 M0,0 L-16,8"/><circle cx="3" cy="-33" r="7" fill="{INK}" stroke="none"/>')
    else:
        add(f'<path d="M-18,0 H16 M16,0 L24,-12"/><circle cx="27" cy="-16" r="6.5" fill="{INK}" stroke="none"/><path d="M-16,0 V18 M-9,0 V18"/>')
        if k_ == 'six':
            add(f'<path d="M16,0 V18 M10,0 V18"/><path d="M-3,0 V18 M3,0 V18" stroke="{P}"/>')
        if k_ == 'ali':
            add(f'<path d="M8,-2 C0,-34 -18,-34 -26,-26 C-14,-24 -8,-14 2,-2Z" stroke="{P}" fill="{LP}" stroke-width="3"/>')
        if k_ == 'due':
            add(f'<path d="M12,0 V18 M5,0 V18"/><path d="M-18,0 C-28,-2 -32,-12 -30,-20 M-18,0 C-30,2 -38,-2 -42,-8" stroke="{P}"/>')
        else:
            add('<path d="M-18,0 C-28,-2 -32,-10 -32,-16"/>')
    add('</g>')
for i, (k_, a, b) in enumerate([('six', 'Zampe in più', 'dalle zampe'), ('ali', 'Ali', 'dalle zampe davanti'), ('bip', 'In piedi', 'dal corpo'), ('due', 'Due code', 'dalla coda')]):
    x = 1008 + i % 2 * 106
    y = 204 + i // 2 * 96
    stick(x, y, k_)
    t(x, y + 38, a, 'd', 14, 'middle')
    t(x, y + 51, b, '', 11, 'middle', MU)
head(960, 388, 'Il segno di ciò che ha vissuto')
for i, (a, b) in enumerate([('Erba', 'fili sottili, punte chiare'), ('Bacche', 'macchie piatte più scure'), ('Funghi', 'pieghe e macchie tonde'), ('Corazzato', 'bordi spessi'), ('Predatore', 'strisce scure')]):
    y = 412 + i * 18
    t(960, y, a, 'b', 11.5)
    t(1028, y, b, '', 11)
lines(960, 508, ['Un dettaglio sulla parte nuova,', 'mai la sua forma.'], 11, f=MU)
for i, (a, b, c) in enumerate([('Idea', 'l’AI propone', 'la forma'), ('Disegno', 'parte dal', 'genitore'), ('Controllo', 'guardato più volte:', 'zampe e capacità'), ('Ritaglio', 'via lo sfondo', ''), ('Cucciolo', 'pronto in un', 'minuto o due')]):
    x = 100 + i * 241.5
    circ(x - 62, 650, 15, INK if i < 4 else P)
    t(x - 62, 656, i + 1, 'd', 18, 'middle', '#fff')
    t(x - 40, 646, a, 'd', 18)
    t(x - 40, 661, b, '', 11, f=MU)
    t(x - 40, 674, c, '', 11, f=MU)
    if i < 4:
        arrow(f'M{x + 76},650 H{x + 146}', INK, 2.5)
path('M0,618 H1166', LN, 1.5)
foot([(P, 'parte che cambia'), (G, 'bisogno'), ('#b87514', 'risposta'), ('#3f8ce8', 'nuoto')])
save('8-disegno', n, 'Come nasce il disegno di un cucciolo')
