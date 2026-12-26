# Retards réels de 2025 (ART) reportés sur les trains de l'horaire du site : chaque course reçoit, pour chaque jour rejoué, le retard du train le plus
# comparable de ce jour-là (même ligne, mêmes gares, même sens, heure la plus proche). usage : python -I retards.py passages.npz dossier_construit dossier_donnees mesures.csv [jours]
# Les jours déjà publiés sont gardés tant qu'ils redonnent les taux de l'année à 1 point près : d'un horaire à l'autre, seuls les trains changent.
import sys, json, re, gzip, time, unicodedata, numpy as np, pandas as pd
LIGNES = dict(zip('TBA TBB TBC TBD TBE TBN TBS TBV TBR TBM TBT TBL TBQ TBW'.split(), 'A B C D E H J K L N P R U V'.split()))
JOURS = int(sys.argv[5]) if len(sys.argv) > 5 else 60
FENETRE = 1800 # secondes d'écart d'horaire au plus entre le train du site et celui de 2025
AMPLEUR = (.7, .3) # jours gardés : au moins 70 % des trains habituels en tout, et 30 % sur chaque ligne (écarte fériés, ponts, grèves)
# nom de l'ART -> nom du site, quand la mise en forme commune (`cle`) ne suffit pas
NOMS = {
    'Paris-Nord': 'Gare du Nord', 'Paris-Nord-Surface': 'Gare du Nord', 'Paris-Nord-Souterraine': 'Gare du Nord', 'Paris-Est': "Gare de l'Est", 'Paris-St-Lazare': 'Gare Saint-Lazare',
    'Paris-Montparnasse': 'Gare Montparnasse', 'Paris-Gare-de-Lyon': 'Gare de Lyon', 'Paris-Gare-de-Lyon (Banlieue)': 'Gare de Lyon', 'Paris-Austerlitz': "Gare d'Austerlitz", 'Paris-Austerlitz (Banlieue)': "Gare d'Austerlitz",
    'Aubervilliers-La Courneuve': 'La Courneuve - Aubervilliers', 'Roissy-Aéroport-CDG 1': 'Aéroport CDG 1 (Terminal 3) - RER', 'Roissy-Aéroport-CDG 2-RER': 'Aéroport Charles de Gaulle 2 (Terminal 2)', 'Villeparisis': 'Villeparisis - Mitry-le-Neuf',
    'Arpajon (Essonne)': 'Arpajon', 'Avenue-du-Président-Kennedy-Ra': 'Avenue du Président Kennedy Maison de Radio France', 'Bibliothèque-François-Mitterra': 'Bibliothèque François Mitterrand', "Cernay (Val-d'Oise)": 'Cernay',
    'La Norville-St-Germain-lès-Arp': 'La Norville - Saint-Germain-lès-Arpajon', 'Massy-Palaiseau-Grande-Ceintur': 'Massy - Palaiseau', 'Pont-du-Garigliano H. Pompidou': 'Pont du Garigliano - Hôpital Européen G. Pompidou',
    'St-Quentin-en-Yvelines': 'Saint-Quentin en Yvelines - Montigny-le-Bretonneux', 'Versailles-Rive-Gauche': 'Versailles Château Rive Gauche', 'Garges': 'Garges - Sarcelles', 'Grand-Bourg (Essonne)': 'Grand Bourg',
    'Villeneuve-St-Georges-Triage': 'Villeneuve Triage', 'Villiers-le-Bel-Gonesse': 'Villiers-le-Bel - Gonesse - Arnouville', 'Évry': 'Évry - Val de Seine', 'Le Raincy-Villemomble-Montferm': 'Le Raincy - Villemomble - Montfermeil',
    'Villiers-sur-Marne-Le Plessis-': 'Villiers-sur-Marne - Le Plessis-Trévise', "Méry (Val-d'Oise)": 'Méry-sur-Oise', "Villaines (Val-d'Oise)": 'Villaines', 'Ermont-Eaubonne (PSL)': 'Ermont - Eaubonne', 'La Villetertre': 'Lavilletertre',
    "St-Ouen-l'Aumône-Église": "Saint-Ouen-l'Aumône Quartier de l'Église", 'Vernon (Eure)': 'Vernon - Giverny', 'St-Nom-la-Bretêche-Forêt-de-Ma': 'Saint-Nom-la-Bretèche - Forêt de Marly', 'Trappes-Voyageurs': 'Trappes',
    'Villiers-Neauphle-Pontchartrai': 'Gare de Villiers Neauphle Pontchartrain', 'Isles-Armentières': 'Isles - Armentières - Congis', 'Longueville (Seine-et-Marne)': 'Longueville'}

def cle(nom):
    x = unicodedata.normalize('NFD', nom).encode('ascii', 'ignore').decode().lower().replace('saint', 'st')
    return re.sub(r'[^a-z0-9]', '', re.sub(r'\b(gare|de|du|des|la|le|les|d|l|rer|sur|en)\b', ' ', x))

def lire_reseau(f):
    b = open(f, 'rb').read(); n = int.from_bytes(b[:4], 'little'); m = json.loads(b[4:4 + n]); o = 4 + n; s = {}
    for nom, t, c in m['secs']: s[nom] = np.frombuffer(b, t, c, o); o += -(-c * np.dtype(t).itemsize // 4) * 4
    return m, s

def courses(f):
    """Un enregistrement par passage des trains, dans l'ordre du fichier du réseau (motif, course, arrêt)."""
    m, s = lire_reseau(f); ps0, tr0, q0 = (np.r_[0, np.cumsum(s[k].astype(np.int64))] for k in ('pn', 'pt', 'ql')); L = []; k = 0
    for p in range(len(s['pr'])):
        ligne, genre = m['routes'][s['pr'][p]]
        if genre != 2 or ligne not in LIGNES.values(): continue
        noms = [m['noms'][x] for x in s['ps'][ps0[p]:ps0[p + 1]]]
        for c in range(tr0[p], tr0[p + 1]):
            a, b = q0[s['tp'][c]], q0[s['tp'][c] + 1]; r = s['qr'][a:b].astype(int); d = s['qd'][a:b].astype(int)
            t = s['ts'][c] + np.r_[0, np.cumsum(r + d) - d] # arrivée à chaque arrêt, départ au premier
            L += [(k, ligne, i, noms[i], int(t[i])) for i in range(len(noms))]; k += 1
    return m, pd.DataFrame(L, columns=['course', 'ligne', 'rang', 'nom', 't'])

def observes(f, heures, utiles):
    z = np.load(f); th = z['th']; ok = (th >= heures[0] - FENETRE) & (th < heures[1] + FENETRE); d = pd.DataFrame({c: z[c][ok] for c in ('jour', 'train', 'th', 'est')}).assign(dep=z['dep'][ok] == 1)
    vers = np.array([utiles.get(cle(NOMS.get(str(n), str(n))), -1) for n in z['gare_noms']]); d = d.assign(ligne=np.array([LIGNES[c] for c in z['tct_noms']], object)[z['tct'][ok]], g=vers[z['gare'][ok]])
    print('passages de 2025 hors des gares du site', round(100 * float((d.g < 0).mean()), 2), '%')
    return d[d.g >= 0]

def ordinaires(d):
    n = d.groupby(['jour', 'ligne']).size().unstack(fill_value=0); tout = n.sum(axis=1); part = n / n.median()
    return n.index[(tout >= AMPLEUR[0] * tout.median()) & (part.min(axis=1) >= AMPLEUR[1])].to_numpy()

def rattacher(P, d, jours):
    """Retard (secondes) de chaque passage du site pour chaque jour, NaN sans observation, et écart d'horaire avec le train retenu."""
    R = np.full((len(jours), len(P)), np.nan, np.float32); E = np.full_like(R, np.nan); rangs = {j: k for k, j in enumerate(jours)}
    d = d[d.jour.isin(rangs)]
    d = d.sort_values(['jour', 'ligne', 'train', 'g', 'dep']) # l'arrivée d'abord
    d = d.assign(premier=d.groupby(['jour', 'ligne', 'train', 'g']).est.transform('last')).drop_duplicates(['jour', 'ligne', 'train', 'g']) # `premier` : retard au départ
    parLigne = {l: (g.index.to_numpy(), pd.factorize(g.course)[0], g.g.to_numpy(), g.t.to_numpy(), g.rang.to_numpy() == 0) for l, g in P.groupby('ligne')}
    for (j, l), o in d.groupby(['jour', 'ligne']):
        ip, co, gp, tp, debut = parLigne[l]; o = o.sort_values(['g', 'th']); code = o.g.to_numpy() * 100000 + o.th.to_numpy(); tr, nt = (lambda f: (f[0], len(f[1])))(pd.factorize(o.train))
        a = np.searchsorted(code, gp * 100000 + tp - FENETRE); n = np.searchsorted(code, gp * 100000 + tp + FENETRE, 'right') - a
        x = np.repeat(np.arange(len(ip)), n); y = np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n) + np.repeat(a, n)
        if not len(x): continue
        u, v = np.unique(co[x].astype(np.int64) * nt + tr[y], return_inverse=True); t1 = tp[x].astype(float); t2 = o.th.to_numpy()[y].astype(float)
        N = np.bincount(v); m1 = np.bincount(v, t1) / N; m2 = np.bincount(v, t2) / N; sens = np.bincount(v, (t1 - m1[v]) * (t2 - m2[v])) > 0
        note = N / np.bincount(co)[(u // nt).astype(int)] - np.bincount(v, np.abs(t1 - t2)) / N / FENETRE
        ok = sens[v]; x, y, v = x[ok], y[ok], v[ok]; w = np.lexsort((-note[v], x)); x, y = x[w], y[w]; un = np.r_[True, x[1:] != x[:-1]][:len(x)]; x, y = x[un], y[un]
        R[rangs[j], ip[x]] = np.where(debut[x], o.premier.to_numpy()[y], o.est.to_numpy()[y]); E[rangs[j], ip[x]] = np.abs(tp[x] - o.th.to_numpy()[y])
    return R, E

def completer(P, R):
    """Trous comblés : entre deux gares observées, en ligne droite ; au-delà, le dernier retard connu. Une course jamais observée (RER A et B côté RATP)
    prend les retards de la course observée la plus proche dans le même sens. Renvoie l'origine par course : 0 observée, 1 empruntée, 2 sans donnée."""
    F = np.full_like(R, np.nan); C = [g.index.to_numpy() for _, g in P.groupby('course', sort=True)]; g, t = P.g.to_numpy(), P.t.to_numpy(); ligne = P.ligne.to_numpy(); sorte = np.full(len(C), 2)
    def remplir(ix):
        for j in range(len(R)):
            ok = ~np.isnan(F[j, ix])
            if ok.any(): F[j, ix] = np.interp(t[ix], t[ix][ok], F[j, ix][ok])
    for c, ix in enumerate(C):
        F[:, ix] = R[:, ix]
        if not np.isnan(R[:, ix]).all(): sorte[c] = 0; remplir(ix)
    for c, ix in enumerate(C):
        if sorte[c] != 2: continue
        ici = {g[x]: x for x in ix}; choix = []
        for q, iy in enumerate(C):
            if sorte[q] or ligne[iy[0]] != ligne[ix[0]]: continue
            paires = [(ici[g[y]], y) for y in iy if g[y] in ici]
            if len(paires) < 2: continue
            x, y = np.array(paires).T
            if (np.diff(t[x]) > 0).all(): choix.append((np.abs(t[x] - t[y]).mean() / FENETRE - len(x) / len(ix), q, x, y))
        if choix:
            ecart, _, x, y = min(choix, key=lambda e: e[:2])
            if np.abs(t[x] - t[y]).mean() <= FENETRE: F[:, x] = F[:, y]; remplir(ix); sorte[c] = 1
    return F, sorte

def taux(retard, jour):
    """Part (%) des passages à 5 et à 10 min de retard et plus, sur l'année ou les jours rejoués, et part à 5 min dépassée un jour sur deux et un jour sur dix."""
    v = pd.DataFrame(dict(j=jour, r5=retard >= 300, r10=retard >= 600)); q = v.groupby('j').r5.mean() * 100
    return [100 * v.r5.mean(), 100 * v.r10.mean(), q.quantile(.5), q.quantile(.9)]

def choisir(parJour, cibles, n, essais=30):
    """n jours dont les retards reportés sur les trains du site redonnent les taux de l'année entière (`cibles`), par ligne, matin et soir ; `parJour` : taux de chaque jour, dans le même ordre."""
    X = []
    for (r5, r10), (c5, c10, moitie, dixieme) in zip(parJour, cibles): X += [r5 - c5, r10 - c10, 20 * ((r5 > moitie) - .5), 20 * ((r5 > dixieme) - .1)]
    X = np.array(X).T; alea = np.random.default_rng(2025); mieux = (np.inf,); cout = lambda S: (S ** 2).sum(axis=-1)
    for _ in range(essais):
        o = alea.permutation(len(X)); I, H = o[:n].copy(), o[n:].copy(); S = X[I].sum(axis=0); c = cout(S)
        while True: # échanges d'un jour choisi contre un jour laissé, tant que cela améliore
            D = cout(S - X[I][:, None] + X[H][None]); a, b = np.unravel_index(D.argmin(), D.shape)
            if D[a, b] >= c - 1e-6: break
            S = S - X[I[a]] + X[H[b]]; c = D[a, b]; I[a], H[b] = H[b], I[a]
        if c < mieux[0]: mieux = (c, np.sort(I))
    return mieux[1]

def garder(donnees, J, parJour, cibles, n):
    """Rangs dans J des jours du fichier publié, ou None s'il faut en choisir d'autres."""
    try: b = gzip.open(f'{donnees}/retards.bin.gz').read()
    except FileNotFoundError: return None
    I = np.flatnonzero(np.isin(J, [pd.Timestamp(d).dayofyear for d in json.loads(b[4:4 + int.from_bytes(b[:4], 'little')])['jours']]))
    ecart = max(abs(r[I].mean() - c) for taux, cible in zip(parJour, cibles) for r, c in zip(taux, cible[:2])); print(f'jours publiés retrouvés {len(I)}, écart {ecart:.2f} point')
    return I if len(I) == n and ecart <= 1 else None

def coder(P, F):
    """Minutes entières (0 à 62, arrondi en dessous), 63 = sans donnée ; par course et par arrêt puis par jour, en différence avec l'arrêt précédent."""
    M = np.where(np.isnan(F), 63, np.clip(np.floor(F / 60), 0, 62)).astype(np.uint8); rang = P.rang.to_numpy(); D = M.copy(); suite = np.flatnonzero(rang); D[:, suite] = M[:, suite] - M[:, suite - 1]
    return M, D

class Periode:
    def __init__(self, reseau, passages, soir):
        self.soir = soir; self.meta, P = courses(reseau); utiles = {c: k for k, c in enumerate(sorted({cle(n) for n in P.nom}))}; P['g'] = [utiles[cle(n)] for n in P.nom]; self.P = P
        self.d = d = observes(passages, (self.meta['lo'], self.meta['hi']), utiles); n = d.groupby(['ligne', 'g']).size(); vues = set(n.index[n > 500])
        self.vue = np.array([x in vues for x in zip(P.ligne, P.g)]) # gares où la ligne a été observée en 2025
        q = P[~self.vue]; self.nonVues = {l: sorted(set(g)) for l, g in q.nom.groupby(q.ligne)} # la page signale les trajets qui passent par ces gares
        a, b = (63000, 73800) if soir else (25200, 36000); q = d[(d.th >= a) & (d.th < b) & (d.dep == soir)] # départs de 17 h 30 à 20 h 30, arrivées de 7 h à 10 h
        self.annee = {l: taux(g.est, g.jour) for l, g in q.groupby('ligne')}
        utile = self.vue & ((P.t >= a) & (P.t < b) & ((P.rang > 0) | soir)).to_numpy(); self.rangees = {l: np.flatnonzero(utile & (P.ligne == l)) for l in self.annee}
    def rattacher(self, jours): self.R, self.E = rattacher(self.P, self.d, jours)

def ecrire(f, T, jours, F, sorte):
    M, D = coder(T.P, F); secs = [('sorte', sorte.astype(np.uint8)), ('retard', D.T.ravel())]
    j = json.dumps({'source': 'ART, circulations ferroviaires 2025, Licence Ouverte 2.0', 'horaire': T.meta['date'], 'lignes': sorted(set(LIGNES.values())), 'jours': jours, 'nonVues': T.nonVues, 'courses': len(sorte), 'passages': len(T.P),
        'secs': [[n, v.dtype.name, len(v)] for n, v in secs]}, ensure_ascii=False, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4); b = len(j).to_bytes(4, 'little') + j
    for _, v in secs: y = v.tobytes(); b += y + b'\0' * (-len(y) % 4)
    z = gzip.compress(b, 9, mtime=0); open(f, 'wb').write(z); return len(z)

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8'); T0 = time.time(); passages, construit, donnees, mesures = sys.argv[1:5]
    T = [Periode(f'{construit}/{x}reseau.bin', passages, bool(x)) for x in ('', 'soir/')]
    J = np.intersect1d(*[ordinaires(p.d) for p in T]); parJour = []; cibles = []
    for p in T:
        p.rattacher(J); print('soir' if p.soir else 'matin', 'passages rattachés (%)', (100 * pd.Series((~np.isnan(p.R[:, p.vue])).mean(axis=0)).groupby(p.P.ligne[p.vue].to_numpy()).mean()).round(1).to_dict(), 'en tout', round(100 * float((~np.isnan(p.R[:, p.vue])).mean()), 1), 'écart d’horaire moyen %.0f s' % np.nanmean(p.E))
        for l, ix in p.rangees.items():
            v = p.R[:, ix]; n = np.maximum((~np.isnan(v)).sum(axis=1), 1); parJour.append(((v >= 300).sum(axis=1) / n * 100, (v >= 600).sum(axis=1) / n * 100)); cibles.append(p.annee[l])
    K = garder(donnees, J, parJour, cibles, JOURS)
    if K is None: K = choisir(parJour, cibles, JOURS)
    jours = [str((pd.Timestamp('2024-12-31') + pd.Timedelta(days=int(j))).date()) for j in J[K]]; print(f'jours ordinaires {len(J)}, rejoués {len(K)}, {time.time() - T0:.0f}s'); print(*jours)
    L = []
    for p in T:
        F, sorte = completer(p.P, p.R[K]); print('courses observées, empruntées, sans donnée', np.bincount(sorte, minlength=3), 'octets', ecrire(f'{donnees}/{"soir/" if p.soir else ""}retards.bin.gz', p, jours, F, sorte))
        for l, ix in p.rangees.items():
            v = F[:, ix]; q = np.repeat(np.arange(len(K)), len(ix)).reshape(v.shape); ok = ~np.isnan(v); t = taux(v[ok], q[ok]); L.append([l, 'soir' if p.soir else 'matin'] + [round(float(x), 1) for y in zip(p.annee[l], t) for x in y] + [round(100 * float((~np.isnan(p.R[:, ix])).mean()), 1)])
    c = pd.DataFrame(L, columns=['ligne', 'periode'] + [f'{n}_{k}' for n in ('retard5', 'retard10', 'jour_median', 'jour_sur_dix') for k in ('annee_2025', 'jours_rejoues')] + ['passages_rattaches']); c.to_csv(mesures, index=False, lineterminator='\n')
    print(c.to_string()); print('écart maximal à 5 min', round((c.retard5_annee_2025 - c.retard5_jours_rejoues).abs().max(), 2), 'à 10 min', round((c.retard10_annee_2025 - c.retard10_jours_rejoues).abs().max(), 2), f'{time.time() - T0:.0f}s')
