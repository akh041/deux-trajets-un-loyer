# Loyers par zone dans Paris (OLAP, 14 zones faites de quartiers entiers) : de combien chaque zone s'écarte de la moyenne de son arrondissement.
import re, zipfile
import numpy as np, pandas as pd

def degres(est, nord):
    """Projection inverse d'EPSG:3035 (développement en série) : longitude et latitude en degrés."""
    a, e2 = 6378137., .00669438002290; e = e2 ** .5
    q = lambda s: (1 - e2) * (s / (1 - e2 * s * s) + np.arctanh(e * s) / e)
    la0, lo0, qp = np.radians(52), np.radians(10), q(1.); b0, R = np.arcsin(q(np.sin(la0)) / qp), a * (qp / 2) ** .5
    D = a * np.cos(la0) / (1 - e2 * np.sin(la0) ** 2) ** .5 / (R * np.cos(b0)); x, y = (est - 4321000) / D, (nord - 3210000) * D
    r = np.hypot(x, y); c = 2 * np.arcsin(r / 2 / R); b = np.arcsin(np.cos(c) * np.sin(b0) + y * np.sin(c) * np.cos(b0) / r)
    lo = lo0 + np.arctan2(x * np.sin(c), r * np.cos(b0) * np.cos(c) - y * np.sin(b0) * np.sin(c))
    return np.degrees(lo), np.degrees(b + (e2 / 3 + 31 * e2 ** 2 / 180) * np.sin(2 * b) + 23 * e2 ** 2 / 360 * np.sin(4 * b))

def polygones(kml):
    for t in kml.split('<Placemark>')[1:]:
        code = re.findall(r'<SimpleData name="VAR[45]">[^<]*\.(\d+)<', t)[0]
        yield int(code), [np.array([p.split(',')[:2] for p in m.split()], float) for m in re.findall(r'<coordinates>([^<]+)', t)]

def distance(anneaux, x, y):
    """Distance (en degrés de latitude) de chaque point au polygone ; 0 à l'intérieur."""
    dedans, d, k = np.zeros(len(x), bool), np.full(len(x), np.inf), np.cos(np.radians(48.86))
    for A in anneaux:
        for (x1, y1), (x2, y2) in zip(A[:-1], A[1:]):
            if y1 != y2: dedans ^= ((y1 > y) != (y2 > y)) & (x < (x2 - x1) * (y - y1) / (y2 - y1) + x1)
            u, v = (x2 - x1) * k, y2 - y1; s = np.clip((((x - x1) * k) * u + (y - y1) * v) / (u * u + v * v or 1), 0, 1)
            d = np.minimum(d, np.hypot((x - x1) * k - s * u, y - y1 - s * v))
    return np.where(dedans, 0, d)

def zones(archive, codes, est, nord, poids):
    """Pour chaque carreau (arrondissement, centre en m, ménages locataires du privé) : zone et facteur = médiane de la zone / moyenne pondérée de l'arrondissement.
    Renvoie (zone, facteur, moyenne OLAP par arrondissement, quartier)."""
    z = zipfile.ZipFile(archive); lire = lambda fin: z.read(next(n for n in z.namelist() if re.search(fin, n)))
    L = [l.split(';') for l in lire(r'/Base_OP_\d+_L7501\.csv$').decode('cp1252').splitlines()]
    H = {k: i for i, k in enumerate(L[0])}; detail = [v for k, v in H.items() if H['Zone_calcul'] < v <= H['nombre_pieces_homogene']]
    mediane = {int(l[H['Zone_calcul']][-3:]): float(l[H['loyer_median']].replace(',', '.')) for l in L[1:] if l[H['Zone_calcul']] and not any(l[k] for k in detail)}
    assert len(mediane) == 14, mediane
    x, y = degres(est, nord); arr = np.array([int(c[3:]) for c in codes])
    # quartiers 75201 à 75280, quatre par arrondissement : on reste dans l'arrondissement que l'Insee donne au carreau
    Q = dict(polygones(lire(r'zone_elem_\d+\.kml$').decode())); assert sorted(Q) == list(range(75201, 75281))
    Z = dict(polygones(lire(r'zone_cal_\d+_1\.kml$').decode())); assert set(Z) == set(mediane)
    quartier = np.zeros(len(x), int); proche = np.full(len(x), np.inf)
    for q, A in Q.items():
        ici = np.flatnonzero(arr == (q - 75201) // 4 + 1); d = distance(A, x[ici], y[ici]); mieux = ici[d < proche[ici]]
        quartier[mieux] = q; proche[ici] = np.minimum(proche[ici], d)
    # zone d'un quartier : celle qui contient des points tirés sur une grille à l'intérieur du quartier
    zone_de = {}
    for q, A in Q.items():
        gx, gy = (v.ravel() for v in np.meshgrid(*[np.linspace(A[0][:, k].min(), A[0][:, k].max(), 40) for k in (0, 1)])); ok = distance(A, gx, gy) == 0
        part = {k: (distance(B, gx[ok], gy[ok]) == 0).mean() for k, B in Z.items()}; zone_de[q] = max(part, key=part.get)
        assert part[zone_de[q]] > .97, (q, part)
    zone = np.array([zone_de[q] for q in quartier]); m = np.array([mediane[k] for k in zone])
    t = pd.DataFrame({'c': codes, 'm': m * poids, 'p': poids}).groupby('c').sum(); moyenne = t.m / t.p
    return zone, m / moyenne[codes].to_numpy(), moyenne, quartier
