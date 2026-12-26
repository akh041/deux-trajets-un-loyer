# Passages observés des trains d'Île-de-France en 2025 (ART), réduits à ce que lit retards.py : RER et Transilien, jours de semaine, heures des horaires du site.
# usage : python -I passages.py idfm_annuel_2025.zip passages.npz   (2 min ; l'archive de l'ART pèse 10,7 Go, ce fichier-là 0,5)
import os, sys, time, zipfile, numpy as np, pandas as pd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from retards import LIGNES

HEURES = (5, 10.5), (17, 23) # matin et soir de reseau.py, plus une demi-heure du côté où un train de 2025 peut remplacer celui du site
T0 = time.time(); z = zipfile.ZipFile(sys.argv[1]); codes = {c: k for k, c in enumerate(LIGNES)}; P = []; gares = {}; lignes = 0
for q in pd.read_csv(z.open(z.namelist()[0]), dtype=str, chunksize=1_000_000, encoding='utf-8', encoding_errors='replace', usecols=['date_circ', 'id_circ', 'tct', 'code_ci_jalon', 'lib_ci_jalon', 'type_horaire', 'dh_the_jalon', 'dh_est_jalon']):
    lignes += len(q); gares |= dict(q[['code_ci_jalon', 'lib_ci_jalon']].drop_duplicates().itertuples(index=False))
    q = q[q.tct.isin(LIGNES) & q.dh_the_jalon.notna()]; j = pd.to_datetime(q.date_circ); q, j = q[j.dt.dayofweek < 5], j[j.dt.dayofweek < 5]
    th, est = (pd.to_datetime(q[c], format='%Y-%m-%d %H:%M:%S', errors='coerce') for c in ('dh_the_jalon', 'dh_est_jalon')); h = (th - th.dt.normalize()).dt.total_seconds(); r = (est - th).dt.total_seconds()
    ok = (r.abs() < 90000) & np.any([(h >= 3600 * a) & (h < 3600 * b) for a, b in HEURES], axis=0) # retard = horaire estimé par l'ART, égal à l'observé quand il existe
    P.append(pd.DataFrame(dict(jour=j.dt.dayofyear, train=q.id_circ.astype('int64'), tct=q.tct.map(codes), gare=q.code_ci_jalon.astype('int64'), dep=q.type_horaire == 'D', th=h, est=r))[ok])
d = pd.concat(P); d['train'] = pd.factorize(d.train, sort=True)[0]; d = d.sort_values(['jour', 'train', 'th', 'dep'], kind='stable'); ordre = sorted((int(c), n) for c, n in gares.items() if c.isdigit())
rang = {c: k for k, (c, _) in enumerate(ordre)}; types = dict(jour='uint16', train='int32', tct='uint8', gare='uint16', dep='uint8', th='int32', est='int32')
np.savez_compressed(sys.argv[2], tct_noms=np.array(list(LIGNES)), gare_noms=np.array([n for _, n in ordre]), **{c: (d.gare.map(rang) if c == 'gare' else d[c]).to_numpy().astype(t) for c, t in types.items()})
print(lignes, 'lignes lues,', len(d), 'gardées,', os.path.getsize(sys.argv[2]) // 1000, f'Ko, {time.time() - T0:.0f}s')
