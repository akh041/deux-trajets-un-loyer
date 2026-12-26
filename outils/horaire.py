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
    """Nombre de courses de chaque mardi à venir : { aaaammjj: courses }."""
    z = zipfile.ZipFile(gtfs); lire = lambda n, **k: pd.read_csv(z.open(n + '.txt'), dtype=str, **k)
    c, d = lire('calendar'), lire('calendar_dates'); courses = lire('trips', usecols=['service_id']).service_id.value_counts(); mardis = {}
    for t in pd.date_range(aujourdhui + datetime.timedelta(1), c.end_date.max()):
        if t.dayofweek != 1: continue
        s = t.strftime('%Y%m%d'); x = d[d.date == s]
        a = set(c[(c.start_date <= s) & (c.end_date >= s) & (c.tuesday == '1')].service_id) | set(x[x.exception_type == '1'].service_id); a -= set(x[x.exception_type == '2'].service_id)
        mardis[s] = int(courses.reindex(list(a)).sum())
    return mardis

def choisir(gtfs):
    mardis = compter(gtfs); ancien = json.load(open(HORAIRE, encoding='utf8')); print('mardis', mardis, 'publié', ancien, file=sys.stderr)
    s = max(s for s, n in mardis.items() if n >= PLEIN * max(mardis.values()))
    if mardis[s] >= REDUIT * ancien['courses']: print(s, mardis[s]); return
    age = (aujourdhui - datetime.date.fromisoformat(ancien['telecharge'])).days
    print(f'service réduit, horaire publié gardé ({age} jours)', file=sys.stderr)
    if age > PERIME: sys.exit('horaire publié trop ancien : vérifier le GTFS à la main')

def dater(s, courses):
    jour = datetime.datetime.strptime(s, '%Y%m%d').date()
    json.dump({'date': s, 'telecharge': aujourdhui.isoformat(), 'courses': int(courses)}, open(HORAIRE, 'w', encoding='utf8', newline='\n'))
    for f, motif, texte in (('methode.html', r'(<time data-horaire[^>]*>)[^<]*', 'mardi ' + clair(jour)), ('methode.html', r'(<time data-telecharge[^>]*>)[^<]*', clair(aujourdhui)), ('donnees/LICENCE.md', r'(Fichier téléchargé le )[^.]*', clair(aujourdhui))):
        f = os.path.join(PUBLIC, f); a = open(f, encoding='utf8').read(); b, n = re.subn(motif, lambda m: m[1] + texte.replace(' ', '\u00a0' if f.endswith('html') else ' '), a)
        if not n: sys.exit('date introuvable dans ' + f)
        open(f, 'w', encoding='utf8', newline='\n').write(b)

if __name__ == '__main__': {'choisir': choisir, 'dater': dater}[sys.argv[1]](*sys.argv[2:])
