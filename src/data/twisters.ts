// Virelangues traditionnels (domaine public), du plus simple au plus retors.

export interface Twister {
  id: string
  text: string
  level: 1 | 2 | 3
  sound: string
}

export const TWISTERS: Twister[] = [
  { id: 'panier', text: 'Panier, piano, panier, piano, panier, piano.', level: 1, sound: 'p' },
  { id: 'pruneau', text: 'Pruneau cuit, pruneau cru, pruneau cuit, pruneau cru.', level: 1, sound: 'pr / cr' },
  { id: 'lily', text: 'Lily lit le livre dans le lit.', level: 1, sound: 'l' },
  { id: 'the', text: 'Ton thé t’a-t-il ôté ta toux ?', level: 1, sound: 't' },
  { id: 'serge', text: 'Suis-je bien chez ce cher Serge ?', level: 2, sound: 's / ch / j' },
  { id: 'chasseur', text: 'Un chasseur sachant chasser doit savoir chasser sans son chien.', level: 2, sound: 's / ch' },
  { id: 'tortues', text: 'Trois tortues trottaient sur un trottoir très étroit.', level: 2, sound: 'tr' },
  { id: 'excuses', text: 'Je veux et j’exige d’exquises excuses.', level: 2, sound: 'x / j' },
  { id: 'ver', text: 'Le ver vert va vers le verre vert.', level: 2, sound: 'v / r' },
  { id: 'tonton', text: 'Si ton tonton tond ton tonton, ton tonton sera tondu.', level: 2, sound: 't / on' },
  { id: 'natacha', text: 'Natacha n’attacha pas son chat Pacha qui s’échappa.', level: 2, sound: 'ch / a' },
  { id: 'chaussettes', text: 'Les chaussettes de l’archiduchesse sont-elles sèches, archi-sèches ?', level: 3, sound: 's / ch' },
  { id: 'chaises', text: 'Seize chaises sèchent.', level: 3, sound: 's / ch' },
  { id: 'dragon', text: 'Un dragon gradé dégrade un gradé dragon.', level: 3, sound: 'gr / dr' },
  { id: 'chemises', text: 'Six chemises sèches, six chemises sèches, six chemises sèches.', level: 3, sound: 's / ch' },
  { id: 'cinq', text: 'Cinq chiens chassent six chats.', level: 3, sound: 's / ch' },
]
