# Licences des données

Le code du site est sous licence MIT. Les données de ce dossier gardent les conditions de leurs sources.

| Fichier | Contenu | Conditions |
|---|---|---|
| `reseau.serre` | Horaires d'un matin (5 h à 10 h), base dérivée du GTFS d'Île-de-France Mobilités | [Licence Mobilités](https://cloud.fabmob.io/s/CJCEzKosfqqNBEx) |
| `rues/` | Rues praticables à pied, base dérivée d'OpenStreetMap | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| `velo.serre` | Temps à vélo entre les carrés de 200 m et les gares de train, calculés sur les rues d'OpenStreetMap | ODbL 1.0 |
| `marche.bin.gz`, `acces.serre`, `portes.bin.gz` | Temps de marche calculés sur les rues d'OpenStreetMap, vers les arrêts d'Île-de-France Mobilités, et entre les quais d'une même gare | ODbL 1.0 |
| `alentours.bin.gz` | Bords de l'eau, parcs, bois et marchés à pied de chaque carré de 200 m : noms et temps de marche tirés d'OpenStreetMap | ODbL 1.0 |
| `quotidien.bin.gz` | Minutes de marche de chaque carré de 200 m jusqu'à la boulangerie, au supermarché, à l'école, à la pharmacie, au parc et au marché les plus proches, et nombre de cafés et restaurants à 10 min, tirés d'OpenStreetMap | ODbL 1.0 |
| `../mesures/changements.csv` | Marche entre les quais de 72 gares, calculée sur les couloirs et escaliers d'OpenStreetMap | ODbL 1.0 |
| `../mesures/sorties.csv` | Marche entre les quais et les sorties de 74 gares, calculée sur OpenStreetMap, à côté du temps publié par Île-de-France Mobilités | ODbL 1.0 |
| `soir/` | Les mêmes fichiers pour le retour : horaires de 17 h 30 à 23 h (`reseau.serre`) et temps de marche (les autres) | Licence Mobilités pour `reseau.serre`, Licence Ouverte 2.0 pour `retards.bin.gz`, ODbL 1.0 pour les autres |
| `retards.bin.gz`, `soir/retards.bin.gz` | Retards de 60 jours de 2025, tirés des circulations ferroviaires de l'ART et reportés sur les trains de l'horaire | [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/) |
| `lieux.bin.gz` | Population par carré de 200 m et loyers par commune, par zone dans Paris | [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/) |
| `plafonds.json` | Loyers de référence majorés de 2026 et leurs secteurs, à Paris, Plaine Commune et Est Ensemble | ODbL 1.0 |
| `communes-gares.json` | Commune de chaque gare : noms et positions d'Île-de-France Mobilités, limites des communes de l'État | Licence Mobilités pour les gares, Licence Ouverte 2.0 pour les communes |

- Contient des informations de [Réseau urbain et interurbain d'Île-de-France Mobilités](https://transport.data.gouv.fr/datasets/reseau-urbain-et-interurbain-dile-de-france-mobilites), présentement mises à disposition aux conditions de la [« Licence Mobilités »](https://cloud.fabmob.io/s/CJCEzKosfqqNBEx). Fichier téléchargé le 2 janvier 2027.
- © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright). Extrait Geofabrik du 24 décembre 2026.
- Estimations ANIL, à partir des données du Groupe SeLoger et de leboncoin (indicateurs 2025).
- Source : Insee, [indice des loyers](https://bdm.insee.fr/series/sdmx/data/INDICES_LOYERS?startPeriod=2025-01), secteur libre, agglomération parisienne, série 010600352, de juillet 2025 à octobre 2026. Ce coefficient et les deux suivants sont dans `src/compromis.mjs`, pas dans les données.
- ANIL, [L'essor de la location meublée de longue durée](https://www.anil.org/fileadmin/ANIL/Etudes/2026/essor_location_meublee_longue_duree.pdf), octobre 2026 : écart de loyer et part des annonces meublées dans l'agglomération parisienne.
- Observatoire des loyers de l'agglomération parisienne (OLAP), [résultats 2025 pour Paris](https://www.data.gouv.fr/datasets/56fd90e8c751df174ac485cb/), publiés par les observatoires locaux des loyers. Seul l'écart entre zones est repris.
- © Loyer Conforme, [loyers de référence de toutes les villes encadrées](https://www.data.gouv.fr/datasets/encadrement-des-loyers-loyers-de-reference-de-toutes-les-villes-encadrees-depuis-2019), sous ODbL 1.0, téléchargés en décembre 2026. `plafonds.json` en est une base dérivée, sous la même licence : trois territoires, l'année 2026, le loyer majoré seulement (`outils/plafonds.py`).
- Source : Autorité de régulation des transports (ART), [circulations ferroviaires 2025](https://www.autorite-transports.fr/observatoire-et-numerique/jeux-de-donnees-en-open-data/), dernière mise à jour en 2026.
- Source : [API Découpage administratif](https://geo.api.gouv.fr/decoupage-administratif), contours des communes et des arrondissements, interrogée en décembre 2026. Les codes postaux en viennent aussi.
- Source : Insee, Filosofi 2021, données carroyées à 200 m.
- Source : Insee, recensement de la population 2023, [fichier détail Logements ordinaires](https://www.insee.fr/fr/statistiques/9070285), zone A : locations par an, par commune et par classe de surface (`outils/locations.py`, `mesures/locations.csv`).
- Source : IGN, [Plan IGN](https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_PLAN-IGN), Licence Ouverte, tuiles lues le 2 janvier 2027 : images de `public/fonds/`, recolorées par `outils/fonds.mjs`.

Les transformations appliquées à chaque source sont dans `outils/`, dans le dépôt du projet.
