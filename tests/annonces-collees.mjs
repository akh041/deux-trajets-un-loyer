// Textes d'annonces ÉCRITS POUR CE TEST : aucun n'est copié d'un site, les biens et les agences n'existent pas.
// Ils imitent les façons d'écrire courantes et les pièges connus (honoraires, dépôt, loyer de référence, adresse de l'agence, « à 20 min de Paris »).
// Réponses attendues : loyer (le total charges comprises s'il se lit ou se calcule), ch : cc (comprises), hc (hors charges), ? (pas dit) ;
// m2 ; adresse (voie, avec son numéro s'il est dit) ; gares données à pied à 10 min au plus, ou sans durée ; commune (nom, ou code pour Paris).
// Premier passage sur des textes jamais utilisés pour écrire les règles (champs justes ; valeurs fausses prises sans alerte) :
// moitié mise de côté 175 sur 180 ; 1. Second lot 144 sur 150 ; 1. Lot de pièges 92 sur 100 ; 5. Les règles ont été corrigées après chacun :
// les tests d'aujourd'hui, tous justes, ne mesurent donc plus rien d'indépendant. Même auteur pour les textes et les règles, aucune vraie annonce.
// Un champ absent = la lecture doit le laisser vide. doute : champs où le texte est ambigu, à signaler.
const L = []
const A = (texte, attendu) => L.push({ texte: texte.trim(), ...attendu })

A(`Appartement 2 pièces 42 m² - 1 150 € CC
14 rue Oberkampf, 75011 Paris
Au 3e étage sans ascenseur, bel appartement lumineux comprenant entrée, séjour, chambre, cuisine équipée. Métro Oberkampf à 3 min.
Dépôt de garantie : 1 050 €. Honoraires locataire : 630 €.`, { loyer: 1150, ch: 'cc', m2: 42, adresse: '14 rue Oberkampf', gares: ['Oberkampf'], commune: '75111' })
A(`Loue T2 de 38m2 à Montreuil, proche métro Croix de Chavaux (5 min à pied). Loyer 890€ + 70€ de charges. Libre de suite. Pas d'agence svp.`, { loyer: 960, ch: 'cc', m2: 38, gares: ['Croix de Chavaux'], commune: 'Montreuil' })
A(`MASSY - 3 PIECES - 63,20 M2 - 1290 EUROS PAR MOIS CHARGES COMPRISES
A 8 MN A PIED DU RER MASSY-PALAISEAU, DANS RESIDENCE RECENTE, APPARTEMENT AVEC BALCON DE 7 M2, CAVE ET PARKING. DISPONIBLE LE 1ER MARS.`, { loyer: 1290, ch: 'cc', m2: 63.2, gares: ['Massy - Palaiseau'], commune: 'Massy' })
A(`Studio meublé 21 m² Paris 15e
Loyer : 845 €/mois hors charges
Charges : 55 €/mois (eau, chauffage collectif)
Dépôt de garantie : 1 690 €
Loyer de référence majoré : 38,9 €/m². Complément de loyer : 0 €.
Métro Convention (ligne 12)`, { loyer: 900, ch: 'cc', m2: 21, gares: ['Convention'], commune: '75115' })
A(`Bonjour, je loue mon appart de 55m² à Ivry sur Seine, 1.100€ cc. Il y a deux chambres, une cuisine ouverte sur le salon (24 m² à eux deux) et une cave. La mairie d'Ivry est à 6 minutes à pied (ligne 7).
Me contacter au 06 39 98 12 34`, { loyer: 1100, ch: 'cc', m2: 55, commune: 'Ivry-sur-Seine' })
A(`Location appartement 3 pièces Boulogne-Billancourt (92100)
1 780 € par mois charges comprises, dont 180 € de charges (régularisation annuelle)
Surface : 64 m²
27 avenue Victor Hugo
Honoraires à la charge du locataire : 960 € TTC dont 192 € pour l'état des lieux.
Réf. 2045871`, { loyer: 1780, ch: 'cc', m2: 64, adresse: '27 avenue Victor Hugo', commune: 'Boulogne-Billancourt' })
A(`Particulier loue 2P 40m² env. rue des Martyrs, Paris 9ème, 4è étage ascenseur, parquet moulures cheminée. 1450 € HC / mois. Métros Pigalle et Saint-Georges au pied de l'immeuble.`, { loyer: 1450, ch: 'hc', m2: 40, adresse: 'rue des Martyrs', gares: ['Pigalle', 'Saint-Georges'], commune: '75109' })
A(`Dans une résidence calme et sécurisée d'Antony, à 25 minutes de Paris par le RER B, beau 2 pièces de 47 m² avec balcon.
Loyer 1 020 € charges comprises.
Agence du Parc, 3 place de la Résistance, 92160 Antony - 01 99 00 45 45`, { loyer: 1020, ch: 'cc', m2: 47, commune: 'Antony' })
A(`COLOCATION : chambre de 12 m² dans un appartement de 85 m² à Villejuif, 3 colocs, 560€ tout compris (internet, élec). Métro Villejuif - Léo Lagrange à 4 min à pied.`, { gares: ['Villejuif - Léo Lagrange'], commune: 'Villejuif', doute: ['loyer', 'm2'] })
A(`Vends appartement 2 pièces 44 m² Vincennes, 415 000 €, charges de copropriété 160 €/mois, taxe foncière 890 €. RER Vincennes 5 min à pied.`, { m2: 44, gares: ['Vincennes'], commune: 'Vincennes', doute: ['loyer'] })
A(`T3 meublé 58 m2 Courbevoie Bécon
Loyer hors charges 1 390,00 €
Provision pour charges 145,00 €
Total mensuel 1 535,00 €
Dépôt de garantie 2 780,00 €
Honoraires de location 870,00 €`, { loyer: 1535, ch: 'cc', m2: 58, commune: 'Courbevoie' })
A(`Appt 2 pièces à louer - 750 euros
Melun centre, 5 min à pied de la gare, direct Gare de Lyon en 25 min. 39 m2, double vitrage, chauffage individuel gaz.`, { loyer: 750, ch: '?', m2: 39, gares: ['Melun'], commune: 'Melun', doute: ['loyer'] })
A(`À louer, 8 rue du Général Leclerc, 94270 Le Kremlin-Bicêtre : deux-pièces de 36 m² loi Carrez au 2e étage, 980 € / mois charges incluses. À deux pas du métro Le Kremlin-Bicêtre. Visites samedi matin.`, { loyer: 980, ch: 'cc', m2: 36, adresse: '8 rue du Général Leclerc', gares: ['Le Kremlin-Bicêtre'], commune: 'Le Kremlin-Bicêtre' })
A(`Charmant studio 75018
23m² - 5ème étage
790€ cc
Quartier Jules Joffrin, commerces, écoles, marché. Idéal étudiant ou jeune actif.`, { loyer: 790, ch: 'cc', m2: 23, commune: '75118' })
A(`Saint-Denis Pleyel, T2 neuf 41 m² dans résidence 2024, balcon 6 m², parking en sous-sol. 1 080 € CC (hors parking, 80 €). Au pied du métro Saint-Denis Pleyel, lignes 13 et 14.`, { loyer: 1080, ch: 'cc', m2: 41, gares: ['Saint-Denis - Pleyel'], commune: 'Saint-Denis' })
A(`Paris XIe, proche Bastille, 2 pièces 35 m², refait à neuf, 1 320 € charges comprises. Au calme sur cour. Dossier solide exigé : revenus 3 fois le loyer soit 3 960 €.`, { loyer: 1320, ch: 'cc', m2: 35, commune: '75111' })
A(`Maison 90 m² avec jardin de 300 m² à Bois-Colombes, 2 300 €/mois. Séjour 30 m², 3 chambres (14, 12 et 10 m²). Garage. À 7 min à pied de la gare de Bois-Colombes.`, { loyer: 2300, ch: '?', m2: 90, gares: ['Bois-Colombes'], commune: 'Bois-Colombes', doute: ['loyer'] })
A(`2 pièces - 45 m² - Créteil
Entre 950 et 1 000 € selon durée du bail, charges comprises
Métro Créteil - Université`, { m2: 45, gares: ['Créteil - Université'], commune: 'Créteil', doute: ['loyer'] })
A(`Bel appartement familial de quatre pièces, 82 m2, avenue de Paris à Versailles, à 10 min à pied de la gare Versailles Chantiers. Loyer : 1950 € + 210 € charges = 2160 €.`, { loyer: 2160, ch: 'cc', m2: 82, adresse: 'avenue de Paris', gares: ['Versailles Chantiers'], commune: 'Versailles' })
A(`F2 a louer aubervilliers 93300, 40 m2, 850 euros cc, metro fort d'aubervilliers 10 min a pieds, pas serieux s'abstenir`, { loyer: 850, ch: 'cc', m2: 40, gares: ["Fort d'Aubervilliers"], commune: 'Aubervilliers' })
A(`Studio 18m² Rue de Vaugirard 75006, 720€/mois + 45€ charges. Kitchenette, douche, wc séparés. Proche Luxembourg et Odéon.`, { loyer: 765, ch: 'cc', m2: 18, adresse: 'rue de Vaugirard', commune: '75106' })
A(`Nogent-sur-Marne, secteur gare RER E. Dans immeuble de standing, 3 pièces de 67 m² au sol (61,4 m² Carrez). Loyer mensuel charges comprises : 1 640 €. Honoraires : 13 €/m².`, { loyer: 1640, ch: 'cc', m2: 61.4, commune: 'Nogent-sur-Marne' })
A(`Je sous-loue mon T1 bis de 31 m² du 1er mars au 30 juin, 41 bd Voltaire Paris 11. 990 euros par mois, charges et wifi inclus.`, { loyer: 990, ch: 'cc', m2: 31, adresse: '41 boulevard Voltaire', commune: '75111' })
A(`Cergy Le Haut, appartement 3 pièces 60 m², loyer 930 € dont 130 € de provisions sur charges. RER A Cergy le Haut à 300 m. Parking inclus.`, { loyer: 930, ch: 'cc', m2: 60, gares: ['Cergy le Haut'], commune: 'Cergy' })
A(`Appartement T2 Asnières-sur-Seine
Prix : 1 095 €
Charges comprises : oui
Surface habitable : 43 m²
Classe énergie : D. Montant estimé des dépenses annuelles d'énergie : entre 740 € et 1 050 €.
Ligne J, gare d'Asnières à 6 minutes à pied`, { loyer: 1095, ch: 'cc', m2: 43, gares: ['Asnières-sur-Seine'], commune: 'Asnières-sur-Seine' })
A(`Location Le Raincy, 2 pièces, 48 m², refait. 870 €/mois C.C. Gare RER E Le Raincy Villemomble Montfermeil 12 min à pied ou bus 5 min.`, { loyer: 870, ch: 'cc', m2: 48, commune: 'Le Raincy' })
A(`Cherche locataire sérieux pour un 2 pièces à Vitry. 900 €, 42 m². Tram T9 au bas de l'immeuble.`, { loyer: 900, ch: '?', m2: 42, commune: 'Vitry-sur-Seine', doute: ['loyer'] })
A(`Joli duplex 3P Pantin Hoche - 68 m² (54 m² Carrez) - 1 490 € CC - 11 rue Hoche`, { loyer: 1490, ch: 'cc', adresse: '11 rue Hoche', commune: 'Pantin', doute: ['m2'] })
A(`Levallois-Perret : T2 meublé, 1 380 €/mois CC, 37 m². Métro Anatole France, ligne 3, à 200 mètres. Frais d'agence 555 €. Garantie 2 500 €.`, { loyer: 1380, ch: 'cc', m2: 37, gares: ['Anatole France'], commune: 'Levallois-Perret' })
A(`À LOUER PARIS 20EME - GAMBETTA
2 PIECES 33M² - 1060€ H.C. - 1125€ C.C.
CHAUFFAGE ELECTRIQUE - DPE E
METRO GAMBETTA A 2 MIN`, { loyer: 1125, ch: 'cc', m2: 33, gares: ['Gambetta'], commune: '75120' })
A(`T4 de 78 m² à Argenteuil, 4 minutes de la gare du Val d'Argenteuil à pied. 1 240 € tout compris sauf électricité. Libre au 15/02/2027.`, { loyer: 1240, ch: 'cc', m2: 78, gares: ["Val d'Argenteuil"], commune: 'Argenteuil' })
A(`Grand 2 pièces, 50 m², quartier Mairie de Clichy. Loyer nu : 1 130 €, charges : 95 €, soit 1 225 € par mois. 92110 Clichy.`, { loyer: 1225, ch: 'cc', m2: 50, commune: 'Clichy' })
A(`Paris, 2 pièces 40 m², 1 400 € cc, à côté des Buttes-Chaumont, métro Botzaris.`, { loyer: 1400, ch: 'cc', m2: 40, gares: ['Botzaris'], doute: ['commune'] })
A(`Appartement à louer
Localisation : Évry-Courcouronnes
Pièces : 3
Surface : 62 m2
Loyer CC : 895 €
Garantie : 790 €
Transports : RER D Évry-Courcouronnes Centre, bus 401`, { loyer: 895, ch: 'cc', m2: 62, gares: ['Évry-Courcouronnes'], commune: 'Évry-Courcouronnes' })
A(`Location F3 66 m² 5 allée des Tilleuls 77420 Champs-sur-Marne. 1.050,00 € CC. RER A Noisy-Champs à 9 min à pied.`, { loyer: 1050, ch: 'cc', m2: 66, adresse: '5 allée des Tilleuls', gares: ['Noisy - Champs'], commune: 'Champs-sur-Marne' })
A(`Bonjour, nous quittons notre deux-pièces de 44 mètres carrés à Issy-les-Moulineaux et cherchons quelqu'un pour reprendre le bail. Le loyer est de 1 210 euros, charges comprises. Métro Mairie d'Issy à 3 minutes. Contact par mail.`, { loyer: 1210, ch: 'cc', m2: 44, gares: ["Mairie d'Issy"], commune: 'Issy-les-Moulineaux' })
A(`Studio étudiant 17,5m² à Orsay, 5 min à pied du RER B Orsay-Ville, 590€ charges comprises, APL possible (environ 180 €).`, { loyer: 590, ch: 'cc', m2: 17.5, gares: ['Orsay Ville'], commune: 'Orsay' })
A(`Puteaux, La Défense à 8 min à pied. T2 46 m² avec vue Seine, piscine dans la résidence. 1 560 € (charges, chauffage et eau chaude inclus). 2 mois de dépôt.`, { loyer: 1560, ch: 'cc', m2: 46, commune: 'Puteaux' })
A(`Appartement de 3 pièces à Choisy-le-Roi. Surface 59 m². Loyer : nous consulter.`, { m2: 59, commune: 'Choisy-le-Roi', doute: ['loyer'] })
A(`2P 34m² 1190€cc 75012 Daumesnil. Rue de Reuilly. 1er étage, clair. 3 mois de garantie demandés`, { loyer: 1190, ch: 'cc', m2: 34, adresse: 'rue de Reuilly', commune: '75112' })
A(`Loue 2 pièces Saint-Ouen 1 020 € CC ; 3 pièces même immeuble 1 390 € CC. Respectivement 39 et 57 m². Métro Mairie de Saint-Ouen.`, { gares: ['Mairie de Saint-Ouen'], commune: 'Saint-Ouen-sur-Seine', doute: ['loyer', 'm2'] })
A(`Appartement 52 m² à Meaux, centre historique, 2 chambres. 780 € par mois plus 60 € de provision de charges. Gare de Meaux à 10 minutes à pied, Paris-Est en 25 minutes.`, { loyer: 840, ch: 'cc', m2: 52, gares: ['Meaux'], commune: 'Meaux' })
A(`Fontenay-sous-Bois / limite Vincennes, 2 pièces de 41 m². Loyer CC 1 090 €. RER A Fontenay-sous-Bois 6 min à pied, Vincennes 12 min à pied.`, { loyer: 1090, ch: 'cc', m2: 41, gares: ['Fontenay-sous-Bois'], commune: 'Fontenay-sous-Bois', doute: ['commune'] })
A(`T2 rénové, 129 avenue Jean Jaurès, 75019 Paris. 38,45 m². Loyer de base 1 010 € ; complément de loyer 0 € ; charges 75 € ; total 1 085 €. Loyer de référence : 25,3 €/m², majoré : 30,4 €/m².`, { loyer: 1085, ch: 'cc', m2: 38.45, adresse: '129 avenue Jean Jaurès', commune: '75119' })
A(`Sceaux, résidence étudiante, studios de 19 à 27 m² à partir de 680 € par mois. RER B Robinson.`, { gares: ['Robinson'], commune: 'Sceaux', doute: ['loyer', 'm2'] })
A(`Dispo mi janvier appart 2 pieces 43m carré Bagnolet, m° Gallieni 7mn. 1000e cc par mois. pas de frais`, { loyer: 1000, ch: 'cc', m2: 43, gares: ['Gallieni'], commune: 'Bagnolet' })
A(`Pontoise - Appartement T3 - 57 m²
Loyer : 845 € HC
Gare de Pontoise (H, J et RER C) accessible en 4 min à pied
Diffusé par Cabinet Rivoli, 88 rue de Rivoli, 75004 Paris`, { loyer: 845, ch: 'hc', m2: 57, gares: ['Pontoise'], commune: 'Pontoise' })
A(`Maisons-Alfort, à 2 pas de l'école vétérinaire, 2 pièces de 40m2 au 4e et dernier étage, 1 015 euros/mois, eau froide comprise, chauffage électrique individuel. Métro École Vétérinaire de Maisons-Alfort.`, { loyer: 1015, ch: '?', m2: 40, gares: ['École Vétérinaire de Maisons-Alfort'], commune: 'Maisons-Alfort', doute: ['loyer'] })
A(`Parking à louer Paris 14e, box fermé 13 m², 130 €/mois. Métro Alésia.`, { gares: ['Alésia'], commune: '75114', doute: ['loyer', 'm2'] })
A(`Superbe loft de 95 m2 aux Lilas. Loyer mensuel 2 450€, dont charges 200€. 3 rue de Paris. Métro Mairie des Lilas à deux minutes.`, { loyer: 2450, ch: 'cc', m2: 95, adresse: '3 rue de Paris', gares: ['Mairie des Lilas'], commune: 'Les Lilas' })
A(`Location appartement Montrouge 2 pièces 1 230 € 40 m²
Loyer 1 230 € /mois
charges comprises
+ 1 pièce de rangement de 4 m²
Station Mairie de Montrouge ou Châtillon-Montrouge, 9 min à pied chacune`, { loyer: 1230, ch: 'cc', m2: 40, gares: ['Mairie de Montrouge', 'Châtillon Montrouge'], commune: 'Montrouge' })
A(`Appart Colombes 3 pcs 61 m² 1 180 € net CC, baisse de prix ! (ancien loyer 1 260 €). Gare de Colombes 8 min à pied.`, { loyer: 1180, ch: 'cc', m2: 61, gares: ['Colombes'], commune: 'Colombes' })
A(`Rare ! Île Saint-Louis, 75004, deux pièces de charme, 39 m², 1 890 € charges comprises, quai de Bourbon. Métro Pont Marie.`, { loyer: 1890, ch: 'cc', m2: 39, adresse: 'quai de Bourbon', gares: ['Pont Marie (Cité des Arts)'], commune: '75104' })
A(`Location saisonnière : 2 pièces de 35 m² à Paris 10e, 720 € la semaine, 2 100 € le mois, ménage 60 €. Gare de l'Est à 5 min à pied.`, { m2: 35, gares: ["Gare de l'Est"], commune: '75110', doute: ['loyer'] })
A(`Bail mobilité, T2 38 m2 Bobigny, 920 €/mois CC, tram T1 et métro 5 Bobigny Pablo Picasso à 6 min`, { loyer: 920, ch: 'cc', m2: 38, gares: ['Bobigny Pablo Picasso'], commune: 'Bobigny' })
A(`Étampes, 3 pièces 65 m² duplex, 770€ charges comprises. RER C à 15 min en voiture, bus à la porte.`, { loyer: 770, ch: 'cc', m2: 65, commune: 'Étampes' })
A(`Proche Porte de Versailles, à Vanves, 2 pièces de 42 m². Loyer : 1 160 € par mois (charges comprises : 90 €). T3a à 4 min, Malakoff - Plateau de Vanves à 7 min à pied.`, { loyer: 1160, ch: 'cc', m2: 42, gares: ['Malakoff - Plateau de Vanves'], commune: 'Vanves', })
A(`Deux pièces, Paris 17e, rue Legendre. 36 m2, 3e sans asc. 1 270 € + 80 €. Métro Brochant 4 min.`, { loyer: 1350, ch: 'cc', m2: 36, adresse: 'rue Legendre', gares: ['Brochant'], commune: '75117', doute: ['loyer'] })
A(`Rueil Malmaison : grand studio de 32 m² + terrasse 15 m², 860 € CC, RER A Rueil-Malmaison à 1,2 km. Chien accepté.`, { loyer: 860, ch: 'cc', m2: 32, commune: 'Rueil-Malmaison' })
A(`Appartement 2 pièces à Corbeil-Essonnes, 40 m2. Loyer charges comprises 690€. Loyer hors charges 620€. RER D.`, { loyer: 690, ch: 'cc', m2: 40, commune: 'Corbeil-Essonnes' })
A(`Location vide - Saint-Germain-en-Laye - T3 70 m² - rue au Pain - 1 720 € cc - 5 min à pied RER A Saint-Germain-en-Laye - garant exigé - taxe ordures ménagères 160 €/an`, { loyer: 1720, ch: 'cc', m2: 70, adresse: 'rue au Pain', gares: ['Saint-Germain-en-Laye'], commune: 'Saint-Germain-en-Laye' })
A(`6 bis, rue Pasteur - Juvisy sur Orge - F2 - 46 m² - 815 € charges comprises - gare RER C/D à 350 m`, { loyer: 815, ch: 'cc', m2: 46, adresse: '6 bis rue Pasteur', gares: ['Juvisy'], commune: 'Juvisy-sur-Orge' })
A(`Beau T3 64m² proche Montparnasse. 1 850 € CC. Balcon. Visite sur RDV au 01.99.00.11.22`, { loyer: 1850, ch: 'cc', m2: 64, doute: ['commune'] })
A(`Noisy-le-Grand Mont d'Est, 3 pièces 65,8 m², 1175 € + 125 € de charges soit 1300 € cc, box possible en sus 70 €. À 3 min à pied du RER Noisy-le-Grand Mont d'Est, 20 min de Châtelet.`, { loyer: 1300, ch: 'cc', m2: 65.8, gares: ["Noisy-le-Grand Mont d'Est"], commune: 'Noisy-le-Grand' })
A(`Quartier de l'Europe, 75008, 2 pièces 49 m² à 1.790 €/mois CC. 21, rue de Constantinople. Métros Europe et Villiers.`, { loyer: 1790, ch: 'cc', m2: 49, adresse: '21 rue de Constantinople', gares: ['Europe', 'Villiers'], commune: '75108' })
A(`Coloc possible ! T3 de 62 m² à Bourg-la-Reine, deux chambres égales. 1 480 € cc pour l'appartement, soit 740 € par personne. RER B Bourg-la-Reine 5 min à pied.`, { loyer: 1480, ch: 'cc', m2: 62, gares: ['Bourg-la-Reine'], commune: 'Bourg-la-Reine' })
A(`appartement 1 chambre villeneuve saint georges 45 metres carres 780 eur par mois toutes charges comprises gare rer d 5 minutes a pied`, { loyer: 780, ch: 'cc', m2: 45, gares: ['Villeneuve-Saint-Georges'], commune: 'Villeneuve-Saint-Georges' })
A(`Neuf ! Résidence livrée en 2026 à Bussy-Saint-Georges, T2 de 44 m², 1 040 € CC. Première mise en location. 2 avenue du Général de Gaulle. À 11 minutes à pied du RER A.`, { loyer: 1040, ch: 'cc', m2: 44, adresse: '2 avenue du Général de Gaulle', commune: 'Bussy-Saint-Georges' })
A(`Location 2 pièces PARIS 13 - 1 210 €
Loyer charges comprises 1 210 €
Loyer hors charges 1 110 €
Charges locatives 100 €
Dépôt de garantie 1 110 €
Honoraires TTC à la charge du locataire 555 €
Surface 37 m²
Quartier Butte aux Cailles, métro Corvisart à 400 m`, { loyer: 1210, ch: 'cc', m2: 37, gares: ['Corvisart'], commune: '75113' })
A(`Montreuil sous Bois 2p de 41m², 1050 € charges non comprises, 7 rue de l'Église, m° Mairie de Montreuil (ligne 9) à 200m`, { loyer: 1050, ch: 'hc', m2: 41, adresse: "7 rue de l'Église", gares: ['Mairie de Montreuil'], commune: 'Montreuil' })
A(`Échange HLM : je propose un F3 de 63 m² à Sarcelles, 520 € cc, contre F4 à Saint-Denis ou Épinay-sur-Seine. Gare de Garges - Sarcelles à 10 min à pied.`, { loyer: 520, ch: 'cc', m2: 63, gares: ['Garges - Sarcelles'], doute: ['commune'] })
A(`T2 bis 47 m², Charenton-le-Pont, 1 345 euros mensuels, charges de 110 euros comprises. À mi-chemin des métros Liberté et Charenton - Écoles. Gardien, ascenseur.`, { loyer: 1345, ch: 'cc', m2: 47, gares: ['Liberté', 'Charenton - Écoles'], commune: 'Charenton-le-Pont' })
// --- Second lot, écrit après le premier passage sur la moitié mise de côté et avant de corriger les règles : jamais utilisé pour les écrire
const PREMIER_LOT = L.length
A(`T3 Meudon-la-Forêt 65 m² - 1 280 € CC - tram T6 Meudon-la-Forêt à 5 min - parking privatif compris`, { loyer: 1280, ch: 'cc', m2: 65, gares: ['Meudon-la-Forêt'], commune: 'Meudon' })
A(`Je loue un F2 de 44 m2 au Perreux sur Marne, 5 min à pied du RER E Nogent Le Perreux. Loyer 1030 euros + 60 euros de charges par mois. Un mois de caution.`, { loyer: 1090, ch: 'cc', m2: 44, gares: ['Nogent - Le Perreux'], commune: 'Le Perreux-sur-Marne' })
A(`PARIS 14 - DENFERT ROCHEREAU
Rue Daguerre, dans un immeuble ancien, 2 pièces de 32,80 m² au 5e étage sans ascenseur.
Loyer mensuel : 1 175 € charges comprises (dont 65 € de provisions sur charges).
Dépôt de garantie : 1 110 €
Honoraires de visite, dossier et bail : 393,60 €
Honoraires d'état des lieux : 98,40 €`, { loyer: 1175, ch: 'cc', m2: 32.8, adresse: 'rue Daguerre', commune: '75114' })
A(`A louer T2 40m² Gennevilliers. Loyer 780 hors charges, 850 charges comprises. Metro Les Courtilles 8 min à pied.`, { m2: 40, gares: ['Les Courtilles'], commune: 'Gennevilliers', doute: ['loyer'] })
A(`Poissy (78300), 3 pièces, 58 m² + cave 6 m² + balcon 5 m². 1 010 €/mois charges comprises. À 9 min à pied de la gare (RER A, ligne J).`, { loyer: 1010, ch: 'cc', m2: 58, gares: ['Poissy'], commune: 'Poissy' })
A(`Appartement T2 Paris 13e Place d'Italie, 43 m², loyer 1 395 euros, provisions pour charges 105 euros comprises. Lignes 5, 6 et 7 en bas.`, { loyer: 1395, ch: 'cc', m2: 43, commune: '75113' })
A(`2 pièces à Malakoff, entre les stations Malakoff - Rue Étienne Dolet et Malakoff - Plateau de Vanves. 38 m², 1 120 € cc.`, { loyer: 1120, ch: 'cc', m2: 38, gares: ['Malakoff - Rue Étienne Dolet', 'Malakoff - Plateau de Vanves'], commune: 'Malakoff' })
A(`T4 73 m² Vélizy-Villacoublay, 1 510 € + 160 € de charges. Tram T6 à 3 min. Paris Montparnasse en 30 minutes.`, { loyer: 1670, ch: 'cc', m2: 73, commune: 'Vélizy-Villacoublay' })
A(`Bonjour, colocataire recherché pour appart de 74 m² à Cachan, loyer total 1 500 €, votre part 500 € cc. RER B Arcueil-Cachan.`, { gares: ['Arcueil - Cachan'], commune: 'Cachan', doute: ['loyer'], m2: 74 })
A(`F3 Savigny le temple 61m2 820€ CC, 15 min a pied gare RER D Savigny le Temple Nandy ou bus`, { loyer: 820, ch: 'cc', m2: 61, commune: 'Savigny-le-Temple' })
A(`Studette 9,5 m² Paris 16e, 75116, avenue Victor Hugo, 6e étage, WC sur le palier. 520 € charges comprises. Métro Victor Hugo.`, { loyer: 520, ch: 'cc', m2: 9.5, adresse: 'avenue Victor Hugo', gares: ['Victor Hugo'], commune: '75116' })
A(`17 bis avenue de la République
94300 VINCENNES
Appartement 2 pièces 45,12 m²
Loyer mensuel CC 1 410,00 €
Dont charges 120,00 €
DPE : D  GES : D
Contact : Immobilière du Château, 5 rue de Fontenay, 94300 Vincennes`, { loyer: 1410, ch: 'cc', m2: 45.12, adresse: '17 bis avenue de la République', commune: 'Vincennes' })
A(`Joli T2 à Houilles centre, 41 m². 920€ par mois, charges comprises. La gare RER A est à 4 minutes à pied, La Défense à 10 min, Châtelet à 20 min.`, { loyer: 920, ch: 'cc', m2: 41, gares: ['Houilles - Carrières-sur-Seine'], commune: 'Houilles' })
A(`Appartement 3 pièces 70m² - Paris 12e / Saint-Mandé. 2 050 € CC. Métro Saint-Mandé à 6 min à pied.`, { loyer: 2050, ch: 'cc', m2: 70, gares: ['Saint-Mandé'], doute: ['commune'] })
A(`Loue à Torcy 2 pièces 43 m², 860 € charges comprises, et place de parking 50 €. RER A Torcy 7 min.`, { loyer: 860, ch: 'cc', m2: 43, gares: ['Torcy'], commune: 'Torcy' })
A(`Suresnes, coteaux, vue tour Eiffel ! Deux pièces 48 m² avec terrasse de 10 m². 1 499 € CC/mois. Tramway T2 Belvédère à 5 min à pied, ligne L Suresnes Mont-Valérien 8 min à pied.`, { loyer: 1499, ch: 'cc', m2: 48, gares: ['Belvédère', 'Suresnes Mont-Valérien'], commune: 'Suresnes' })
A(`Location T1 27 m² Champigny sur Marne 695 € charges comprises (eau, chauffage) - RER A Champigny à 10 minutes à pied - disponible 1er février - 1 mois de garantie 640 €`, { loyer: 695, ch: 'cc', m2: 27, gares: ['Champigny'], commune: 'Champigny-sur-Marne' })
A(`Un trois-pièces lumineux de 60 m², exposé sud, boulevard de la Villette, 75010 Paris. Loyer : 1 640 €. Charges : 110 €. Colonel Fabien à 3 min, Belleville à 5 min.`, { loyer: 1750, ch: 'cc', m2: 60, adresse: 'boulevard de la Villette', commune: '75110' })
A(`Garges-lès-Gonesse - appartement 4 pièces - 75m2 - 1.080€ cc - proche écoles et commerces - 7 rue des Lilas`, { loyer: 1080, ch: 'cc', m2: 75, adresse: '7 rue des Lilas', commune: 'Garges-lès-Gonesse' })
A(`Loft atypique 110 m² Montreuil Bas, 5 min Croix de Chavaux et 10 min Robespierre. 2 600 euros cc. Rue de Paris. Verrière, hauteur sous plafond 4 m.`, { loyer: 2600, ch: 'cc', m2: 110, adresse: 'rue de Paris', commune: 'Montreuil' })
A(`2 pièces 39 m² Clamart gare, 1 095 € CC. Ligne 15 : ouverture prévue. Train N : Montparnasse en 8 minutes.`, { loyer: 1095, ch: 'cc', m2: 39, commune: 'Clamart' })
A(`Beau 2 pièces, 36 m², à 5 min de la gare de Lyon à pied. 1 300 € cc.`, { loyer: 1300, ch: 'cc', m2: 36, gares: ['Gare de Lyon'], doute: ['commune'] })
A(`Appartement 50 m² Rosny sous Bois, 990 euros par mois + charges. RER E Rosny Bois-Perrier 6 mn à pied.`, { loyer: 990, ch: 'hc', m2: 50, gares: ['Rosny - Bois-Perrier'], commune: 'Rosny-sous-Bois' })
A(`Location meublée Neuilly, 2 pièces 51 m², 2 100 € CC. Métro Les Sablons à 200 m.`, { loyer: 2100, ch: 'cc', m2: 51, gares: ['Les Sablons'], doute: ['commune'] })
A(`T2 au 12 rue Jules Guesde à Ivry-sur-Seine, 39 m² : loyer 905 €, charges 85 €, total 990 €. Disponible dès le 01/02/2027. Tél. 06 39 98 00 17.`, { loyer: 990, ch: 'cc', m2: 39, adresse: '12 rue Jules Guesde', commune: 'Ivry-sur-Seine' })
A(`Appartement de 2 pièces situé au 2e étage, 41 m², Chelles, quartier gare. Loyer 795 € par mois toutes charges comprises. Pas de frais d'agence. 24 rue Gambetta.`, { loyer: 795, ch: 'cc', m2: 41, adresse: '24 rue Gambetta', commune: 'Chelles' })
A(`Studio 20 m² Saint-Denis, métro Basilique de Saint-Denis 3 min. Loyer 650 € CC au lieu de 690 €.`, { loyer: 650, ch: 'cc', m2: 20, gares: ['Basilique de Saint-Denis'], commune: 'Saint-Denis' })
A(`Grand T2 à Arcueil (94110) 49m2 loyer cc : 1 075€ / hc : 990€. RER B Laplace 5min à pied`, { loyer: 1075, ch: 'cc', m2: 49, gares: ['Laplace'], commune: 'Arcueil' })
A(`Appartement à Montigny-le-Bretonneux, face à la gare de Saint-Quentin-en-Yvelines. 3 pièces, 68 m². 1 230 € charges comprises.`, { loyer: 1230, ch: 'cc', m2: 68, gares: ['Saint-Quentin en Yvelines - Montigny-le-Bretonneux'], commune: 'Montigny-le-Bretonneux' })
A(`Paris 18ème arrondissement, rue Ordener, deux pièces de 34 m², au 1er. 1 180 € c.c. Métros Marcadet - Poissonniers et Jules Joffrin à moins de 5 minutes à pied.`, { loyer: 1180, ch: 'cc', m2: 34, adresse: 'rue Ordener', gares: ['Marcadet - Poissonniers', 'Jules Joffrin'], commune: '75118' })
// --- Troisième lot, tourné vers les pièges, écrit de la même façon avant les corrections tirées du second
const DEUX_LOTS = L.length
A(`Appartement T4 Bondy, 81 m², 1 260 € CC. À 6 min à pied de la gare de Bondy. Écoles à proximité, Paris Gare du Nord direct par le RER E.`, { loyer: 1260, ch: 'cc', m2: 81, gares: ['Bondy'], commune: 'Bondy' })
A(`Paris 5e, 4 rue Monge, 2 pièces de 31 m² au 4e sur rue. 1 365 € charges comprises. Station Cardinal Lemoine à 2 min.`, { loyer: 1365, ch: 'cc', m2: 31, adresse: '4 rue Monge', gares: ['Cardinal Lemoine'], commune: '75105' })
A(`Location 3 pièces Alfortville
Loyer : 1 240 €/mois
dont provision sur charges : 140 €
Surface : 56,7 m²
Étage : 6/8
Année de construction : 1974
Honoraires : 737,10 € (dont état des lieux 170,10 €)
RER D Maisons-Alfort - Alfortville : 7 min à pied`, { loyer: 1240, ch: 'cc', m2: 56.7, gares: ['Maisons-Alfort - Alfortville'], commune: 'Alfortville' })
A(`Urgent T2 Drancy 38m2 800€ + charges 90€ + parking 40€ optionnel. Tram T1 Hôpital Avicenne.`, { loyer: 890, ch: 'cc', m2: 38, gares: ['Hôpital Avicenne'], commune: 'Drancy' })
A(`Je cherche un 2 pièces à Montreuil ou Vincennes, 40 m² minimum, budget 1 200 € maximum charges comprises.`, { doute: ['loyer', 'm2', 'commune'] })
A(`Maison de ville 105 m² sur terrain de 220 m², Le Vésinet, 2 890 € + 60 € de charges. RER A Le Vésinet - Centre, 8 min.`, { loyer: 2950, ch: 'cc', m2: 105, gares: ['Le Vésinet - Centre'], commune: 'Le Vésinet' })
A(`T2 Bagneux, 40 m² : 1 045 € cc jusqu'au 31 mars, puis 1 075 € cc. Métro Lucie Aubrac 5 min à pied.`, { m2: 40, gares: ['Bagneux - Lucie Aubrac'], commune: 'Bagneux', doute: ['loyer'] })
A(`Deux appartements disponibles rue de la Convention (Paris 15) : 32 m² à 1 150 € et 45 m² à 1 520 €, charges comprises.`, { adresse: 'rue de la Convention', commune: '75115', doute: ['loyer', 'm2'] })
A(`Appartement 3P à Saint-Mandé, 59 m². Loyer 1 720 € CC. Angle rue Jeanne d'Arc et avenue de Liège. Métro Bérault à 9 min à pied.`, { loyer: 1720, ch: 'cc', m2: 59, gares: ['Bérault'], commune: 'Saint-Mandé', doute: ['adresse'] })
A(`Nanterre université, studio 24 m² résidence 2019, 710 € charges comprises, électricité 35 €/mois en plus. RER A Nanterre - Université 4 min.`, { loyer: 710, ch: 'cc', m2: 24, gares: ['Nanterre - Université'], commune: 'Nanterre' })
A(`Viroflay, rive droite, 2/3 pièces de 54 m² avec jardin privatif 40 m². 1 290 euros charges comprises. Écrire à l'agence des Arcades, 14 rue Royale, Versailles.`, { loyer: 1290, ch: 'cc', m2: 54, commune: 'Viroflay' })
A(`Appartement meublé 47 m², 10 avenue de Versailles, Paris 16ème, 1 980 € cc, à 20 min de Versailles en voiture. Métro Mirabeau.`, { loyer: 1980, ch: 'cc', m2: 47, adresse: '10 avenue de Versailles', gares: ['Mirabeau'], commune: '75116' })
A(`Villiers sur Marne, T3 62 m2 (loi carrez : 61,8 m2), 990€ cc, gare rer E à 1km`, { loyer: 990, ch: 'cc', m2: 61.8, commune: 'Villiers-sur-Marne' })
A(`Beau studio de 25m² situé à deux rues de la mairie de Clamart. Loyer 780€, eau comprise, charges 40€. Proche tous commerces.`, { loyer: 820, ch: 'cc', m2: 25, commune: 'Clamart' })
A(`Appartement 44 m² - Fresnes - loyer 895 € - charges 120 € - T 2 - Bus 187 vers Porte d'Orléans, RER B La Croix de Berny à 15 min à pied`, { loyer: 1015, ch: 'cc', m2: 44, commune: 'Fresnes' })
A(`2 pièces 42 m2, Le Pré-Saint-Gervais, 1 110 € mensuel C.C, métro Hoche (7 min) ou Place des Fêtes (12 min)`, { loyer: 1110, ch: 'cc', m2: 42, gares: ['Hoche'], commune: 'Le Pré-Saint-Gervais' })
A(`Bail 3-6-9 : local de 40 m² Paris 10e, rue de Paradis, 1 900 € HT/mois.`, { adresse: 'rue de Paradis', commune: '75110', doute: ['loyer', 'm2'] })
A(`Location étudiante Villetaneuse, T1 22 m², loyer 560 € cc, reste à charge 370 € après APL. Tram T11 Villetaneuse - Université.`, { loyer: 560, ch: 'cc', m2: 22, gares: ['Villetaneuse - Université'], commune: 'Villetaneuse' })
A(`SARTROUVILLE - T3 - 64M2 - 1 095 EUROS CC - 32 AVENUE MAURICE BERTEAUX - RER A SARTROUVILLE 5 MIN A PIED`, { loyer: 1095, ch: 'cc', m2: 64, adresse: '32 avenue Maurice Berteaux', gares: ['Sartrouville'], commune: 'Sartrouville' })
A(`Location Paris 3e Arts et Métiers, 2 pièces 37 m², 1 590 €/mois, charges de 95 €/mois comprises, complément de loyer 120 € inclus.`, { loyer: 1590, ch: 'cc', m2: 37, commune: '75103' })
export const TEXTES = L
/** Moitié mise de côté : tirage à graine fixe, fait avant d'écrire la moindre règle. */
let g = 20261226
const tirage = L.slice(0, PREMIER_LOT).map((_, i) => { g = (Math.imul(g, 1103515245) + 12345) >>> 0; return [g / 2 ** 32, i] }).sort((a, b) => a[0] - b[0]).map(p => p[1])
export const DE_COTE = new Set(tirage.slice(0, PREMIER_LOT >> 1))
export const LOT = i => i >= DEUX_LOTS ? 'pieges' : i >= PREMIER_LOT ? 'second' : DE_COTE.has(i) ? 'cote' : 'regles'
