// Lot 5 : 50 annonces fictives, écrites sans connaître les règles du lecteur.
export const LOT5 = [
  // 1
  { texte: `Charenton-le-Pont - 22 bis rue du Général Leclerc
2 pièces, 48 m², 1er étage sur cour
Loyer 1 275 €/mois charges comprises
Loyer hors charges du précédent locataire : 1 130 €, dernière révision en juillet 2025
Revenus demandés : 3 fois le loyer, soit 3 825 €
Métro Charenton - Écoles : 4 min à pied`,
    loyer: 1275, ch: 'cc', m2: 48, adresse: '22 bis rue du Général Leclerc', gares: ['Charenton - Écoles'], commune: 'Charenton-le-Pont' },
  // 2
  { texte: `#location #Paris13 #sansagence
📍 151 rue de Tolbiac, 75013
📐 31 m², 1 pièce + coin cuisine séparé
💶 985 € cc
🚇 Tolbiac 3 min à pied, Place d'Italie 9 min à pied
📅 dispo le 04/03
DM pour visiter`,
    loyer: 985, ch: 'cc', m2: 31, adresse: '151 rue de Tolbiac', gares: ['Tolbiac', "Place d'Italie"], commune: '75113' },
  // 3
  { texte: `Montrouge (92120), au 96 avenue de la République : bel appartement de type F3 développant une surface de 63,15 m² loi Carrez, composé d'une entrée, d'un séjour de 20 m², de deux chambres et d'une cuisine aménagée. La station Mairie de Montrouge se trouve à 300 mètres, celle de Châtillon - Montrouge à 1,3 km. Loyer mensuel charges comprises : 1 745 euros, dont 165 euros de provision pour charges. Dépôt de garantie : 1 580 euros. Honoraires TTC à la charge du locataire : 820,95 euros.`,
    loyer: 1745, ch: 'cc', m2: 63.15, adresse: '96 avenue de la République', gares: ['Mairie de Montrouge'], commune: 'Montrouge' },
  // 4
  { texte: `MALAKOFF
F2 - 39M2 - RDC SURELEVE
RUE PAUL VAILLANT-COUTURIER
METRO MALAKOFF - RUE ETIENNE DOLET 4 MIN A PIED
LOYER : 940 EUR
CHARGES : + 85 EUR
A VERSER A L'ENTREE : 1 MOIS + CAUTION 940 EUR`,
    loyer: 1025, ch: 'cc', m2: 39, adresse: 'rue Paul Vaillant-Couturier', gares: ['Malakoff - Rue Étienne Dolet'], commune: 'Malakoff' },
  // 5
  { texte: `Avenue de Versailles, numéro 142, dans le 16e arrondissement de Paris : au septième et dernier étage, studio de 24 m² avec balcon filant, vue Seine. Immeuble Art déco avec gardienne. Stations Chardon-Lagache (4 min à pied) et Exelmans (6 min à pied). 1 040 € par mois, charges incluses. Bail meublé d'un an renouvelable.`,
    loyer: 1040, ch: 'cc', m2: 24, adresse: '142 avenue de Versailles', gares: ['Chardon-Lagache', 'Exelmans'], commune: '75116' },
  // 6
  { texte: `Le Kremlin-Bicêtre – 9 rue du 14 Juillet – T1 bis – 30 m² – 3e/4 – 865 € (charges et chauffage compris) – métro Le Kremlin-Bicêtre à 5 minutes à pied – hôpital Bicêtre à 7 minutes – bail 3 ans – sans frais d'agence`,
    loyer: 865, ch: 'cc', m2: 30, adresse: '9 rue du 14 Juillet', gares: ['Le Kremlin-Bicêtre'], commune: 'Le Kremlin-Bicêtre' },
  // 7
  { texte: `slt je quitte mon appart a gentilly rue charles frerot, 2p 37m2, 895 tcc, rer b gentilly a 6 min a pied, proprio cool cherche remplaçant pr fin janvier. reprise frigo + machine 200e si interessé`,
    loyer: 895, ch: 'cc', m2: 37, adresse: 'rue Charles Frérot', gares: ['Gentilly'], commune: 'Gentilly' },
  // 8
  { texte: `PUTEAUX - Modern unfurnished one-bedroom apartment, rue Voltaire. 463 sq ft (43 m²), 9th floor, balcony facing the towers. Rent EUR 1,620 pcm including service charges, heating and hot water; electricity is billed separately. Esplanade de La Défense metro: 8-minute walk. Agency fees: EUR 559. Tenant income of at least EUR 4,860 net required.`,
    loyer: 1620, ch: 'cc', m2: 43, adresse: 'rue Voltaire', gares: ['Esplanade de La Défense'], commune: 'Puteaux' },
  // 9
  { texte: `Nanterre, avenue Georges Clemenceau. Logement neuf en dispositif Pinel, soumis à plafonds de ressources (personne seule : 43 953 € de revenu fiscal, couple : 65 691 €). T3 de 62,40 m² habitables + balcon 9 m² (surface retenue pour le calcul du loyer : 66,90 m²). Loyer hors charges 1 134 €, provisions 126 €, parking inclus. RER A Nanterre-Ville à 7 min à pied. Livraison des clés en avril.`,
    loyer: 1260, ch: 'cc', m2: 62.4, adresse: 'avenue Georges Clemenceau', gares: ['Nanterre-Ville'], commune: 'Nanterre' },
  // 10
  { texte: `Poissy (78300) | 5 rue du 8 Mai 1945 | F2 | 46 m² | DPE C
Prix : 915 € / mois CC
Gare de Poissy (RER A, ligne J) : 6 min à pied
Bien proposé par un particulier.`,
    loyer: 915, ch: 'cc', m2: 46, adresse: '5 rue du 8 Mai 1945', gares: ['Poissy'], commune: 'Poissy' },
  // 11
  { texte: `Saint-Germain-en-Laye, rue de Pologne, maison ancienne de 128 m² avec courette pavée, 5 pièces, à louer 3 200 € par mois, charges comprises. Le bien est également proposé à la vente au prix de 1 090 000 €. Travaux de toiture réalisés en 2023 pour 38 000 €. RER A Saint-Germain-en-Laye à 9 minutes à pied. Lycée international en bus.`,
    loyer: 3200, ch: 'cc', m2: 128, adresse: 'rue de Pologne', gares: ['Saint-Germain-en-Laye'], commune: 'Saint-Germain-en-Laye' },
  // 12
  { texte: `Chatou, avenue du Maréchal Foch. Dans un parc, trois pièces traversant de 71 m² au 2e étage : double séjour, une chambre, cuisine indépendante, cave et box fermé. Loyer : 1 520 €. Charges : 210 €. Total charges comprises : 1 730 €. RER A Chatou-Croissy à 8 min à pied. Honoraires : 923 €.`,
    loyer: 1730, ch: 'cc', m2: 71, adresse: 'avenue du Maréchal Foch', gares: ['Chatou-Croissy'], commune: 'Chatou' },
  // 13
  { texte: `Chambre chez l'habitant à Maisons-Laffitte, avenue de Longueil. Chambre meublée de 14 m² avec lavabo dans notre appartement de 96 m², accès cuisine et salle de bains partagés. 480 € par mois charges comprises. Gare de Maisons-Laffitte à 5 min à pied. Étudiante ou stagiaire de préférence.`,
    adresse: 'avenue de Longueil', gares: ['Maisons-Laffitte'], commune: 'Maisons-Laffitte' },
  // 14
  { texte: `Enghien-les-Bains, 40 rue du Général de Gaulle, à deux pas du lac et du casino.
Appartement 2 pièces en parfait état.
Superficie : 41,8 m2.
Montant du loyer, charges comprises : 1.080,50 € par mois.
Dont provisions : 95,50 €.
Gare d'Enghien-les-Bains : 4 min à pied, Paris Nord en 13 min.`,
    loyer: 1080.5, ch: 'cc', m2: 41.8, adresse: '40 rue du Général de Gaulle', gares: ['Enghien-les-Bains'], commune: 'Enghien-les-Bains' },
  // 15
  { texte: `Pontoise, vieille ville, rue de l'Hôtel de Ville. Charmant studio de 27 m² sous combles, 590 € mensuel + 40 € de charges, chauffage électrique. Gare de Pontoise à 8 min à pied. Marché le samedi. Idéal étudiant de l'université de Cergy ou premier emploi.`,
    loyer: 630, ch: 'cc', m2: 27, adresse: "rue de l'Hôtel de Ville", gares: ['Pontoise'], commune: 'Pontoise' },
  // 16
  { texte: `ANTONY (92160)
Appartement 4 pièces, 79 m²
214 avenue de la Division Leclerc
Loyer CC : 1 685 €
Provision charges avec régularisation annuelle : 235 €
Dépôt de garantie : 1 450 €
Honoraires charge locataire : 1 027 € (dont état des lieux 237 €)
À proximité : RER B Antony (9 min à pied), Orlyval, parc Heller
Réf. ANT-2047-79`,
    loyer: 1685, ch: 'cc', m2: 79, adresse: '214 avenue de la Division Leclerc', gares: ['Antony'], commune: 'Antony' },
  // 17
  { texte: `Clamart, avenue Jean Jaurès : grand studio de 33 m² avec cuisine fermée, salle de bains avec fenêtre. Transports : gare de Clamart à 10 min à pied, métro Mairie d'Issy à 15 min en bus. Tarif : 845 € par mois, eau froide et charges d'immeuble comprises. Pas de colocation. Assurance loyers impayés, dossier étudié par l'assureur.`,
    loyer: 845, ch: 'cc', m2: 33, adresse: 'avenue Jean Jaurès', gares: ['Clamart'], commune: 'Clamart' },
  // 18
  { texte: `A saisir !! Châtillon (92320), avenue de Paris, métro Châtillon - Montrouge à 6 min à pied. T2 neuf jamais habité, 42 m² + jardin privatif de 55 m². Domotique, volets électriques, cuisine Schmidt. Loyer 1 190 € + charges 110 €. Premier mois offert pour toute signature avant le 31 janvier.`,
    loyer: 1300, ch: 'cc', m2: 42, adresse: 'avenue de Paris', gares: ['Châtillon - Montrouge'], commune: 'Châtillon' },
  // 19
  { texte: `Aubervilliers centre, rue du Moutier, métro Mairie d'Aubervilliers à 3 min à pied (ligne 12). Je loue directement mon deux pièces : 36 m², deuxième étage, refait à neuf cet été, cuisine équipée. Loyer 890 euros charges comprises, il ne reste que l'électricité à votre nom. J'accepte les dossiers en CDD avec garant ou Visale.`,
    loyer: 890, ch: 'cc', m2: 36, adresse: 'rue du Moutier', gares: ["Mairie d'Aubervilliers"], commune: 'Aubervilliers' },
  // 20
  { texte: `Bobigny - T3 - 67 m² - 980 € CC
Au 11e étage d'une tour avec gardien et deux ascenseurs. Séjour, 2 chambres, loggia, cellier. Préfecture, tribunal et université à pied. Métro et tram Bobigny - Pablo Picasso à 5 min à pied. Chauffage urbain compris dans les charges.`,
    loyer: 980, ch: 'cc', m2: 67, gares: ['Bobigny - Pablo Picasso'], commune: 'Bobigny' },
  // 21
  { texte: `Rosny-sous-Bois / rue du Général Leclerc / 2 pièces / 40,5 m²
RER E Rosny-sous-Bois : 6' à pied
Métro 11 Rosny-Bois-Perrier : 16' à pied
Loyer nu : 860 €
Charges locatives : 90 €
Loyer + charges : 950 €
Libre de toute occupation`,
    loyer: 950, ch: 'cc', m2: 40.5, adresse: 'rue du Général Leclerc', gares: ['Rosny-sous-Bois'], commune: 'Rosny-sous-Bois' },
  // 22
  { texte: `Le Raincy (93340), 17 avenue de la Résistance, au-dessus des commerces mais côté jardin. Appartement ancien rénové de 53 m² : séjour, bureau, chambre, cuisine, salle de bain. RER E Le Raincy - Villemomble - Montfermeil à 5 min à pied. Prix de la location : 1 060 €/mois toutes charges comprises. Agence s'abstenir.`,
    loyer: 1060, ch: 'cc', m2: 53, adresse: '17 avenue de la Résistance', gares: ['Le Raincy - Villemomble - Montfermeil'], commune: 'Le Raincy' },
  // 23
  { texte: `Saint-Maur-des-Fossés, quartier La Varenne, avenue du Bac. T2 de 44 m² au premier étage d'une meulière divisée en trois lots, jouissance partagée du jardin de 180 m². RER A La Varenne - Chennevières à 7 min à pied. Loyer : 1 015 € par mois charges comprises. Mise en location : 02/2027. Classe énergie : D (198 kWh/m²/an).`,
    loyer: 1015, ch: 'cc', m2: 44, adresse: 'avenue du Bac', gares: ['La Varenne - Chennevières'], commune: 'Saint-Maur-des-Fossés' },
  // 24
  { texte: `JOINVILLE LE PONT - BORDS DE MARNE - QUAI DE LA MARNE - STUDIO MEUBLE 25 M2 - 3E ET DERNIER ETAGE - RER A JOINVILLE LE PONT A 9 MIN A PIED - 835 EUROS CHARGES COMPRISES, INTERNET ET EAU INCLUS - LOCATION 1 AN`,
    loyer: 835, ch: 'cc', m2: 25, adresse: 'quai de la Marne', gares: ['Joinville-le-Pont'], commune: 'Joinville-le-Pont' },
  // 25
  { texte: `Champigny-sur-Marne, quartier du Plant, pavillon de plain-pied de 74 m² avec 2 chambres et grand séjour, combles aménageables de 35 m² non comptés, cour pour 2 voitures. Il n'y a pas de métro à côté : la gare RER A de Champigny est à 20 min à pied ou 6 min à vélo. Loyer 1 390 € par mois, hors charges (eau et taxe d'ordures ménagères, refacturées au réel). Bail de 3 ans.`,
    loyer: 1390, ch: 'hc', m2: 74, commune: 'Champigny-sur-Marne' },
  // 26
  { texte: `Alfortville, 60 rue Paul Vaillant-Couturier, 94140. Appartement F2 avec séjour de 19 m² et chambre de 12 m², soit 45 m² au total. RER D Maisons-Alfort - Alfortville : 5 min à pied. Métro École vétérinaire de Maisons-Alfort : 13 min à pied. Chinagora et quais de Marne à proximité. Loyer 1 025 € c.c. (eau froide et eau chaude comprises).`,
    loyer: 1025, ch: 'cc', m2: 45, adresse: '60 rue Paul Vaillant-Couturier', gares: ['Maisons-Alfort - Alfortville'], commune: 'Alfortville' },
  // 27
  { texte: `L'Haÿ-les-Roses, avenue Larroumès, en face de la roseraie. Trois pièces de 59 m² dans résidence de 1968 bien entretenue, 4e étage sans ascenseur. Métro L'Haÿ-les-Roses (ligne 14) à 12 min à pied, Bourg-la-Reine à 10 min en bus. Loyer 1 005 euros + 145 euros de charges. Écoles et commerces au pied.`,
    loyer: 1150, ch: 'cc', m2: 59, adresse: 'avenue Larroumès', commune: "L'Haÿ-les-Roses" },
  // 28
  { texte: `Offre n° 1187320
Commune : Thiais (94320)
Voie : avenue de Versailles
Nature : appartement vide
Nombre de pièces : 2
Surface : 43 m²
Loyer mensuel CC : 885 €
Tram T7 La Belle Épine : 8 min à pied
Caution : 800 €
Date de disponibilité : 15 avril 2027`,
    loyer: 885, ch: 'cc', m2: 43, adresse: 'avenue de Versailles', gares: ['La Belle Épine'], commune: 'Thiais' },
  // 29
  { texte: `Houilles : à 5 min à pied de la gare Houilles - Carrières-sur-Seine (La Défense en 8 min, Auber en 15 min), rue Gabriel Péri, petit immeuble de 2010. T2 de 41 m² avec ascenseur, terrasse de 10 m² et parking. Loyer charges comprises : 1 095 €/mois. Honoraires de visite, dossier et bail : 410 € ; état des lieux : 123 €.`,
    loyer: 1095, ch: 'cc', m2: 41, adresse: 'rue Gabriel Péri', gares: ['Houilles - Carrières-sur-Seine'], commune: 'Houilles' },
  // 30
  { texte: `Bois-Colombes, 112 rue des Bourguignons.
Surf. 51 m2 env., 2 p., 2e ét., asc., cave.
Loy. 1.240 €, prov. s/ch. 130 €, soit 1.370 € CC.
D.G. 1.240 €. Hon. loc. 663 € TTC.
Gare de Bois-Colombes 3 mn à pied.`,
    loyer: 1370, ch: 'cc', m2: 51, adresse: '112 rue des Bourguignons', gares: ['Bois-Colombes'], commune: 'Bois-Colombes' },
  // 31
  { texte: `Famille cherche locataires sérieux pour son 4 pièces de La Garenne-Colombes, boulevard de la République ! 86 m², trois vraies chambres, cuisine avec coin repas, et une balançoire dans la cour que nos enfants regretteront. Gare de La Garenne-Colombes à 5 min à pied, tram Charlebourg à 9 min à pied. Nous demandons 2 180 € par mois charges comprises, et un mois de caution (1 950 €).`,
    loyer: 2180, ch: 'cc', m2: 86, adresse: 'boulevard de la République', gares: ['La Garenne-Colombes', 'Charlebourg'], commune: 'La Garenne-Colombes' },
  // 32
  { texte: `Gennevilliers / T2 / 47 m² / 6e étage / 799 € CC
Métro Les Agnettes (ligne 13) : 4 min à pied
Interphone, local poussettes, fibre
Logement non-fumeur
Réponse sous 48 h`,
    loyer: 799, ch: 'cc', m2: 47, gares: ['Les Agnettes'], commune: 'Gennevilliers' },
  // 33
  { texte: `Sèvres (92310) - 84 Grande Rue - 2 pièces de 40 m² donnant sur le parc de Saint-Cloud. Tramway Musée de Sèvres à 7 min à pied, métro Pont de Sèvres à 10 min à pied. Loyer de 1 045 € par mois charges comprises. Parquet, cheminée, double vitrage. Location possible en meublé (+ 80 €).`,
    loyer: 1045, ch: 'cc', m2: 40, adresse: '84 Grande Rue', gares: ['Musée de Sèvres', 'Pont de Sèvres'], commune: 'Sèvres' },
  // 34
  { texte: `Saint-Cloud, rue Dailly. Trois pièces de 68 m² avec vue sur Paris. En raison des travaux de ravalement, le loyer est fixé à 1 550 € CC les six premiers mois, puis à 1 720 € CC jusqu'à la fin du bail. Gare de Saint-Cloud à 8 min à pied. Cave, local vélos, gardien.`,
    m2: 68, adresse: 'rue Dailly', gares: ['Saint-Cloud'], commune: 'Saint-Cloud', doute: ['loyer', 'ch'] },
  // 35
  { texte: `Atypique ! Passage du Désir, 75010 PARIS. Ancien atelier de 55 m² en rez-de-chaussée sur cour pavée, 3,60 m sous plafond, verrière, chambre fermée en mezzanine. Château d'Eau à 2 min à pied, Strasbourg - Saint-Denis à 6 min à pied, gare de l'Est à 9 min à pied. 1 890 €/mois charges comprises. Bail d'habitation uniquement, pas d'activité commerciale.`,
    loyer: 1890, ch: 'cc', m2: 55, adresse: 'passage du Désir', gares: ["Château d'Eau", 'Strasbourg - Saint-Denis', "Gare de l'Est"], commune: '75110' },
  // 36
  { texte: `Batignolles, Paris 17e, à l'angle de la rue des Dames et de la rue des Batignolles. Deux pièces de 34 m² au 4e étage, clair, sans ascenseur. Métro Rome à 4 min à pied. Loyer 1 265 € charges comprises (encadrement respecté : 1 185 € hors charges pour un plafond de 1 193 €).`,
    loyer: 1265, ch: 'cc', m2: 34, gares: ['Rome'], commune: '75117', doute: ['adresse'] },
  // 37
  { texte: `Particulier loue à Paris 14, rue Didot, F1 de 28m2 (et non 32 comme indiqué par erreur dans mon annonce précédente). 4eme asc, sud, calme. Plaisance a 5 mn a pied, Alésia a 9 mn a pied, montparnasse en 2 stations. Loyer: 920 + 70 de charges par mois. visite ce week end`,
    loyer: 990, ch: 'cc', m2: 28, adresse: 'rue Didot', gares: ['Plaisance', 'Alésia'], commune: '75114' },
  // 38
  { texte: `PARIS 2 | MONTORGUEIL | BAIL SOCIÉTÉ ACCEPTÉ
Appartement meublé de standing, 50 m², 63 rue Montorgueil
Loyer mensuel charges comprises : 2 300 €
Dépôt de garantie : 4 300 €
Prestations en option : ménage hebdomadaire 160 €/mois, blanchisserie 45 €/mois
Stations : Sentier, Étienne Marcel`,
    loyer: 2300, ch: 'cc', m2: 50, adresse: '63 rue Montorgueil', gares: ['Sentier', 'Étienne Marcel'], commune: '75102' },
  // 39
  { texte: `VIIe arrondissement de Paris, rue Cler, piétonne et commerçante. Au 3e étage, 2 pièces de 42 m², cuisine séparée, moulures. 1.950 EUR/mois cc. École Militaire à 3 min à pied, La Tour-Maubourg à 7 min à pied, RER Pont de l'Alma à 13 min à pied. Étude Septime, gestion locative, 201 boulevard Voltaire, 75011 Paris.`,
    loyer: 1950, ch: 'cc', m2: 42, adresse: 'rue Cler', gares: ['École Militaire', 'La Tour-Maubourg'], commune: '75107' },
  // 40
  { texte: `Chelles (77500), avenue de la Résistance : maison mitoyenne de 83 m² sur trois demi-niveaux, 3 chambres, jardinet de 60 m² et abri. Gare de Chelles - Gournay à 10 min à pied (RER E et ligne P, bientôt ligne 16). Loyer : 1 340 €/mois, hors charges. Entretien annuel de la chaudière à la charge du locataire. Dépôt de garantie : 1 340 €.`,
    loyer: 1340, ch: 'hc', m2: 83, adresse: 'avenue de la Résistance', gares: ['Chelles - Gournay'], commune: 'Chelles' },
  // 41
  { texte: `meaux f3 60m² rue du general leclerc 780e/mois charges comp. gare 12min a pied. 2 ch, sdb, cuisine a refaire (remise possible a discuter). libre`,
    loyer: 780, ch: 'cc', m2: 60, adresse: 'rue du Général Leclerc', commune: 'Meaux' },
  // 42
  { texte: `Corbeil-Essonnes, rue Féray, studio 26 m2, rénové en 2024. Loyer demandé : 560 €. Gare de Corbeil-Essonnes à 9 min à pied. Contact via le site, réponse le soir.`,
    loyer: 560, ch: '?', m2: 26, adresse: 'rue Féray', gares: ['Corbeil-Essonnes'], commune: 'Corbeil-Essonnes' },
  // 43
  { texte: `Orsay (91400), 6 rue Archangé. Résidence étudiante : T1 de 20,3 m² avec kitchenette, douche, lit 120. Redevance mensuelle 655 € tout compris (eau, chauffage, électricité, wifi, laverie). Frais de dossier : 150 €. RER B Orsay-Ville à 4 min à pied ; fac et plateau du Moulon à 12 min en bus. Pas de taxe d'habitation.`,
    loyer: 655, ch: 'cc', m2: 20.3, adresse: '6 rue Archangé', gares: ['Orsay-Ville'], commune: 'Orsay' },
  // 44
  { texte: `Montigny-le-Bretonneux, résidence neuve rue Joël Le Theule : 14 appartements à louer du studio au T4. T2 à partir de 39 m² et 870 € CC, T3 à partir de 58 m² et 1 120 € CC. Gare de Saint-Quentin-en-Yvelines à 7 min à pied. Emménagement en mars. Bureau de location ouvert le mercredi et le samedi.`,
    adresse: 'rue Joël Le Theule', gares: ['Saint-Quentin en Yvelines - Montigny-le-Bretonneux'], commune: 'Montigny-le-Bretonneux', doute: ['loyer', 'ch', 'm2'] },
  // 45
  { texte: `Savigny-sur-Orge, 91600. F2 dans petite copropriété de 6 lots, 38,70 m² Carrez, avec place de parking et cave de 6 m². Loyer mensuel charges comprises (eau, communs, ordures ménagères) : 765 €. RER C Savigny-sur-Orge à 6 min à pied. Classe climat B. Logement contrôlé et décent, compteur Linky.`,
    loyer: 765, ch: 'cc', m2: 38.7, gares: ['Savigny-sur-Orge'], commune: 'Savigny-sur-Orge' },
  // 46
  { texte: `FONTAINEBLEAU, 130 rue Grande, face à l'église. Appartement bourgeois de 97 m² : salon 34 m², salle à manger 18 m², 2 chambres, dressing. Château à 4 min à pied. Gare de Fontainebleau - Avon à 3 km, bus 1 en bas de l'immeuble. Loyer 1 650 € charges comprises. Near INSEAD, international students welcome.`,
    loyer: 1650, ch: 'cc', m2: 97, adresse: '130 rue Grande', commune: 'Fontainebleau' },
  // 47
  { texte: `Sarcelles, F4 de 76 m² au 3e étage, trois chambres, séjour, séchoir. RER D Garges-Sarcelles à 10 min à pied. Loyer 920 € + charges (montant communiqué à la visite, selon le nombre d'occupants). Pas d'animaux. Libre le 1er mai.`,
    loyer: 920, ch: 'hc', m2: 76, gares: ['Garges-Sarcelles'], commune: 'Sarcelles' },
  // 48
  { texte: `Sublet available from January to April: cosy furnished studio, 23 sqm, quiet building, lift, great light. €390 per week, bills included. Perfect for a visiting researcher. No smokers, no pets. Please message me with your dates.`,
    m2: 23 },
  // 49
  { texte: `Rue Petit, à 3 min à pied du métro Laumière et tout près du parc des Buttes-Chaumont : grand studio de 32 m² avec coin nuit, 2e étage, gardien. Loyer 930 € charges comprises. Chauffage collectif. Libre fin février.`,
    loyer: 930, ch: 'cc', m2: 32, adresse: 'rue Petit', gares: ['Laumière'] },
  // 50
  { texte: `Bondy (93140), T3 de 61 m², 5e étage, balcon.
Loyer : 1 080 € par mois
Charges : 120 €
(voir avec le gestionnaire si les 120 € sont déjà dans les 1 080 €)
RER E Bondy à 9 min à pied.`,
    m2: 61, gares: ['Bondy'], commune: 'Bondy', doute: ['loyer', 'ch'] },
];
