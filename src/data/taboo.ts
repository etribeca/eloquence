// Cartes du jeu « Mot interdit » : faire deviner le mot sans le dire,
// ni dire les quatre mots interdits (repérés par leur racine).

export interface TabooCard {
  id: string
  word: string
  forbidden: string[]
  clues: string[]
  theme: 'manga' | 'kdrama' | 'quotidien' | 'fantasy' | 'ecole' | 'nourriture'
}

export const TABOO_CARDS: TabooCard[] = [
  // --- Manga ---
  { id: 'ninja', word: 'Ninja', forbidden: ['japon', 'cacher', 'combat', 'shuriken'], clues: ['ombre', 'silence', 'masque', 'nuit', 'agile', 'espion', 'toit'], theme: 'manga' },
  { id: 'rival', word: 'Rival', forbidden: ['ennemi', 'concurrent', 'gagner', 'adversaire'], clues: ['duel', 'défi', 'match', 'meilleur', 'jaloux', 'revanche', 'éternel'], theme: 'manga' },
  { id: 'super-pouvoir', word: 'Super-pouvoir', forbidden: ['héros', 'magie', 'force', 'capacité'], clues: ['voler', 'invisible', 'spécial', 'don', 'cape', 'secret', 'transformation'], theme: 'manga' },
  { id: 'mangaka', word: 'Mangaka', forbidden: ['dessiner', 'auteur', 'manga', 'livre'], clues: ['crayon', 'planche', 'bulle', 'chapitre', 'éditeur', 'encre', 'délai'], theme: 'manga' },
  { id: 'sabre', word: 'Sabre', forbidden: ['épée', 'samouraï', 'lame', 'couper'], clues: ['métal', 'tranchant', 'fourreau', 'duel', 'acier', 'guerrier', 'brillant'], theme: 'manga' },
  { id: 'robot-geant', word: 'Robot géant', forbidden: ['machine', 'mécha', 'piloter', 'grand'], clues: ['métal', 'cockpit', 'immense', 'bataille', 'cité', 'acier', 'monstre'], theme: 'manga' },

  // --- K-drama ---
  { id: 'premier-amour', word: 'Premier amour', forbidden: ['aimer', 'cœur', 'jeune', 'couple'], clues: ['souvenir', 'rougir', 'lycée', 'oublier', 'baiser', 'papillons', 'timide'], theme: 'kdrama' },
  { id: 'heritier', word: 'Héritier', forbidden: ['riche', 'argent', 'famille', 'entreprise'], clues: ['fortune', 'père', 'empire', 'costume', 'arrogant', 'chauffeur', 'villa'], theme: 'kdrama' },
  { id: 'triangle-amoureux', word: 'Triangle amoureux', forbidden: ['amour', 'trois', 'choisir', 'jaloux'], clues: ['hésiter', 'rival', 'cœur', 'déchirer', 'meilleur', 'ami', 'dilemme'], theme: 'kdrama' },
  { id: 'parapluie', word: 'Parapluie', forbidden: ['pluie', 'mouillé', 'ouvrir', 'eau'], clues: ['orage', 'partager', 'abri', 'gouttes', 'tête', 'baleine', 'romantique'], theme: 'kdrama' },
  { id: 'amnesie', word: 'Amnésie', forbidden: ['oublier', 'mémoire', 'souvenir', 'accident'], clues: ['tête', 'hôpital', 'passé', 'inconnu', 'reconnaître', 'vide', 'choc'], theme: 'kdrama' },
  { id: 'karaoke', word: 'Karaoké', forbidden: ['chanter', 'chanson', 'micro', 'musique'], clues: ['écran', 'paroles', 'soirée', 'amis', 'faux', 'salle', 'note'], theme: 'kdrama' },

  // --- Quotidien ---
  { id: 'reveil', word: 'Réveil', forbidden: ['matin', 'sonner', 'dormir', 'heure'], clues: ['alarme', 'lever', 'retard', 'snooze', 'lit', 'couette', 'yeux'], theme: 'quotidien' },
  { id: 'telephone', word: 'Téléphone', forbidden: ['appeler', 'portable', 'écran', 'message'], clues: ['poche', 'batterie', 'selfie', 'notification', 'chargeur', 'application', 'sonnerie'], theme: 'quotidien' },
  { id: 'chaussette', word: 'Chaussette', forbidden: ['pied', 'chaussure', 'laine', 'paire'], clues: ['orteil', 'trou', 'machine', 'disparaître', 'tiroir', 'dépareillé', 'hiver'], theme: 'quotidien' },
  { id: 'miroir', word: 'Miroir', forbidden: ['reflet', 'regarder', 'glace', 'visage'], clues: ['salle', 'coiffure', 'inverse', 'briller', 'maquillage', 'verre', 'magique'], theme: 'quotidien' },
  { id: 'bus', word: 'Bus', forbidden: ['transport', 'arrêt', 'chauffeur', 'ticket'], clues: ['attendre', 'retard', 'banquette', 'trajet', 'ligne', 'bondé', 'matin'], theme: 'quotidien' },
  { id: 'canape', word: 'Canapé', forbidden: ['asseoir', 'salon', 'coussin', 'meuble'], clues: ['série', 'télévision', 'sieste', 'confortable', 'plaid', 'affalé', 'dimanche'], theme: 'quotidien' },

  // --- Fantasy ---
  { id: 'dragon', word: 'Dragon', forbidden: ['feu', 'voler', 'ailes', 'cracher'], clues: ['écailles', 'trésor', 'caverne', 'chevalier', 'griffes', 'légende', 'géant'], theme: 'fantasy' },
  { id: 'sorciere', word: 'Sorcière', forbidden: ['magie', 'balai', 'chapeau', 'potion'], clues: ['chaudron', 'chat', 'sortilège', 'grimoire', 'forêt', 'nez', 'malédiction'], theme: 'fantasy' },
  { id: 'licorne', word: 'Licorne', forbidden: ['cheval', 'corne', 'blanc', 'magique'], clues: ['arc-en-ciel', 'paillettes', 'légende', 'crinière', 'pur', 'galop', 'rare'], theme: 'fantasy' },
  { id: 'fantome', word: 'Fantôme', forbidden: ['mort', 'esprit', 'peur', 'drap'], clues: ['transparent', 'hanter', 'château', 'chaîne', 'minuit', 'murs', 'frisson'], theme: 'fantasy' },
  { id: 'portail', word: 'Portail magique', forbidden: ['porte', 'passer', 'monde', 'magie'], clues: ['tourbillon', 'voyage', 'dimension', 'traverser', 'lumière', 'cercle', 'ailleurs'], theme: 'fantasy' },
  { id: 'elfe', word: 'Elfe', forbidden: ['oreilles', 'pointu', 'forêt', 'arc'], clues: ['immortel', 'flèche', 'élégant', 'blond', 'ancien', 'gracieux', 'royaume'], theme: 'fantasy' },

  // --- École ---
  { id: 'interro', word: 'Interro surprise', forbidden: ['contrôle', 'note', 'prof', 'surprise'], clues: ['panique', 'feuille', 'réviser', 'stylo', 'silence', 'classe', 'imprévu'], theme: 'ecole' },
  { id: 'cantine', word: 'Cantine', forbidden: ['manger', 'midi', 'repas', 'plateau'], clues: ['file', 'purée', 'dessert', 'self', 'table', 'bruit', 'menu'], theme: 'ecole' },
  { id: 'recreation', word: 'Récréation', forbidden: ['cour', 'pause', 'jouer', 'sonnerie'], clues: ['dehors', 'goûter', 'amis', 'banc', 'ballon', 'dix', 'minutes'], theme: 'ecole' },
  { id: 'cartable', word: 'Cartable', forbidden: ['sac', 'école', 'porter', 'dos'], clues: ['lourd', 'trousse', 'cahiers', 'livres', 'bretelles', 'rentrée', 'fermeture'], theme: 'ecole' },
  { id: 'delegue', word: 'Délégué', forbidden: ['classe', 'élire', 'voter', 'représenter'], clues: ['conseil', 'campagne', 'parole', 'responsable', 'élèves', 'réunion', 'porte-parole'], theme: 'ecole' },
  { id: 'devoirs', word: 'Devoirs', forbidden: ['maison', 'exercice', 'prof', 'travail'], clues: ['soir', 'cahier', 'oublier', 'agenda', 'corriger', 'lendemain', 'bureau'], theme: 'ecole' },

  // --- Nourriture ---
  { id: 'ramen', word: 'Ramen', forbidden: ['nouilles', 'japon', 'soupe', 'bouillon'], clues: ['bol', 'baguettes', 'œuf', 'aspirer', 'chaud', 'porc', 'slurp'], theme: 'nourriture' },
  { id: 'kimchi', word: 'Kimchi', forbidden: ['chou', 'corée', 'piment', 'fermenté'], clues: ['rouge', 'épicé', 'aigre', 'bocal', 'accompagnement', 'grand-mère', 'odeur'], theme: 'nourriture' },
  { id: 'crepe', word: 'Crêpe', forbidden: ['poêle', 'farine', 'bretagne', 'sucre'], clues: ['retourner', 'fine', 'chandeleur', 'nutella', 'rouler', 'beurre', 'pâte'], theme: 'nourriture' },
  { id: 'onigiri', word: 'Onigiri', forbidden: ['riz', 'triangle', 'algue', 'japon'], clues: ['boule', 'pique-nique', 'thon', 'main', 'bento', 'noir', 'emballage'], theme: 'nourriture' },
  { id: 'pop-corn', word: 'Pop-corn', forbidden: ['maïs', 'cinéma', 'sucré', 'salé'], clues: ['éclater', 'film', 'seau', 'grains', 'micro-ondes', 'beurre', 'craquant'], theme: 'nourriture' },
  { id: 'bubble-tea', word: 'Bubble tea', forbidden: ['thé', 'perle', 'boire', 'paille'], clues: ['tapioca', 'taïwan', 'gobelet', 'billes', 'lait', 'mangue', 'aspirer'], theme: 'nourriture' },
]
