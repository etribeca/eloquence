// Consignes du jeu « Bande-annonce » : 30 secondes pour donner envie
// (le héros, le problème, le suspense).

export interface TrailerPrompt {
  id: string
  prompt: string
  kind: 'invente' | 'favori'
}

export const TRAILER_PROMPTS: TrailerPrompt[] = [
  { id: 'patissiere-fantome', kind: 'invente', prompt: 'Un K-drama avec : une pâtissière, un fantôme, un concours de gâteaux.' },
  { id: 'shonen-cuisine', kind: 'invente', prompt: 'Un shōnen avec : un apprenti cuisinier, un couteau légendaire, un tournoi mondial.' },
  { id: 'lycee-pouvoir', kind: 'invente', prompt: 'Un manga de lycée avec : une élève qui lit dans les pensées, un délégué mystérieux, un bal de fin d’année.' },
  { id: 'horreur-ascenseur', kind: 'invente', prompt: 'Un film d’horreur (pas trop !) avec : un ascenseur, un treizième étage, une chanson qui revient en boucle.' },
  { id: 'sf-chat', kind: 'invente', prompt: 'Une série de science-fiction avec : une station spatiale, un chat clandestin, une panne d’oxygène.' },
  { id: 'fantasy-dragon-poste', kind: 'invente', prompt: 'Une fantasy avec : une factrice, un dragon timide, une lettre qui ne doit jamais arriver.' },
  { id: 'sport-volley', kind: 'invente', prompt: 'Un manga de sport avec : une équipe de volley nulle, une nouvelle capitaine, un dernier match pour sauver le club.' },
  { id: 'comedie-echange', kind: 'invente', prompt: 'Une comédie avec : deux ennemis jurés, un orage, des corps échangés pendant une semaine.' },
  { id: 'kdrama-idol', kind: 'invente', prompt: 'Un K-drama avec : une idole incognito, une supérette de nuit, un secret qui fuit sur internet.' },
  { id: 'mystere-train', kind: 'invente', prompt: 'Un mystère avec : un train de nuit, un passager qui disparaît, une détective de quinze ans.' },
  { id: 'fantasy-bibliotheque', kind: 'invente', prompt: 'Une fantasy avec : une bibliothèque infinie, un livre qui mord, une gardienne qui ment.' },
  { id: 'sf-robot-ecole', kind: 'invente', prompt: 'Une série de science-fiction avec : un robot inscrit au collège, un club de théâtre, une mise à jour qui change tout.' },
  { id: 'comedie-mariage', kind: 'invente', prompt: 'Une comédie avec : un mariage, une grand-mère championne d’arts martiaux, un gâteau tombé par terre.' },
  { id: 'favori-manga', kind: 'favori', prompt: 'La bande-annonce de ton manga préféré, sans dire son titre avant la fin.' },
  { id: 'favori-drama', kind: 'favori', prompt: 'Donne envie de regarder ton K-drama préféré à quelqu’un qui n’en a jamais vu.' },
  { id: 'favori-mechant', kind: 'favori', prompt: 'La bande-annonce d’une série que tu aimes, racontée du point de vue du méchant.' },
  { id: 'favori-livre', kind: 'favori', prompt: 'La bande-annonce d’un livre ou d’un film qui t’a marquée, sans rien révéler de la fin.' },
  { id: 'favori-vie', kind: 'favori', prompt: 'La bande-annonce de ta propre semaine, comme si c’était une série à suspense.' },
]
