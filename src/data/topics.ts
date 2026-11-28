// Sujets pour « Le Pitch » : une idée, deux raisons, une conclusion.

export interface Topic {
  id: string
  prompt: string
  kind: 'convaincre' | 'raconter' | 'expliquer' | 'imaginer'
}

const raw: [Topic['kind'], string][] = [
  ['convaincre', 'Convaincs-moi de regarder ta série préférée.'],
  ['convaincre', 'Manga ou anime : lequel vaut le coup en premier ?'],
  ['convaincre', 'Chats ou chiens : défends ton camp.'],
  ['convaincre', 'Faut-il supprimer les devoirs à la maison ?'],
  ['convaincre', 'Faut-il un uniforme au collège ?'],
  ['convaincre', 'Convaincs tes parents de partir en voyage en Corée ou au Japon.'],
  ['convaincre', 'Mer ou montagne pour les vacances : choisis et défends.'],
  ['convaincre', 'Les réseaux sociaux font-ils plus de bien ou plus de mal ?'],
  ['convaincre', 'Défends ton plat préféré devant un jury de grands chefs.'],
  ['convaincre', 'La chanson que tu écoutes en boucle : donne-moi envie de l’écouter.'],
  ['convaincre', 'Pourquoi il faut parfois ralentir.'],
  ['raconter', 'Raconte le meilleur repas de ta vie.'],
  ['raconter', 'Raconte un moment où tu as eu très peur, et comment ça s’est terminé.'],
  ['raconter', 'Raconte ta journée idéale, du réveil au coucher.'],
  ['raconter', 'Raconte un souvenir de vacances qui te fait encore sourire.'],
  ['raconter', 'Raconte la fois où tu as été le plus fière de toi.'],
  ['expliquer', 'Explique à un extraterrestre ce qu’est un manga.'],
  ['expliquer', 'Explique les règles d’un jeu ou d’un sport que tu connais bien.'],
  ['expliquer', 'Présente ton endroit préféré au monde.'],
  ['expliquer', 'Présente un objet de ta chambre comme si c’était un trésor de musée.'],
  ['expliquer', 'Quelle invention a le plus changé le monde, selon toi ?'],
  ['expliquer', 'Donne trois conseils à quelqu’un qui entre en sixième.'],
  ['expliquer', 'Pourquoi l’amitié est-elle si importante ?'],
  ['expliquer', 'Présente ton personnage de fiction préféré à quelqu’un qui ne le connaît pas.'],
  ['imaginer', 'Si tu avais un super-pouvoir pendant une journée, lequel et pour quoi faire ?'],
  ['imaginer', 'Si tu pouvais vivre dans l’univers d’une série, laquelle choisirais-tu ?'],
  ['imaginer', 'Si tu dirigeais le collège pendant une semaine, que changerais-tu ?'],
  ['imaginer', 'Quel animal serais-tu, et pourquoi ?'],
  ['imaginer', 'Tu peux dîner avec n’importe quel personnage : qui, et que lui demandes-tu ?'],
  ['imaginer', 'Invente le pitch d’un nouveau K-drama en une minute.'],
]

export const TOPICS: Topic[] = raw.map(([kind, prompt], i) => ({ id: `t${i}`, kind, prompt }))

export const KIND_LABEL: Record<Topic['kind'], string> = {
  convaincre: 'Convaincre',
  raconter: 'Raconter',
  expliquer: 'Expliquer',
  imaginer: 'Imaginer',
}

/** Mots tics repérés dans la transcription (« euh » est souvent effacé par la dictée). */
export const FILLERS = ['euh', 'heu', 'hum', 'bah', 'ben', 'genre', 'en fait', 'du coup', 'voilà', 'tu vois', 'bref', 'enfin bref', 'style']
