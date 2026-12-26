# Licences des données

Le code du site est sous licence MIT. Les données de ce dossier gardent les conditions de leurs sources.

| Fichier | Contenu | Conditions |
|---|---|---|
| `reseau.bin.gz` | Horaires d'un matin (5 h à 10 h), base dérivée du GTFS d'Île-de-France Mobilités | [Licence Mobilités](https://cloud.fabmob.io/s/CJCEzKosfqqNBEx) |
| `rues/` | Rues praticables à pied, base dérivée d'OpenStreetMap | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| `marche.bin.gz`, `acces.bin.gz`, `portes.bin.gz` | Temps de marche calculés sur les rues d'OpenStreetMap, vers les arrêts d'Île-de-France Mobilités | ODbL 1.0 |
| `soir/` | Les mêmes fichiers pour le retour : horaires de 17 h 30 à 23 h (`reseau.bin.gz`) et temps de marche (les autres) | Licence Mobilités pour `reseau.bin.gz`, ODbL 1.0 pour les autres |
| `lieux.bin.gz` | Population par carré de 200 m et loyers par commune, par zone dans Paris | [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/) |

- Contient des informations de [Réseau urbain et interurbain d'Île-de-France Mobilités](https://transport.data.gouv.fr/datasets/reseau-urbain-et-interurbain-dile-de-france-mobilites), présentement mises à disposition aux conditions de la [« Licence Mobilités »](https://cloud.fabmob.io/s/CJCEzKosfqqNBEx). Fichier téléchargé le 25 décembre 2026.
- © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright). Extrait Geofabrik du 24 décembre 2026.
- Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin (indicateurs 2025).
- Observatoire des loyers de l'agglomération parisienne (OLAP), [résultats 2025 pour Paris](https://www.data.gouv.fr/datasets/56fd90e8c751df174ac485cb/), publiés par les observatoires locaux des loyers. Seul l'écart entre zones est repris.
- Source : Insee, Filosofi 2021, données carroyées à 200 m.

Les transformations appliquées à chaque source sont dans `outils/`, dans le dépôt du projet.
