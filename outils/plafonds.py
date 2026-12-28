# Loyers de référence majorés de 2026 et leurs secteurs, à Paris, Plaine Commune et Est Ensemble -> public/donnees/plafonds.json (ODbL 1.0)
# usage : python -I plafonds.py loyers-reference.csv zonages.geojson
# source : https://www.data.gouv.fr/datasets/encadrement-des-loyers-loyers-de-reference-de-toutes-les-villes-encadrees-depuis-2019 (Loyer Conforme, ODbL 1.0)
import sys, csv, json, os
ICI = os.path.dirname(os.path.abspath(__file__))
TERRITOIRES = {'paris': 'tous', 'plaine-commune': 'appartement maison', 'est-ensemble': 'appartement maison'}
EPOQUES = ['avant 1946', '1946-1970', '1971-1990', 'après 1990']
FUSIONS = {'93059': '93066'}  # Pierrefitte-sur-Seine fait partie de Saint-Denis depuis 2025

tables, revoir = {}, {}
for x in csv.DictReader(open(sys.argv[1], encoding='utf-8-sig')):
    t = x['territoire']
    if x['millesime'] != '2026' or t not in TERRITOIRES: continue
    revoir[t] = x['date_fin']
    types = TERRITOIRES[t].split()
    T = tables.setdefault(f"{t} {x['zone']}", [[[[None] * 4 for _ in range(4)] for _ in range(2)] for _ in types])
    ligne = T[types.index(x['type_logement'])][x['meuble'] == 'true'][int(x['nombre_pieces']) - 1]
    k, v = EPOQUES.index(x['epoque_construction']), float(x['loyer_reference_majore'])
    assert ligne[k] in (None, v), (t, x['zone'], 'deux valeurs pour un même cas')
    ligne[k] = v
assert all(v for T in tables.values() for a in T for b in a for c in b for v in c), 'case vide'
assert len(tables) == 14 + 8 + 6, len(tables)

secteurs = []
for f in json.load(open(sys.argv[2], encoding='utf-8'))['features']:
    q, g = f['properties'], f['geometry']
    if q['territoire'] not in TERRITOIRES: continue
    morceaux = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    table = f"{q['territoire']} {q['zone']}"
    assert table in tables, table
    secteurs.append({'nom': q['unite_nom'], 'commune': FUSIONS.get(q['commune_insee'], q['commune_insee']), 'table': table,
                     'anneaux': [[[round(lo, 5), round(la, 5)] for lo, la, *_ in a] for m in morceaux for a in m]})
assert sum(s['table'].startswith('paris') for s in secteurs) == 80
sortie = {'source': 'Loyer Conforme, loyerconforme.com', 'licence': 'ODbL 1.0', 'unite': '€/m² hors charges : tables[secteur][appartement, maison][vide, meublé][1, 2, 3, 4 pièces et plus][époque]',
          'epoques': EPOQUES, 'revoir': revoir, 'tables': tables, 'secteurs': secteurs}
with open(os.path.join(ICI, '../public/donnees/plafonds.json'), 'w', encoding='utf-8', newline='\n') as f:
    json.dump(sortie, f, ensure_ascii=False, separators=(',', ':')); f.write('\n')
print(len(tables), 'tables,', len(secteurs), 'morceaux de secteur, à revoir après', revoir)
