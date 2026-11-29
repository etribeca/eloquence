// Textes « Vario Speed » : chaque segment impose une vitesse (lent, normal, rapide).
// Syntaxe des textes : « | » = souffle conseillé, {Nom} = mot affiché mais non noté.
import type { Universe } from './texts.ts'

export type Gear = 'slow' | 'normal' | 'fast'

export interface VarioSegment {
  gear: Gear
  text: string
  /** Pause dramatique après ce segment, en secondes (1 à 3). */
  hold?: number
}

export interface VarioText {
  id: string
  title: string
  universe: Universe
  level: 1 | 2 | 3
  intro: string
  segments: VarioSegment[]
}

export const VARIO_TEXTS: VarioText[] = [
  {
    id: 'dernier-metro',
    title: 'Le dernier métro',
    universe: 'kdrama',
    level: 1,
    intro: 'Cours pour attraper le métro, puis laisse le temps s’arrêter quand tu le vois derrière la vitre.',
    segments: [
      { gear: 'normal', text: 'Il était presque minuit, et la station de {Hongdae} était vide.' },
      { gear: 'fast', text: 'Elle a dévalé l’escalier, son sac sur l’épaule, | en priant pour que le dernier métro ne soit pas encore parti.' },
      { gear: 'slow', text: 'Les portes se refermaient doucement devant elle. | Trop tard.', hold: 1.5 },
      { gear: 'normal', text: 'Puis une main s’est glissée entre les portes, et elles se sont rouvertes dans un soupir.' },
      { gear: 'slow', text: 'Derrière la vitre, il la regardait. | Le garçon du café. | Celui qu’elle évitait depuis un mois.', hold: 2 },
      { gear: 'fast', text: 'Elle a eu envie de faire demi-tour, de courir, de disparaître, mais ses pieds avançaient déjà tout seuls.' },
      { gear: 'slow', text: '« Tu montes ? » a-t-il demandé. | Elle a hoché la tête. | Et le métro est parti.' },
    ],
  },
  {
    id: 'dragon-endormi',
    title: 'Le dragon qui dormait',
    universe: 'fantasy',
    level: 1,
    intro: 'Un réveil de dragon : la panique va vite, mais l’œil qui s’ouvre se raconte tout doucement.',
    segments: [
      { gear: 'slow', text: 'Au sommet de la montagne, sous la neige, | un dragon dormait depuis mille ans.' },
      { gear: 'normal', text: 'Chaque hiver, les enfants du village montaient le voir, juste pour écouter son souffle.' },
      { gear: 'fast', text: 'Mais ce matin-là, la terre a tremblé, les pierres ont roulé, et tout le monde s’est mis à crier !' },
      { gear: 'slow', text: 'Une paupière immense s’est ouverte. | Un œil doré, aussi grand qu’une porte.', hold: 2 },
      { gear: 'normal', text: 'La plus jeune du village, {Lina}, n’a pas reculé. | Elle a levé sa lanterne.' },
      { gear: 'fast', text: 'Les autres hurlaient de revenir, tiraient sa manche, couraient déjà vers la vallée sans se retourner.', hold: 1.5 },
      { gear: 'slow', text: 'Le dragon s’est penché vers elle, | et d’une voix de tonnerre, il a murmuré : | « J’ai faim… de chocolat chaud. »' },
    ],
  },
  {
    id: 'expose',
    title: 'L’exposé',
    universe: 'lycee',
    level: 1,
    intro: 'La panique de la clé USB perdue, puis le grand calme de celle qui décide de parler quand même.',
    segments: [
      { gear: 'normal', text: 'Lundi, huit heures. | Mon exposé sur les volcans était prêt depuis une semaine.' },
      { gear: 'fast', text: 'Sauf que ma clé USB n’était plus dans ma trousse, ni dans mon sac, ni dans ma poche, ni nulle part !' },
      { gear: 'slow', text: 'Le prof a dit mon nom. | Toute la classe s’est tournée vers moi.', hold: 1.5 },
      { gear: 'normal', text: 'Je me suis levée, je suis allée au tableau, | et j’ai regardé mes mains vides.' },
      { gear: 'slow', text: 'Alors j’ai respiré. | Très lentement. | Et j’ai commencé à raconter, sans rien lire.' },
      { gear: 'fast', text: 'Les coulées de lave, les cendres, les villages évacués en pleine nuit, les gens qui fuient en courant…' },
      { gear: 'normal', text: 'À la fin, tout le monde a applaudi. | Même le prof, qui n’applaudit jamais.', hold: 1.5 },
      { gear: 'normal', text: 'Et ma clé USB ? | Elle était dans ma chaussette. | Ne me demandez pas pourquoi.' },
    ],
  },
  {
    id: 'gateau',
    title: 'Le gâteau d’anniversaire',
    universe: 'comedie',
    level: 2,
    intro: 'Une catastrophe en cuisine : la dispute file à toute allure, le gâteau qui glisse se joue au ralenti.',
    segments: [
      { gear: 'normal', text: 'Il restait vingt minutes avant que maman rentre, et le gâteau d’anniversaire ressemblait à un volcan effondré.' },
      { gear: 'fast', text: 'Mon frère a crié qu’il fallait plus de crème, j’ai crié qu’il fallait moins de crème, | et le chat a sauté sur la table.' },
      { gear: 'slow', text: 'Le temps s’est arrêté. | Le chat, la crème, | et le gâteau qui glissait vers le bord.', hold: 1 },
      { gear: 'fast', text: 'On a plongé tous les deux en même temps, on s’est cogné la tête, | et le gâteau a atterri… dans les bras de mon frère.' },
      { gear: 'normal', text: 'Intact. | Enfin, presque intact. | Il manquait juste une bougie et un morceau de glaçage.' },
      { gear: 'slow', text: 'C’est là qu’on a entendu la clé tourner dans la serrure.', hold: 2 },
      { gear: 'fast', text: 'Cachez le chat, essuyez la table, éteignez la lumière, vite, vite, vite !' },
      { gear: 'normal', text: 'Maman a ouvert la porte, a regardé le gâteau, nous a regardés, | et elle a éclaté de rire.' },
    ],
  },
  {
    id: 'lettre',
    title: 'La lettre sans nom',
    universe: 'mystere',
    level: 2,
    intro: 'Une énigme à la bibliothèque : lis la lettre comme un secret, fouille les rayons à toute vitesse.',
    segments: [
      { gear: 'slow', text: 'La lettre est arrivée un mardi, | sans timbre, sans adresse, | glissée sous la porte de la bibliothèque.' },
      { gear: 'normal', text: '{Inès} l’a ouverte avec précaution. | Une seule phrase, écrite à l’encre violette.' },
      { gear: 'slow', text: '« Le livre que tu cherches est caché | là où personne ne lit jamais. »' },
      { gear: 'fast', text: 'Elle a fouillé le rayon des dictionnaires, celui des atlas, les cartons du grenier, les étagères poussiéreuses du sous-sol.' },
      { gear: 'normal', text: 'Rien. | Pendant trois jours, elle a cherché, | et pendant trois jours, elle n’a rien trouvé.' },
      { gear: 'fast', text: 'Puis elle a compris d’un coup, a couru jusqu’au bureau du directeur et a tiré le gros livre des règlements.', hold: 2 },
      { gear: 'slow', text: 'Entre deux pages, une photo jaunie. | Une fille qui lui ressemblait trait pour trait. | Datée de 1962.' },
    ],
  },
  {
    id: 'tournoi',
    title: 'Le tournoi',
    universe: 'shonen',
    level: 2,
    intro: 'Un combat dans l’arène : les coups s’enchaînent vite, l’ouverture décisive se savoure lentement.',
    segments: [
      { gear: 'normal', text: 'Le stade était plein à craquer, et le soleil tapait sur le sable de l’arène.' },
      { gear: 'slow', text: 'En face de moi, mon rival. | Celui qui m’avait battue trois fois. | Il souriait.', hold: 1.5 },
      { gear: 'fast', text: 'Le gong a retenti, il a foncé, j’ai esquivé à gauche, puis à droite, puis j’ai roulé sous son bras !' },
      { gear: 'normal', text: 'La foule rugissait. | Mon cœur cognait si fort que je n’entendais plus rien.' },
      { gear: 'fast', text: 'Coup de pied, parade, contre-attaque, je ne réfléchissais plus, mon corps savait exactement quoi faire.' },
      { gear: 'slow', text: 'Et soudain, je l’ai vue. | Une ouverture. | Une seule. | Une fraction de seconde.', hold: 2 },
      { gear: 'normal', text: 'J’ai frappé de toutes mes forces. | Il a vacillé, il est tombé, | et le silence est retombé sur l’arène.' },
      { gear: 'slow', text: 'Puis il s’est relevé, | m’a tendu la main, | et a murmuré : « Enfin. »' },
    ],
  },
  {
    id: 'forge',
    title: 'La forge des tempêtes',
    universe: 'fantasy',
    level: 3,
    intro: 'Une épée maudite : les fracas sont pleins de consonnes qui roulent, la décision se dit en suspens.',
    segments: [
      { gear: 'slow', text: 'Dans la forge abandonnée, | une épée brillait faiblement, | plantée dans la pierre noire.' },
      { gear: 'fast', text: 'Le grand prêtre avait prévenu : quiconque tenterait de l’arracher déclencherait la tempête, le tonnerre, | et la tristesse des trois royaumes.' },
      { gear: 'normal', text: '{Kaël} a posé la main sur la garde. | Elle était froide comme la glace.' },
      { gear: 'slow', text: '« Si je la prends, | tout change. | Si je la laisse, | rien ne change. »', hold: 1.5 },
      { gear: 'fast', text: 'Il a tiré, la terre a craqué, les braises ont bondi, les poutres brûlantes se sont effondrées dans un fracas de cristal brisé !' },
      { gear: 'normal', text: 'Quand la fumée s’est dissipée, | il tenait l’épée, et la forge était intacte.' },
      { gear: 'fast', text: 'Pas de tempête, pas de tonnerre, pas de prêtre furieux, pas de troupes, pas de trompettes, | juste le crépitement tranquille du feu.', hold: 2 },
      { gear: 'slow', text: 'Sur la lame, une phrase gravée apparaissait lentement : | « Les prophéties, | c’est fait pour être brisées. »' },
    ],
  },
  {
    id: 'train-minuit',
    title: 'Le train de minuit',
    universe: 'mystere',
    level: 3,
    intro: 'Une disparition dans un train de nuit : enquête au pas de course, écoute au ralenti, et une chute qui s’emballe.',
    segments: [
      { gear: 'normal', text: 'Le train de nuit filait vers {Kyoto}, | et dans le wagon numéro trois, | quelqu’un venait de disparaître.' },
      { gear: 'slow', text: 'Sa place était vide. | Son thé fumait encore. | Ses lunettes étaient posées sur le livre ouvert.' },
      { gear: 'fast', text: 'La contrôleuse a fouillé les couloirs, les compartiments, les placards, les toilettes, les bagages | et même le wagon-restaurant, sans trouver la moindre trace.' },
      { gear: 'slow', text: 'La détective a fermé les yeux. | Et elle a écouté.', hold: 1.5 },
      { gear: 'fast', text: 'Grincements des freins, cliquetis des rails, craquements des cloisons, | et puis, sous le plancher, un tout petit grattement.' },
      { gear: 'normal', text: 'Elle s’est agenouillée, | a soulevé une trappe que personne n’avait remarquée, | et a braqué sa lampe.' },
      { gear: 'slow', text: 'Le passager était là, | recroquevillé, | un doigt sur les lèvres.', hold: 2 },
      { gear: 'fast', text: '« Chut ! Ne dites rien ! Ma belle-mère est dans le train, elle me cherche depuis la gare, | je vous en supplie, refermez vite ! »' },
    ],
  },
]
