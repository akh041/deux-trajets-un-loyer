# Quel jour prendre dans le GTFS, et où écrire sa date. Appelé par actualiser.sh.
# python -I horaire.py choisir gtfs.zip : affiche « aaaammjj courses », ou rien s'il vaut mieux garder l'horaire publié (vacances, été)
# python -I horaire.py dater aaaammjj courses : public/donnees/horaire.json, methode.html et LICENCE.md
import datetime, json, os, re, sys, zipfile, pandas as pd
PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public'); HORAIRE = os.path.join(PUBLIC, 'donnees', 'horaire.json')
MOIS = 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre'.split()
PLEIN = .997 # un mardi est complet s'il compte autant de courses que le meilleur, à 0,3 % près : écarte vacances et fin de fichier
REDUIT = .95 # sous 95 % des courses de l'horaire publié, tout le fichier est en service réduit
PERIME = 100 # jours sans renouvellement au-delà desquels garder l'ancien horaire devient une erreur
aujourdhui = datetime.date.today()
clair = lambda j: f'{"1er" if j.day == 1 else j.day} {MOIS[j.month - 1]} {j.year}'

def compter(gtfs):
    """Nombre de courses de chaque mardi à venir, et de lignes de train, métro ou tram qui y circulent : { aaaammjj: (courses, lignes) }."""
    z = zipfile.ZipFile(gtfs); lire = lambda n, **k: pd.read_csv(z.open(n + '.txt'), dtype=str, **k)
    c, d = lire('calendar'), lire('calendar_dates'); t = lire('trips', usecols=['service_id', 'route_id']); courses = t.service_id.value_counts(); mardis = {}
    R = lire('routes', usecols=['route_id', 'route_type']); fer = t[t.route_id.isin(R.route_id[R.route_type != '3'])].drop_duplicates()
    for t in pd.date_range(aujourdhui + datetime.timedelta(1), c.end_date.max()):
        if t.dayofweek != 1: continue
        s = t.strftime('%Y%m%d'); x = d[d.date == s]
        a = set(c[(c.start_date <= s) & (c.end_date >= s) & (c.tuesday == '1')].service_id) | set(x[x.exception_type == '1'].service_id); a -= set(x[x.exception_type == '2'].service_id)
        mardis[s] = int(courses.reindex(list(a)).sum()), fer.route_id[fer.service_id.isin(a)].nunique()
    return mardis

def choisir(gtfs):
    mardis = compter(gtfs); ancien = json.load(open(HORAIRE, encoding='utf8')); print('mardis', mardis, 'publié', ancien, file=sys.stderr)
    plein = PLEIN * max(n for n, _ in mardis.values()); s = max((s for s, (n, _) in mardis.items() if n >= plein), key=lambda s: (mardis[s][1], s)) # le plus de lignes ferrées, puis le plus tardif
    if mardis[s][0] >= REDUIT * ancien['courses']: print(s, mardis[s][0]); return
    age = (aujourdhui - datetime.date.fromisoformat(ancien['telecharge'])).days
    print(f'service réduit, horaire publié gardé ({age} jours)', file=sys.stderr)
    if age > PERIME: sys.exit('horaire publié trop ancien : vérifier le GTFS à la main')

def ferrees():
    """Ce que reseau.py a fait des lignes de train, métro et tram : combien, lesquelles reprises d'un autre mardi, lesquelles absentes matin et soir."""
    m, s = (json.load(open(os.path.join(PUBLIC, '..', 'construit', p, 'lignes.json'), encoding='utf8')) for p in ('', 'soir')); nom = m['noms'].get
    return {'ferrees': m['ferrees'], 'reprises': sorted({nom(l) for l in m['reprises'] | s['reprises']}), 'absentes': sorted({nom(l) for l in set(m['absentes']) & set(s['absentes'])})}

def dater(s, courses):
    jour = datetime.datetime.strptime(s, '%Y%m%d').date(); L = ferrees(); liste = lambda v: ', '.join(v) or 'aucune'; print('lignes ferrées', L)
    json.dump({'date': s, 'telecharge': aujourdhui.isoformat(), 'courses': int(courses), **L}, open(HORAIRE, 'w', encoding='utf8', newline='\n'), ensure_ascii=False)
    for f, motif, texte in (('methode.html', r'(<time data-horaire[^>]*>)[^<]*', 'mardi ' + clair(jour)), ('methode.html', r'(<time data-telecharge[^>]*>)[^<]*', clair(aujourdhui)), ('methode.html', r'(<span data-ferrees>)[^<]*', str(L['ferrees'])), ('methode.html', r'(<span data-reprises>)[^<]*', liste(L['reprises'])), ('methode.html', r'(<span data-absentes>)[^<]*', liste(L['absentes'])), ('donnees/LICENCE.md', r'(Fichier téléchargé le )[^.]*', clair(aujourdhui))):
        f = os.path.join(PUBLIC, f); a = open(f, encoding='utf8').read(); b, n = re.subn(motif, lambda m: m[1] + texte.replace(' ', '\u00a0' if f.endswith('html') else ' '), a)
        if not n: sys.exit('date introuvable dans ' + f)
        open(f, 'w', encoding='utf8', newline='\n').write(b)

if __name__ == '__main__': {'choisir': choisir, 'dater': dater}[sys.argv[1]](*sys.argv[2:])
