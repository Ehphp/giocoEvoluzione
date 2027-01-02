from plate import *
load(clover=110, fungi=90, fruit=90, berries=68, amethyst=160, hunter=160, me=160, grass=120, t1=130, rock=120)
n = title('Diventi ciò che mangi.', 'Il cibo decide quali carte escono. Le tue imprese lasciano un segno su tutte e tre.', 5, 'Gli adattamenti')
DN = {'Erba': '#6fae35', 'Bacche e frutta': '#dc4a60', 'Funghi': '#b98550', 'Ametista': '#9a62e6', 'Corridore': '#d9a21c', 'Corazzato': '#4b97d4', 'Predatore': '#ef6a2e'}
head(0, 128, 'Il DNA che raccogli')
t(0, 144, 'mangiando, o a ogni colpo dato e ricevuto', '', 11, f=MU)
rows = [('Erba', 'clover', ['Velocista · Maratoneta', 'Acrobata']), ('Bacche e frutta', 'berries', ['Previdente · Folletto', 'Colosso']), ('Funghi', 'fungi', ['Fantasma · Mangiatutto', 'Sentinella']), ('Ametista', 'amethyst', ['Sentinella · Guardaspalle', 'Fantasma']), ('Corridore', None, ['Acrobata · Velocista', 'Folletto']), ('Corazzato', None, ['Coriaceo · Ariete', 'Colosso · Maratoneta']), ('Predatore', 'hunter', ['Tritaossi · Colosso · Ariete', 'Coriaceo · Previdente'])]
for i, (a, im, l) in enumerate(rows):
    y = 180 + i * 60
    c = DN[a]
    circ(22, y - 2, 20, '#fff', c, 3)
    if im:
        img(im, 22, y + 12 if im not in ('amethyst', 'hunter') else y + 13, 26 if im not in ('amethyst', 'hunter') else 31)
    elif a == 'Corridore':
        path(f'M9,{y - 6} h14 M7,{y} h17 M9,{y + 6} h14 M22,{y - 9} l9,9 l-9,9', c, 2.6)
    else:
        path(f'M20,{y - 13} l11,4 v9 c0,7 -6,10 -11,12 c-5,-2 -11,-5 -11,-12 v-9z', c, 2.6, c, e='fill-opacity=".25"')
    t(50, y - 6, a, 'd', 15, f=c)
    lines(50, y + 8, l, 11.5)
t(0, 604, 'Alcune carte escono solo per certe diete:', '', 11, f=MU)
t(0, 618, 'se ne mancano, altre prendono il loro posto.', '', 11, f=MU)

def card(x, y, rot, c, nm, gain, cost, was, dn):
    add(f'<g transform="translate({x},{y}) rotate({rot})">')
    rect(-76, -118, 152, 236, '#fff', c, 16, 4)
    rect(-76, -118, 152, 30, c, r=14)
    rect(-76, -100, 152, 13, c)
    t(0, -96, dn, 'b', 13, 'middle', '#fff')
    t(0, -50, nm, 'd', 28, 'middle')
    t(0, -31, 'sfuggente', 'b', 14, 'middle', P)
    circ(-54, 6, 9, G)
    path('M-58.5,6 h9 M-54,1.5 v9', '#fff', 2.4)
    t(-38, 3, gain[0], 'd', 19, f=G)
    t(-38, 18, gain[1], '', 12)
    circ(-54, 58, 9, D)
    path('M-58.5,58 h9', '#fff', 2.4)
    t(-38, 55, cost[0], 'd', 19, f=D)
    t(-38, 70, cost[1], '', 12)
    t(-38, 86, was, '', 11, f=MU)
    add('</g>')
card(412, 330, -5, DN['Bacche e frutta'], 'Colosso', ('+50%', 'vita'), ('+12%', 'rumore e più fame'), 'senza impresa: +20%', 'DNA di bacche')
card(754, 330, 5, DN['Erba'], 'Velocista', ('+9%', 'scatto'), ('−18%', 'sterzata'), 'senza impresa: −28%', 'DNA di prato')
card(583, 318, 0, DN['Bacche e frutta'], 'Folletto', ('−28%', 'fame'), ('−16%', 'vita'), 'senza impresa: −25%', 'DNA di bacche')
t(583, 164, 'Ne scegli una su tre', 'd', 26, 'middle')
t(583, 182, 'e vale fino alla fine della partita', '', 13, 'middle', MU)
t(768, 499, 'La tua barra del DNA', 'b', 12.5)
x = 413
for a, w in [('Bacche e frutta', 180), ('Erba', 110), ('Funghi', 34), ('Predatore', 16)]:
    rect(x, 486, w, 18, DN[a], '#fff', 0, 2)
    x += w
arrow('M470,484 C462,474 450,466 436,458', DN['Bacche e frutta'], 3)
arrow('M500,484 C520,474 535,462 545,446', DN['Bacche e frutta'], 3)
arrow('M652,484 C676,478 700,470 720,458', DN['Erba'], 3)
t(503, 522, 'il DNA più abbondante dà 2 carte', 'b', 12, 'middle', DN['Bacche e frutta'])
t(660, 522, 'il secondo ne dà 1', 'b', 12, 'start', '#4f8420')
path('M242,300 C280,420 320,495 405,495', LN, 2.5, dash='6 5', end=INK)
t(583, 566, 'Quando?', 'd', 20, 'middle')
X = lambda v: 373 + 420 * v / 175
path('M373,604 H793', '#f7e3bd', 12)
path(f'M373,604 H{X(160)}', Y, 12)
for i, v in enumerate((35, 90, 160)):
    circ(X(v), 604, 17, '#fff', P, 3)
    t(X(v), 610, i + 1, 'd', 18, 'middle', P)
    t(X(v), 640, f'{v} di cibo', 'b', 12.5, 'middle')
t(583, 668, 'Al massimo 3 a partita. Dopo ogni scelta la barra del DNA riparte da zero.', '', 12, 'middle', MU)
head(916, 128, 'Le 8 imprese', f=P)
t(916, 144, 'conta l’ultima compiuta, una volta sola', '', 11, f=MU)
fe = [('da agguato', 'colpisci senza essere visto', 'pregio più forte'), ('del sopravvissuto', 'quasi morto, poi ti riprendi', '+8% vita'), ('sfuggente', 'schivi due morsi', 'costo più leggero'), ('d’ombra', '3 s nascosto vicino a un pericolo', '−15% rumore'), ('del digiuno', '15 s quasi senza cibo', '−10% fame'), ('d’acqua', '6 s nell’acqua', 'fiato più rapido'), ('dei rami', 'provi a salire sugli alberi', 'scatti più lunghi'), ('dei massi', 'provi a saltare sulle rocce', 'parti più in fretta')]
for i, (a, b, c) in enumerate(fe):
    y = 178 + i * 55
    path(f'M928,{y - 13} l11,13 l-11,13 l-11,-13z', P, 1.5, P if i == 2 else '#fff')
    t(928, y + 4.5, i + 1, 'd', 13, 'middle', '#fff' if i == 2 else P)
    t(948, y - 3, a, 'd', 15)
    t(948, y + 11, b, '', 11, f=MU)
    t(948, y + 25, c, 'b', 11.5, f=P)
path('M912,288 C890,288 868,292 846,302', P, 2.5, dash='6 5', end=P)
t(916, 628, 'Esempio: due morsi schivati', 'b', 11.5)
t(916, 643, 'rendono più leggero il costo delle tre carte.', '', 11, f=MU)
foot([(G, 'pregio'), (D, 'costo'), (P, 'impresa'), (Y, 'cibo mangiato')])
save('5-adattamenti', n, 'Il DNA e le imprese decidono le tre carte')
