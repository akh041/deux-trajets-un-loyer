# Deux trajets, un loyer

Où habiter à deux en Île-de-France quand on ne travaille pas au même endroit : le loyer et les deux trajets, commune par commune. Fonctionne aussi en solo, avec un seul trajet.

**Le site : https://akh041.github.io/deux-trajets-un-loyer/**

![La liste et la carte pour La Défense et Mairie d’Issy : Meudon en photo, 1 280 € par mois, 25 et 23 minutes](apercu.png)

Indiquez deux adresses de travail, un loyer maximum et une taille de logement. Le site calcule les deux trajets du matin depuis chaque carré habité de 200 m, écarte les lieux battus à la fois sur le loyer et sur les deux trajets, et propose ceux qui restent, un par commune, sauf une commune qu’une autre bat presque partout (2 min de plus au maximum, 10 min de moins au total) : du moins cher au plus près, ou dans un ordre équilibré. En haut de la liste, un bouton ouvre les annonces de Bien'ici dans les cinq premières villes, ou dans vos favoris, au loyer et à la surface demandés ; une ville se retire d'un toucher. Chaque carte ouvre aussi celles de sa ville. La page d'un lieu montre les deux trajets station par station, le loyer estimé, le nombre de logements qui se libèrent, la limite légale du loyer s'il y en a une, et ce que donnent soixante vrais jours de 2025 rejoués avec les retards de chaque RER et Transilien. Un réglage ajoute le trajet du soir, un autre pèse chaque trajet selon les jours de bureau de chacun. Les favoris se comparent côte à côte. En solo, une seule adresse suffit : la liste garde alors les communes que moins de trois autres battent sur le loyer et sur le trajet, car la règle stricte n'en laisserait parfois que trois. Tout le calcul se fait dans le navigateur, sans serveur ni compte.

Un cœur garde un endroit sur l'appareil. « Envoyer » prépare un lien qui rouvre la même sélection chez l'autre personne, de son point de vue, avec la photo de la commune en aperçu (`outils/apercus.mjs`).

« Mes annonces » juge jusqu'à douze annonces : collez un texte, la page y lit le loyer, la surface et le lieu, puis dit si le loyer est dans la norme et donne les deux trajets depuis l'adresse. Sans adresse, elle calcule tous les endroits possibles autour des gares et dans la commune citées, et donne une fourchette. Le texte reste dans le navigateur, seule l'adresse trouvée part à l'IGN.

Le site s'installe sur un téléphone ou un ordinateur, et se garde sur l'appareil après la première visite. Sur un téléphone simulé (9 Mbit/s, 150 ms), la première proposition arrive alors en 0,8 s, contre 3,8 s pour une seconde visite sans cela (médiane de 3). Une recherche déjà faite s'ouvre sans réseau, sauf le fond de carte et la recherche d'adresses.

## Ce qui est vérifié

| Quoi | Comparé à | Résultat |
|---|---|---|
| Durées de porte à porte, arrivée avant 9 h | OpenTripPlanner 2.10, 496 trajets tirés au hasard | écart médian 0,5 min, 9 sur 10 sous 5,5 min, pire 26,8 min |
| Durées depuis le centre du carré, comme sur le site | la même référence, 387 trajets | écart médian 1,4 min, 9 sur 10 sous 5,8 min |
| Trajets d'une annonce, depuis son adresse exacte (30 min de marche au plus) | OpenTripPlanner, les mêmes 496 trajets | écart médian 0,5 min, 9 sur 10 sous environ 5,7 min, 1 trajet introuvable |
| Retour, départ à 18 h, de porte à porte | OpenTripPlanner, les mêmes adresses en sens inverse, 494 trajets | écart médian 0,5 min, 9 sur 10 sous 4,5 min, pire 31,0 min |
| Recherche d'horaires | méthode naïve, 168 673 trajets le matin et 184 774 le soir | 0 écart |
| Trajet le moins pénible à départ égal (un changement compte comme 5 min à pied) | méthode naïve, 111 trajets le matin et 189 le soir | 0 écart |
| Jours rejoués avec les retards réels | méthodes naïves, 5 jours, 66 trajets suivis | 0 écart |
| Trajets à vélo jusqu'à la gare, puis en train | méthode naïve essayant toutes les gares, 100 adresses, avec et sans retour | 0 écart |
| Temps à vélo, de porte à porte | OpenTripPlanner, deux tirages de 100 trajets, mêmes vitesses | écart médian 0,7 min dans les deux, 5,8 au pire |
| Choix des lieux non battus | force brute, 2 000 petits cas, 4 recherches réelles et 2 avec le retour | 0 écart |
| Locations vides par an, par commune (recensement de l'Insee) | annonces comptées par l'ANIL, communes à 50 locations par an ou plus : 317 pour les T1 et T2, 278 pour les T3 et plus | à un facteur 2 près dans 93 % des communes ; total de l'ANIL 10 % plus bas |

OpenTripPlanner a reçu de nous les temps de marche dans les gares (entre quais, et vers la rue pour dix d'entre elles) : cette comparaison ne les juge pas. S'il garde les temps de sortie publiés, 9 écarts du matin sur 10 restent sous 5,8 min au lieu de 5,5. Certains des trajets du matin ont servi à corriger le moteur : ce n'est pas une validation sur des cas jamais vus. Ceux du soir n'ont servi à aucune correction, mais ils relient les mêmes adresses. La [page de méthode](https://akh041.github.io/deux-trajets-un-loyer/methode.html) détaille les écarts et les limites, et `public/mesures/` les donne trajet par trajet.

## Limites principales

- Horaires théoriques d'un seul mardi, dont le site donne la date. Les comparaisons ci-dessus ont été faites sur celui du 12 janvier 2027 et ne sont pas refaites à chaque renouvellement.
- Changer de train dans une grande gare : les horaires publiés ne disent pas combien de temps sépare les quais. Nous l'avons calculé sur les couloirs et escaliers d'OpenStreetMap pour 127 changements dans 72 gares (`public/mesures/changements.csv`). Personne ne les a chronométrés, et 20 sont estimés en tout ou partie.
- Sortir d'une gare : le temps publié est calculé à vol d'oiseau depuis un seul point. Dans dix gares, ce point est à 80 m ou plus des quais d'une partie des lignes (200 m pour le RER A à la gare de Lyon) ; nous y prenons la marche mesurée sur OpenStreetMap (`public/mesures/sorties.csv`), que personne n'a chronométrée non plus.
- Retards : seulement ceux des RER et des Transilien. Métro, tram, bus et TER sont supposés à l'heure, les trains supprimés aussi, et les retards sont estimés dans 67 gares sans horaires observés pour une ligne (RER A, B ou E) : la page d'un lieu ne le signale pas, la méthode oui. Avec des hypothèses plus dures, l'avance à prendre pour être à l'heure neuf jours sur dix change de plus de 5 min pour plus d'un trajet sur cinq (`outils/sensibilite.mjs`, 163 lieux).
- Loyers estimés, pas constatés, pour des appartements. L'ANIL les donne vides, au 3e trimestre 2025 ; nous ajoutons la hausse de l'indice de l'Insee (1,2 % jusqu'en octobre 2026), 15 % pour un meublé et 55 % de meublés quand cela vous est égal (étude de l'ANIL, deux minimums). Face à deux sites de location, sur 24 villes et arrondissements tirés au hasard et regardés une seule fois à la fin, l'écart médian va de −6 à +8 % selon la source et la taille, au lieu de +3 à +18 %. L'objectif (5 % au plus, aucune ville au-delà de 15 %) n'est tenu qu'en partie : les studios et Paris restent incertains, 123 Loger y étant 13 à 15 % au-dessus de nous pour une ou deux pièces. Détail dans la [méthode](https://akh041.github.io/deux-trajets-un-loyer/methode.html#preuve-loyers).
- Marche annoncée : quand le texte collé dit « à 5 min à pied du RER A », la page compare à la marche calculée et signale un écart net (`public/src/pied.mjs`). Seuil réglé sur une moitié de 399 itinéraires à pied de l'IGN ; sur l'autre, 9 alertes à tort pour 775 annonces simulées. Sans adresse, ce temps resserre la zone de recherche.
- Offres : une commune où l'ANIL a compté moins d'une annonce par mois à la taille cherchée (appartements vides, de janvier 2019 à septembre 2025) n'est pas proposée, sauf si rien d'autre ne convient. C'est une fréquence passée, sans les meublés, pas une disponibilité.
- « Environ 20 logements par mois » : un ordre de grandeur, d'après les emménagements du recensement de 2023 et nos loyers estimés, pour toute la commune (`outils/locations.py`). Ni les annonces du jour, ni le nombre de personnes qui cherchent. Les meublés et la part à votre budget n'ont pas été contrôlés sur une autre source.
- Plafond légal : à Paris, Plaine Commune et Est Ensemble, la page d'un lieu donne la fourchette du loyer de référence majoré de 2026, hors charges (`public/src/plafond.mjs`, tables de Loyer Conforme sous ODbL). Une annonce est dite au-dessus seulement si elle dépasse le plafond dans tous les cas possibles ; les charges et l'époque de l'immeuble sont prises en compte quand l'annonce les donne. Sinon, le loyer comparé compte les charges : ce n'est pas la preuve d'une infraction. Montants valables jusqu'à mai ou juin 2027 ; ensuite, la page ne garde que le lien vers le simulateur de l'État.
- Hors de Paris, un seul loyer estimé par commune : pas de différence entre quartiers. Dans Paris, l'écart entre quartiers vient des 14 zones de l'OLAP, appliqué au niveau de l'ANIL : une hypothèse contrôlée entre arrondissements (2 % d'écart médian), pas à l'intérieur.
- Pas de voiture. Le vélo ne compte que jusqu'à la gare, sur la page d'un lieu, quand il fait gagner au moins 4 min : ni relief, ni places de stationnement, et la liste est classée sans lui.

## Lancer en local

Il faut Node 22 ou plus récent. Il n'y a rien à installer ni à compiler.

```
node outils/servir.mjs 8123    # puis http://127.0.0.1:8123/
npm test
```

## Comment c'est fait

- `public/src/raptor.mjs` : algorithme RAPTOR sur le réseau retourné dans le temps, qui donne l'heure de départ la plus tardive depuis chaque arrêt, puis le trajet le moins pénible qui part à cette minute.
- `public/src/marche.mjs`, `rues.mjs` : marche par les rues d'OpenStreetMap, chargées par tuiles de 1 km autour des deux adresses.
- `public/src/compromis.mjs` : loyer selon la surface, front de Pareto, choix des propositions, ordre équilibré.
- `public/src/jours.mjs`, `retards.mjs` : les 60 jours de 2025 rejoués.
- `public/src/serre.mjs`, `codeur.mjs` : compression sans perte du réseau et des tables de marche, par un codeur arithmétique qui prédit chaque valeur (2,1 Mo en gzip, 1,0 Mo ainsi). Sans rien d’autre, la première proposition arrive en 11,8 s sur une ligne à 1,6 Mbit/s (150 ms de latence) ;
- `public/src/ebauche.mjs`, `outils/ebauche.mjs` : sur un réseau lent, une première réponse en 5,8 s, tirée d’un réseau réduit aux lignes et aux arrêts qui servent souvent (350 Ko au lieu de 1,3 Mo). Le calcul complet la remplace vers 15 s, soit 3 à 4 s plus tard que s’il était chargé seul. Sur 81 recherches au hasard, 80 ont la même première carte et aucune durée n’est trop courte. Elle ne sert que dans environ 450 carrés d’un kilomètre, à Paris et autour (le nombre bouge à chaque horaire), où l’outil a mesuré qu’elle est juste. Ailleurs, il lui manque des bus et la page attend le calcul complet.
- `public/src/ouvrier.mjs` : le calcul, dans un Web Worker. `page.mjs`, `villes.mjs`, `lieu.mjs`, `mesannonces.mjs` et `carte.mjs` : l'interface, avec MapLibre GL pour la carte.
- `public/src/graphique.mjs` : le loyer et le trajet moyen de chaque commune sur un graphique, à toucher ou au clavier. En noir, les communes de la liste ; en gris, les autres qui tiennent dans les limites demandées.
- `public/service.js`, `src/appareil.mjs` : le site gardé sur l'appareil. Chaque fichier est rangé sous son empreinte, écrite à la publication par `outils/version.mjs`, et vérifié à l'arrivée : une page ne mélange jamais deux versions des horaires. Une version plus récente prend la place au calcul suivant, sur le même lien.
- `outils/exemple.mjs` : l’exemple de l’accueil, calculé par le moteur et écrit dans `public/index.html`. Les trois villes sont les premières de la vraie liste qui ont une photo. `tests/exemple.test.mjs` relit la page et refait chaque durée, chaque loyer et chaque gain ; les horaires nouveaux le font réécrire.
- `outils/pages-villes.mjs` et `outils/fonds.mjs` : une page par ville, et le fond de sa petite carte, une image tirée du Plan IGN et dessinée d’avance. Les carrés et les repères sont posés dessus par la page.
- `outils/` : préparation des données. Chaque fichier commence par sa commande d'utilisation.

Pour reconstruire les données, il faut le GTFS d'Île-de-France Mobilités, un extrait OpenStreetMap de la région, les carreaux Filosofi 2021 de l'Insee, les indicateurs de loyers de l'ANIL et les résultats de l'OLAP pour Paris (L7501), et les codes postaux de geo.api.gouv.fr. `reseau.py` lit aussi `public/mesures/changements.csv`, pour séparer les quais d'une même gare, et `public/mesures/sorties.csv`, pour les temps de sortie corrigés. Lancer ensuite, dans l'ordre, `reseau.py`, `serrer.mjs`, `marche.mjs`, `lieux.py`, `acces.mjs` et `rues.mjs`. `retards.py` reporte ensuite sur chaque train les retards de 60 jours de 2025 (ART). À part, une fois par an : `locations.py`, avant `lieux.py`, compte les locations par commune d'après le recensement de l'Insee ; `plafonds.py` écrit les plafonds de loyer, d'après Loyer Conforme. `alentours-osm.mjs` puis `alentours.mjs`, après `rues.mjs`, cherchent dans OpenStreetMap les rives, parcs, bois et marchés à pied de chaque quartier.

## Renouvellement des horaires

`.github/workflows/horaires.yml` regarde chaque mercredi si l'horaire publié a plus de 25 jours. Si oui, il :

1. télécharge le GTFS du jour et choisit le dernier mardi en service normal ; pendant les vacances, il garde l'horaire en place ;
2. refait le réseau, les marches, les accès et les retards (`outils/actualiser.sh`). Les rues (24 décembre 2026) et les retards de 2025 viennent de la version [« entrees »](https://github.com/akh041/deux-trajets-un-loyer/releases/tag/entrees) ;
3. compare les durées aux précédentes depuis tous les lieux, vers 10 destinations (`outils/derive.mjs`), et s'arrête si elles changent trop ;
4. lance les tests, enregistre les données et publie.

Un échec laisse le site tel quel, et l'essai recommence la semaine suivante. Une nouvelle ligne, ou une ligne renommée, dans une gare dont les quais sont séparés arrête tout exprès : il faut alors compléter `public/mesures/changements.csv` à la main.

## Licences

Le code est sous licence MIT. Les données gardent les conditions de leurs sources (Licence Mobilités, ODbL, Licence Ouverte) : voir [public/donnees/LICENCE.md](public/donnees/LICENCE.md). MapLibre GL, dans `public/externe/`, est sous licence BSD. Chaque photo de `public/photos/` garde la licence choisie par son auteur : voir la page [Crédits photo](public/credits.html).
