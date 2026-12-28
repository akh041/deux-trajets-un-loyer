# Deux trajets, un loyer

Où habiter à deux en Île-de-France quand on ne travaille pas au même endroit, et combien de loyer coûte chaque minute de trajet gagnée par l'un ou par l'autre.

**Le site : https://akh041.github.io/deux-trajets-un-loyer/**

![La carte et les propositions pour La Défense et Champs-sur-Marne](apercu.png)

Indiquez deux adresses de travail, une surface, un logement vide, meublé ou peu importe, et un loyer maximum. Le site calcule les deux trajets du matin depuis chaque carré habité de 200 m, écarte les lieux battus à la fois sur le loyer et sur les deux trajets, et propose au plus 15 lieux parmi ceux qui restent. Il nomme celui à visiter d'abord : le plus petit total, loyer et trajets réunis, selon ce que vaut une minute pour chacun, avec l'écart au suivant et les valeurs qui changeraient ce choix. Une case ajoute le retour du soir : les lieux sont alors comparés sur la moyenne de l'aller et du retour. Chaque fiche donne aussi la durée tenue 1 fois sur 2 et celle tenue 9 fois sur 10 quand l'heure varie, la durée d'un mauvais jour (retards compris), et un réglage compare les lieux sur l'une ou l'autre. Soixante vrais jours de 2025 sont rejoués avec les retards de chaque RER et Transilien : la fiche donne les jours à l'heure (à 5 min près) et la marge à prendre, et prévient quand un autre lieu fait mieux la plupart des jours. « Et ici ? » juge une annonce, à sa propre surface : ses deux trajets, son loyer face à l'estimation de la commune, et les lieux qui font mieux. Jusqu'à douze annonces se comparent dans un seul lien, avec la valeur de la minute de trajet à partir de laquelle chacune devient le bon choix. Chacune peut porter un nom, l'adresse web de l'annonce et un état (à visiter, vue, écartée) ; une annonce écartée ne compte plus dans la comparaison. A et B peuvent aussi dire chacun ce que valent pour eux une minute et un m² : le tableau montre le choix de l'un, celui de l'autre, le choix à deux et ce qu'il coûte à chacun. La recherche est gardée dans le navigateur ; les annonces d'un lien reçu peuvent y être ajoutées, et rien n'y est remplacé sans le demander. Tout le calcul se fait dans le navigateur, sans serveur ni compte.

« Et ici ? » juge une annonce : collez son texte, la page y lit le loyer, la surface et le lieu, et montre le passage d'où vient chaque valeur. Sans adresse, elle calcule tous les endroits possibles autour des gares et dans la commune citées, donne une fourchette, et ne rend un verdict que s'il est le même partout. Face à d'autres annonces, elle dit si celle-ci est en tête ou derrière où qu'elle soit, sinon dans combien de cas (`public/src/floues.mjs`, égal à un examen de tous les placements). Le texte reste dans le navigateur ; seule l'adresse trouvée part chez l'IGN.

## Ce qui est vérifié

| Quoi | Comparé à | Résultat |
|---|---|---|
| Durées de porte à porte, arrivée avant 9 h | OpenTripPlanner 2.10, 496 trajets tirés au hasard | écart médian 0,5 min, 9 sur 10 sous 5,5 min, pire 26,8 min |
| Durées depuis le centre du carré, comme sur le site | la même référence, 387 trajets | écart médian 1,4 min, 9 sur 10 sous 6,1 min |
| Trajets d'une annonce, depuis son adresse exacte (30 min de marche au plus) | OpenTripPlanner, les mêmes 496 trajets | écart médian 0,5 min, 9 sur 10 sous environ 5,7 min, 1 trajet introuvable |
| Retour, départ à 18 h, de porte à porte | OpenTripPlanner, les mêmes adresses en sens inverse, 494 trajets | écart médian 0,5 min, 9 sur 10 sous 4,5 min, pire 31,0 min |
| Recherche d'horaires | méthode naïve, 168 673 trajets le matin et 184 774 le soir | 0 écart |
| Trajet le moins pénible à départ égal (un changement compte comme 5 min à pied) | méthode naïve, 111 trajets le matin et 189 le soir | 0 écart |
| Durées selon l'heure (« 1 fois sur 2 », « 9 fois sur 10 ») | recherche complète refaite à chacune des 13 heures, 224 304 durées | 0 écart |
| Jours rejoués avec les retards réels | méthodes naïves, 5 jours, 66 trajets suivis | 0 écart |
| Trajets à vélo jusqu'à la gare, puis en train | méthode naïve essayant toutes les gares, 100 adresses, avec et sans retour | 0 écart |
| Temps à vélo, de porte à porte | OpenTripPlanner, deux tirages de 100 trajets, mêmes vitesses | écart médian 0,7 min dans les deux, 5,8 au pire |
| Choix des lieux non battus | force brute, 2 000 petits cas, 4 recherches réelles et 2 avec le retour | 0 écart |
| Locations vides par an, par commune (recensement de l'Insee) | annonces comptées par l'ANIL, communes à 50 locations par an ou plus : 317 pour les T1 et T2, 278 pour les T3 et plus | à un facteur 2 près dans 93 % des communes ; total de l'ANIL 10 % plus bas |

OpenTripPlanner a reçu de nous les temps de marche dans les gares (entre quais, et vers la rue pour dix d'entre elles) : cette comparaison ne les juge pas. S'il garde les temps de sortie publiés, 9 écarts du matin sur 10 restent sous 6,1 min au lieu de 5,5. Certains des trajets du matin ont servi à corriger le moteur : ce n'est pas une validation sur des cas jamais vus. Ceux du soir n'ont servi à aucune correction, mais ils relient les mêmes adresses. La [page de méthode](https://akh041.github.io/deux-trajets-un-loyer/methode.html) détaille les écarts et les limites, et `public/mesures/` les donne trajet par trajet.

## Limites principales

- Horaires théoriques d'un seul mardi, dont le site donne la date. Les comparaisons ci-dessus ont été faites sur celui du 12 janvier 2027 et ne sont pas refaites à chaque renouvellement.
- Changer de train dans une grande gare : les horaires publiés ne disent pas combien de temps sépare les quais. Nous l'avons calculé sur les couloirs et escaliers d'OpenStreetMap pour 127 changements dans 72 gares (`public/mesures/changements.csv`). Personne ne les a chronométrés, et 20 sont estimés en tout ou partie.
- Sortir d'une gare : le temps publié est calculé à vol d'oiseau depuis un seul point. Dans dix gares, ce point est à 80 m ou plus des quais d'une partie des lignes (200 m pour le RER A à la gare de Lyon) ; nous y prenons la marche mesurée sur OpenStreetMap (`public/mesures/sorties.csv`), que personne n'a chronométrée non plus.
- Retards : seulement ceux des RER et des Transilien. Métro, tram, bus et TER sont supposés à l'heure, les trains supprimés aussi, et les retards sont estimés dans 67 gares sans horaires observés pour une ligne (RER A, B ou E) ; chaque fiche concernée le signale. Avec des hypothèses plus dures, la marge change de plus de 5 min pour plus d'un trajet sur cinq (`outils/sensibilite.mjs`, 92 lieux) ; le nombre de jours où un autre lieu fait mieux change de plus de 5 pour 9 % des lieux.
- Loyers estimés, pas constatés, pour des appartements. L'ANIL les donne vides, au 3e trimestre 2025 ; nous ajoutons la hausse de l'indice de l'Insee (1,2 % jusqu'en octobre 2026), 15 % pour un meublé et 55 % de meublés quand cela vous est égal (étude de l'ANIL, deux minimums). Face à deux sites de location, sur 24 villes et arrondissements tirés au hasard et regardés une seule fois à la fin, l'écart médian va de −6 à +8 % selon la source et la taille, au lieu de +3 à +18 %. L'objectif (5 % au plus, aucune ville au-delà de 15 %) n'est tenu qu'en partie : les studios et Paris restent incertains, 123 Loger y étant 13 à 15 % au-dessus de nous pour une ou deux pièces. Détail dans la [méthode](https://akh041.github.io/deux-trajets-un-loyer/methode.html#preuve-loyers).
- Marche annoncée : quand le texte collé dit « à 5 min à pied du RER A », la page compare à la marche calculée et signale un écart net (`public/src/pied.mjs`). Seuil réglé sur une moitié de 399 itinéraires à pied de l'IGN ; sur l'autre, 9 alertes à tort pour 775 annonces simulées. Sans adresse, ce temps resserre la zone de recherche.
- Calage : dès trois annonces collées avec loyer et surface, la page montre leur écart avec les loyers estimés et propose d'en reprendre une part sur tous les loyers (`public/src/calage.mjs`). Essayé sur des annonces simulées seulement ; il aide quand nos loyers sont loin du marché et ajoute environ 2 % d'erreur en moyenne quand ils étaient justes.
- Offres : une commune où l'ANIL a compté moins d'une annonce par mois à la taille cherchée (appartements vides, de janvier 2019 à septembre 2025) passe à part, en bas de la liste. C'est une fréquence passée, sans les meublés, pas une disponibilité.
- « Environ 20 logements par mois » : un ordre de grandeur, d'après les emménagements du recensement de 2023 et nos loyers estimés, pour toute la commune (`outils/locations.py`). Ni les annonces du jour, ni le nombre de personnes qui cherchent. Les meublés et la part à votre budget n'ont pas été contrôlés sur une autre source.
- Plafond légal : à Paris, Plaine Commune et Est Ensemble, chaque fiche donne la fourchette du loyer de référence majoré de 2026, hors charges (`public/src/plafond.mjs`, tables de Loyer Conforme sous ODbL). Une annonce est dite au-dessus seulement si elle dépasse le plafond dans tous les cas possibles ; les charges et l'époque de l'immeuble sont prises en compte quand l'annonce les donne. Sinon, le loyer comparé compte les charges : ce n'est pas la preuve d'une infraction. Montants valables jusqu'à mai ou juin 2027 ; ensuite, la page ne garde que le lien vers le simulateur de l'État.
- Hors de Paris, un seul loyer estimé par commune : pas de différence entre quartiers. Dans Paris, l'écart entre quartiers vient des 14 zones de l'OLAP, appliqué au niveau de l'ANIL : une hypothèse contrôlée entre arrondissements (2 % d'écart médian), pas à l'intérieur.
- Pas de voiture. Le vélo ne compte que jusqu'à la gare, pour une annonce jugée dans « Et ici ? » : ni relief, ni places de stationnement, ni retards, et le verdict reste sans vélo.
- Les durées « 1 fois sur 2 » et « 9 fois sur 10 » décrivent les horaires théoriques d'un mardi, pendant l'heure qui précède l'arrivée et celle qui suit le départ, pas les retards.

## Lancer en local

Il faut Node 22 ou plus récent. Il n'y a rien à installer ni à compiler.

```
node outils/servir.mjs 8123    # puis http://127.0.0.1:8123/
npm test
```

## Comment c'est fait

- `public/src/raptor.mjs` : algorithme RAPTOR sur le réseau retourné dans le temps, qui donne l'heure de départ la plus tardive depuis chaque arrêt, puis le trajet le moins pénible qui part à cette minute.
- `public/src/marche.mjs`, `rues.mjs` : marche par les rues d'OpenStreetMap, chargées par tuiles de 1 km autour des deux adresses.
- `public/src/compromis.mjs` : loyer selon la surface, front de Pareto, choix des propositions, lieu à visiter d'abord, prix de la minute.
- `public/src/jours.mjs`, `retards.mjs` : les 60 jours de 2025 rejoués.
- `public/src/serre.mjs`, `codeur.mjs` : compression sans perte du réseau et des tables de marche, par un codeur arithmétique qui prédit chaque valeur (2,1 Mo en gzip, 1,0 Mo ainsi). Sur une ligne à 1,6 Mbit/s, la première proposition arrive en 11 s.
- `public/src/ouvrier.mjs` : le calcul, dans un Web Worker. `page.mjs` et `carte.mjs` : l'interface, avec MapLibre GL.
- `outils/` : préparation des données. Chaque fichier commence par sa commande d'utilisation.

Pour reconstruire les données, il faut le GTFS d'Île-de-France Mobilités, un extrait OpenStreetMap de la région, les carreaux Filosofi 2021 de l'Insee, les indicateurs de loyers de l'ANIL et les résultats de l'OLAP pour Paris (L7501), et les codes postaux de geo.api.gouv.fr. `reseau.py` lit aussi `public/mesures/changements.csv`, pour séparer les quais d'une même gare, et `public/mesures/sorties.csv`, pour les temps de sortie corrigés. Lancer ensuite, dans l'ordre, `reseau.py`, `serrer.mjs`, `marche.mjs`, `lieux.py`, `acces.mjs` et `rues.mjs`. `retards.py` reporte ensuite sur chaque train les retards de 60 jours de 2025 (ART). À part, une fois par an : `locations.py`, avant `lieux.py`, compte les locations par commune d'après le recensement de l'Insee ; `plafonds.py` écrit les plafonds de loyer, d'après Loyer Conforme.

## Renouvellement des horaires

`.github/workflows/horaires.yml` regarde chaque mercredi si l'horaire publié a plus de 25 jours. Si oui, il :

1. télécharge le GTFS du jour et choisit le dernier mardi en service normal ; pendant les vacances, il garde l'horaire en place ;
2. refait le réseau, les marches, les accès et les retards (`outils/actualiser.sh`). Les rues (24 décembre 2026) et les retards de 2025 viennent de la version [« entrees »](https://github.com/akh041/deux-trajets-un-loyer/releases/tag/entrees) ;
3. compare les durées aux précédentes depuis tous les lieux, vers 10 destinations (`outils/derive.mjs`), et s'arrête si elles changent trop ;
4. lance les tests, enregistre les données et publie.

Un échec laisse le site tel quel, et l'essai recommence la semaine suivante. Une nouvelle ligne, ou une ligne renommée, dans une gare dont les quais sont séparés arrête tout exprès : il faut alors compléter `public/mesures/changements.csv` à la main.

## Licences

Le code est sous licence MIT. Les données gardent les conditions de leurs sources (Licence Mobilités, ODbL, Licence Ouverte) : voir [public/donnees/LICENCE.md](public/donnees/LICENCE.md). MapLibre GL, dans `public/externe/`, est sous licence BSD.
