// Répliques du jeu « Une réplique, cinq émotions » : la même phrase
// en neutre, joie, colère, tristesse et chuchotée.

export interface EmotionLine {
  id: string
  text: string
}

export const EMOTION_LINES: EmotionLine[] = [
  { id: 'revenu', text: 'Tu es revenu… après tout ce temps.' },
  { id: 'gateau', text: 'Il reste une seule part de gâteau.' },
  { id: 'savais', text: 'Je le savais depuis le début.' },
  { id: 'demain', text: 'Demain, tout sera différent.' },
  { id: 'promesse', text: 'Tu m’avais promis que tu serais là.' },
  { id: 'porte', text: 'Quelqu’un a laissé la porte ouverte.' },
  { id: 'gagne', text: 'On a gagné. On a vraiment gagné.' },
  { id: 'regarde', text: 'Ne me regarde pas comme ça.' },
  { id: 'lettre', text: 'Cette lettre était adressée à moi.' },
  { id: 'neige', text: 'Il neige pour la première fois cette année.' },
  { id: 'pourquoi', text: 'Pourquoi tu ne m’as rien dit ?' },
  { id: 'pars', text: 'Je pars ce soir, et je ne reviendrai pas.' },
  { id: 'telephone', text: 'Ton téléphone n’arrête pas de sonner.' },
  { id: 'chanson', text: 'C’est notre chanson qui passe à la radio.' },
  { id: 'resultats', text: 'Les résultats sont enfin affichés.' },
  { id: 'reste', text: 'Tu peux rester encore un peu, si tu veux.' },
]
