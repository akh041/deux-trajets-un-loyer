// Lot 4 : 50 annonces fictives, écrites sans connaître les règles du lecteur.
export const LOT4 = [
  // 1
  { texte: `Appartement 2 pièces 38 m² - Paris 11e (75011)
• 3e étage sans ascenseur
• Séjour sur cour, cuisine équipée
• Rue Saint-Maur
• Métro Rue Saint-Maur (3 min à pied)
• Loyer : 1 240 € CC (dont 90 € de charges)
• Dépôt de garantie : 1 150 €
• DPE : D / GES : B`,
    loyer: 1240, ch: 'cc', m2: 38, adresse: 'rue Saint-Maur', gares: ['Rue Saint-Maur'], commune: '75111' },
  // 2
  { texte: `MONTREUIL (93100) - 127 rue de Paris. Dans une copropriété ravalée en 2021, au 2e étage, deux pièces de 43,27 m² (loi Carrez) comprenant entrée, séjour, cuisine séparée, chambre au calme, salle d'eau et WC. Chauffage individuel gaz. Métro Croix de Chavaux à 350 m. Loyer mensuel : 1 035 € + 75 € de provisions sur charges avec régularisation annuelle. Dépôt de garantie : 1 035 €. Honoraires à la charge du locataire : 562,51 € TTC dont 129,81 € pour l'état des lieux. Réf. 4471-L. Agence du Donjon, 12 avenue de Paris, 94300 Vincennes.`,
    loyer: 1110, ch: 'cc', m2: 43.27, adresse: '127 rue de Paris', gares: ['Croix de Chavaux'], commune: 'Montreuil' },
  // 3
  { texte: `loue studio 19m2 ivry sur seine, 690e cc, 5min metro mairie d'ivry, meublé, dispo 1er mars, pas sérieux s'abstenir`,
    loyer: 690, ch: 'cc', m2: 19, gares: ["Mairie d'Ivry"], commune: 'Ivry-sur-Seine' },
  // 4
  { texte: `Bonjour à tous, nous mettons en location l'appartement que nous avons habité pendant six ans, à Vanves, 31 rue Jean Bleuzen. Il fait 44 m2, il est au quatrième étage avec ascenseur et le soleil arrive vers 14 h dans le salon. Le loyer est de 980 euros par mois, plus 110 euros de charges qui comprennent l'eau froide, le chauffage collectif et la gardienne. On est à 2 minutes à pied du métro Malakoff - Plateau de Vanves, et il y a un très bon boulanger en bas. Nous préférons un bail d'au moins 2 ans. Visites le samedi matin.`,
    loyer: 1090, ch: 'cc', m2: 44, adresse: '31 rue Jean Bleuzen', gares: ['Malakoff - Plateau de Vanves'], commune: 'Vanves' },
  // 5
  { texte: `COURBEVOIE - BECON LES BRUYERES. RUE ARMAND SILVESTRE. BEAU 3 PIECES DE 61 M2 AU 5EME ETAGE AVEC BALCON DE 6 M2 ET CAVE. GARE DE BECON LES BRUYERES A 4 MN A PIED. LOYER 1.690,00 € CHARGES COMPRISES. LIBRE LE 15 FEVRIER. DOSSIER COMPLET EXIGE.`,
    loyer: 1690, ch: 'cc', m2: 61, adresse: 'rue Armand Silvestre', gares: ['Bécon-les-Bruyères'], commune: 'Courbevoie' },
  // 6
  { texte: `Charming furnished one-bedroom flat in Paris 15th arrondissement. 32 sqm, 4th floor with lift, fully equipped kitchen, washing machine, fibre internet. Address: 118 rue de Lourmel, 75015 Paris. Boucicaut metro station (line 8) is a 4-minute walk away. Rent: € 1,450 per month, all utilities included. Security deposit: € 2,600. Minimum stay 12 months. No agency fees.`,
    loyer: 1450, ch: 'cc', m2: 32, adresse: '118 rue de Lourmel', gares: ['Boucicaut'], commune: '75115' },
  // 7
  { texte: `Sartrouville, secteur pavillonnaire du Vieux Pays. Maison individuelle de 92 m² habitables sur un terrain clos de 310 m² : au rez-de-chaussée, séjour double de 31 m², cuisine, WC ; à l'étage, trois chambres (12, 11 et 9 m²) et salle de bains. Garage de 16 m² attenant. RER A et ligne L (gare de Sartrouville) à 15 minutes à pied. Loyer : 1 980 € hors charges. Le locataire prend à son nom l'eau, le gaz et l'électricité. Classe énergie E.`,
    loyer: 1980, ch: 'hc', m2: 92, commune: 'Sartrouville' },
  // 8
  { texte: `Colocation à Cachan : une chambre se libère dans notre appartement de 84 m² (4 pièces, 3 colocs, ambiance sympa mais studieuse). La chambre fait 12 m², meublée, avec bureau et placard. 540 € par mois tout compris (eau, élec, internet, assurance). RER B Arcueil-Cachan à 8 min à pied. Rue Guichard. Caution : 1 mois. On cherche quelqu'un pour le 1er avril !`,
    adresse: 'rue Guichard', gares: ['Arcueil-Cachan'], commune: 'Cachan' },
  // 9
  { texte: `Levallois-Perret, 54 rue Louis Rouquier, métro Anatole France (5 min à pied). Deux pièces de 36 m² au 1er étage sur rue, double vitrage, parquet. Loyer mensuel : 1 320 € hors charges. Les charges sont appelées chaque trimestre : 240 € par trimestre (eau froide, entretien, ordures ménagères). Dépôt de garantie : 1 320 €.`,
    loyer: 1400, ch: 'cc', m2: 36, adresse: '54 rue Louis Rouquier', gares: ['Anatole France'], commune: 'Levallois-Perret' },
  // 10
  { texte: `BOULOGNE-BILLANCOURT / 88 boulevard Jean Jaurès / 2P / 34 m² / 6e étage asc.
Loyer annuel : 15 600 € charges comprises, payable par douzièmes le 1er de chaque mois.
Métro Boulogne Jean Jaurès à 3 min.
Bail d'habitation classique de 3 ans, non meublé.`,
    loyer: 1300, ch: 'cc', m2: 34, adresse: '88 boulevard Jean Jaurès', gares: ['Boulogne Jean Jaurès'], commune: 'Boulogne-Billancourt' },
  // 11
  { texte: `BAISSE DE PRIX ! 1 150 € CC au lieu de 1 250 €. Bel appartement F2 de 45 m² en plein centre-ville de Saint-Denis (93200), rue Gabriel Péri, à 3 minutes à pied du métro Basilique de Saint-Denis. Cuisine américaine neuve, chambre avec dressing, salle de bain avec baignoire. Commerces et marché au pied de l'immeuble.`,
    loyer: 1150, ch: 'cc', m2: 45, adresse: 'rue Gabriel Péri', gares: ['Basilique de Saint-Denis'], commune: 'Saint-Denis' },
  // 12
  { texte: `Paris 18ème - 41 rue Custine - Studio de 26,10 m² Carrez, vide, 2e étage.
Loyer de base : 812,00 €/mois
Provision pour charges : 58,00 €/mois
Complément de loyer : 0 €
Loyer de référence : 26,10 €/m² - Loyer de référence majoré : 31,30 €/m² (soit 816,93 €)
Dépôt de garantie : 812,00 €
Honoraires TTC : 391,50 €
Métro : Château Rouge (4 min), Jules Joffrin (8 min)
Montant estimé des dépenses annuelles d'énergie pour un usage standard : entre 540 € et 780 €.`,
    loyer: 870, ch: 'cc', m2: 26.1, adresse: '41 rue Custine', gares: ['Château Rouge', 'Jules Joffrin'], commune: '75118' },
  // 13
  { texte: `Studio meublé 22 m2 refait à neuf, lumineux, kitchenette, salle d'eau avec wc, 750€ par mois, libre de suite. Garant demandé. Merci de me contacter par la messagerie du site.`,
    loyer: 750, ch: '?', m2: 22 },
  // 14
  { texte: `T2 Créteil | 41 m² | 1150€/mois | 7e étage | balcon | cave
Avenue du Général de Gaulle, à 7 min à pied du métro Créteil-Université.
Libre au 01/03. Animaux acceptés.`,
    loyer: 1150, ch: '?', m2: 41, adresse: 'avenue du Général de Gaulle', gares: ['Créteil-Université'], commune: 'Créteil' },
  // 15
  { texte: `Quartier latin, 73 rue Monge, Paris 5e. Studio meublé de 21 m² pour étudiant ou jeune actif : coin nuit en mezzanine, bureau, plaques, four, lave-linge. Loyer 960 € + forfait de charges 60 € (eau, chauffage, internet), sans régularisation. Dépôt de garantie deux mois hors charges. Place Monge à 2 min, Censier - Daubenton à 6 min à pied. Bail étudiant de 9 mois possible.`,
    loyer: 1020, ch: 'cc', m2: 21, adresse: '73 rue Monge', gares: ['Place Monge', 'Censier - Daubenton'], commune: '75105' },
  // 16
  { texte: `ISSY-LES-MOULINEAUX, rue Ernest Renan. Résidence récente avec gardien : 2/3 pièces de 52 m², séjour de 22 m² ouvrant sur loggia de 5 m². Loyer 1 480 € charges comprises (eau chaude et chauffage inclus). Possibilité de louer un parking en sous-sol en supplément : 95 €/mois. Métro Corentin Celton à 5 min à pied. Honoraires de location 676 €.`,
    loyer: 1480, ch: 'cc', m2: 52, adresse: 'rue Ernest Renan', gares: ['Corentin Celton'], commune: 'Issy-les-Moulineaux' },
  // 17
  { texte: `Duplex au bord du canal - Pantin
15 quai de l'Ourcq, derniers étages, sans vis-à-vis.
Surface loi Carrez 58,40 m², 71 m² au sol.
En bas : pièce de vie 27 m² avec cuisine ouverte. En haut : deux chambres sous les toits et salle d'eau.
1 590 € par mois dont 140 € de charges.
Transports : métro Église de Pantin 5 min à pied, RER E Pantin 12 min à pied.`,
    loyer: 1590, ch: 'cc', m2: 58.4, adresse: "15 quai de l'Ourcq", gares: ['Église de Pantin'], commune: 'Pantin' },
  // 18
  { texte: `Je loue mon F2 à Maisons-Alfort, avenue du Général Leclerc, 3ème étage. Séjour 18 m², chambre 11 m², cuisine 7 m², plus salle de bain et couloir (je n'ai pas la surface exacte, le diagnostiqueur passe la semaine prochaine). 995 € charges comprises. Le métro Maisons-Alfort - Les Juilliottes est à 6 minutes à pied. Pas d'agence, pas de frais.`,
    loyer: 995, ch: 'cc', adresse: 'avenue du Général Leclerc', gares: ['Maisons-Alfort - Les Juilliottes'], commune: 'Maisons-Alfort' },
  // 19
  { texte: `Asnières-sur-Seine - 3 pièces - 64,80 m²
Rue Maurice Bokanowski, immeuble pierre de taille, 2e étage.
Entrée 4,10 m² - Séjour 21,30 m² - Cuisine 8,20 m² - Chambre 1 : 13 m² - Chambre 2 : 11,40 m² - SDB 5,60 m² - WC 1,20 m²
Gare d'Asnières-sur-Seine à 8 minutes à pied (Saint-Lazare en 7 minutes).
Loyer : 1 395 € HC. Honoraires : 842,40 €. Dépôt de garantie : 1 395 €.`,
    loyer: 1395, ch: 'hc', m2: 64.8, adresse: 'rue Maurice Bokanowski', gares: ['Asnières-sur-Seine'], commune: 'Asnières-sur-Seine' },
  // 20
  { texte: `BAIL MOBILITÉ de 1 à 10 mois - 46 rue des Martyrs, 75009 Paris. 28 m² meublés avec goût, lit double, vraie cuisine, linge fourni. 1 380 € / mois tout inclus : électricité, chauffage, internet, assurance. Pas de dépôt de garantie (loi ELAN). Métros Saint-Georges (4 min à pied) et Pigalle (7 min à pied). Justificatif de mission, stage ou études demandé.`,
    loyer: 1380, ch: 'cc', m2: 28, adresse: '46 rue des Martyrs', gares: ['Saint-Georges', 'Pigalle'], commune: '75109' },
  // 21
  { texte: `Athis-Mons (91200), avenue François Mitterrand. 2 pièces de 44 m² avec place de stationnement extérieure. RER Juvisy à 10 min en bus, aéroport d'Orly à 8 min en voiture, Paris à 25 min par la N7. Loyer 790 € CC. Visite virtuelle disponible sur demande.`,
    loyer: 790, ch: 'cc', m2: 44, adresse: 'avenue François Mitterrand', commune: 'Athis-Mons' },
  // 22
  { texte: `Saint-Mandé, limite Vincennes et à deux pas du bois, aux portes de Paris 12e. Au 19 avenue du Général de Gaulle, dans un bel immeuble 1930, deux pièces de 47 m² avec parquet et moulures. Métro Saint-Mandé à 3 min à pied. Le loyer s'élève à 1 620 € par mois, charges et eau comprises. Disponible immédiatement.`,
    loyer: 1620, ch: 'cc', m2: 47, adresse: '19 avenue du Général de Gaulle', gares: ['Saint-Mandé'], commune: 'Saint-Mandé' },
  // 23
  { texte: `LE CHESNAY-ROCQUENCOURT, à 5 min de Versailles en voiture. Rue de Versailles, proche centre commercial. Appartement T3 de 57 m² en rez-de-jardin avec terrasse de 14 m². Gare Versailles Rive Droite à 18 min à pied. Loyer hors charges 1 265 €, charges mensuelles 135 €. Honoraires 741 € TTC. Notre agence : 8 rue de la Paroisse, 78000 Versailles.`,
    loyer: 1400, ch: 'cc', m2: 57, adresse: 'rue de Versailles', commune: 'Le Chesnay-Rocquencourt' },
  // 24
  { texte: `NEUILLY-SUR-SEINE - Rue de Longchamp
FR : Superbe 3 pièces de 75 m² entièrement rénové, 5e étage, double exposition. Loyer 2 950 € charges comprises. Métro Pont de Neuilly à 6 min à pied.
EN: Stunning fully renovated 2-bedroom apartment, 75 sqm (807 sq ft), 5th floor, dual aspect. Rent €2,950 including service charges. Pont de Neuilly metro 6 min walk.`,
    loyer: 2950, ch: 'cc', m2: 75, adresse: 'rue de Longchamp', gares: ['Pont de Neuilly'], commune: 'Neuilly-sur-Seine' },
  // 25
  { texte: `t2 bagneux 40m2 1010€ hc dispo de suite metro barbara 4mn a pied, 2e etg ss asc, cuisine equipee. dossier + garant svp`,
    loyer: 1010, ch: 'hc', m2: 40, gares: ['Barbara'], commune: 'Bagneux' },
  // 26
  { texte: `Référence : COL-0218
Ville : Colombes (92700)
Adresse : 62 rue Saint-Denis
Type : appartement 3 pièces
Surface habitable : 55,12 m²
Loyer hors charges : 1.150,00 €
Provisions sur charges : 85,00 €
Total mensuel : 1.235,00 €
Dépôt de garantie : 1.150,00 €
Honoraires locataire : 716,56 €
Transports : gare de Colombes, 7 min à pied
Consommation : 212 kWh/m²/an - Émissions : 41 kg CO2/m²/an`,
    loyer: 1235, ch: 'cc', m2: 55.12, adresse: '62 rue Saint-Denis', gares: ['Colombes'], commune: 'Colombes' },
  // 27
  { texte: `Clichy - 2 pièces 42 m² - 1 100 € CC
Situé rue Martre, à 4 min à pied du métro Mairie de Clichy, cet appartement au 3e étage offre un séjour avec cuisine ouverte, une chambre et une salle de douche. Cave en sous-sol.
Conditions financières : loyer de 1 180 € par mois charges comprises, dépôt de garantie d'un mois.`,
    m2: 42, adresse: 'rue Martre', gares: ['Mairie de Clichy'], commune: 'Clichy', doute: ['loyer', 'ch'] },
  // 28
  { texte: `Rueil-Malmaison, 155 avenue Paul Doumer : trois pièces de 66 m² au 4ème étage d'une résidence arborée. Séjour, deux chambres, cuisine équipée, cellier. Loyer 1 460 € CC, place de parking en sous-sol incluse. RER A Rueil-Malmaison à 20 min en bus. Écoles et collège à proximité. DPE C.`,
    loyer: 1460, ch: 'cc', m2: 66, adresse: '155 avenue Paul Doumer', commune: 'Rueil-Malmaison' },
  // 29
  { texte: `Studio à louer
Paris 20e
212 rue des Pyrénées

Surface
29 m²

Loyer hors charges
905 €

Charges
45 €

Étage
5/6

Métro
Gambetta, 4 min à pied`,
    loyer: 950, ch: 'cc', m2: 29, adresse: '212 rue des Pyrénées', gares: ['Gambetta'], commune: '75120' },
  // 30
  { texte: `Évry-Courcouronnes, boulevard de l'Yerres. À louer appartement F2 de 48 m² avec balcon, 6e étage avec ascenseur, vue dégagée. Loyer 870 € charges comprises (dont 120 € de charges : chauffage, eau chaude, gardien). RER D Évry-Courcouronnes à 8 min à pied. Garantie Visale acceptée. Frais d'agence 624 €.`,
    loyer: 870, ch: 'cc', m2: 48, adresse: "boulevard de l'Yerres", gares: ['Évry-Courcouronnes'], commune: 'Évry-Courcouronnes' },
  // 31
  { texte: `LES LILAS - rue de Paris - 2 pièces avec terrasse plein sud
Surface habitable : 49 m² ; terrasse : 14 m² ; surface pondérée : 56 m²
Loyer : 1 395 €/mois charges comprises
Métro Mairie des Lilas : 3 min à pied
Copropriété de 2016, BBC, local vélos.`,
    loyer: 1395, ch: 'cc', m2: 49, adresse: 'rue de Paris', gares: ['Mairie des Lilas'], commune: 'Les Lilas' },
  // 32
  { texte: `Paris XIIème, rue de Reuilly. Petit deux-pièces de 27,5 m², cour arborée, très calme, refait l'an dernier. Desservi par les stations Montgallet et Daumesnil. Loyer 1 090 € c.c., dépôt 1 020 €. Idéal personne seule.`,
    loyer: 1090, ch: 'cc', m2: 27.5, adresse: 'rue de Reuilly', gares: ['Montgallet', 'Daumesnil'], commune: '75112' },
  // 33
  { texte: `EXCLUSIVITÉ - Nogent-sur-Marne, centre-ville. Deux pièces de 51 m² au premier étage d'un petit immeuble : entrée avec placards, séjour, cuisine équipée, chambre sur jardin, salle de bains. RER E Nogent-Le Perreux à 4 min à pied, RER A Nogent-sur-Marne à 14 min à pied. 1 240 €/mois CC. Honoraires : 663 € dont 153 € d'état des lieux. Réf. NM-88. Cabinet Rive Est, 3 boulevard de Strasbourg, 75010 Paris, ouvert du lundi au samedi.`,
    loyer: 1240, ch: 'cc', m2: 51, gares: ['Nogent-Le Perreux'], commune: 'Nogent-sur-Marne' },
  // 34
  { texte: `Le Marais, Paris 3e, rue de Bretagne : appartement meublé de 25 m² pour séjours courts. 480 € la semaine, 85 € la nuit en basse saison, tarif au mois sur demande. Métro Filles du Calvaire à 4 min à pied. Ménage de fin de séjour : 50 €.`,
    m2: 25, adresse: 'rue de Bretagne', gares: ['Filles du Calvaire'], commune: '75103' },
  // 35
  { texte: `Étudiants plateau de Saclay : studio 18 m² à Palaiseau, rue de Paris, dans maison divisée en 4 logements. 610€ charges comprises (eau, chauffage, internet). APL possible, environ 190 € selon situation. RER B Palaiseau-Villebon à 9 min à pied, puis Châtelet en 35 min. Machine à laver commune.`,
    loyer: 610, ch: 'cc', m2: 18, adresse: 'rue de Paris', gares: ['Palaiseau-Villebon'], commune: 'Palaiseau' },
  // 36
  { texte: `Idéal colocation ! Villejuif, avenue de Paris, 4 pièces de 82 m² meublé : 3 chambres de 11, 12 et 13 m², salon, 2 salles d'eau. Loyer total 2 100 € charges comprises, soit 700 € par personne. Bail unique avec clause de solidarité. Métro Villejuif Léo Lagrange à 5 min à pied.`,
    loyer: 2100, ch: 'cc', m2: 82, adresse: 'avenue de Paris', gares: ['Villejuif Léo Lagrange'], commune: 'Villejuif' },
  // 37
  { texte: `ARGENTEUIL CENTRE - 2P - 39 M² - BOULEVARD HELOISE - LOYER 780 € HC / 860 € CC - GARE D'ARGENTEUIL 6 MIN A PIED - 11 MIN DE ST LAZARE EN TRAIN - DG 780 € - HONO 507 €`,
    loyer: 860, ch: 'cc', m2: 39, adresse: 'boulevard Héloïse', gares: ['Argenteuil'], commune: 'Argenteuil' },
  // 38
  { texte: `Versailles, quartier Saint-Louis. Rue d'Anjou, au deuxième étage d'un immeuble du XVIIIe siècle, appartement de caractère de 46 m² Carrez (49,5 m² au sol) : tomettes, poutres, cheminée décorative. Gare de Versailles Chantiers à 9 min à pied, Versailles Château Rive Gauche à 10 min à pied. Loyer de 1 190 euros mensuels charges comprises. Location vide, bail 3 ans.`,
    loyer: 1190, ch: 'cc', m2: 46, adresse: "rue d'Anjou", gares: ['Versailles Chantiers', 'Versailles Château Rive Gauche'], commune: 'Versailles' },
  // 39
  { texte: `Choisy-le-Roi (94), avenue Anatole France, F3 58 m², 2 chambres, loggia fermée.
Loyer : 1 050 € par mois hors charges
Charges : 1 080 € par an, réparties sur 12 mois
Taxe d'ordures ménagères comprise dans les charges
RER C Choisy-le-Roi : 7 min à pied`,
    loyer: 1140, ch: 'cc', m2: 58, adresse: 'avenue Anatole France', gares: ['Choisy-le-Roi'], commune: 'Choisy-le-Roi' },
  // 40
  { texte: `Retraités, nous louons un deux-pièces de cinquante mètres carrés (50 m²) à Fontenay-sous-Bois, avenue de la République. Le loyer est de mille cent cinquante euros par mois, charges comprises. La gare de Val de Fontenay est à 8 minutes à pied. Nous habitons l'immeuble et cherchons une personne calme et non fumeuse.`,
    loyer: 1150, ch: 'cc', m2: 50, adresse: 'avenue de la République', gares: ['Val de Fontenay'], commune: 'Fontenay-sous-Bois' },
  // 41
  { texte: `Suresnes, 38 bd Henri Sellier. Studio avec alcôve, 35 m², 8e étage, vue tour Eiffel. 1 150 euros par mois. Tram T2 Suresnes Longchamp à 6 min à pied. Vue par RDV uniquement.`,
    loyer: 1150, ch: '?', m2: 35, adresse: '38 boulevard Henri Sellier', gares: ['Suresnes Longchamp'], commune: 'Suresnes' },
  // 42
  { texte: `Massy, avenue de Paris, dans résidence sécurisée de 2012 : T3 de 54 m² avec parking souterrain (indissociable du logement).
- loyer : 1 010 €
- charges : 130 €
- parking : 60 €
- total à payer chaque mois : 1 200 €
Gare Massy-Palaiseau (RER B, RER C, TGV) à 5 min à pied.`,
    loyer: 1200, ch: 'cc', m2: 54, adresse: 'avenue de Paris', gares: ['Massy-Palaiseau'], commune: 'Massy' },
  // 43
  { texte: `2 pièces 35 m² Saint-Ouen-sur-Seine
Aux Puces ! 22 rue du Docteur Bauer, bel appartement traversant d'environ 40 m² avec parquet, cuisine dînatoire et chambre sur cour. Métro Garibaldi à 3 min à pied. Loyer 1 050 € charges comprises. Disponible mi-avril.`,
    loyer: 1050, ch: 'cc', adresse: '22 rue du Docteur Bauer', gares: ['Garibaldi'], commune: 'Saint-Ouen-sur-Seine', doute: ['m2'] },
  // 44
  { texte: `Deux studios disponibles dans le même immeuble à Vitry-sur-Seine, rue Édouard Til : l'un de 20 m² à 640 € CC, l'autre de 26 m² à 760 € CC. Tous deux meublés, douche et WC privatifs. Gare de Vitry-sur-Seine (RER C) à 9 min à pied. Précisez dans votre message lequel vous intéresse.`,
    adresse: 'rue Édouard Til', gares: ['Vitry-sur-Seine'], commune: 'Vitry-sur-Seine', doute: ['loyer', 'ch', 'm2'] },
  // 45
  { texte: `Apartement 2 piece a louer noisy le grand, 43 m2, 4eme etage avec asenseur, cuisine equipé, balcon. a 5 min a pied du rer noisy le grand mont d'est et du centre comercial arcades. loyer 895 euro charge comprise. caution 1 mois. libre debut mars`,
    loyer: 895, ch: 'cc', m2: 43, gares: ["Noisy-le-Grand Mont d'Est"], commune: 'Noisy-le-Grand' },
  // 46
  { texte: `SCEAUX - Rue Houdan, au cœur de la zone piétonne. Appartement familial de 70 m², trois pièces, parfait état, au 2e étage d'une petite copropriété. RER B Sceaux à 6 min à pied. Loyer : nous consulter. Honoraires charge locataire : 910 € TTC, état des lieux inclus. Estimation des coûts annuels d'énergie : entre 1 120 € et 1 560 €.`,
    m2: 70, adresse: 'rue Houdan', gares: ['Sceaux'], commune: 'Sceaux' },
  // 47
  { texte: `Meudon Bellevue, 24 route des Gardes. Maison de ville sur trois niveaux, 105 m² habitables, jardin de 200 m², sous-sol de 40 m² avec buanderie. Quatre chambres, deux salles de bains, cheminée. À 5 min à pied de la gare de Bellevue (Montparnasse en 14 min) et à 12 min à pied du tram T2 Meudon-sur-Seine. Loyer 2 750 € par mois hors charges. Location non meublée, disponible en juin.`,
    loyer: 2750, ch: 'hc', m2: 105, adresse: '24 route des Gardes', gares: ['Gare de Bellevue'], commune: 'Meudon' },
  // 48
  { texte: `Hauts de Belleville, Paris 19e / 20e, rue de Belleville. Deux pièces mansardé de 33 m² Carrez, 6e sans ascenseur, vue sur les toits. Métro Jourdain à 2 min à pied. 1 175 € par mois charges comprises. Préavis en cours, visites à partir du 10.`,
    loyer: 1175, ch: 'cc', m2: 33, adresse: 'rue de Belleville', gares: ['Jourdain'], doute: ['commune'] },
  // 49
  { texte: `a louer melun centre F3 62 m² rue saint aspais, 830€ + 70€ de charges, 1er etage, refait neuf, gare de melun 9 min a pied, pas de frais d agence`,
    loyer: 900, ch: 'cc', m2: 62, adresse: 'rue Saint Aspais', gares: ['Melun'], commune: 'Melun' },
  // 50
  { texte: `Cergy (95000) • boulevard de l'Oise • studio meublé • 24 m² • 640 €/mois charges comprises, hors électricité (compter environ 45 € par mois) • RER A Cergy Préfecture à 650 m • RER A Cergy Saint-Christophe à 2,4 km • résidence avec digicode et parking libre`,
    loyer: 640, ch: 'cc', m2: 24, adresse: "boulevard de l'Oise", gares: ['Cergy Préfecture'], commune: 'Cergy' },
];
