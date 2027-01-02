from plate import *
load(me=640, cub=460, den=560, t1=330, t2=300, rock=240, bush=220, grass=240, fungi=90, fruit=90)
cx, cy, rx, ry = (583, 408, 315, 200)

def pt(d, off=0):
    a = math.radians(d)
    x = cx + rx * math.sin(a)
    y = cy - ry * math.cos(a)
    nx, ny = (math.sin(a) / rx, -math.cos(a) / ry)
    n = math.hypot(nx, ny)
    return (x + nx / n * off, y + ny / n * off)

def ribbon(a, b, outer, inner, col):
    ds = [a + (b - a) * i / 90 for i in range(91)]
    pts = [pt(d, outer) for d in ds] + [pt(d, inner((d - a) / (b - a))) for d in reversed(ds)]
    o.append(f'<path fill="{col}" d="M' + ' L'.join((f'{x:.1f},{y:.1f}' for x, y in pts)) + ' Z"/>')

def chev(d, off, s, col='#fff'):
    (x, y), (x2, y2) = (pt(d, off), pt(d + 1, off))
    r = math.degrees(math.atan2(y2 - y, x2 - x))
    o.append(f'<path transform="translate({x:.1f},{y:.1f}) rotate({r:.1f})" d="M{-s * 0.5},{-s} L{s * 0.5},0 L{-s * 0.5},{s}" fill="none" stroke="{col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>')

def num(x, y, n):
    o.append(f'<circle cx="{x}" cy="{y}" r="14" fill="{INK}"/>')
    t(x, y + 6.5, n, 'd', 19, 'middle', '#fff')

def head(x, y, s, a='start'):
    t(x, y, s, 'd', 16, a)
t(0, 60, 'Vivi. Torna. Tramanda.', 'h', 76)
t(2, 90, 'Evori: quello che la tua creatura vive nel bosco rinasce nei suoi cuccioli.', 'b', 18, f=MU)
t(1166, 18, 'Evori · plancia 1 di 8 · Il ciclo', 'b', 11, 'end', MU)
t(1166, 33, 'v0.2 · 2 gennaio 2027', '', 11, 'end', MU)
ribbon(0, 360, 14, lambda u: 4, P)
ribbon(12, 90, 2, lambda u: 2 - 18 * u, Y)
ribbon(90, 180, 2, lambda u: -16, Y)
ribbon(180, 270, 2, lambda u: -8.8, Y)
for d in (45, 62, 120, 137, 222, 240, 305, 325):
    chev(d, 9, 3.2)
for d in (120, 137):
    chev(d, -7, 5)
for d in (222, 240):
    chev(d, -3.4, 3.2)
o.append(f'<path d="M766,236 C830,190 900,181 984,181" fill="none" stroke="{D}" stroke-width="3" stroke-dasharray="7 5" marker-end="url(#a{D[1:]})"/>')
o.append(f'<path d="M1060,262 C1060,300 1030,335 985,358" fill="none" stroke="{Y}" stroke-width="6" marker-end="url(#a{Y[1:]})"/>')
o.append(f'<path d="M812,420 C740,420 700,370 676,290" fill="none" stroke="{INK}" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round" marker-end="url(#a{INK[1:]})"/>')
t(700, 440, 'Non basta ancora?', 'b', 13)
t(700, 456, 'Altra partita:', '', 12, f=MU)
t(700, 471, 'tutto si somma.', '', 12, f=MU)
o.append('<ellipse cx="583" cy="222" rx="122" ry="21" fill="#e3f1d8"/>')
img('t2', 500, 226, 66)
img('t1', 652, 228, 84)
img('rock', 548, 232, 48)
img('grass', 600, 236, 62)
img('bush', 688, 236, 42)
img('fungi', 520, 240, 15)
img('fruit', 640, 240, 15)
num(510, 266, 1)
t(532, 275, 'Il bosco', 'd', 28)
t(583, 293, 'mangia, scappa, adattati', '', 13, 'middle', MU)
o.append(f'<ellipse cx="583" cy="478" rx="78" ry="12" fill="#e3f1d8"/>')
img('me', 583, 484, 172)
t(583, 512, 'La tua creatura', 'd', 26, 'middle', G)
t(583, 529, 'una specie, molte generazioni', '', 13, 'middle', MU)
img('den', 900, 455, 172)
num(930, 482, 2)
t(952, 491, 'La tana', 'd', 28)
t(952, 509, 'fermo 2 secondi: salvo', '', 13, f=MU)
o.append('<g transform="translate(583,618)">')
for x, y, r, c in [(-27, -16, -14, '#f6ecd2'), (27, -16, 14, '#f6ecd2'), (0, -22, 0, '#fff7e3')]:
    o.append(f'<g transform="translate({x},{y}) rotate({r})"><path d="M0,-30 C15,-30 20,-6 20,6 C20,20 11,26 0,26 C-11,26 -20,20 -20,6 C-20,-6 -15,-30 0,-30Z" fill="{c}" stroke="{INK}" stroke-width="2"/><circle cx="-7" cy="-6" r="3.6" fill="{P}"/><circle cx="6" cy="-14" r="2.6" fill="{P}"/><circle cx="8" cy="2" r="4" fill="{P}"/></g>')
o.append(f'<path d="M-66,-10 C-60,34 60,34 66,-10 C40,8 -40,8 -66,-10Z" fill="#b98a54" stroke="{INK}" stroke-width="2"/>')
for a, b in [(-52, 40), (-30, 56), (-58, 10), (-10, 58), (-44, 22)]:
    o.append(f'<path d="M{a},4 Q{(a + b) / 2},30 {b},6" fill="none" stroke="#7d5930" stroke-width="1.6"/>')
o.append('</g>')
num(676, 640, 3)
t(698, 649, 'Il nido', 'd', 28)
t(698, 667, 'nasce una cucciolata,', '', 13, f=MU)
t(698, 683, 'scegli chi allevare', '', 13, f=MU)
o.append('<ellipse cx="266" cy="449" rx="66" ry="10" fill="#e3f1d8"/>')
img('cub', 266, 455, 140)
num(92, 482, 4)
t(114, 491, 'Il cucciolo', 'd', 28)
t(114, 509, 'cambia una parte', '', 13, f=MU)
t(114, 525, 'del corpo', '', 13, f=MU)

def tag(x, y, s, col, a='middle'):
    w = len(s) * 6.7 + 18
    x0 = x - w / 2 if a == 'middle' else x - w if a == 'end' else x
    o.append(f'<rect x="{x0:.1f}" y="{y - 14}" width="{w:.1f}" height="20" rx="10" fill="#fff" stroke="{col}" stroke-width="1.6"/>')
    t(round(x0 + w / 2, 1), y + 0.5, s, 'b', 12.5, 'middle')
tag(856, 262, 'fino a 3 adattamenti', P, 'start')
tag(862, 288, 'energia dal cibo', Y, 'start')
tag(838, 564, 'ricordi', P, 'start')
tag(838, 590, '300 energia', Y, 'start')
tag(336, 566, '1 eredità', P, 'end')
tag(336, 592, '180 energia', Y, 'end')
tag(318, 262, 'un tratto per sempre', P, 'end')
t(297, 286, 'contano le ultime 3 parti', '', 11, 'end', MU)
o.append(f'<circle cx="498" cy="592" r="20" fill="{Y}" stroke="#fff" stroke-width="3"/>')
t(498, 597, '−120', 'd', 15, 'middle')
x, y = pt(262)
o.append(f'<circle cx="{x + 52:.0f}" cy="{y + 2:.0f}" r="20" fill="{Y}" stroke="#fff" stroke-width="3"/>')
t(round(x + 52), round(y + 7), '−180', 'd', 15, 'middle')
head(996, 122, 'Come finisce?')

def end(y, name, share, ok):
    t(996, y, name, 'b', 12.5, f=G if ok else D)
    for i in range(3):
        o.append(f'''<circle cx="{1056 + i * 19}" cy="{y - 4}" r="7.5" fill="{(Y if i < share else '#fff')}" stroke="{Y}" stroke-width="1.6"/>''')
    o.append(f'''<path d="M1136,{y - 13} l9,9 l-9,9 l-9,-9z" fill="{(P if ok else '#fff')}" stroke="{P}" stroke-width="1.6"/>''')
    if not ok:
        o.append(f'<path d="M1126,{y + 6} L1146,{y - 14}" stroke="{D}" stroke-width="2.4"/>')
end(158, 'Torni', 3, True)
end(186, 'Muori', 1, False)
t(996, 212, 'Muori: un terzo dell’energia,', '', 11)
t(996, 226, 'nessun ricordo. La creatura', '', 11)
t(996, 240, 'non si perde mai.', '', 11)
head(0, 130, 'La stessa cosa, tre nomi')
o.append(f'<path d="M9,158 V262" stroke="{P}" stroke-width="3"/>')
for y, r, n, s in [(158, 8, 'Adattamento', 'dura una partita'), (208, 8, 'Ricordo', 'riportato alla tana'), (258, 8, 'Evoluzione', 'ereditata: più leggera,')]:
    o.append(f'<circle cx="9" cy="{y}" r="{r}" fill="{P}" stroke="#fff" stroke-width="2"/>')
    t(27, y + 2, n, 'd', 14)
    t(27, y + 16, s, '', 11, f=MU)
t(27, 288, 'ma per sempre', '', 11, f=MU)
o.append(f'<path d="M116,258 C140,262 156,258 168,256" fill="none" stroke="{P}" stroke-width="1.5" stroke-dasharray="3 3"/>')
head(0, 600, 'Quanto costa un cucciolo')
o.append(f'<rect x="0" y="612" width="72" height="24" fill="{Y}"/><rect x="74" y="612" width="108" height="24" fill="{Y}"/>')
t(36, 629, '120', 'd', 15, 'middle')
t(128, 629, '180', 'd', 15, 'middle')
t(0, 652, 'cucciolata', '', 11)
t(74, 652, 'allevarne uno', '', 11)
t(0, 674, 'Una partita rende al massimo 300.', '', 11, f=MU)
t(0, 688, 'Massimo 55 cuccioli al giorno.', '', 11, f=MU)
head(970, 600, 'Il ritmo')
o.append(f'<path d="M978,626 H1150" stroke="#c9d2c4" stroke-width="3"/>')
for i in range(5):
    o.append(f'''<circle cx="{982 + i * 40}" cy="626" r="10" fill="{(G if i < 5 else '#fff')}"/>''')
    t(982 + i * 40, 630.5, str(i + 1), 'd', 13, 'middle', '#fff')
t(1002, 652, '1-2 partite:', 'b', 11, 'middle')
t(1002, 665, 'cucciolata', '', 11, 'middle')
t(1142, 652, 'circa 5:', 'b', 11, 'middle')
t(1142, 665, 'cucciolo', '', 11, 'middle')
t(970, 688, 'Stima da partite simulate.', '', 11, f=MU)
t(470, 650, 'Gli altri restano finché', '', 11, 'end', MU)
t(470, 664, 'non arriva la cucciolata dopo.', '', 11, 'end', MU)
o.append(f'<path d="M474,646 C490,644 502,638 512,630" fill="none" stroke="{MU}" stroke-width="1.2"/>')
t(352, 392, 'Il genitore resta', '', 11, f=MU)
t(352, 406, 'nella collezione,', '', 11, f=MU)
t(352, 420, 'sempre giocabile.', '', 11, f=MU)
o.append('<path d="M0,704 H1166" stroke="#c9d2c4"/>')
xx = 0
for c, s in [(G, 'la tua creatura'), (P, 'ciò che si eredita'), (Y, 'energia'), (D, 'morte')]:
    o.append(f'<circle cx="{xx + 6}" cy="721" r="5.5" fill="{c}"/>')
    t(xx + 16, 725, s, 'b', 11)
    xx += 34 + len(s) * 5.7
o.append(f'<rect x="452" y="710" width="714" height="22" rx="4" fill="none" stroke="{MU}" stroke-dasharray="4 3"/>')
t(809, 725, 'Stampami e appendimi. Discutimi in riunione, senza laptop. Correggimi a matita: le note sulla carta guidano la prossima versione.', 'i', 10.6, 'middle', MU)
save('1-ciclo', 'Il ciclo', 'Il ciclo di Evori: bosco, tana, nido, cucciolo')
