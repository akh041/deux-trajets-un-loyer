// Grands sites de travail et campus que le service d'adresses de l'IGN ignore ou range ailleurs. Positions : © contributeurs OpenStreetMap, communes vérifiées auprès de l'IGN.
// [nom, commune, latitude, longitude, autres noms, gare]. Un autre nom ne figure ici que s'il désigne ce seul lieu ; `gare` : une gare du réseau, proposée d'ici tant que les horaires ne sont pas chargés.
import { simple } from './adresse.mjs'
export const SITES = [
  ['HEC Paris', '78350 Jouy-en-Josas', 48.75855, 2.1668, ['HEC', 'Hautes études commerciales']],
  ['Technocentre Renault', '78280 Guyancourt', 48.7626, 2.08294, ['Technocentre', 'Renault Technocentre', 'Renault Guyancourt']],
  ['CentraleSupélec', '91190 Gif-sur-Yvette', 48.70927, 2.16575, ['Centrale Supélec', 'Supélec', 'École centrale']],
  ['ENS Paris-Saclay', '91190 Gif-sur-Yvette', 48.71289, 2.1648, ['École normale supérieure Paris-Saclay', 'ENS Saclay', 'ENS Cachan']],
  ['École normale supérieure', '75005 Paris', 48.84196, 2.34501, ['ENS Ulm', 'Normale sup']],
  ['École polytechnique', '91120 Palaiseau', 48.71279, 2.21075, ['Polytechnique', 'Institut polytechnique de Paris']],
  ['ENSAE Paris', '91120 Palaiseau', 48.71078, 2.20751, ['ENSAE']],
  ['ENSTA Paris', '91120 Palaiseau', 48.71135, 2.21867, ['ENSTA']],
  ['ESSEC', '95000 Cergy', 49.03348, 2.07705, ['ESSEC Cergy']],
  ['EDF Lab Paris-Saclay', '91120 Palaiseau', 48.71687, 2.19699, ['EDF Lab Saclay', 'EDF Saclay', 'EDF Palaiseau']],
  ['CEA Paris-Saclay', '91400 Saclay', 48.72938, 2.14816, ['CEA Saclay']],
  ['Hôpital européen Georges-Pompidou', '75015 Paris', 48.83877, 2.27399, ['HEGP', 'Hôpital Pompidou']],
  ['BnF François-Mitterrand', '75013 Paris', 48.83364, 2.37584, ['BnF', 'Bibliothèque nationale de France', 'Bibliothèque François-Mitterrand']],
  ['Institut Pasteur', '75015 Paris', 48.84054, 2.31035, []],
  ['Dassault Systèmes', '78140 Vélizy-Villacoublay', 48.78705, 2.21171, []],
  ['Bouygues Construction, Challenger', '78280 Guyancourt', 48.78525, 2.07187, ['Challenger', 'Bouygues Guyancourt', 'Bouygues Construction']],
  ['Société Générale Les Dunes', '94120 Fontenay-sous-Bois', 48.85498, 2.49178, ['Les Dunes']],
  ['Veolia, siège', '93300 Aubervilliers', 48.90288, 2.37252, ['Siège de Veolia']],
  ['Stellantis Poissy', '78300 Poissy', 48.9341, 2.04507, ['PSA Poissy']],
  ['Stellantis Vélizy', '78140 Vélizy-Villacoublay', 48.77298, 2.22194, ['PSA Vélizy']],
  ['Sanofi Gentilly', '94250 Gentilly', 48.81066, 2.3433, ['Sanofi Val de Bièvre']],
  ['Sanofi Vitry', '94400 Vitry-sur-Seine', 48.77984, 2.40879, []],
  ['Schneider Electric, Le Hive', '92500 Rueil-Malmaison', 48.89131, 2.17241, ['Schneider Rueil', 'Le Hive']],
  ['Air France, siège', '93290 Tremblay-en-France', 49.00942, 2.56606, ['Air France', 'Siège d’Air France']],
  ['Safran, siège', '75015 Paris', 48.83688, 2.2693, ['Siège de Safran']],
  ['Safran Magny-les-Hameaux', '78114 Magny-les-Hameaux', 48.75309, 2.06728, ['Safran Magny', 'Safran Paris-Saclay']],
  ['Thales Vélizy', '78140 Vélizy-Villacoublay', 48.78545, 2.2129, []],
  ['Thales Palaiseau', '91120 Palaiseau', 48.71525, 2.20352, ['Thales Research and Technology']],
  ['Thales Limours', '91470 Limours', 48.6474, 2.09786, []],
  ['Airbus Élancourt', '78990 Élancourt', 48.798, 1.97125, ['Airbus Defence and Space']],
  ['Campus SNCF Voyageurs', '93210 Saint-Denis', 48.92074, 2.35092, ['SNCF Voyageurs', 'SNCF Saint-Denis']],
  ['Maison de la RATP', '75012 Paris', 48.8431, 2.37256, ['RATP Bercy', 'Siège de la RATP']],
  ['L’Oréal Clichy', '92110 Clichy', 48.89979, 2.31045, []],
  ['L’Oréal, campus Charles Zviak', '93400 Saint-Ouen-sur-Seine', 48.90637, 2.32077, ['L’Oréal Saint-Ouen']],
  ['Campus Engie', '92250 La Garenne-Colombes', 48.90211, 2.23448, ['Engie La Garenne']],
  ['Orange Gardens', '92320 Châtillon', 48.80003, 2.29526, ['Orange Châtillon']],
  ['Atos Bezons', '95870 Bezons', 48.92453, 2.2222, []],
  ['Eiffage Vélizy', '78140 Vélizy-Villacoublay', 48.77952, 2.20615, ['Eiffage, siège']],
  ['Canal+', '92130 Issy-les-Moulineaux', 48.83109, 2.26596, ['Canal plus']],
  ['Nestlé France', '92130 Issy-les-Moulineaux', 48.82949, 2.27582, ['Nestlé']],
  ['Microsoft France', '92130 Issy-les-Moulineaux', 48.83374, 2.26576, ['Microsoft']],
  ['Capgemini Issy', '92130 Issy-les-Moulineaux', 48.82865, 2.26167, []],
  ['Google France', '75009 Paris', 48.87754, 2.329, ['Google']],
  ['Criteo', '75009 Paris', 48.87917, 2.33196, []],
  ['Doctolib', '92300 Levallois-Perret', 48.90075, 2.28478, []],
  ['Aéroport Charles de Gaulle 2 (Terminal 2)', '93290 Tremblay-en-France', 49.004, 2.57103, ['Aéroport de Roissy Charles de Gaulle 2', 'CDG 2', 'Roissy Terminal 2'], true],
  ['Aéroport Charles de Gaulle 1 (Terminal 3)', '93290 Tremblay-en-France', 49.0098, 2.56135, ['Aéroport de Roissy Charles de Gaulle 1', 'CDG 1', 'Roissy Terminal 3'], true],
]
/** Mots trop courants pour désigner un site à eux seuls. */
const VAGUES = new Set(['ecole', 'hopital', 'institut', 'campus', 'maison', 'de', 'la', 'le', 'les', 'l', 'siege', 'societe', 'normale', 'hautes', 'centre', 'aeroport'])
/** Les sites que le texte désigne, trois au plus : tous ses mots s'y retrouvent, dont le premier mot propre d'un de ses noms. `exact` : c'est l'un de ses noms, seul ou avec sa commune. */
export function chercherSites(texte) {
  const t = simple(texte), mots = t.split(' '); if (t.length < 3) return []
  const debute = (L, m) => L.some(n => n.startsWith(m))
  return SITES.flatMap(([nom, commune, la, lo, autres, gare = false]) => {
    const noms = [nom, ...autres].map(simple), ville = simple(commune).split(' ')
    const exact = noms.some(n => n === t || mots.length > 1 && t.startsWith(n + ' ') && t.slice(n.length + 1).split(' ').every(m => ville.includes(m)))
    const vu = exact || noms.some(n => { const M = n.split(' '), tete = M.find(m => !VAGUES.has(m)); return tete && mots.some(m => m.length > 2 && tete.startsWith(m)) && mots.every(m => debute([...M, ...ville], m)) })
    return vu ? [{ nom: `${nom.replace(', ', ' ')}, ${commune}`, la, lo, genre: 'lieu', site: true, gare, exact }] : []
  }).sort((a, b) => b.exact - a.exact).slice(0, 3)
}
