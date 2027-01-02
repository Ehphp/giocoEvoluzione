from plate import *

load(me=300, cub=400, grass=160)
t(0, 60, 'Dietro un cucciolo.', 'h', 76)
t(2, 90, 'Dal tuo tocco alla creatura che corre: nove passi, chi li fa e cosa succede se qualcosa va storto.', 'b', 18, f=MU)
t(1166, 18, 'Evori · plancia 9 · I passaggi tecnici', 'b', 11, 'end', MU)
t(1166, 33, 'v0.1 · 2 gennaio 2027', '', 11, 'end', MU)

X0 = 132
STEP = (1166 - X0) / 9
CARD = STEP - 8
LANES = {'phone': (284, 70, G, '#e9f5e4'), 'server': (360, 76, B, '#e6f0fc'), 'ai': (442, 84, P, '#f1e8fb')}
LP = '#e9dcfa'


def middle(step):
    return X0 + STEP * (step - 0.5)


def card(step, lane, text):
    y, height, color, pale = LANES[lane]
    x = middle(step) - CARD / 2
    rect(x, y + 3, CARD, height - 6, '#fff', color, 9, 1.8)
    lines(middle(step), y + 3 + (height - 6) / 2 - (len(text) - 1) * 6.5 + 3.7, text, 10.5, 'middle', c='b' if len(text) < 3 else '')


def frame(step, fill='#fff', stroke=LN):
    rect(middle(step) - 50, 112, 100, 112, fill, stroke, 10, 1.6)


def bolt(x, y, color):
    circ(x, y, 9, color)
    path(f'M{x - 4},{y} l3,3.5 l5.5,-7', '#fff', 2.2)


# Quello che c'è in mano a ogni passo
t(0, 150, 'Cosa c’è', 'd', 20)
t(0, 172, 'in mano', 'd', 20)
t(0, 192, 'a ogni passo', '', 12, f=MU)
for step in range(1, 10):
    frame(step, '#8d8f92' if step in (5, 6) else '#fff')
m = middle(1)
add(f'<g transform="translate({m},172)"><path d="M0,-42 C21,-42 28,-8 28,8 C28,28 15,36 0,36 C-15,36 -28,28 -28,8 C-28,-8 -21,-42 0,-42Z" fill="#fff7e3" stroke="{INK}" stroke-width="2"/><path d="M0,-14 l11,14 l-11,14 l-11,-14z" fill="{P}"/></g>')
m = middle(2)
for i, (word, color) in enumerate([('dove', P), ('perché', G), ('come', '#b87514')]):
    rect(m - 36, 124 + i * 31, 72, 24, '#fff', color, 12, 2)
    t(m, 140.5 + i * 31, word, 'b', 12.5, 'middle')
m = middle(3)
path(f'M{m - 36},130 h72 a8,8 0 0 1 8,8 v46 a8,8 0 0 1 -8,8 h-38 l-12,14 v-14 h-22 a8,8 0 0 1 -8,-8 v-46 a8,8 0 0 1 8,-8z', P, 2, LP)
lines(m, 149, ['«una coda', 'piatta come', 'un remo»'], 11, 'middle', c='b')
m = middle(4)
for i, (width, color) in enumerate([(62, B), (70, B), (54, B), (68, P), (60, P), (70, B), (48, B)]):
    rect(m - 36, 128 + i * 12.5, width, 7, color, r=3, e='opacity=".75"')
img('cub', middle(5), 214, 88)
img('cub', middle(6), 214, 88)
circ(middle(6) + 22, 146, 19, '#ffffff', INK, 3, 'fill-opacity=".35"')
path(f'M{middle(6) + 36},160 l11,11', INK, 5)
m = middle(7)
for row in range(8):
    for column in range(7):
        if (row + column) % 2:
            rect(m - 49 + column * 14, 112 + row * 14, 14, 14, '#eef1ec')
img('cub', m, 214, 88)
m = middle(8)
img('cub', m, 214, 88, 'opacity=".38"')
height = 88 * IM['cub'][1]


def joint(share):
    return m - 44 + 88 * share[0], 214 - height + height * share[1]


for bone in [[(.42, .6), (.6, .58), (.66, .42), (.78, .32)], [(.42, .6), (.26, .62), (.14, .48), (.1, .3)], [(.42, .6), (.33, .76), (.32, .93)], [(.6, .58), (.62, .76), (.66, .95)], [(.6, .58), (.8, .72), (.88, .88)]]:
    points = [joint(share) for share in bone]
    path('M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in points), P, 2.6)
    for x, y in points:
        circ(x, y, 3.6, '#fff', P, 2)
m = middle(9)
img('grass', m + 24, 222, 46)
img('grass', m - 26, 222, 40)
img('cub', m, 208, 84, f'style="transform-box:fill-box"')
for i in range(3):
    path(f'M{m - 48},{150 + i * 13} h{10 + i * 3}', MU, 2.2)

# Nomi dei passi
names = ['Scelta', 'Piano', 'Idea', 'Prompt', 'Disegno', 'Revisione', 'Ritaglio', 'Scheletro', 'Bosco']
t(0, 260, 'Il passo', 'd', 20)
for step, name in enumerate(names, 1):
    half = len(name) * 4.3
    num(middle(step) - half - 6, 253, step, 10, P if step == 9 else INK)
    t(middle(step) - half + 9, 259, name, 'd', 17)
    if step < 9:
        arrow(f'M{middle(step) + 52},168 h8', INK, 2)

# Chi lavora
for key, name, note in [('phone', 'Telefono', 'l’app che hai in mano'), ('server', 'Server', 'regole scritte da noi'), ('ai', 'AI', 'modelli esterni')]:
    y, height, color, pale = LANES[key]
    rect(0, y, 1166, height, pale, r=10)
    t(10, y + height / 2 + 1, name, 'd', 20, f=color)
    t(10, y + height / 2 + 16, note, '', 10.5, f=MU)

# Il percorso, dietro alle carte
CENTER = {key: y + height / 2 for key, (y, height, _, _) in LANES.items()}
route = [(1, 'phone'), (2, 'server'), (3, 'ai'), (4, 'server'), (5, 'ai'), (6, 'server'), (6, 'ai'), (7, 'phone'), (8, 'phone'), (8, 'ai'), (9, 'phone')]
for (a, lane_a), (b, lane_b) in zip(route, route[1:]):
    xa, ya, xb, yb = middle(a), CENTER[lane_a], middle(b), CENTER[lane_b]
    path(f'M{xa:.1f},{ya} C{(xa + xb) / 2:.1f},{ya} {(xa + xb) / 2:.1f},{yb} {xb:.1f},{yb}' if a != b else f'M{xa:.1f},{ya} V{yb}', INK, 3)

card(1, 'phone', ['Scegli chi allevare:', 'paghi 180 energia', 'e parte la richiesta'])
card(2, 'server', ['Decide dove, perché', 'e come cambia.', 'È codice, non AI'])
card(3, 'ai', ['Inventa a parole la', 'mutazione: forma e', 'dettagli. Non vede', 'nessuna immagine'])
card(4, 'server', ['Unisce idea e regole', 'fisse: stesso stile,', 'stessa posa, tutta', 'intera, fondo grigio'])
card(5, 'ai', ['Ridisegna il genitore', 'seguendo il prompt.', 'Quando ha finito', 'avvisa il server'])
card(6, 'server', ['Misura: formato', 'giusto? Creatura', 'tutta dentro?'])
card(6, 'ai', ['Da che parte guarda?', 'Quante zampe ha?', 'Nuota, sale, salta?', 'È più alta?'])
card(7, 'phone', ['Toglie il grigio.', 'Il server verifica che', 'sia ben trasparente'])
card(8, 'phone', ['Incontri il cucciolo:', 'è la tua creatura'])
card(8, 'ai', ['Indica dove si piega:', 'schiena, zampe e', 'coda. Una volta sola', 'per disegno'])
card(9, 'phone', ['Taglia il disegno in', 'pezzi e li muove con', 'lo scheletro'])

# Se va storto
rect(0, 534, 1166, 84, '#fdeceb', r=10)
t(10, 572, 'Se va storto', 'd', 18, f=D)
t(10, 588, 'chi rimedia, e come', '', 10.5, f=MU)
wrong = [
    ['Due tocchi?', 'Vale il primo:', 'paghi una volta'],
    ['Limite del giorno', 'raggiunto: si ferma', 'prima di disegnare'],
    ['Idea debole: la', 'richiede una volta', 'spiegando perché'],
    ['Manca l’originale', 'del genitore: usa', 'quello ritagliato'],
    ['Errore: il passo', 'fallisce e puoi', 'riprovare gratis'],
    ['Tagliata: la rifà', 'più piccola, 2 volte.', 'A specchio: la gira.', 'Di fronte: la scarta'],
    ['Riprova da solo.', 'Se non riesce,', 'aspetta un tuo tocco'],
    ['Fino a 3 tentativi.', 'Intanto puoi', 'già giocare'],
    ['Un arto si strappa:', 'resta fermo. Tutto', 'sbagliato: si muove', 'in un pezzo solo'],
]
for step, text in enumerate(wrong, 1):
    lines(middle(step), 580 - (len(text) - 1) * 6.5, text, 10.5, 'middle')
arrow(f'M{middle(6):.1f},544 V530 H{middle(5):.1f} V526', D, 2.5)

# In basso: le regole e le parole
head(0, 644, 'Tre regole che valgono sempre')
for i, (bold, rest) in enumerate([('Paghi una volta sola.', 'Un nuovo tentativo è gratis, ma l’idea può cambiare.'), ('Se la revisione AI non risponde,', 'si va avanti lo stesso.'), ('In partita nessuna AI.', 'Il disegno è pronto e si muove sul telefono.')]):
    y = 661 + i * 15
    circ(5, y - 4, 4, G)
    t(16, y, f'<tspan class="b">{bold}</tspan> {rest}', '', 11.5)
head(520, 644, 'Parole da sapere')
for i, (bold, rest) in enumerate([('Prompt', 'le istruzioni scritte che diamo all’AI'), ('Revisione', 'un’altra AI guarda il disegno finito'), ('Scheletro', 'i punti in cui il corpo si piega')]):
    t(520, 661 + i * 15, bold, 'b', 11.5)
    t(582, 661 + i * 15, rest, '', 11.5)
head(830, 644, 'Quale AI, a quale passo')
for i, (bold, rest) in enumerate([('3', 'OpenAI, solo testo'), ('5', 'GPT Image 2.6 Flare, tramite fal.ai'), ('6 e 8', 'Gemini 3.1 Flash-Lite; GPT-6.1 per le zampe')]):
    t(830, 661 + i * 15, bold, 'b', 11.5, f=P)
    t(864, 661 + i * 15, rest, '', 11.5)
foot([(G, 'telefono'), (B, 'server'), (P, 'AI'), (D, 'rimedio')])
save('9-pipeline', 'I passaggi tecnici', 'I nove passi tecnici di una evoluzione, con controlli e tentativi')
