# Carreaux habités (Insee, Filosofi 2021, 200 m) et loyers d'annonce par commune (ANIL 2025) -> public/donnees/lieux.bin(.gz)
# usage : python -I lieux.py Filosofi2021_carreaux_200m_csv.zip app12.csv app3.csv
import sys, zipfile, gzip, json, os
import numpy as np, pandas as pd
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
    x = pd.read_csv(f, sep=';', encoding='latin-1', decimal=',', dtype={'INSEE_C': str, 'DEP': str})
    loyers.append(x[x.DEP.isin(IDF)].set_index('INSEE_C').sort_index())
codes = list(loyers[0].index)
assert codes == list(loyers[1].index) and len(set(codes)) == len(codes)
assert set(d.com) == set(codes), set(d.com) ^ set(codes)
r2 = lambda v: round(float(v), 2)
# [loyer, bas, haut (€/m² charges comprises), 1 si estimé avec des communes voisines, annonces dans la commune]
ligne = lambda x: [r2(x.loypredm2), r2(x['lwr.IPm2']), r2(x['upr.IPm2']), int(x.TYPPRED != 'commune'), int(x.nbobs_com)]
communes = [[k, loyers[0].LIBGEO[k], ligne(loyers[0].loc[k]), ligne(loyers[1].loc[k])] for k in codes]

# ménages locataires hors logement social : là où un appartement peut vraiment se libérer au loyer du marché
libre = np.round((d.men - d.men_prop - d.log_soc).clip(0))
n, e = d.n.to_numpy(), d.e.to_numpy()
dn = np.diff(n, prepend=n[0]); de = np.where(dn > 0, e - e.min(), np.diff(e, prepend=e.min()))
secs = [('dn', dn.astype(np.uint8)), ('de', de.astype(np.uint16)), ('commune', d.com.map({k: i for i, k in enumerate(codes)}).to_numpy().astype(np.uint16)), ('habitants', np.round(d.ind).clip(1).to_numpy().astype(np.uint16)),
        ('locataires', libre.to_numpy().astype(np.uint16))]
assert dn.max() < 256
meta = {'n0': int(n[0]), 'e0': int(e.min()), 'communes': communes, 'secs': [[k, v.dtype.name, len(v)] for k, v in secs]}
j = json.dumps(meta, ensure_ascii=False, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4)
b = len(j).to_bytes(4, 'little') + j
for _, v in secs: y = v.tobytes(); b += y + b'\0' * (-len(y) % 4)
gz = gzip.compress(b, 9, mtime=0)
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/donnees/lieux.bin.gz'), 'wb').write(gz)
print(len(d), 'carreaux', len(codes), 'communes', f'{d.ind.sum() / total:.2%} des habitants', len(gz), 'octets gz ;', int(libre.sum()), 'ménages locataires du privé')
