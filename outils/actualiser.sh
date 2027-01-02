#!/usr/bin/env bash
# Refait les données qui dépendent des horaires. usage : bash outils/actualiser.sh gtfs.zip
# Il faut construit/rues-0.5-0.2.bin et construit/entrees/passages.npz (version « entrees » du dépôt). FILS : calculs lourds en même temps.
# Rues, loyers et population ne changent pas. Sans mardi convenable, rien n'est touché.
set -euo pipefail
cd "$(dirname "$0")/.."
export PYTHONUTF8=1; FILS=${FILS:-2}; gtfs=$1; D=public/donnees; C=construit
ensemble() { xargs -P "$FILS" -I{} bash -c '{}'; } # une commande par ligne ; échoue si l'une échoue
for f in $C/rues-0.5-0.2.bin $C/entrees/passages.npz; do [ -f $f ] || { echo "manque $f"; exit 1; }; done
choix=$(python -I outils/horaire.py choisir "$gtfs")
[ -n "$choix" ] || exit 0
read -r jour courses <<< "$choix"; courses=${courses%$'\r'}; echo "horaire du $jour, $courses courses"
mkdir -p $C/avant/soir $C/soir; cp $D/*.gz $D/*.serre $C/avant/; cp $D/soir/*.gz $D/soir/*.serre $C/avant/soir/
ensemble <<< "python -I outils/reseau.py '$gtfs' $C/reseau.bin $jour 5 10 > $C/reseau.log
PERIODE=soir python -I outils/reseau.py '$gtfs' $C/soir/reseau.bin $jour 17.5 23 > $C/soir/reseau.log"
tail -qn 2 $C/reseau.log $C/soir/reseau.log
for p in matin soir; do echo "PERIODE=$p node outils/serrer.mjs"; done | ensemble
for p in matin soir; do for i in 0 1 2; do echo "PERIODE=$p node outils/marche.mjs - 900 $i/3"; done; done | ensemble
for p in matin soir; do echo "PERIODE=$p node outils/marche.mjs assembler 300"; done | ensemble
for p in matin soir; do for i in 0 1 2 3; do echo "PERIODE=$p node outils/acces.mjs - $i/4"; done; done | ensemble
for p in matin soir; do echo "PERIODE=$p node outils/acces.mjs assembler"; echo "PERIODE=$p node outils/rues.mjs - --portes=1"; done | ensemble
for p in matin soir; do echo "PERIODE=$p node outils/velo.mjs coder"; done | ensemble
node outils/ebauche.mjs
python -I outils/retards.py $C/entrees/passages.npz $C $D public/mesures/retards-2025.csv > $C/retards.log; grep -E 'jours|écart maximal' $C/retards.log
node outils/exemple.mjs
node outils/pages-villes.mjs
node outils/derive.mjs $C/avant
python -I outils/horaire.py dater "$jour" "$courses"
