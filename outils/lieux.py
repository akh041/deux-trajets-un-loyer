# Carreaux habités (Insee, Filosofi 2021, 200 m), loyers d'annonce par commune (ANIL 2025) et par zone dans Paris (OLAP 2025) -> public/donnees/lieux.bin.gz, public/mesures/loyers-paris.csv, construit/habitants.bin (pour verifier-rues.mjs)
# usage : python -I lieux.py Filosofi2021_carreaux_200m_csv.zip app12.csv app3.csv Base_OP_2025_L7501.zip communes.json (après locations.py)
# communes.json : https://geo.api.gouv.fr/communes?codeRegion=11&fields=code,nom,codesPostaux
import sys, zipfile, gzip, json, os
import numpy as np, pandas as pd
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
from paris import zones
IDF = '75 77 78 91 92 93 94 95'.split()
POP_MIN = 10  # habitants ; en dessous, le carreau est surtout une estimation de l'Insee
FUSIONS = {'93059': '93066', '95282': '95169'}  # communes de 2021 absorbées avant 2025 (api.insee.fr, « suivants »)

L = []
for c in pd.read_csv(zipfile.ZipFile(sys.argv[1]).open('carreaux_200m_met.csv'), usecols=['idcar_200m', 'lcog_geo', 'ind', 'men', 'men_prop', 'log_soc'], dtype={'lcog_geo': str}, chunksize=300000):
    L.append(c[c.lcog_geo.str[:2].isin(IDF)])
d = pd.concat(L)
d['com'] = d.lcog_geo.str[:5].replace(FUSIONS)  # première citée = plus grande surface dans le carreau
total = d.ind.sum()
d = d[(d.ind >= POP_MIN) | (d.ind == d.groupby('com').ind.transform('max'))]
xy = d.idcar_200m.str.extract(r'^CRS3035RES200mN(\d+)E(\d+)$').astype(int) // 200
d = d.assign(n=xy[0], e=xy[1]).sort_values(['n', 'e'])

loyers = []
for f in sys.argv[2:4]:
    x = pd.read_csv(f, sep=';', encoding='cp1252', decimal=',', dtype={'INSEE_C': str, 'DEP': str})
    loyers.append(x[x.DEP.isin(IDF)].set_index('INSEE_C').sort_index())
codes = list(loyers[0].index)
assert codes == list(loyers[1].index) and len(set(codes)) == len(codes)
assert set(d.com) == set(codes), set(d.com) ^ set(codes)
r2 = lambda v: round(float(v), 2)
# [loyer, bas, haut (€/m² charges comprises), 1 si estimé avec des communes voisines, annonces dans la commune]
ligne = lambda x: [r2(x.loypredm2), r2(x['lwr.IPm2']), r2(x['upr.IPm2']), int(x.TYPPRED != 'commune'), int(x.nbobs_com)]
# ménages locataires hors logement social : là où un appartement peut vraiment se libérer au loyer du marché
libre = np.round((d.men - d.men_prop - d.log_soc).clip(0))

# secteurs de loyer : les communes, et dans Paris les morceaux d'arrondissement situés dans une même zone de l'OLAP
# locations par an et par classe de surface, 7 vides puis 7 meublées (Insee, locations.py)
loues = pd.read_csv(os.path.join(ICI, '../public/mesures/locations.csv'), dtype={'commune': str}).set_index('commune')
assert list(loues.index) == codes
an = lambda c: [int(v) if v == int(v) else v for v in loues.loc[c].round(1).tolist()]
# [code, nom, loyer T1-T2, loyer T3+, code postal, facteur, locations] ; facteur : loyer de la zone rapporté à celui de l'arrondissement (1 hors de Paris)
paris = (d.com.str[:2] == '75').to_numpy(); q = d[paris]; cle = d.com.to_numpy().astype(object)
postaux = {c['code']: min(c['codesPostaux']) for c in json.load(open(sys.argv[5], encoding='utf8'))}  # le plus petit quand il y en a plusieurs
postal = lambda c: '750' + c[3:] if c[:2] == '75' else postaux[c]
zone, facteur, olap, quartier = zones(sys.argv[4], q.com.to_numpy(), q.e.to_numpy() * 200. + 100, q.n.to_numpy() * 200. + 100, libre[paris].to_numpy())
cle[paris] = [f'{c}/{z}' for c, z in zip(q.com, zone)]; facteurs = dict(zip(cle[paris], facteur))
secteurs = sorted(set(cle)); communes = [[c := k[:5], loyers[0].LIBGEO[c], ligne(loyers[0].loc[c]), ligne(loyers[1].loc[c]), postal(c), round(facteurs[k], 3) if k in facteurs else 1, an(c)] for k in secteurs]

# contrôle : l'OLAP classe-t-il les arrondissements comme l'ANIL, qu'il ne connaît pas ?
t = pd.DataFrame({'olap_median_hors_charges': olap, **{f'anil_{n}': x.loypredm2[olap.index] for n, x in zip(('t1_t2', 't3_plus'), loyers)}})
for n in ('t1_t2', 't3_plus'):
    k = np.exp(np.log(t[f'anil_{n}'] / olap).mean()); t[f'anil_{n}_prevu'] = olap * k; t[f'ecart_{n}_pct'] = 100 * (t[f'anil_{n}_prevu'] / t[f'anil_{n}'] - 1)
    e = t[f'ecart_{n}_pct'].abs(); print(n, f"corrélation {t[f'anil_{n}'].corr(olap):.3f}, écart absolu médian {e.median():.1f} %, max {e.max():.1f} %, pente log-log {np.polyfit(np.log(olap), np.log(t[f'anil_{n}']), 1)[0]:.2f}")
t['facteur_min'], t['facteur_max'] = (pd.Series(facteur).groupby(q.com.to_numpy()).agg(f) for f in ('min', 'max'))
t.round({c: 3 if 'facteur' in c else 1 if 'ecart' in c else 2 for c in t}).to_csv(os.path.join(ICI, '../public/mesures/loyers-paris.csv'), index_label='arrondissement', lineterminator='\n')
n, e = d.n.to_numpy(), d.e.to_numpy()
dn = np.diff(n, prepend=n[0]); de = np.where(dn > 0, e - e.min(), np.diff(e, prepend=e.min()))
secs = [('dn', dn.astype(np.uint8)), ('de', de.astype(np.uint16)), ('commune', pd.Series(cle).map({k: i for i, k in enumerate(secteurs)}).to_numpy().astype(np.uint16)),
        ('locataires', libre.to_numpy().astype(np.uint16))]
np.round(d.ind).clip(1).to_numpy().astype(np.uint16).tofile(os.path.join(ICI, '../construit/habitants.bin'))
assert dn.max() < 256
meta = {'n0': int(n[0]), 'e0': int(e.min()), 'communes': communes, 'secs': [[k, v.dtype.name, len(v)] for k, v in secs]}
j = json.dumps(meta, ensure_ascii=False, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4)
b = len(j).to_bytes(4, 'little') + j
for _, v in secs: y = v.tobytes(); b += y + b'\0' * (-len(y) % 4)
gz = gzip.compress(b, 9, mtime=0)
open(os.path.join(ICI, '../public/donnees/lieux.bin.gz'), 'wb').write(gz)
print(len(d), 'carreaux', len(codes), 'communes,', len(secteurs), 'secteurs de loyer,', f'{d.ind.sum() / total:.2%} des habitants', len(gz), 'octets gz ;', int(libre.sum()), 'ménages locataires du privé')
