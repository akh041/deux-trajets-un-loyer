# Appartements reloués chaque année par commune, taille, vide ou meublé (Insee, recensement 2023, fichier détail « Logements ordinaires », zone A) -> public/mesures/locations.csv
# usage : python -I locations.py RP2023_logemtza.zip app12.csv app3.csv
# Une location = un ménage locataire du privé installé l'année civile d'avant l'enquête et toujours là en janvier. L'année d'avant encore, ramenée au même total francilien,
# double l'échantillon : c'est ce qui prédit le mieux une troisième année, mieux que tout lissage vers le département (essai à part).
# Contrôle, source indépendante : annonces d'appartements vides comptées par l'ANIL de janvier 2019 à septembre 2025 (6,75 ans).
import sys, os, zipfile
import numpy as np, pandas as pd
ICI = os.path.dirname(os.path.abspath(__file__)); IDF = '75 77 78 91 92 93 94 95'.split()
L = []
for x in pd.read_csv(zipfile.ZipFile(sys.argv[1]).open('FD_LOGEMTZA_2023.csv'), sep=';', dtype=str, chunksize=400000, usecols=['COMMUNE', 'ARM', 'ANEM', 'CATL', 'IPONDL', 'NBPI', 'STOCD', 'SURF', 'TYPL']):
    L.append(x[(x.CATL == '1') & (x.TYPL == '2') & x.STOCD.isin(['21', '23']) & x.ANEM.isin(['001', '002'])])
d = pd.concat(L); d['com'] = d.ARM.where(d.COMMUNE == '75056', d.COMMUNE); d['w'] = d.IPONDL.astype(float)
d['cle'] = d.STOCD.map({'21': 'vide', '23': 'meuble'}) + '_' + d.SURF
cles = [f'{s}_{k}' for s in ('vide', 'meuble') for k in range(1, 8)]
an = lambda q: q.pivot_table(index='com', columns='cle', values='w', aggfunc='sum').reindex(columns=cles)
A, B = an(d[d.ANEM == '001']).fillna(0), an(d[d.ANEM == '002']).fillna(0)
codes = A.index.union(B.index); A, B = A.reindex(codes, fill_value=0), B.reindex(codes, fill_value=0)
t = (A + B * A.sum() / B.sum()) / 2

anil = [pd.read_csv(f, sep=';', encoding='cp1252', decimal=',', dtype={'INSEE_C': str, 'DEP': str}) for f in sys.argv[2:4]]
anil = [x[x.DEP.isin(IDF)].set_index('INSEE_C') for x in anil]
print('communes inconnues de l’ANIL :', sorted(set(codes) - set(anil[0].index)), '; sans location recensée :', len(set(anil[0].index) - set(codes)))
t = t.reindex(anil[0].index, fill_value=0).sort_index()
v = d[(d.STOCD == '21') & (d.ANEM == '001')]
for nom, x, q in (('une ou deux pièces', anil[0], v[v.NBPI.isin(['01', '02'])]), ('trois pièces et plus', anil[1], v[~v.NBPI.isin(['01', '02'])])):
    a, i = x.nbobs_com / 6.75, q.groupby('com').w.sum().reindex(x.index, fill_value=0); g = i >= 50; r = a[g] / i[g]
    print(f"{nom} : {a.sum():.0f} annonces par an (ANIL), {i.sum():.0f} locations (Insee), rapport {a.sum() / i.sum():.2f} ; {g.sum()} communes à 50 locations ou plus : médiane {r.median():.2f}, 10e et 90e centiles {r.quantile(.1):.2f} et {r.quantile(.9):.2f}, à un facteur 2 près {r.between(.5, 2).mean():.1%}, corrélation des logarithmes {np.log(a[g]).corr(np.log(i[g])):.2f}")
    p = x.index.str[:2] == '75'; print(f'  Paris {a[p].sum() / i[p].sum():.2f}, ailleurs {a[~p].sum() / i[~p].sum():.2f}')
t.round(1).to_csv(os.path.join(ICI, '../public/mesures/locations.csv'), index_label='commune', lineterminator='\n')
print(len(t), 'communes,', int(t.iloc[:, :7].sum().sum()), 'vides et', int(t.iloc[:, 7:].sum().sum()), 'meublés par an')
