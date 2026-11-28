// Textes originaux inspirés des univers manga et K-drama.
// « | » = souffle conseillé, {Nom} = mot non noté (la dictée connaît mal les noms).

export type Universe = 'shonen' | 'kdrama' | 'fantasy' | 'lycee' | 'mystere' | 'comedie'

export interface ReadingText {
  id: string
  title: string
  universe: Universe
  level: 1 | 2 | 3
  focus: string
  intro: string
  text: string
}

export const UNIVERSES: Record<Universe, { label: string; hue: number }> = {
  shonen: { label: 'Shōnen', hue: 18 },
  kdrama: { label: 'K-drama', hue: 340 },
  fantasy: { label: 'Fantasy', hue: 160 },
  lycee: { label: 'Vie de lycée', hue: 210 },
  mystere: { label: 'Mystère', hue: 265 },
  comedie: { label: 'Comédie', hue: 45 },
}

export const TEXTS: ReadingText[] = [
  {
    id: 'parapluie',
    title: 'Le parapluie jaune',
    universe: 'kdrama',
    level: 1,
    focus: 'Les pauses et l’émotion',
    intro: 'Une nuit de pluie à Séoul. Laisse les silences exister : ils racontent autant que les mots.',
    text: `Il pleuvait si fort ce soir-là que les néons de Séoul se reflétaient dans chaque flaque. |
Elle attendait sous l'abri du bus, son téléphone éteint, le cœur en vrac. |
Soudain, un parapluie jaune s'est penché au-dessus d'elle. |
« Tu vas attraper froid », a murmuré une voix qu'elle connaissait trop bien. |
Elle n'a pas répondu tout de suite. |
Elle a regardé les gouttes glisser sur le tissu, lentement, une par une. |
Puis elle a souri, pour la première fois depuis des semaines. |
« Tu es en retard », a-t-elle dit. |
« Je sais. | Mais je suis là. »`,
  },
  {
    id: 'foret',
    title: 'L’esprit de la forêt',
    universe: 'fantasy',
    level: 1,
    focus: 'La douceur et les voyelles bien ouvertes',
    intro: 'Un conte calme. Le défi : garder une voix posée du début à la fin.',
    text: `Au fond de la forêt, là où la mousse recouvre les pierres, |
vit un esprit minuscule, pas plus grand qu'un gland. |
Il ne parle presque jamais. |
Quand il le fait, sa voix ressemble au bruit de la pluie sur les feuilles. |
Les animaux l'écoutent avec attention, |
parce qu'ils savent que chacun de ses mots a été choisi avec patience. |
Un jour, un renard pressé lui a demandé : |
« Pourquoi parles-tu si lentement ? » |
L'esprit a réfléchi longtemps, | puis il a répondu : |
« Parce que les mots rapides s'envolent, | mais les mots lents prennent racine. »`,
  },
  {
    id: 'cafe',
    title: 'Le café de minuit',
    universe: 'lycee',
    level: 1,
    focus: 'Les liaisons (« des_étudiants », « un_ami »)',
    intro: 'Un café secret qui n’ouvre que la nuit. Fais bien sonner les liaisons.',
    text: `Au coin de la rue des Lilas, il existe un petit café qui n'ouvre qu'à minuit. |
Le patron est un vieil homme aux yeux rieurs, qui ne pose jamais de questions. |
On y croise des étudiants épuisés, des musiciens après leur concert, |
et parfois une lycéenne qui révise ses examens en buvant un chocolat chaud. |
Ici, personne n'est pressé. |
Les horloges avancent doucement, les conversations aussi. |
On dit que si l'on raconte un secret au patron, |
il le garde au fond d'une tasse en porcelaine, |
et que le lendemain matin, on se sent un peu plus léger. |
Ce soir, la lycéenne pose son crayon, prend une grande inspiration, |
et commence enfin à parler.`,
  },
  {
    id: 'capitaine',
    title: 'Le serment du capitaine',
    universe: 'shonen',
    level: 2,
    focus: 'Les consonnes explosives : p, t, k',
    intro: 'La veille du grand tournoi, le capitaine motive son équipe. Énergie, oui… précipitation, non !',
    text: `Écoutez-moi bien, tous ! |
Le tournoi commence à l'aube, et personne ne croit en nous. |
Ils disent que notre équipe est trop petite, trop jeune, trop fragile. |
Très bien. | Qu'ils le disent. |
Moi, je connais vos cicatrices, vos défaites et vos entraînements sous la pluie glacée. |
Je sais que chacun d'entre vous s'est relevé, encore et encore, |
quand tout le monde abandonnait. |
Demain, nous ne combattrons pas pour la gloire, ni pour les trophées. |
Nous combattrons pour prouver qu'une promesse, | ça se tient. |
Alors serrez les poings, respirez profondément, |
et regardez droit devant. |
Ensemble, | nous sommes invincibles !`,
  },
  {
    id: 'lettre',
    title: 'La lettre jamais envoyée',
    universe: 'kdrama',
    level: 2,
    focus: 'Ralentir sur les phrases importantes',
    intro: 'Une fleuriste écrit à celui qui est parti. La dernière phrase doit arriver doucement.',
    text: `{Min-jun}, |
je t'écris cette lettre que je n'enverrai sans doute jamais. |
Depuis que tu as déménagé à l'autre bout du pays, la boutique de fleurs semble silencieuse. |
Chaque matin, j'arrose les pivoines que tu préférais, |
et je fais semblant de ne pas regarder la porte. |
On s'était promis de ne rien regretter. |
Pourtant, je regrette une chose : |
ce soir de printemps où tu m'as demandé si j'avais peur, |
et où j'ai répondu « non » trop vite. |
J'avais peur, évidemment. |
Peur de partir, peur de rester, peur de choisir. |
Aujourd'hui, j'ai appris à parler plus lentement, à laisser les mots arriver. |
Alors voilà, sans me presser : | tu me manques.`,
  },
  {
    id: 'deleguee',
    title: 'Le discours de la déléguée',
    universe: 'lycee',
    level: 2,
    focus: 'Structurer : d’abord, ensuite, enfin',
    intro: 'Un vrai discours, construit en trois parties. Marque bien chaque étape par une pause.',
    text: `Bonjour à toutes et à tous. |
Je m'appelle {Léa}, et je me présente au poste de déléguée de classe. |
Je ne vais pas vous promettre des miracles, |
ni des vacances supplémentaires, même si j'aimerais beaucoup. |
Je vous propose trois choses simples. |
D'abord, écouter vraiment chacun d'entre vous, même ceux qui parlent peu. |
Ensuite, transmettre vos idées aux professeurs, clairement et sans détour. |
Enfin, organiser des moments ensemble, pour que notre classe ressemble à une équipe. |
Être déléguée, ce n'est pas parler plus fort que les autres. |
C'est parler pour les autres. |
Alors, si vous me faites confiance, |
je ferai de mon mieux pour la mériter. | Merci.`,
  },
  {
    id: 'audition',
    title: 'L’audition',
    universe: 'kdrama',
    level: 2,
    focus: 'Le souffle et la montée en énergie',
    intro: 'Une apprentie idol joue son avenir en trois minutes. Le rythme accélère… mais toi, tu restes maîtresse du tempo.',
    text: `Les projecteurs se sont allumés d'un coup, aveuglants. |
Dans la salle, trois juges attendaient, stylos en main, visages impassibles. |
{Ha-eun} a senti ses jambes trembler. |
Six ans d'entraînement, des milliers d'heures de danse, |
des nuits entières à répéter devant le miroir de sa chambre : |
tout se jouait maintenant, en moins de trois minutes. |
Elle a fermé les yeux. |
Elle a pensé à sa grand-mère, qui chantait en préparant le repas. |
Puis la musique a commencé. |
Au premier pas, la peur s'est envolée. |
Au deuxième, la salle a disparu. |
Au troisième, il n'y avait plus qu'elle, la musique, |
et ce rêve qu'elle portait depuis l'enfance.`,
  },
  {
    id: 'duel',
    title: 'Le duel sur le toit',
    universe: 'shonen',
    level: 3,
    focus: 'Les groupes de consonnes : tr, cr, pr, fr',
    intro: 'Deux anciens amis s’affrontent sous l’orage. Chaque consonne doit claquer, sans avaler les fins de mots.',
    text: `Le vent hurlait entre les tours de verre |
quand les deux rivaux se sont enfin retrouvés face à face. |
{Kaito} serrait son sabre de bambou, les phalanges crispées, le souffle court. |
« Tu as trahi notre école », a-t-il grondé. |
En face, son ancien ami a esquissé un sourire froid, presque triste. |
« Je n'ai trahi personne. | J'ai simplement choisi ma propre route. » |
Un éclair a déchiré le ciel. |
Les deux combattants se sont élancés en même temps, |
et le fracas des lames a résonné comme un coup de tonnerre. |
Frapper, parer, esquiver, contre-attaquer : |
chaque geste était précis, chaque pas calculé. |
Puis, brusquement, {Kaito} a baissé son arme. |
« Explique-moi », a-t-il soufflé. | « Je t'écoute, cette fois. »`,
  },
  {
    id: 'dragon',
    title: 'La prophétie du dragon de jade',
    universe: 'fantasy',
    level: 3,
    focus: 'Les sons j, ch, s et z',
    intro: 'Une prophétie solennelle. Une voix lente et grave, comme celle d’une ancienne gardienne du temple.',
    text: `Écoutez, enfants du royaume, la prophétie gravée sur les murs du sanctuaire. |
Lorsque les cerisiers fleuriront en plein hiver, |
et que la lune rougira au-dessus des montagnes, |
le dragon de jade s'éveillera de son long sommeil. |
Ses écailles scintilleront comme mille étoiles, |
et son souffle fera chanter les cloches de toutes les pagodes. |
Il cherchera alors une seule personne : |
celle dont la voix est assez calme pour apaiser sa colère. |
Ni les guerriers, ni les sorciers, ni les rois ne pourront le dompter. |
Seule une parole juste, prononcée sans hâte et sans crainte, |
saura changer la tempête en silence. |
Choisissez vos mots avec soin, | car le destin écoute toujours.`,
  },
  {
    id: 'detective',
    title: 'Le détective du lycée',
    universe: 'mystere',
    level: 3,
    focus: 'Les phrases longues : garder son souffle jusqu’au bout',
    intro: 'La grande scène de révélation. Un bon détective prend son temps : le silence fait parler les coupables.',
    text: `Personne n'avait remarqué le détail, sauf {Ren}. |
La vitre du laboratoire de chimie était brisée, |
mais les éclats de verre se trouvaient dehors, sur le gravier. |
« Le voleur n'est pas entré par la fenêtre », a-t-il expliqué calmement. |
« Il l'a cassée après coup, depuis l'intérieur, pour nous faire croire à une effraction. » |
Les élèves se sont regardés, stupéfaits. |
« Autrement dit, le coupable avait déjà la clé. |
Et seules trois personnes possèdent la clé du laboratoire : |
le concierge, la professeure de chimie, | et le président du club de sciences. » |
Il a laissé passer un long silence, volontairement. |
« Alors, monsieur le président, | voulez-vous nous expliquer |
pourquoi vos chaussures sont pleines de gravier ? »`,
  },
  {
    id: 'ramen',
    title: 'La finale du concours de ramen',
    universe: 'comedie',
    level: 3,
    focus: 'Les énumérations sans s’emmêler',
    intro: 'Une présentatrice survoltée commente un concours de cuisine. Les listes d’ingrédients sont des pièges !',
    text: `Mesdames et messieurs, bienvenue à la grande finale du concours de ramen ! |
Notre premier candidat a préparé un bouillon mijoté pendant dix-huit heures, |
avec des os de porc, du gingembre frais, de l'ail grillé et des champignons noirs. |
Notre deuxième candidate, elle, a choisi un bouillon de poisson, |
parfumé au citron vert, à la ciboulette et au sésame torréfié. |
Le jury goûte. | Réfléchit. | Goûte encore. |
Le silence est total. |
Soudain, le chef du jury repose ses baguettes, |
essuie une larme, |
et déclare d'une voix tremblante : |
« Je n'ai jamais rien mangé d'aussi délicieux | de toute ma vie. »`,
  },
  {
    id: 'gardienne',
    title: 'La gardienne du phare',
    universe: 'fantasy',
    level: 2,
    focus: 'Les sons f, v et r roulés en douceur',
    intro: 'Une gardienne parle à la mer pendant la tempête. Une voix ferme, qui porte loin sans crier.',
    text: `Chaque soir, quand le vent se lève sur la falaise, |
la vieille gardienne du phare monte les cent vingt marches de la tour. |
Elle allume la grande lanterne, vérifie les vitres, |
puis elle parle à la mer, comme à une amie un peu trop vive. |
« Doucement, ma belle. | Les bateaux rentrent au port. |
Laisse-les passer, | et je te raconterai une histoire. » |
Les vagues frappent les rochers, furieuses, |
mais peu à peu, elles semblent ralentir pour écouter. |
Les marins disent que sa voix voyage plus loin que la lumière. |
Ce n'est pas parce qu'elle parle fort. |
C'est parce qu'elle prend le temps de finir chaque phrase.`,
  },
]

export function textById(id: string): ReadingText | undefined {
  return TEXTS.find((t) => t.id === id)
}
