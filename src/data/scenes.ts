// Scènes de doublage : tu joues un personnage, l'iPad (ou le texte seul) joue l'autre.
import type { Universe } from './texts.ts'

export type Mood = 'neutre' | 'chuchote' | 'colere' | 'joie' | 'triste' | 'peur' | 'ironique' | 'determine' | 'gene' | 'surpris'

export interface SceneLine {
  who: 'you' | 'partner'
  text: string
  mood: Mood
}

export interface Scene {
  id: string
  title: string
  universe: Universe
  level: 1 | 2 | 3
  intro: string
  you: string
  partner: string
  partnerVoice: 'grave' | 'aigu'
  lines: SceneLine[]
}

export const SCENES: Scene[] = [
  {
    id: 'livraison',
    title: 'Le colis qui miaule',
    universe: 'comedie',
    level: 1,
    intro: 'Zoé attend son manga depuis trois semaines. Le livreur sonne enfin… mais le carton est bizarrement lourd.',
    you: 'Zoé',
    partner: 'Le livreur',
    partnerVoice: 'grave',
    lines: [
      { who: 'partner', text: 'Bonjour ! Livraison pour mademoiselle Zoé Martin ?', mood: 'neutre' },
      { who: 'you', text: 'Oui, c’est moi ! Enfin, ça fait trois semaines que je l’attends !', mood: 'joie' },
      { who: 'partner', text: 'Voilà votre colis. Attention, il est un peu lourd.', mood: 'neutre' },
      { who: 'you', text: 'Lourd ? Mais c’est juste un manga, il devrait tenir dans ma main !', mood: 'surpris' },
      { who: 'partner', text: 'Alors votre manga pèse douze kilos et il miaule.', mood: 'ironique' },
      { who: 'you', text: 'Il miaule ? Attendez, ne bougez plus, le carton vient de bouger tout seul !', mood: 'peur' },
      { who: 'partner', text: 'Ah, je crois que je me suis trompé de colis. Le vôtre est dans le camion.', mood: 'gene' },
      { who: 'you', text: 'Vous avez mis un chat dans un camion de livraison ? C’est complètement fou !', mood: 'colere' },
      { who: 'partner', text: 'Ce n’est pas mon chat. C’est celui de votre voisine, madame Dupont.', mood: 'neutre' },
      { who: 'you', text: 'Rendez-le-lui vite, et surtout, ne lui dites jamais que vous m’avez vue.', mood: 'chuchote' },
      { who: 'partner', text: 'Pourquoi donc ? Elle est si terrible que ça ?', mood: 'surpris' },
      { who: 'you', text: 'Non. Mais c’est moi qui ai laissé sortir son chat ce matin. Et elle ne le sait pas encore.', mood: 'gene' },
    ],
  },
  {
    id: 'carnet',
    title: 'Le carnet de croquis',
    universe: 'lycee',
    level: 1,
    intro: 'Mina a perdu son carnet de dessins dans le couloir. Hugo, le garçon du dernier rang, l’a retrouvé… et ouvert.',
    you: 'Mina',
    partner: 'Hugo',
    partnerVoice: 'grave',
    lines: [
      { who: 'partner', text: 'Hé, attends ! Tu as fait tomber ça dans le couloir.', mood: 'neutre' },
      { who: 'you', text: 'Mon carnet de dessins ! Tu ne l’as pas ouvert, rassure-moi ?', mood: 'surpris' },
      { who: 'partner', text: 'Juste une page. Bon, d’accord, peut-être toutes les pages.', mood: 'gene' },
      { who: 'you', text: 'Toutes les pages ? Mais c’est privé, ce carnet, c’est mon jardin secret !', mood: 'colere' },
      { who: 'partner', text: 'Je sais. Mais tes dessins sont incroyables. Surtout le chevalier à l’armure bleue.', mood: 'neutre' },
      { who: 'you', text: 'Ce chevalier… c’est un personnage que j’ai inventé, rien de plus.', mood: 'gene' },
      { who: 'partner', text: 'Ah oui ? Il a mes lunettes, ma coiffure et mon sac à dos.', mood: 'ironique' },
      { who: 'you', text: 'Parle moins fort, toute la classe va t’entendre.', mood: 'chuchote' },
      { who: 'partner', text: 'Tant pis. Je voulais juste te demander une chose.', mood: 'joie' },
      { who: 'you', text: 'Quoi ? Tu vas le montrer à tout le monde, c’est ça ?', mood: 'peur' },
      { who: 'partner', text: 'Non. Je voulais savoir si tu accepterais de dessiner la suite. Avec moi.', mood: 'neutre' },
      { who: 'you', text: 'Avec toi ? Alors… le chevalier a enfin trouvé son scénariste.', mood: 'joie' },
    ],
  },
  {
    id: 'toit',
    title: 'Sur le toit',
    universe: 'kdrama',
    level: 2,
    intro: 'La veille de son départ pour Busan, Seo-yeon s’est réfugiée sur le toit du lycée. Jun-ho l’a suivie.',
    you: 'Seo-yeon',
    partner: 'Jun-ho',
    partnerVoice: 'grave',
    lines: [
      { who: 'partner', text: 'Je savais que je te trouverais ici. Tu montes toujours sur le toit quand ça ne va pas.', mood: 'neutre' },
      { who: 'you', text: 'Laisse-moi tranquille, {Jun-ho}. Ce soir, je n’ai envie de parler à personne.', mood: 'triste' },
      { who: 'partner', text: 'Tu pars vraiment à Busan demain matin ? Sans prévenir personne ?', mood: 'neutre' },
      { who: 'you', text: 'Prévenir qui ? Toi ? Tu ne m’as même pas regardée de tout le trimestre !', mood: 'colere' },
      { who: 'partner', text: 'Je te regardais tout le temps. C’est justement ça, le problème.', mood: 'triste' },
      { who: 'you', text: 'Qu’est-ce que tu racontes ? Tu passais ta vie avec ta bande, à rire de tout.', mood: 'surpris' },
      { who: 'partner', text: 'Je riais pour ne pas avoir à te dire la vérité.', mood: 'gene' },
      { who: 'you', text: 'Quelle vérité ? Dis-la maintenant, avant que je change d’avis.', mood: 'chuchote' },
      { who: 'partner', text: 'Depuis le premier jour, c’est toi. Toujours toi. Voilà.', mood: 'determine' },
      { who: 'you', text: 'Pourquoi tu me dis ça ce soir ? Mon train part dans huit heures…', mood: 'triste' },
      { who: 'partner', text: 'Parce que j’ai acheté un billet, moi aussi. Place quarante-deux, juste à côté de la tienne.', mood: 'neutre' },
      { who: 'you', text: 'Tu es complètement fou… Mais je crois que c’est exactement ce que je voulais entendre.', mood: 'joie' },
    ],
  },
  {
    id: 'renard',
    title: 'Le prix du renard',
    universe: 'fantasy',
    level: 2,
    intro: 'Pour sauver son frère, Nora doit boire à la source d’argent. Mais un esprit renard la garde, et il ne donne rien gratuitement.',
    you: 'Nora',
    partner: 'L’esprit renard',
    partnerVoice: 'aigu',
    lines: [
      { who: 'partner', text: 'Tiens, une humaine dans ma forêt. Tu es perdue, ou simplement très courageuse ?', mood: 'ironique' },
      { who: 'you', text: 'Ni l’un ni l’autre. Je cherche la source d’argent, et on m’a dit que tu la gardais.', mood: 'peur' },
      { who: 'partner', text: 'On t’a bien renseignée. Mais personne ne boit à ma source sans payer.', mood: 'neutre' },
      { who: 'you', text: 'Je n’ai pas d’or, mais je peux te donner tout ce que je possède, même mon manteau.', mood: 'determine' },
      { who: 'partner', text: 'Ton manteau ? Je suis un renard, petite. J’ai déjà le plus beau manteau du monde.', mood: 'joie' },
      { who: 'you', text: 'Alors dis-moi ce que tu veux ! Mon frère est malade, et chaque minute compte !', mood: 'colere' },
      { who: 'partner', text: 'Je veux ton nom. Ton vrai nom. Celui que tu n’as jamais dit à personne.', mood: 'chuchote' },
      { who: 'you', text: 'Si je te le donne, tu pourras m’appeler n’importe où, n’importe quand…', mood: 'chuchote' },
      { who: 'partner', text: 'C’est le prix. À toi de choisir.', mood: 'neutre' },
      { who: 'you', text: 'Très bien. Pour mon frère, j’accepte. Penche-toi, je vais te le murmurer.', mood: 'triste' },
      { who: 'partner', text: 'Ce nom… c’était celui de ma mère. Bois, la source est à toi. Elle t’attendait.', mood: 'surpris' },
      { who: 'you', text: 'Ta mère ? Alors toutes les histoires de grand-mère sur le renard d’argent étaient vraies…', mood: 'surpris' },
    ],
  },
  {
    id: 'finale',
    title: 'Avant la finale',
    universe: 'shonen',
    level: 3,
    intro: 'Rin, la nouvelle recrue, affronte enfin Daigo, le champion qui a humilié son maître. Le combat n’a pas encore commencé.',
    you: 'Rin',
    partner: 'Daigo',
    partnerVoice: 'grave',
    lines: [
      { who: 'partner', text: 'Alors c’est toi, la recrue qui a tout gagné ? Tu es plus petite que prévu.', mood: 'ironique' },
      { who: 'you', text: 'Plus petite, peut-être, mais trois adversaires plus grands que toi ont déjà mordu la poussière cette semaine, et tu seras le quatrième.', mood: 'determine' },
      { who: 'partner', text: 'J’adore ce regard. Ça fait des années que personne ne m’a regardé comme ça.', mood: 'joie' },
      { who: 'you', text: 'Arrête de sourire ! Tu as humilié mon maître devant tout le dojo, et je suis venue réparer ça, point final.', mood: 'colere' },
      { who: 'partner', text: 'Ton maître ? Il ne t’a jamais raconté ce qui s’est vraiment passé ce jour-là ?', mood: 'neutre' },
      { who: 'you', text: 'Qu’est-ce que tu veux dire ? Tout le monde sait que tu as triché, il me l’a répété cent fois !', mood: 'surpris' },
      { who: 'partner', text: 'Il s’est blessé en me protégeant. Il m’a fait promettre de ne jamais le dire.', mood: 'chuchote' },
      { who: 'you', text: 'Non… ce n’est pas possible, il m’aurait dit la vérité, il me dit toujours tout, depuis que je suis toute petite…', mood: 'chuchote' },
      { who: 'partner', text: 'Je ne te demande pas de me croire. Je te demande de te battre de toutes tes forces.', mood: 'determine' },
      { who: 'you', text: 'Si tu dis vrai, alors j’ai passé deux ans à détester la mauvaise personne.', mood: 'triste' },
      { who: 'partner', text: 'Deux ans d’entraînement pour me battre. Ce serait dommage de gaspiller tout ça, non ?', mood: 'ironique' },
      { who: 'you', text: 'Tu as raison. Alors prépare-toi, parce que maintenant je me bats pour moi, et je ne vais pas te faire de cadeau !', mood: 'joie' },
    ],
  },
  {
    id: 'interrogatoire',
    title: 'L’interrogatoire',
    universe: 'mystere',
    level: 3,
    intro: 'Un tableau a disparu du manoir pendant la nuit. L’inspectrice Valentin interroge le jardinier, monsieur Arnaud, qui jure qu’il n’a rien vu.',
    you: 'Inspectrice Valentin',
    partner: 'Monsieur Arnaud',
    partnerVoice: 'grave',
    lines: [
      { who: 'partner', text: 'Je vous ai déjà tout dit, inspectrice. J’étais dans la bibliothèque toute la soirée.', mood: 'neutre' },
      { who: 'you', text: 'Toute la soirée ? Pourtant, votre montre s’est arrêtée à vingt-deux heures dix, et elle était couverte de boue.', mood: 'ironique' },
      { who: 'partner', text: 'J’ai fait une petite promenade dans le jardin. C’est interdit, maintenant ?', mood: 'gene' },
      { who: 'you', text: 'Ce qui est interdit, c’est de mentir à la police pendant qu’un tableau de deux millions d’euros disparaît sous votre nez !', mood: 'colere' },
      { who: 'partner', text: 'Je travaille dans ce manoir depuis trente ans. Je n’ai jamais volé une seule cuillère.', mood: 'colere' },
      { who: 'you', text: 'Alors expliquez-moi pourquoi on a retrouvé le cadre vide dans votre cabane, caché derrière les sacs de terreau.', mood: 'chuchote' },
      { who: 'partner', text: 'Le cadre ? Dans ma cabane ? Mais je n’y suis pas allé depuis une semaine !', mood: 'surpris' },
      { who: 'you', text: 'Une semaine ? Pourtant, il y avait des empreintes toutes fraîches, et elles étaient… beaucoup trop petites pour être les vôtres.', mood: 'surpris' },
      { who: 'partner', text: 'Petites comme celles d’une enfant ? La petite-fille du comte joue souvent là-bas.', mood: 'chuchote' },
      { who: 'you', text: 'Attendez… le tableau, c’était le portrait de sa grand-mère, celle qu’elle n’a jamais connue, et qu’on voulait vendre aux enchères.', mood: 'peur' },
      { who: 'partner', text: 'Elle m’a supplié de ne rien dire. Elle voulait juste garder son visage près d’elle.', mood: 'triste' },
      { who: 'you', text: 'Alors l’affaire est résolue. Mais je crois que je vais avoir beaucoup de mal à écrire mon rapport ce soir.', mood: 'triste' },
    ],
  },
]
